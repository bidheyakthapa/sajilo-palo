import { addDays, weekdayOf } from '@/db/seed/dates';
import { findByName, insertRow } from '@/db/seed/rows';
import { testPin } from '@/db/seed/testPin';
import { hashPin } from '@/lib/auth/pin';

const [SUN, MON, TUE, WED, THU, FRI] = [0, 1, 2, 3, 4, 5];
const SUNDAY_TO_FRIDAY = [SUN, MON, TUE, WED, THU, FRI];

const TEA = { label: 'Tea', starts_at: '11:30', minutes: 15 };
const LUNCH = { label: 'Lunch', starts_at: '13:00', minutes: 30 };

/**
 * `alwaysToday` doctors also work on the day the data is made, whatever day that is.
 * Without it, trying the system on a Wednesday would leave Dr. Sharma at home, and patients of the
 * busy day would wait for the closed Eye and Skin departments.
 */
const DOCTORS = [
  {
    staffNo: '1001', name: 'Dr. Karki', department: 'Medicine', room: 'Room 1',
    days: SUNDAY_TO_FRIDAY, hours: ['10:00', '17:00'], breaks: [LUNCH],
    takesBookings: true, alwaysToday: true,
  },
  {
    staffNo: '1002', name: 'Dr. Sharma', department: 'Medicine', room: 'Room 2',
    days: [SUN, TUE, THU], hours: ['10:00', '14:00'], breaks: [TEA, LUNCH],
    alwaysToday: true,
  },
  {
    staffNo: '1003', name: 'Dr. Thapa', department: 'Medicine', room: 'Room 3',
    days: [SUN, MON, TUE, WED, THU], hours: ['10:00', '16:00'], breaks: [LUNCH],
    alwaysToday: true,
  },
  {
    staffNo: '1004', name: 'Dr. Rana', department: 'Medicine', room: 'Room 9',
    days: [MON, WED, FRI], hours: ['10:00', '16:00'], breaks: [LUNCH],
    isOnLeave: true,
  },
  {
    staffNo: '1005', name: 'Dr. Gurung', department: 'Children', room: 'Room 4',
    days: SUNDAY_TO_FRIDAY, hours: ['10:00', '16:00'], breaks: [LUNCH],
    takesBookings: true, alwaysToday: true,
  },
  {
    staffNo: '1006', name: 'Dr. Joshi', department: 'Dental', room: 'Room 5',
    days: SUNDAY_TO_FRIDAY, hours: ['10:00', '16:00'], breaks: [LUNCH],
    takesBookings: true, alwaysToday: true,
  },
  {
    staffNo: '1007', name: 'Dr. Pradhan', department: 'Dental', room: 'Room 8',
    days: [MON, TUE, FRI], hours: ['10:00', '14:00'], breaks: [TEA],
  },
  {
    staffNo: '1008', name: 'Dr. Lama', department: 'Eye', room: 'Room 7',
    days: [TUE, THU], hours: ['10:00', '14:00'], breaks: [TEA],
    takesBookings: true, alwaysToday: true,
  },
  {
    staffNo: '1009', name: 'Dr. Shah', department: 'Skin', room: 'Room 6',
    days: [SUN, TUE, FRI], hours: ['10:00', '14:00'], breaks: [TEA],
    takesBookings: true, alwaysToday: true,
  },
];

/** Adds each doctor with their station, working days, breaks and leave. */
export async function seedDoctors(db, today) {
  for (const doctor of DOCTORS) {
    const station = await addDoctorStation(db, doctor);
    await addWorkingDays(db, doctor, station, today);

    for (const plannedBreak of doctor.breaks) {
      await insertRow(db, 'breaks', { station_id: station.id, ...plannedBreak });
    }
    if (doctor.isOnLeave) {
      await insertRow(db, 'leaves', {
        station_id: station.id,
        from_date: addDays(today, -2),
        to_date: addDays(today, 4),
      });
    }
  }
}

async function addDoctorStation(db, { staffNo, name, department }) {
  const { id: departmentId } = await findByName(db, 'departments', department);
  const staff = await insertRow(db, 'staff', {
    staff_no: staffNo,
    name,
    role: 'doctor',
    pin_hash: await hashPin(testPin(staffNo)),
    department_id: departmentId,
  });
  return insertRow(db, 'stations', {
    name,
    department_id: departmentId,
    staff_id: staff.id,
    status: 'open',
  });
}

async function addWorkingDays(db, doctor, station, today) {
  const room = await findByName(db, 'rooms', doctor.room);
  const weekdays = new Set(doctor.days);
  if (doctor.alwaysToday) weekdays.add(weekdayOf(today));

  for (const weekday of weekdays) {
    await insertRow(db, 'schedules', {
      station_id: station.id,
      weekday,
      starts_at: doctor.hours[0],
      ends_at: doctor.hours[1],
      room_id: room.id,
    });
    if (doctor.takesBookings) {
      await insertRow(db, 'booking_duty', {
        department_id: station.department_id,
        weekday,
        station_id: station.id,
      });
    }
  }
}
