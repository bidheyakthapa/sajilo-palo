const MARKED_LATER = ['cameForCancer', 'hasOtherCancer'];

const PLANNED = {
  numbers: ['visitNumber', 'isAfternoon', 'isMale', ...MARKED_LATER],
  choices: ['weekday'],
};
const MORE = {
  numbers: [...PLANNED.numbers, 'pastAverage'],
  choices: [...PLANNED.choices, 'address'],
};

/**
 * What each forest may use. The clinic marked the cancer flags later, from its records,
 * so they may not be known before a visit. Two of the forests do without them.
 */
export const INPUT_SETS = {
  planned: PLANNED,
  'planned-no-cancer': withoutCancer(PLANNED),
  more: MORE,
  'more-no-cancer': withoutCancer(MORE),
};

function withoutCancer({ numbers, choices }) {
  return { numbers: numbers.filter((input) => !MARKED_LATER.includes(input)), choices };
}
