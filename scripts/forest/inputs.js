const PLANNED = {
  numbers: ['visitNumber', 'isAfternoon', 'isMale', 'cameForCancer', 'hasOtherCancer'],
  choices: ['weekday'],
};
const MORE = {
  numbers: [...PLANNED.numbers, 'pastAverage'],
  choices: [...PLANNED.choices, 'address'],
};

/** What each forest may use. */
export const INPUT_SETS = { planned: PLANNED, more: MORE };
