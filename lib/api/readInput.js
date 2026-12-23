import { ApiError } from '@/lib/api/ApiError';
import { checkInput } from '@/lib/validation/checkInput';
import { FILE_TOO_BIG, MOST_FILE_BYTES } from '@/lib/validation/report';

const ROOM_FOR_TEXT = 100 * 1024;

/**
 * Gathers everything the browser sent into one object and checks it with a zod schema.
 * The parts in the address, such as the 14 in /api/tickets/14, win over the rest.
 */
export async function readInput(request, context, schema) {
  const sent = request.method === 'GET' ? readQuery(request) : await readBody(request);
  const addressParts = await context?.params;
  return checkInput(schema, { ...sent, ...addressParts });
}

function readQuery(request) {
  return Object.fromEntries(new URL(request.url).searchParams);
}

async function readBody(request) {
  const isForm = request.headers.get('Content-Type')?.startsWith('multipart/form-data');
  if (isForm) return readForm(request);

  const text = await request.text();
  if (!text) return {};

  try {
    return JSON.parse(text);
  } catch {
    throw unreadable();
  }
}

/** A form with a file. A huge one is refused before it is read into the memory of the server. */
async function readForm(request) {
  const size = Number(request.headers.get('Content-Length'));
  if (!size) throw unreadable();
  if (size > MOST_FILE_BYTES + ROOM_FOR_TEXT) {
    throw new ApiError(413, 'invalid_input', FILE_TOO_BIG, { file: FILE_TOO_BIG });
  }
  const form = await request.formData().catch(() => {
    throw unreadable();
  });
  return Object.fromEntries(form);
}

function unreadable() {
  return new ApiError(400, 'invalid_input', 'We could not read what was sent. Please try again.');
}
