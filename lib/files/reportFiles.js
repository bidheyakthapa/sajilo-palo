import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ApiError } from '@/lib/api/ApiError';
import { hasContentOf } from '@/lib/files/fileType';
import { REPORT_FILE_TYPES, WRONG_FILE_TYPE } from '@/lib/validation/report';

/*
 * The lab's files. They are kept outside the public folder, so no address leads to them.
 * Only app/api/reports/[id]/file reads them, after it has checked who asks.
 */

/** Saves a file under a new random name, and returns that name for the database. */
export async function saveReportFile(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!hasContentOf(file.type, bytes)) {
    throw new ApiError(400, 'wrong_file', WRONG_FILE_TYPE, { file: WRONG_FILE_TYPE });
  }
  const name = `${randomUUID()}.${REPORT_FILE_TYPES[file.type]}`;
  await mkdir(/* turbopackIgnore: true */ folder(), { recursive: true });
  await writeFile(pathOf(name), bytes);
  return name;
}

/** The content and type of a saved file, or null when it is gone from the disk. */
export async function readReportFile(name) {
  const bytes = await readFile(pathOf(name)).catch((error) => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  const ending = path.extname(name).slice(1);
  const type = Object.keys(REPORT_FILE_TYPES).find((each) => REPORT_FILE_TYPES[each] === ending);
  return bytes && { bytes, type, ending };
}

export async function deleteReportFile(name) {
  await rm(pathOf(name), { force: true });
}

// The comment tells the build that these are not files of the program, so it must not pack them.
function pathOf(name) {
  return path.join(/* turbopackIgnore: true */ folder(), name);
}

function folder() {
  return process.env.REPORTS_FOLDER || 'private/reports';
}
