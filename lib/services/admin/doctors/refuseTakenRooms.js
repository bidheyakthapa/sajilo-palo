import { ApiError } from '@/lib/api/ApiError';
import { findRoomUse, lockRooms } from '@/lib/repositories/rooms';
import { formatHours } from '@/lib/time/formatHours';
import { WEEKDAYS } from '@/lib/time/weekdays';

/**
 * Two doctors can never have one room at the same time. The rooms are locked first, because
 * doctors of two departments can be saved at the same moment. `stationId` is the doctor being
 * saved, or null for a new one.
 */
export async function refuseTakenRooms(db, stationId, days) {
  const roomIds = [...new Set(days.map(({ roomId }) => roomId))];
  const realRoomIds = await lockRooms(db, roomIds);
  refuse(days, 'no_such_room', ({ roomId }) =>
    realRoomIds.includes(roomId) ? null : 'We could not find this room. Choose another.',
  );

  const roomUse = await findRoomUse(db, roomIds, stationId);
  refuse(days, 'room_taken', (day) => {
    const clash = roomUse.find((other) => isSameTime(day, other));
    return clash ? describeClash(clash) : null;
  });
}

/** Stops the save if `findProblem` has a message for any day, and shows it beside that room. */
function refuse(days, code, findProblem) {
  const problems = days.flatMap((day, index) => {
    const message = findProblem(day);
    return message ? [[`days.${index}.roomId`, message]] : [];
  });
  if (problems.length === 0) return;
  throw new ApiError(409, code, problems[0][1], Object.fromEntries(problems));
}

function isSameTime(day, other) {
  return (
    day.weekday === other.weekday &&
    day.roomId === other.roomId &&
    day.startsAt < other.endsAt &&
    other.startsAt < day.endsAt
  );
}

/** 'Dr. Sharma has Room 2 on Sunday, 10:00 to 2:00.' */
function describeClash({ doctorName, roomName, weekday, startsAt, endsAt }) {
  const hours = formatHours({ startsAt, endsAt });
  return `${doctorName} has ${roomName} on ${WEEKDAYS[weekday]}, ${hours}.`;
}
