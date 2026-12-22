/**
 * Plans something to happen later in the day. The list stays in time order. Of
 * two equal times, the one planned first happens first.
 * @param {{ events: { time: number, happen: () => void }[] }} hospital
 * @param {number} time
 * @param {() => void} happen
 */
export function plan({ events }, time, happen) {
  let place = events.length;
  while (place > 0 && events[place - 1].time > time) place -= 1;
  events.splice(place, 0, { time, happen });
}
