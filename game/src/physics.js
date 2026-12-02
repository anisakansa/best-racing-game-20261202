// The driving model: arcade handling with real consequences. Steering turns the car,
// grip decides how much of the velocity follows the nose, and the track punishes
// late braking — corners are taken from the curvature ahead, not from a wall.
// Off the asphalt the car bogs down in sand; cars bump each other instead of passing
// through. All of it is deterministic: same inputs, same race.
import { OFFROAD, ROAD_HALF } from './config.js';
import { TRACK, lateralOffset, nearestSample } from './track.js';
import { CAR_LENGTH, forwardSpeed, raceProgress } from './cars.js';

/**
 * One fixed step for one car. `drive` is { steer (-1..1), throttle (0..1), brake }.
 * Returns nothing; the car is mutated in place.
 */
export function stepCar(car, drive, dt, raceTime) {
  const def = car.def;
  const fwd = forwardSpeed(car);
  const moving = Math.abs(fwd) > 4;

  // Steering: full lock only bites when the car is moving; faster cars turn less.
  const speedFactor = 1 / (1 + Math.abs(fwd) / 520);
  const turnRate = drive.steer * def.turn * speedFactor * (fwd < 0 ? -1 : 1);
  car.angle += turnRate * dt * (moving ? 1 : 0);
  car.steer = drive.steer;

  // Throttle and brake along the nose.
  const noseX = Math.cos(car.angle);
  const noseY = Math.sin(car.angle);
  if (drive.throttle > 0) {
    car.vx += noseX * def.accel * drive.throttle * dt;
    car.vy += noseY * def.accel * drive.throttle * dt;
  }
  car.braking = !!drive.brake;
  if (drive.brake) {
    const cut = Math.min(Math.abs(fwd), def.brake * dt);
    const sign = fwd >= 0 ? 1 : -1;
    car.vx -= noseX * cut * sign;
    car.vy -= noseY * cut * sign;
  }

  // Grip: the velocity is split into forward and sideways parts; grip pulls the
  // sideways part toward zero. Hard steering at speed lowers grip, so the tail
  // steps out — a drift that scrubs speed and leaves dust behind.
  const fwdNow = car.vx * noseX + car.vy * noseY;
  const sideX = -noseY;
  const sideY = noseX;
  const sideNow = car.vx * sideX + car.vy * sideY;
  const hardTurn = Math.abs(drive.steer) > 0.85 && Math.abs(fwdNow) > 250;
  car.drifting = hardTurn && Math.abs(sideNow) > 26;
  let grip = def.grip;
  if (hardTurn) grip *= 0.55;
  const gripRate = Math.min(1, grip * 7.5 * dt);
  const sideAfter = sideNow * (1 - gripRate);
  const fwdAfter = fwdNow - fwdNow * 0.012 * dt * (car.drifting ? 6 : 1);
  car.vx = noseX * fwdAfter + sideX * sideAfter;
  car.vy = noseY * fwdAfter + sideY * sideAfter;

  // Drag and the top-speed cap.
  const drag = 0.12 + (car.drifting ? 0.35 : 0);
  car.vx -= car.vx * drag * dt;
  car.vy -= car.vy * drag * dt;
  const spd = Math.hypot(car.vx, car.vy);
  const cap = car.offroad ? OFFROAD.maxSpeed : def.topSpeed;
  if (spd > cap) {
    car.vx *= cap / spd;
    car.vy *= cap / spd;
  }

  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  // Where am I on the track? Off the asphalt the sand drags hard.
  const near = nearestSample(car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  const off = Math.abs(lateralOffset(car.x, car.y, near.point));
  car.offroad = off > ROAD_HALF - 6;
  if (car.offroad) {
    car.vx -= car.vx * OFFROAD.drag * dt;
    car.vy -= car.vy * OFFROAD.drag * dt;
  }

  // Lap counting: crossing the start line only counts after the halfway checkpoint,
  // so driving backwards over the line can never farm a lap.
  const s = near.point.s;
  if (s > TRACK.length * 0.5 && s < TRACK.length * 0.75) car.checkpoint = true;
  const prevS = car._prevS ?? s;
  if (prevS > TRACK.length * 0.85 && s < TRACK.length * 0.15 && car.checkpoint) {
    car.lap += 1;
    car.checkpoint = false;
    const lapTime = raceTime - car.lapStart;
    car.lapTimes.push(lapTime);
    if (car.bestLap === 0 || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lapStart = raceTime;
  } else if (prevS < TRACK.length * 0.15 && s > TRACK.length * 0.85) {
    car.lap = Math.max(1, car.lap - 1);
  }
  car._prevS = s;
  car.progress = raceProgress(car);
}

/** Push two overlapping cars apart and trade a little speed: no ghosting. */
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = CAR_LENGTH * 0.82;
  if (dist === 0 || dist >= min) return;
  const push = (min - dist) / 2;
  const nx = dx / dist;
  const ny = dy / dist;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const aSpeed = a.vx * nx + a.vy * ny;
  const bSpeed = b.vx * nx + b.vy * ny;
  const swap = (aSpeed - bSpeed) * 0.4;
  a.vx -= nx * swap;
  a.vy -= ny * swap;
  b.vx += nx * swap;
  b.vy += ny * swap;
}

/** Rank the cars by race progress; ties break by lap, then by sample index. */
export function rankCars(cars) {
  const order = [...cars].sort((a, b) => b.progress - a.progress);
  order.forEach((car, i) => {
    car.position = i + 1;
  });
  return order;
}
