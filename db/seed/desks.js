import { hashPin } from '@/db/seed/hashPin';
import { findByName, insertRow } from '@/db/seed/rows';
import { testPin } from '@/db/seed/testPin';

/** Staff who are not doctors. `desk` is where they already sit when the day starts. */
const STAFF = [
  { staffNo: '2001', name: 'Sunita Adhikari', role: 'reception' },
  { staffNo: '3001', name: 'Prakash Bhandari', role: 'payment', desk: 'Window 1' },
  { staffNo: '3002', name: 'Sarita Poudel', role: 'payment', desk: 'Window 2' },
  { staffNo: '3003', name: 'Nabin Khadka', role: 'payment' },
  { staffNo: '4001', name: 'Rekha Shakya', role: 'lab', desk: 'Lab 1' },
  { staffNo: '4002', name: 'Dipesh Limbu', role: 'lab' },
  { staffNo: '5001', name: 'Asmita Regmi', role: 'pharmacy', desk: 'Pharmacy 1' },
  { staffNo: '5002', name: 'Roshan Tharu', role: 'pharmacy' },
  { staffNo: '9001', name: 'Binita Pandey', role: 'admin' },
];

const DESKS = [
  { name: 'Window 1', department: 'Payment' },
  { name: 'Window 2', department: 'Payment' },
  { name: 'Window 3', department: 'Payment' },
  { name: 'Lab 1', department: 'Lab' },
  { name: 'Lab 2', department: 'Lab' },
  { name: 'Pharmacy 1', department: 'Pharmacy' },
  { name: 'Pharmacy 2', department: 'Pharmacy' },
];

/** Adds the other staff and the desks. A desk is open only if someone sits there. */
export async function seedDesks(db) {
  const staffIdByDesk = {};
  for (const { staffNo, name, role, desk } of STAFF) {
    const staff = await insertRow(db, 'staff', {
      staff_no: staffNo,
      name,
      role,
      pin_hash: await hashPin(testPin(staffNo)),
    });
    if (desk) staffIdByDesk[desk] = staff.id;
  }

  for (const { name, department } of DESKS) {
    const { id: departmentId } = await findByName(db, 'departments', department);
    await insertRow(db, 'stations', {
      name,
      department_id: departmentId,
      staff_id: staffIdByDesk[name],
      status: staffIdByDesk[name] ? 'open' : 'closed',
    });
  }
}
