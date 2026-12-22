import { growForest } from './forest/growForest.js';
import { predictWithForest } from './forest/predictWithForest.js';
import { FOREST_SETTINGS } from './forest/settings.js';
import { isRealVisit, predictVisitMinutes } from './predict.js';
import { FEWEST_VISITS_FOR_FOREST } from './rules.js';

// Everything here is known when the patient joins the line.
const VISIT_INPUTS = {
  numbers: ['isFollowUp', 'hour'],
  choices: ['departmentId', 'doctorId', 'ageGroup'],
};

/**
 * Grows a forest from the hospital's own finished visits.
 * @param {object[]} visits Each with departmentId, doctorId, isFollowUp, ageGroup, hour and minutes
 * @param {() => number} random Gives numbers from 0 up to 1
 * @returns {import('./forest/types.js').Forest|null} Null when there are too few visits to learn from
 */
export function trainVisitForest(visits, random) {
  const realVisits = visits.filter((visit) => isRealVisit(visit.minutes));
  if (realVisits.length < FEWEST_VISITS_FOR_FOREST) return null;
  return growForest(realVisits, VISIT_INPUTS, FOREST_SETTINGS, random);
}

/**
 * Predicts a visit's length with the method the admin chose. Until there is a
 * forest, the average answers.
 * @param {'average'|'forest'} predictor
 * @param {object} known
 * @param {object} known.visit The same facts the forest was trained on, without the minutes
 * @param {import('./forest/types.js').Forest|null} known.forest
 * @param {number[]} known.pastMinutes As for `predictVisitMinutes`
 * @param {number} known.defaultMinutes As for `predictVisitMinutes`
 * @returns {number}
 */
export function predictWithSetting(predictor, { visit, forest, pastMinutes, defaultMinutes }) {
  if (predictor === 'forest' && forest !== null) return predictWithForest(forest, visit);
  return predictVisitMinutes(pastMinutes, defaultMinutes);
}
