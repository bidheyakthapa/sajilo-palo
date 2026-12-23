import { isRealVisit } from '@/lib/algorithms/predict';
import {
  DAYS_TO_LEARN_FROM,
  FEWEST_DAYS_FOR_WALK_INS,
  FEWEST_PAST_CASES,
  LONGEST_REAL_LAB,
  LONGEST_REAL_PAYMENT,
  LONGEST_REAL_WALK,
  STARTING_FACTS,
} from '@/lib/algorithms/rules';
import {
  countLabReturns,
  countMissedCalls,
  countPriorityWalkIns,
  countWalkInsByHour,
  findDoctorVisits,
  findLabMinutes,
  findMinutesAfterAppointment,
  findPaymentMinutes,
  findWalkingMinutes,
} from '@/lib/repositories/pastFacts';
import { dateInNepal } from '@/lib/time/clock';
import { addDays } from '@/lib/time/dates';

/**
 * What usually happens in a department, in the shape of PastFacts in lib/algorithms/types.js.
 * It comes from the last 4 weeks before today. A fact with fewer than 20 real cases is replaced
 * by its starting value, so no list is ever empty where that is not allowed.
 */
export async function readPastFacts(db, departmentId, time) {
  const today = dateInNepal(time);
  const dates = { fromDate: addDays(today, -DAYS_TO_LEARN_FROM), today };
  const visits = await findDoctorVisits(db, dates, departmentId);
  const walks = await findWalkingMinutes(db, dates);
  const payments = await findPaymentMinutes(db, dates);
  const labVisits = await findLabMinutes(db, dates);

  return {
    // Too few of these are replaced inside the algorithm, by its own made-up ratios.
    visitRatios: visits
      .filter(({ minutes }) => isRealVisit(minutes))
      .map(({ minutes, predictedMinutes }) => minutes / predictedMinutes),
    walkingMinutes: chooseList('walkingMinutes', leaveOutLongest(walks, LONGEST_REAL_WALK)),
    paymentMinutes: chooseList('paymentMinutes', leaveOutLongest(payments, LONGEST_REAL_PAYMENT)),
    labMinutes: chooseList('labMinutes', leaveOutLongest(labVisits, LONGEST_REAL_LAB)),
    minutesAfterAppointment: chooseList(
      'minutesAfterAppointment',
      await findMinutesAfterAppointment(db, dates),
    ),
    missedCallShare: chooseShare('missedCallShare', await countMissedCalls(db, dates)),
    labShare: chooseShare('labShare', await countLabReturns(db, dates, departmentId)),
    priorityShare: chooseShare('priorityShare', await countPriorityWalkIns(db, dates, departmentId)),
    walkIns: describeWalkIns(await countWalkInsByHour(db, dates, departmentId), today),
  };
}

function leaveOutLongest(pastMinutes, longest) {
  return pastMinutes.filter((minutes) => minutes <= longest);
}

function chooseList(name, pastMinutes) {
  return pastMinutes.length < FEWEST_PAST_CASES ? STARTING_FACTS[name] : pastMinutes;
}

function chooseShare(name, { all, some }) {
  return all < FEWEST_PAST_CASES ? STARTING_FACTS[name] : some / all;
}

/** The usual walk-ins of each hour of today. In the first days nobody knows, so there are none. */
function describeWalkIns({ hours, dayCount }, today) {
  if (dayCount < FEWEST_DAYS_FOR_WALK_INS) return [];
  return hours.map(({ hour, count }) => {
    const startsAt = new Date(`${today}T${String(hour).padStart(2, '0')}:00:00+05:45`).getTime();
    return { startsAt, endsAt: startsAt + 60 * 60 * 1000, perHour: count / dayCount };
  });
}
