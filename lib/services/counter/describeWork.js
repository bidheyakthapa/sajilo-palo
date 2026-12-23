import { findDuePayments } from '@/lib/repositories/payments';
import { findTestsToSample } from '@/lib/repositories/labOrders';
import { findMedicinesToGive } from '@/lib/repositories/prescriptions';
import { describePayments } from '@/lib/services/counter/describePayments';
import { lastReportDay } from '@/lib/services/lab/reportDay';
import { describeAmount, describeWhen } from '@/lib/services/pharmacy/describeMedicine';
import { addDays } from '@/lib/time/dates';
import { ageOf } from '@/lib/time/age';
import { todayInNepal } from '@/lib/time/clock';

/**
 * What each kind of desk must know about its patients. Each function receives the database and
 * a list of ticket ids, and returns a Map from ticket id to `work`. The screen shows
 * `work.short` in the list of who is next, and `work.then` under the name. A desk gets only
 * what it needs: the pharmacy never hears of the tests, and the lab only whether there is
 * medicine to fetch and if it is paid, because that decides where the patient goes next.
 */
export const FIND_WORK = {
  payment: async (db, ticketIds) =>
    describeEach(ticketIds, await findDuePayments(db, ticketIds), describePayments),
  lab: async (db, ticketIds) => {
    const medicines = await findMedicinesToGive(db, ticketIds);
    return describeEach(ticketIds, await findTestsToSample(db, ticketIds), (orders) => ({
      ...describeTests(orders),
      medicines: medicines
        .filter(({ ticketId }) => ticketId === orders[0]?.ticketId)
        .map(({ isPaid }) => ({ isPaid })),
    }));
  },
  pharmacy: async (db, ticketIds) => {
    const medicines = await findMedicinesToGive(db, ticketIds);
    return describeEach(ticketIds, medicines.filter(({ isPaid }) => isPaid), describeMedicines);
  },
};

function describeEach(ticketIds, rows, describe) {
  return new Map(
    ticketIds.map((id) => [id, describe(rows.filter(({ ticketId }) => ticketId === id))]),
  );
}

function describeTests(orders) {
  const today = todayInNepal();
  return {
    short: orders.map(({ testName }) => testName).join(', '),
    then: `From ${orders[0]?.doctorName ?? 'the doctor'}, paid`,
    age: orders[0] && ageOf(orders[0].birthYear),
    doctorName: orders[0]?.doctorName,
    today,
    lastDay: lastReportDay(today),
    tests: orders.map(({ id, testName, usualDays }) => ({
      orderId: id,
      name: testName,
      usualDays,
      usualDay: addDays(today, usualDays),
    })),
  };
}

function describeMedicines(medicines) {
  const count = medicines.length;
  return {
    short: count === 1 ? '1 medicine' : `${count} medicines`,
    then: `From ${medicines[0]?.departmentName ?? 'the doctor'}, paid`,
    age: medicines[0] && ageOf(medicines[0].birthYear),
    medicines: medicines.map((medicine) => ({
      id: medicine.id,
      name: medicine.name,
      amount: describeAmount(medicine),
      when: describeWhen(medicine),
    })),
  };
}
