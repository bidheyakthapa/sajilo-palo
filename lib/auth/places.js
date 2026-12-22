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

/** Everyone who calls patients. */
export const STATION_ROLES = ['doctor', ...DESK_ROLES];

/** The place where one staff role works. */
export function placeOf(role) {
  return PLACES.find((place) => place.role === role);
}

/**
 * The screen where this person belongs. It is the way back from a page they may not open.
 * Someone who still has to pick a desk goes to the page that asks for it.
 */
export function homePathOf({ role, stationId }) {
  if (role === 'patient') return '/patient';
  const place = placeOf(role);
  return place.hasDesks && !stationId ? '/staff' : place.path;
}
