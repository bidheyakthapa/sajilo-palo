/**
 * What a doctor reads when their hours are over and their own line is empty. Whoever is still in
 * `line` waits with no doctor. Save never gives those to a doctor who may go home.
 */
export function describeDayOver({ line, waitingForReport }) {
  const reportNote = describeReports(waitingForReport.filter((each) => each.comesBackToday));
  if (line.length === 0) {
    const title = 'Your hours are over, and your line is empty.';
    return { title, advice: 'You can go home.', reportNote };
  }
  const who = line.length === 1 ? '1 person waits' : `${line.length} people wait`;
  const title = `Your hours are over. ${who} with no doctor.`;
  return { title, advice: 'You can go home, or call them.', reportNote };
}

/** These patients come back to this doctor, but only while the doctor is here. */
function describeReports(patients) {
  if (patients.length === 0) return null;
  const [{ code }] = patients;
  return patients.length === 1
    ? `If you go home, ${code} chooses another doctor or day when the report comes.`
    : `If you go home, ${patients.length} patients choose another doctor or day when their reports come.`;
}
