// One racing car: its body, its speed, and where it is on the lap. Cars are drawn
// top-down, so each one reads at a glance from its colour and its number plate.
import { TRACK } from './track.js';

export const CAR_LENGTH = 34;
export const CAR_WIDTH = 18;

/** Build a car on the starting grid. `gridSlot` 0 is the front row. */
export function createCar(def, number, gridSlot, isPlayer) {
  const start = TRACK.samples[0];
  const behind = 46 + Math.floor(gridSlot / 2) * 52;
  const side = gridSlot % 2 === 0 ? -26 : 26;
  const back = pointBehind(start, behind);
  const x = back.x + -Math.sin(back.angle) * side;
  const y = back.y + Math.cos(back.angle) * side;
  return {
    def,
    number,
    isPlayer,
    x,
    y,
    angle: back.angle,
    vx: 0,
    vy: 0,
    speed: 0,
    steer: 0,
    throttle: 0,
    braking: false,
    drifting: false,
    offroad: false,
    sampleIndex: 0,
    lap: 1,
    progress: 0,
    checkpoint: false,
    finished: false,
    finishTime: 0,
    lapStart: 0,
    lapTimes: [],
    bestLap: 0,
    position: gridSlot + 1,
    dustTimer: 0,
    skidTimer: 0,
  };
}

/** The centreline point `dist` behind the start line. */
function pointBehind(start, dist) {
  const { samples, length, count } = TRACK;
  let s = start.s - dist;
  while (s < 0) s += length;
  let lo = 0;
  let hi = count - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].s <= s) lo = mid;
    else hi = mid - 1;
  }
  return samples[lo];
}

/** Forward speed along the car's heading, in px/s. */
export function forwardSpeed(car) {
  return car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle);
}

/** Race progress used for positions: laps completed plus distance along this lap. */
export function raceProgress(car) {
  return (car.lap - 1) * TRACK.length + TRACK.samples[car.sampleIndex].s;
}
