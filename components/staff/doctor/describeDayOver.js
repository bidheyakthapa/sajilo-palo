/**
 * What a doctor reads when their hours are over and their own line is empty. Whoever is still in
 * `line` waits with no doctor. Save never gives those to a doctor who may go home. When no other
 * doctor is here either, their phones offer another day.
 */
export function describeDayOver({ line, waitingForReport, hasOtherDoctor }) {
  const comingBack = waitingForReport.filter((each) => each.comesBackToday);
  const reportNote = describeReports(comingBack, hasOtherDoctor);
  if (line.length === 0) {
    const title = 'Your hours are over, and your line is empty.';
    return { title, advice: 'You can go home.', reportNote };
  }
  const who = line.length === 1 ? '1 person waits' : `${line.length} people wait`;
  const title = `Your hours are over. ${who} with no doctor.`;
  const asked = 'No other doctor is here, so they are asked to come on another day. ';
  const advice = `${hasOtherDoctor ? '' : asked}You can go home, or call them.`;
  return { title, advice, reportNote };
}

/**
 * Whose report comes today. Staying does not help them: with an empty line after the hours, the
 * doctor counts as gone, so they are asked to choose.
 */
function describeReports(patients, hasOtherDoctor) {
  if (patients.length === 0) return null;
  const [{ code }] = patients;
  const choice = hasOtherDoctor ? 'see another doctor or come another day' : 'come another day';
  return patients.length === 1
    ? `When the report of ${code} comes, they ${choice}.`
    : `When their reports come, ${patients.length} patients ${choice}.`;
}
