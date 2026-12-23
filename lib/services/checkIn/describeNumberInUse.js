import { firstName } from '@/lib/firstName';

/** Why nobody gets a second number in a clinic. Check-in and booking say it the same way. */
export function describeNumberInUse(patient, clinic, code) {
  return `${firstName(patient.name)} already has number ${code} in ${clinic.name}.`;
}
