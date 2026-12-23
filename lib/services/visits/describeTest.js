/** One test as the phone shows it. `test` comes from findReports. */
export function describeTest({ id, testName, status, expectedOn, result, hasFile }) {
  return { id, name: testName, isReady: status === 'reported', expectedOn, result, hasFile };
}
