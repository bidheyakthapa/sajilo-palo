const PLACES_WITHOUT_STATION = {
  payment: 'the payment windows',
  lab: 'the lab',
  pharmacy: 'the pharmacy',
};

/**
 * Where to send a patient, such as 'Window 2' or 'Room 2, Dr. Sharma'.
 * `place` comes from findPlaceOfStop. With no station yet, they go to the department.
 */
export function describePlace({ kind, departmentName, stationName, roomName }) {
  if (!stationName) return PLACES_WITHOUT_STATION[kind] ?? `the ${departmentName} waiting area`;
  return roomName ? `${roomName}, ${stationName}` : stationName;
}
