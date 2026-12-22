/** Every test PIN is the staff number and then 00. Staff number 1002 uses PIN 100200. */
export function testPin(staffNo) {
  return `${staffNo}00`;
}
