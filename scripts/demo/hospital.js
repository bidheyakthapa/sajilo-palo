
/*
 * The people whom the demo plays, and the buttons they press. They use the same routes as the
 * screens, so the demo cannot do anything that a real person could not do.
 */

/** `at` is how many minutes after the start they come. `minutes` is their time with the doctor. */
const WALK_INS = [
  { at: 0, name: 'Ramita Bhatta', age: 31, sex: 'female', minutes: 12, tests: ['Blood count'] },
  { at: 0, name: 'Dilip Rawal', age: 52, sex: 'male', minutes: 9, medicines: ['Omeprazole 20 mg'] },
  { at: 0, name: 'Asha Thakuri', age: 27, sex: 'female', minutes: 14 },
  { at: 0, name: 'Binod Kafle', age: 44, sex: 'male', minutes: 8, tests: ['Urine'] },
  { at: 0, name: 'Laxman Gharti', age: 63, sex: 'male', minutes: 10 },
  { at: 0, name: 'Puja Shahi', age: 19, sex: 'female', minutes: 8, medicines: ['ORS'] },
  { at: 6, name: 'Kamala Ojha', age: 72, sex: 'female', hasCard: true, minutes: 10, medicines: ['ORS'] },
  { at: 10, name: 'Prem Saud', age: 38, sex: 'male', neverComes: true },
  { at: 16, name: 'Sunil Bohora', age: 23, sex: 'male', minutes: 7 },
  { at: 22, name: 'Mina Pariyar', age: 49, sex: 'female', minutes: 11, tests: ['Blood sugar'] },
  { at: 30, name: 'Tek Budha', age: 58, sex: 'male', minutes: 9, medicines: ['Paracetamol 500 mg'] },
  { at: 38, name: 'Rupa Joshi', age: 35, sex: 'female', minutes: 13 },
  { at: 47, name: 'Nabin Dhami', age: 29, sex: 'male', minutes: 8, medicines: ['Cetirizine 10 mg'] },
  { at: 58, name: 'Sabita Rokka', age: 41, sex: 'female', minutes: 10, tests: ['Urine'] },
];

/** Booked in the made-up data for 10:45 with Dr. Karki. */
const BOOKED = { at: 38, name: 'Bikash Lama', minutes: 10, medicines: ['Paracetamol 500 mg'] };

const PEOPLE = [...WALK_INS, BOOKED];
const REPORT_MINUTES = 10;

/** Everyone comes to work, and reception gives a number to those who are waiting at the door. */
export async function openHospital(demo) {
  const staff = {
    reception: await demo.signIn('2001', 'Reception'),
    clerks: [await demo.signIn('3001', 'Window 1'), await demo.signIn('3002', 'Window 2')],
    lab: await demo.signIn('4001', 'Lab 1'),
    pharmacist: await demo.signIn('5001', 'Pharmacy 1'),
    doctors: [await demo.signIn('1001', 'Dr. Karki'), await demo.signIn('1003', 'Dr. Thapa')],
  };
  const isAtTheDoor = ({ at }) => at === 0;
  for (const person of WALK_INS.filter(isAtTheDoor)) await giveNumber(demo, staff.reception, person);
  return staff;
}

/** Everyone does their work until the demo stops them. */
export async function playMorning(demo, { reception, clerks, lab, pharmacist, doctors }) {
  const counter = '/api/station/counter';
  await Promise.all([
    letOthersIn(demo, reception),
    ...clerks.map((clerk) => work(demo, clerk, counter, takePayment)),
    work(demo, lab, counter, takeSample),
    sendReports(demo, lab),
    work(demo, pharmacist, counter, giveMedicine),
    ...doctors.map((doctor) => work(demo, doctor, '/api/station/doctor', seePatient)),
  ]);
}

async function letOthersIn(demo, reception) {
  let minute = 0;
  for (const person of PEOPLE.filter(({ at }) => at > 0).sort((a, b) => a.at - b.at)) {
    await demo.wait(person.at - minute);
    minute = person.at;
    await giveNumber(demo, reception, person);
  }
}

async function giveNumber(demo, reception, person) {
  await demo.attempt(`Reception could not give ${person.name} a number`, async () => {
    const number = person === BOOKED
      ? await checkInBooked(reception, person)
      : await addNewPatient(reception, person);
    demo.say(`${person.name} gets number ${number.code}`);
  });
}

async function addNewPatient(reception, { name, age, sex, hasCard = false }) {
  const departmentId = await findMedicineId(reception);
  const patient = { name, age, sex, phone: '', departmentId, hasCard };
  return reception.send('/api/reception/patients', patient);
}

async function checkInBooked(reception, { name }) {
  const { visits } = await reception.read(`/api/reception/visits?search=${encodeURIComponent(name)}`);
  const visit = { patientId: visits[0].patientId, departmentId: await findMedicineId(reception) };
  return reception.send('/api/reception/check-in', { ...visit, hasCard: false });
}

async function findMedicineId(reception) {
  return (await reception.read('/api/clinics')).find(({ name }) => name === 'Medicine').id;
}

/** One person at a station: call the next patient, help them, and again. */
async function work(demo, person, screenPath, helpPatient) {
  while (true) {
    await demo.attempt(`${person.name} could not go on`, async () => {
      const screen = await person.read(screenPath);
      if (screen.current) await helpPatient(demo, person, screen);
      else await person.send('/api/station/call-next');
    });
    await demo.wait(0.5);
  }
}

async function takePayment(demo, clerk, { current }) {
  await demo.wait(2);
  const { goTo } = await clerk.send('/api/payment', { stopId: current.stopId, status: 'paid' });
  demo.say(`${describe(current)} has paid at ${clerk.name}. Next: ${goTo}`);
}

async function takeSample(demo, lab, { current }) {
  await demo.wait(3);
  const tests = current.work.tests.map(({ orderId, usualDay }) => ({ orderId, expectedOn: usualDay }));
  await lab.send('/api/lab/sample', { stopId: current.stopId, tests });
  demo.say(`${describe(current)} has given a sample at ${lab.name}`);
}

/** The lab sends reports while it takes other samples. Everything that waits now is ready soon. */
async function sendReports(demo, lab) {
  while (true) {
    await demo.attempt('The lab could not send a report', async () => {
      const { reports } = await lab.read('/api/lab/reports');
      await demo.wait(REPORT_MINUTES);
      for (const report of reports) {
        await lab.sendForm('/api/lab/reports', { orderId: report.orderId, result: 'Normal' });
        demo.say(`The ${report.testName.toLowerCase()} report of ${describe(report)} is ready`);
      }
    });
    await demo.wait(1);
  }
}

async function giveMedicine(demo, pharmacist, { current }) {
  await demo.wait(2);
  const medicines = current.work.medicines.map(({ id }) => ({ id, isTicked: true }));
  await pharmacist.send('/api/pharmacy', { stopId: current.stopId, medicines });
  demo.say(`${describe(current)} has the medicine and goes home`);
}

async function seePatient(demo, doctor, screen) {
  const { stopId, code, name, hasStarted, reports } = screen.current;
  const patient = describe({ code, patientName: name });
  // Whoever is not in the list is the patient that you play. You need time to look at the phone.
  const person = PEOPLE.find((each) => each.name === name) ?? { minutes: 10, walkingMinutes: 5 };
  if (person.neverComes) {
    demo.say(`${doctor.name} calls ${patient}, but nobody comes`);
    await demo.wait(3);
    await doctor.send('/api/station/did-not-come', { stopId });
    return;
  }
  if (!hasStarted) {
    demo.say(`${doctor.name} calls ${patient}`);
    await demo.wait(person.walkingMinutes ?? 1);
    await doctor.send('/api/station/start', { stopId });
  }
  const isBack = reports.length > 0;
  await demo.wait(isBack ? 5 : person.minutes);
  const { goTo } = await doctor.send('/api/consult/save', makeVisit(screen, person, isBack));
  demo.say(`${doctor.name} has seen ${patient}. Next: ${goTo}`);
}

/** The number for the wall, and the name for whoever tells the story. */
function describe({ code, patientName }) {
  return `${code} (${patientName})`;
}

function makeVisit({ current, tests, medicines }, person, isBack) {
  const testNames = isBack ? [] : (person.tests ?? []);
  const medicineNames = isBack ? ['Paracetamol 500 mg'] : (person.medicines ?? []);
  return {
    stopId: current.stopId,
    patientSummary: isBack ? 'Your report is normal. Rest and drink water.' : 'Rest and drink water.',
    privateNotes: '',
    testIds: tests.filter(({ name }) => testNames.includes(name)).map(({ id }) => id),
    medicines: medicines
      .filter(({ name }) => medicineNames.includes(name))
      .map(({ id }) => ({ medicineId: id, morning: true, day: false, night: true, days: 5 })),
    comeBack: 'none',
    followUpAt: null,
    sendToId: null,
  };
}
