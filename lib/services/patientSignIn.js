import { ApiError } from '@/lib/api/ApiError';
import { CODE_MINUTES, findCodeProblem, makeCode } from '@/lib/auth/codeRules';
import { sendCode } from '@/lib/auth/sendCode';
import { startSession } from '@/lib/auth/session';
import { getPool } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import { findAccountId, insertAccount } from '@/lib/repositories/accounts';
import {
  countWrongCode,
  deleteLoginCode,
  lockLoginCode,
  saveLoginCode,
} from '@/lib/repositories/loginCodes';
import { insertAccountHolder } from '@/lib/repositories/patients';
import { openHospital } from '@/lib/services/openHospital';
import { endOldSession } from '@/lib/services/signOut';
import { birthYearOf } from '@/lib/time/age';
import { now } from '@/lib/time/clock';

const MINUTE = 60 * 1000;

const MESSAGES = {
  wrong_code: 'That code is not right. Check it and try again.',
  code_too_old: 'This code is too old. Get a new one.',
  too_many_tries: 'Too many tries. Get a new code.',
};

/** Makes a code for a phone number and delivers it. */
export async function askForCode({ phone }) {
  const code = makeCode();
  const expiresAt = new Date(now().getTime() + CODE_MINUTES * MINUTE);
  await saveLoginCode(getPool(), { phone, code, expiresAt });
  return { phone, ...(await sendCode(phone, code)) };
}

/** Signs a patient in and returns their cookie. A new phone number gets no cookie yet. */
export function signInPatient({ phone, code }, request) {
  return withRightCode(phone, code, async (db) => {
    const accountId = await findAccountId(db, phone);
    if (!accountId) return { isNewPhone: true };

    await deleteLoginCode(db, phone);
    await endOldSession(db, request);
    return { isNewPhone: false, cookie: await startSession(db, { accountId }) };
  });
}

/** Makes the account for a new phone number, together with its first patient. */
export function addNewPatient({ phone, code, name, age, sex }, request) {
  return withRightCode(phone, code, async (db) => {
    if (await findAccountId(db, phone)) {
      throw new ApiError(409, 'phone_in_use', 'This phone number has an account. Please sign in.');
    }
    const accountId = await insertAccount(db, phone);
    await insertAccountHolder(db, { accountId, name, birthYear: birthYearOf(age), sex });

    await deleteLoginCode(db, phone);
    await endOldSession(db, request);
    return { cookie: await startSession(db, { accountId }) };
  });
}

/**
 * Runs `work` only if the code is right. The error is thrown after the transaction,
 * because an error inside it would also undo the counting of the wrong try.
 */
async function withRightCode(phone, code, work) {
  await openHospital();
  const { problem, result } = await withTransaction(async (db) => {
    const problem = findCodeProblem(await lockLoginCode(db, phone), code, now());
    if (!problem) return { result: await work(db) };

    await countWrongCode(db, phone);
    return { problem };
  });
  if (problem) throw new ApiError(400, problem, MESSAGES[problem], { code: MESSAGES[problem] });
  return result;
}
