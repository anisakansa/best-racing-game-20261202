// The AI drivers: each one chases a point ahead on the racing line, brakes early
// for the corner it can see coming, and runs a light rubber band — a car that falls
// behind gets a little quicker, a runaway leader gets a little slower — so the
// field stays bunched for the whole race. Deterministic: it reads only the race.
import { TRACK, cornerSpeed, pointAt } from './track.js';
import { forwardSpeed } from './cars.js';

/**
 * Build one AI driver. `skill` (0..1) scales its top speed and its braking nerve;
 * `lane` is its preferred lateral offset from the centreline, so the cars spread
 * out instead of queuing in single file.
 */
export function createDriver(car, skill, lane) {
  return { car, skill, lane };
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** The drive command for this step: steer, throttle and brake. */
export function driveAI(driver, playerProgress) {
  const { car, skill, lane } = driver;
  const fwd = forwardSpeed(car);
  const look = 46 + Math.abs(fwd) * 0.42;
  const s = TRACK.samples[car.sampleIndex].s;
  const target = pointAt(s + look);
  const tx = target.x + -Math.sin(target.angle) * lane;
  const ty = target.y + Math.cos(target.angle) * lane;
  const want = Math.atan2(ty - car.y, tx - car.x);
  const diff = angleDiff(want, car.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Brake for the corner ahead, earlier when the skill is lower.
  let safe = cornerSpeed(target, car.def.topSpeed);
  const ahead = pointAt(s + look + 90);
  safe = Math.min(safe, cornerSpeed(ahead, car.def.topSpeed));
  let top = car.def.topSpeed * (0.9 + skill * 0.1);
  // Rubber band: at most 6% faster when behind the player, 5% slower when ahead.
  const gap = playerProgress - car.progress;
  const band = Math.max(-0.05, Math.min(0.06, gap / 9000));
  top *= 1 + band;
  const wantSpeed = Math.min(top, safe * (0.94 + skill * 0.06));
  const brake = fwd > wantSpeed + 12;
  const throttle = brake ? 0 : 1;
  return { steer, throttle, brake };
}

/** The same driver, used as the autopilot for the player's car in screenshots. */
export function driveAutopilot(car, playerProgress) {
  return driveAI({ car, skill: 0.97, lane: 0 }, playerProgress);
}
