import { ApiError } from '@/lib/api/ApiError';

/**
 * Gathers everything the browser sent into one object and checks it with a zod schema.
 * The parts in the address, such as the 14 in /api/tickets/14, win over the rest.
 */
export async function readInput(request, context, schema) {
  const sent = request.method === 'GET' ? readQuery(request) : await readBody(request);
  const addressParts = await context?.params;

  const checked = schema.safeParse({ ...sent, ...addressParts });
  if (checked.success) return checked.data;

  const { issues } = checked.error;
  throw new ApiError(400, 'invalid_input', issues[0].message, messagesByField(issues));
}

function readQuery(request) {
  return Object.fromEntries(new URL(request.url).searchParams);
}

async function readBody(request) {
  const text = await request.text();
  if (!text) return {};

  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(400, 'invalid_input', 'We could not read what was sent. Please try again.');
  }
}

/**
 * Keeps the first message for each field, because one is enough to fix it.
 * Returns undefined when the problem is with the form as a whole and not with one field.
 */
function messagesByField(issues) {
  const messages = {};
  for (const issue of issues) {
    const field = issue.path.join('.');
    if (field) messages[field] ??= issue.message;
  }
  return Object.keys(messages).length > 0 ? messages : undefined;
}
