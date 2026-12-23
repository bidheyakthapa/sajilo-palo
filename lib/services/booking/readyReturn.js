import { ApiError } from '@/lib/api/ApiError';
import { getPool } from '@/lib/db/pool';
import { findPatient } from '@/lib/repositories/patients';
import { findReportProgress } from '@/lib/repositories/reportProgress';
import { findWaitingTicketIds } from '@/lib/repositories/returnVisits';

/**
 * The ready report that a patient can come back for in a clinic without paying, as
 * { ticketId, doctorName }, or null. One that has a time already is not in question.
 */
export async function findReadyReturn(db, { patientId, departmentId }) {
  for (const ticketId of await findWaitingTicketIds(db, patientId)) {
    const report = await findReportProgress(db, ticketId);
    const isReady = report?.missingCount === 0 && report.departmentId === departmentId;
    if (isReady) return { ticketId, doctorName: report.doctorName };
  }
  return null;
}

/** The same for the page that asks "Pick a time instead?", with the name of the patient. */
export async function readReadyReturn({ role, accountId }, { patientId, departmentId }) {
  const patient = await findPatient(getPool(), patientId);
  if (!patient || (role === 'patient' && patient.accountId !== accountId)) {
    throw new ApiError(404, 'not_found', 'We could not find this person.');
  }
  const report = await findReadyReturn(getPool(), { patientId, departmentId });
  if (!report) throw new ApiError(404, 'not_found', 'This report has a time already.');
  return { ...report, name: patient.name };
}
