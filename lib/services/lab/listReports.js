import { getPool } from '@/lib/db/pool';
import { findReportsToSend, findUnseenReports } from '@/lib/repositories/labOrders';
import { lastReportDay } from '@/lib/services/lab/reportDay';
import { todayInNepal } from '@/lib/time/clock';

/**
 * The reports that the lab still has to send: late ones first, then today's, then the rest.
 * `sent` holds those that the lab can still take back.
 */
export async function listReports() {
  const today = todayInNepal();
  const orders = await findReportsToSend(getPool());
  const sent = await findUnseenReports(getPool());
  return {
    today,
    lastDay: lastReportDay(today),
    reports: orders.map((order) => ({
      ...describeOrder(order),
      usualDays: order.usualDays,
      expectedOn: order.expectedOn,
      due: describeDue(order.expectedOn, today),
    })),
    sent: sent.map(describeOrder),
  };
}

function describeOrder({ id, code, patientName, testName, visitDate }) {
  return { orderId: id, code, patientName, testName, visitDate };
}

function describeDue(expectedOn, today) {
  if (expectedOn < today) return 'late';
  return expectedOn === today ? 'today' : 'later';
}
