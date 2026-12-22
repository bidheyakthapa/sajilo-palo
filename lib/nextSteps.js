/**
 * Works out where a patient goes after the doctor. The doctor does not choose it.
 * The page shows the answer while the doctor taps, and the server acts on the same answer.
 *
 * `tests` are the chosen tests with their usualDays. `sendTo` is another department, as
 * { name, needsFee }, or null. `steps` are the places in order. `payFor` says what to pay first.
 */
export function planNextSteps({ tests, hasMedicine, sendTo }) {
  if (sendTo) {
    return sendTo.needsFee
      ? { steps: ['payment', 'clinic'], payFor: ['ticket'] }
      : { steps: ['clinic'], payFor: [] };
  }
  if (tests.length > 0) return planTests(tests, hasMedicine);
  if (hasMedicine) return { steps: ['payment', 'pharmacy', 'home'], payFor: ['pharmacy'] };
  return { steps: ['home'], payFor: [] };
}

function planTests(tests, hasMedicine) {
  // The doctor sees the report today, and may still change the medicine then.
  if (!tests.some(takesDays)) return { steps: ['payment', 'lab', 'doctor'], payFor: ['lab'] };

  // Nobody should wait days for their medicine, so they get it before going home.
  return hasMedicine
    ? { steps: ['payment', 'lab', 'pharmacy', 'home'], payFor: ['lab', 'pharmacy'] }
    : { steps: ['payment', 'lab', 'home'], payFor: ['lab'] };
}

/** The same in words for the doctor, such as 'pay, then lab, then back to you'. */
export function describeNextSteps(choices) {
  const { steps } = planNextSteps(choices);
  const words = {
    payment: 'pay',
    lab: 'lab',
    pharmacy: 'pharmacy',
    doctor: 'back to you',
    clinic: choices.sendTo?.name,
    home: 'home',
  };
  const places = steps.length > 1 ? steps.filter((step) => step !== 'home') : steps;
  const route = places.map((step) => words[step]).join(', then ');

  const slowTest = choices.sendTo ? undefined : choices.tests.find(takesDays);
  if (!slowTest) return route;
  const { name, usualDays } = slowTest;
  return `${route}. ${name} takes ${usualDays} days, so they come back another day`;
}

function takesDays({ usualDays }) {
  return usualDays > 0;
}
