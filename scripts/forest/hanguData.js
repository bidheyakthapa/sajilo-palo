import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

// Feng et al. (2023), DOI 10.3390/data8030047. Licence: CC BY-NC-SA 4.0.
// The address names one exact version, and the fingerprint proves the file is that version.
const VERSION = 'f26b66a3e3dd69d45502ff30d934e24b6476218c';
const ADDRESS = `https://raw.githubusercontent.com/fenghaolin/HanguData/${VERSION}/Data.csv`;
const FINGERPRINT = 'bf4e377c0fd9b4adf65a53b2b2a53d60391808dfdc6d752877c28b6b05956bc8';
const FOLDER = 'data/hangu';
const FILE = `${FOLDER}/Data.csv`;

/** Reads the public visits, oldest first. Downloads the file the first time. */
export async function loadHanguVisits() {
  if (!existsSync(FILE)) await download();

  const text = await readFile(FILE, 'utf8');
  const fingerprint = createHash('sha256').update(text).digest('hex');
  if (fingerprint !== FINGERPRINT) {
    stop(`${FILE} is not the version we used. Delete it, then run this again.`);
  }
  return parseVisits(text);
}

async function download() {
  const response = await fetch(ADDRESS).catch(() => stop('The dataset could not be downloaded. Check your internet.'));
  if (!response.ok) stop(`The dataset could not be downloaded. The website answered ${response.status}.`);

  await mkdir(FOLDER, { recursive: true });
  await writeFile(FILE, await response.text());
}

function stop(message) {
  console.error(message);
  process.exit(1);
}

/** Keeps only what the experiment may use. The payment time is left out: it comes after the visit. */
export function parseVisits(text) {
  const [heading, ...lines] = text.trim().split('\n');
  const names = heading.split(',');
  return lines.map((line) => {
    const values = line.split(',');
    const row = Object.fromEntries(names.map((name, index) => [name, values[index]]));
    return {
      patient: row.ID,
      session: Number(row.Session),
      visitNumber: Number(row['Visit.No']),
      isAfternoon: row.AM_PM === 'afternoon',
      weekday: row.DayOfWeek,
      isMale: row.Gender === 'M',
      cameForCancer: row['M.Cancer'] === 'TRUE',
      hasOtherCancer: row['S.Cancer'] === 'TRUE',
      address: row.Address,
      minutes: Number(row.ServTime) / 60,
    };
  });
}
