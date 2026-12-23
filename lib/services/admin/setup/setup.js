import { ApiError } from '@/lib/api/ApiError';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { getPool } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import {
  findAllDepartmentIds,
  findDepartmentsByKind,
  saveClinicNumbers,
} from '@/lib/repositories/departments';
import { findSettings, saveSetting } from '@/lib/repositories/settings';
import { findTestDays, saveTestDays } from '@/lib/repositories/tests';
import { expectVersion, versionOf } from '@/lib/services/admin/version';
import { HOSPITAL_RULES } from '@/lib/validation/admin/setup';

/** The fees, limits, rules and lab days as they are now. */
export async function readSetup() {
  const setup = await findSetup(getPool());
  return { ...setup, version: versionOf(setup) };
}

/**
 * Saves the whole page. Every queue action reads the rules after it has locked its department.
 * So with all of them locked, no action can work with half of the old numbers.
 * Returns the new `version` for the open form.
 */
export async function saveSetup({ version, departments, rules, tests }) {
  return withTransaction(async (db) => {
    await lockDepartments(db, await findAllDepartmentIds(db));
    expectVersion(await findSetup(db), version);

    for (const department of departments) expectFound(await saveClinicNumbers(db, department));
    for (const { key } of HOSPITAL_RULES) await saveSetting(db, key, rules[key]);
    for (const labTest of tests) expectFound(await saveTestDays(db, labTest));
    return { version: versionOf(await findSetup(db)) };
  });
}

async function findSetup(db) {
  const clinics = await findDepartmentsByKind(db, 'clinic');
  const settings = await findSettings(db);
  return {
    departments: clinics.map(({ id, name, ticketFee, dailyLimit }) => ({
      id,
      name,
      ticketFee,
      dailyLimit,
    })),
    rules: Object.fromEntries(HOSPITAL_RULES.map(({ key }) => [key, Number(settings[key])])),
    tests: await findTestDays(db),
  };
}

function expectFound(isFound) {
  if (isFound) return;
  throw new ApiError(404, 'not_found', 'We could not find this. Load the page again.');
}
