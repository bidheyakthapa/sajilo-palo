/** Where each staff role works. Payment, lab and pharmacy staff also pick a desk. */
export const PLACES = [
  { role: 'reception', label: 'Reception', path: '/staff/reception' },
  { role: 'doctor', label: 'Doctor', path: '/staff/doctor' },
  { role: 'payment', label: 'Payment window', path: '/staff/counter', hasDesks: true },
  { role: 'lab', label: 'Lab', path: '/staff/counter', hasDesks: true },
  { role: 'pharmacy', label: 'Pharmacy', path: '/staff/counter', hasDesks: true },
  { role: 'admin', label: 'Admin', path: '/staff/admin' },
];

export const STAFF_ROLES = PLACES.map((place) => place.role);
export const DESK_ROLES = PLACES.filter((place) => place.hasDesks).map((place) => place.role);

/** The place where one staff role works. */
export function placeOf(role) {
  return PLACES.find((place) => place.role === role);
}

/** The first screen for a role. It is the way back from a page they may not open. */
export function homePathOf(role) {
  return role === 'patient' ? '/patient' : placeOf(role).path;
}
