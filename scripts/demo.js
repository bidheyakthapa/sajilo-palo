import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { rebuildWithScenario } from '@/db/build';
import { createDatabase } from '@/db/createDatabase';
import { testPin } from '@/db/seed/testPin';
import { closePool, getDatabaseUrl, getPool } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import { makeCheckInCode } from '@/lib/qr';
import { dateInNepal, formatTime } from '@/lib/time/clock';
import { openHospital, playMorning } from '@/scripts/demo/hospital';
import { connectTo, DemoError, Refusal } from '@/scripts/demo/website';

/**
 * npm run demo. Plays a morning at Sajilo Hospital in fast motion, on the running website.
 * One doctor and one patient are left for you. See docs/12-demo.md.
 *
 *   npm run demo -- --speed 10 --site http://localhost:3101
 */
const { values: options } = parseArgs({
  options: {
    speed: { type: 'string', default: '20' },
    site: { type: 'string', default: `http://localhost:${process.env.PORT ?? 3100}` },
  },
});
const LENGTH_MINUTES = 105;
const SITA = '9800000001';
const THIS_COMPUTER = ['localhost', '127.0.0.1', '::1', '[::1]'];

const speed = Number(options.speed);
const startsAt = new Date(`${dateInNepal(new Date())}T10:00:00+05:45`);
const website = connectTo(options.site);
const stopping = new AbortController();
const keyboard = createInterface({ input: process.stdin, output: process.stdout });
let isClockMoved = false;
let fastSince = null;

/** What the people in the hospital may do. */
const demo = {
  signIn: website.signIn,
  say(text) {
    // An action that was still on its way when the demo stopped ends without a word.
    if (!stopping.signal.aborted) console.log(`${formatTime(readClock())}  ${text}`);
  },
  /** Waits some minutes of the hospital's clock. It throws when the demo stops. */
  async wait(minutes) {
    await new Promise((resolve) => {
      const timer = setTimeout(finish, (minutes * 60_000) / speed);
      stopping.signal.addEventListener('abort', finish, { once: true });
      function finish() {
        clearTimeout(timer);
        stopping.signal.removeEventListener('abort', finish);
        resolve();
      }
    });
    stopping.signal.throwIfAborted();
  },
  /** If the website refuses something, says so and goes on. Any other problem stops the demo. */
  async attempt(problem, work) {
    try {
      await work();
    } catch (error) {
      if (!(error instanceof Refusal)) throw error;
      demo.say(`PROBLEM: ${problem}. The website said: ${error.message}`);
    }
  },
};

async function runDemo() {
  if (!(speed >= 1 && speed <= 60)) throw new DemoError('--speed must be a number from 1 to 60.');
  const database = checkDatabase();
  await checkWebsite();
  await checkSameDatabase(database);

  console.log(`The demo deletes everything in the database "${database}" and starts a new day.`);
  const answer = await ask('Type yes to go on: ');
  if (answer.trim().toLowerCase() !== 'yes') throw new DemoError('You did not type yes.');

  await website.setClock(startsAt, 0);
  isClockMoved = true;
  await createDatabase(getDatabaseUrl());
  await withTransaction((db) => rebuildWithScenario(db, startsAt, 'empty-day'));
  const staff = await openHospital(demo);
  showSignIns();
  await ask('\nThe clock stands still at 10:00. Press Enter to start it: ');

  await website.setClock(startsAt, speed);
  fastSince = Date.now();
  const realMilliseconds = (LENGTH_MINUTES * 60_000) / speed;
  console.log(`\nIt takes ${(realMilliseconds / 60_000).toFixed(1)} minutes. Ctrl + C stops it.\n`);
  // Without unref, this timer would keep the program open after Ctrl + C.
  setTimeout(stop, realMilliseconds).unref();
  await playMorning(demo, staff);
}

function stop() {
  stopping.abort();
}

/** The demo empties the database, so it must be on this computer. */
function checkDatabase() {
  const { host, database } = new pg.Client({ connectionString: getDatabaseUrl() });
  if (THIS_COMPUTER.includes(host)) return database;
  throw new DemoError(`Refused. The database is on "${host}", and not on this computer.`);
}

async function checkWebsite() {
  if (!/^https?:\/\//.test(options.site)) {
    throw new DemoError('Write the address with http://, such as http://localhost:3100.');
  }
  if (!THIS_COMPUTER.includes(new URL(options.site).hostname)) {
    throw new DemoError('Refused. The website must run on this computer.');
  }
  if (await website.canMoveClock()) return;
  throw new DemoError(
    'The website does not let the demo move its clock. Put ALLOW_TEST_CLOCK=true in .env, and start it with npm run dev.',
  );
}

/**
 * Before anything is deleted, makes sure that the website uses the very database that we empty.
 * The website saves a new sign-in code for Sita, and we look whether it arrived here.
 */
async function checkSameDatabase(database) {
  const code = await website.askForCode(SITA).catch((error) => {
    if (!(error instanceof Refusal)) throw error;
    throw new DemoError('The website cannot use its database. Run npm run db:setup first.');
  });
  const { rows } = await getPool()
    .query('SELECT code FROM login_codes WHERE phone = $1', [SITA])
    .catch(() => ({ rows: [] }));
  if (rows[0]?.code === code) return;
  throw new DemoError(
    `Refused. The website uses another database than "${database}". Start it again from this folder.`,
  );
}

function readClock() {
  if (fastSince === null) return startsAt;
  return new Date(startsAt.getTime() + (Date.now() - fastSince) * speed);
}

async function returnToNormalSpeed() {
  const time = readClock();
  await website.setClock(time, 1);
  console.log(`\nIt is ${formatTime(time)} in the hospital, and the clock runs at normal speed again.`);
  console.log('Everything stays as it is, so you can go on by hand. npm run db:reset cleans up.');
}

function ask(question) {
  return keyboard.question(question, { signal: stopping.signal });
}

function showSignIns() {
  const link = new URL(`/check-in/${makeCheckInCode(startsAt).code}`, process.env.APP_URL);
  console.log(`
Open these now. Everything here is made up.

  Waiting room   ${options.site}/screen/waiting-room   choose Medicine
  Your doctor    ${options.site}/staff/sign-in   Dr. Sharma, number 1002, PIN ${testPin('1002')}
  Your patient   ${options.site}/patient/sign-in   Sita, phone ${SITA}
                 Then take a number. Scan the code at reception, or open
                 ${link}`);
}

function showProblem(error) {
  console.error(`\nThe demo stopped. ${error instanceof DemoError ? error.message : error.stack}`);
  process.exitCode = 1;
}

function sayClockIsWrong() {
  console.error('Its clock could not be set back. That happens by itself when you start it again.');
}

process.once('SIGINT', stop);
keyboard.once('SIGINT', stop);
keyboard.once('close', stop);
try {
  await runDemo();
} catch (error) {
  // Whoever still waits for something hears that it is over.
  const wasStopped = stopping.signal.aborted;
  stop();
  if (!wasStopped) showProblem(error);
}
keyboard.close();
await closePool();
if (isClockMoved) await returnToNormalSpeed().catch(sayClockIsWrong);
else console.log('\nNothing was changed.');
