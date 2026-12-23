/**
 * Who has gone home, for someone who must choose another doctor or another day. Without a
 * `doctorName` they can see anyone of the department, and nobody is here.
 */
export function sayDoctorHasGone({ doctorName, departmentName }) {
  return doctorName
    ? `${doctorName} has gone home`
    : `The ${departmentName} doctors have gone home`;
}
