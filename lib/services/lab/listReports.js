import { getPool } from '@/lib/db/pool';
import { findReportsToSend } from '@/lib/repositories/labOrders';
import { lastReportDay } from '@/lib/services/lab/reportDay';
import { todayInNepal } from '@/lib/time/clock';

/** The reports that the lab still has to send: late ones first, then today's, then the rest. */
export async function listReportsToSend() {
  const today = todayInNepal();
  const orders = await findReportsToSend(getPool());
  return {
    today,
    lastDay: lastReportDay(today),
    reports: orders.map((order) => ({
      orderId: order.id,
      code: order.code,
      patientName: order.patientName,
      testName: order.testName,
      usualDays: order.usualDays,
      visitDate: order.visitDate,
      expectedOn: order.expectedOn,
      due: describeDue(order.expectedOn, today),
    })),
  };
}

function describeDue(expectedOn, today) {
  if (expectedOn < today) return 'late';
  return expectedOn === today ? 'today' : 'later';
}
