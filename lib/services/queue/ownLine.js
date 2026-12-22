/**
 * Everyone a station may call from its own line, in the order they joined. `line` comes from
 * readDepartmentLine. People with no station are in everyone's line. Otherwise, those who come
 * after them and get a station at once would always go first.
 */
export function findOwnLine({ stations, withoutStation }, stationId) {
  const { waiting } = stations.find(({ id }) => id === stationId);
  return inJoiningOrder([...waiting, ...withoutStation]);
}

/** The queue rules let whoever joined first win when two sort times are equal. */
export function inJoiningOrder(patients) {
  return patients.toSorted((a, b) => a.id - b.id);
}
