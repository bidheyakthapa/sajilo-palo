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
  if ((await lockRooms(db, roomIds)) !== roomIds.length) {
    throw new ApiError(400, 'no_such_room', 'Choose a room for each day.');
  }

  const roomUse = await findRoomUse(db, roomIds, stationId);
  const problems = days.flatMap((day, index) => {
    const clash = roomUse.find((other) => isSameTime(day, other));
    return clash ? [{ field: `days.${index}.roomId`, message: describeClash(clash) }] : [];
  });
  if (problems.length === 0) return;

  const fields = Object.fromEntries(problems.map(({ field, message }) => [field, message]));
  throw new ApiError(409, 'room_taken', problems[0].message, fields);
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
