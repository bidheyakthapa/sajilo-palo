import { insertRow } from '@/db/seed/rows';
import { STARTING_RULES } from '@/lib/algorithms/rules';

const CLINICS = [
  { name: 'Medicine', code: 'M', ticket_fee: 500, daily_limit: 24, location: 'First floor, left side' },
  { name: 'Children', code: 'C', ticket_fee: 400, daily_limit: 16, location: 'First floor, right side' },
  { name: 'Dental', code: 'D', ticket_fee: 500, daily_limit: 16, location: 'Second floor, left side' },
  { name: 'Eye', code: 'E', ticket_fee: 400, daily_limit: 12, location: 'Second floor, right side' },
  { name: 'Skin', code: 'S', ticket_fee: 500, daily_limit: 12, location: 'Second floor, at the end' },
];

const DESKS = [
  { name: 'Payment', kind: 'payment', location: 'Ground floor, next to the main door' },
  { name: 'Lab', kind: 'lab', location: 'Ground floor, next to the stairs' },
  { name: 'Pharmacy', kind: 'pharmacy', location: 'Ground floor, opposite the main door' },
];

const ROOM_COUNT = 9;

const TESTS = [
  { name: 'Blood count', usual_days: 0 },
  { name: 'Blood sugar', usual_days: 0 },
  { name: 'Urine', usual_days: 0 },
  { name: 'Skin test', usual_days: 0 },
  { name: 'Blood culture', usual_days: 5 },
];

const MEDICINES = [
  { name: 'Paracetamol 500 mg', unit: 'tablet', how_to_take: 'after food' },
  { name: 'Cetirizine 10 mg', unit: 'tablet' },
  { name: 'Omeprazole 20 mg', unit: 'tablet', how_to_take: 'before food' },
  { name: 'ORS', unit: 'packet', how_to_take: 'in 1 litre of clean water' },
  { name: 'Ibuprofen 400 mg', unit: 'tablet', how_to_take: 'after food' },
  { name: 'Mouthwash', unit: 'bottle', how_to_take: 'without swallowing' },
];

const SETTINGS = {
  head_start_minutes: STARTING_RULES.headStartMinutes,
  late_after_minutes: STARTING_RULES.lateAfterMinutes,
  pause_minutes: '5',
  free_follow_up_days: '7',
  wait_for_called_minutes: STARTING_RULES.minutesToCome,
  places_back_after_miss: STARTING_RULES.placesBackAfterMiss,
  predictor: 'average',
};

/** Adds the departments, rooms, tests, medicines and rules. */
export async function seedHospital(db, today) {
  for (const clinic of CLINICS) {
    await insertRow(db, 'departments', {
      ...clinic,
      kind: 'clinic',
      slot_minutes: 15,
      closes_at: '17:00',
    });
  }
  for (const desk of DESKS) {
    await insertRow(db, 'departments', { ...desk, closes_at: '17:00' });
  }
  for (let number = 1; number <= ROOM_COUNT; number += 1) {
    await insertRow(db, 'rooms', { name: `Room ${number}` });
  }
  for (const test of TESTS) await insertRow(db, 'tests', test);
  for (const medicine of MEDICINES) await insertRow(db, 'medicines', medicine);
  for (const [key, value] of Object.entries(SETTINGS)) {
    await insertRow(db, 'settings', { key, value });
  }
  // The seed leaves everything as it is after the morning clean-up, so it must not run again today.
  await insertRow(db, 'settings', { key: 'last_opened_on', value: today });
}
