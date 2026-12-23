import { MINUTE, ROUND_TO_MINUTES, SHARE_TO_KEEP_RANGE } from './rules.js';

/**
 * Keeps the range a patient already sees while it is still good. Every new estimate has new
 * luck, and near a 5-minute mark that alone would move the range up and down.
 * It changes when too few plays fall inside, or when the new range is clearly shorter.
 * @param {{ from: number, to: number }|undefined} shown Nothing yet for someone who just joined
 * @param {{ from: number, to: number }} fresh
 * @param {number[]} times The start times behind the fresh range, one per play
 * @returns {{ from: number, to: number }}
 */
export function keepSteady(shown, fresh, times) {
  if (shown === undefined) return fresh;

  const inside = times.filter((time) => time >= shown.from && time <= shown.to).length;
  const isStillRight = inside >= times.length * SHARE_TO_KEEP_RANGE;
  const extraWidth = shown.to - shown.from - (fresh.to - fresh.from);
  return isStillRight && extraWidth <= ROUND_TO_MINUTES * MINUTE ? shown : fresh;
}
