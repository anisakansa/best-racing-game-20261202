// The race itself: cars, drivers, the clock and the finish. No drawing and no
// browser in here — step() advances one fixed step and returns what happened as
// bit flags, so the caller can react (sounds, announcements) without the world
// knowing about screens. Nothing here allocates after createRace returns.
import { AI_ONLY_CAR, CARS, LAPS } from './config.js';
import { createCar } from './cars.js';
import { createDriver, driveAI } from './ai.js';
import { collideCars, rankCars, stepCar } from './physics.js';
import { createParticles } from './particles.js';
import { createRandom } from './random.js';

export const EVENT_FINISH = 1;

export function createRace(seed, carIndex) {
  const random = createRandom(seed);
  const particles = createParticles(random);
  const lineRandom = createRandom(seed + 101);
  const defs = [CARS[carIndex], CARS[(carIndex + 1) % 3], CARS[(carIndex + 2) % 3], AI_ONLY_CAR];
  // The player always starts last on the grid: every race is a fight through the field.
  const gridSlots = [3, 1, 2, 0];

  let cars = [];
  let drivers = [];
  const state = {
    cars,
    drivers,
    particles,
    lineRandom,
    raceTime: 0,
    countdown: 3,
    over: false,
    overTimer: 0,
    finishedCount: 0,
  };

  function buildGrid() {
    cars = defs.map((def, i) => createCar(def, i + 1, gridSlots[i], i === 0));
    drivers = [
      createDriver(cars[1], 0.96, -24),
      createDriver(cars[2], 0.92, 24),
      createDriver(cars[3], 0.99, -8),
    ];
    state.cars = cars;
    state.drivers = drivers;
  }

  function reset() {
    state.raceTime = 0;
    state.countdown = 3;
    state.over = false;
    state.overTimer = 0;
    state.finishedCount = 0;
    for (const p of particles.dust) p.active = false;
    for (const s of particles.skids) s.active = false;
    buildGrid();
  }

  /** One fixed step while the lights are out and the race is running. */
  function step(dt, playerDrive) {
    let events = 0;
    state.raceTime += dt;
    const player = cars[0];

    // The player drives; the AI drives itself.
    stepCar(player, playerDrive, dt, state.raceTime);
    for (const driver of drivers) {
      stepCar(driver.car, driveAI(driver, player.progress), dt, state.raceTime);
    }
    for (let i = 0; i < cars.length; i += 1) {
      for (let j = i + 1; j < cars.length; j += 1) collideCars(cars[i], cars[j]);
    }
    rankCars(cars);

    // Finish: a car that crosses the line after lap 3 banks its time.
    for (const car of cars) {
      if (!car.finished && car.lap > LAPS) {
        car.finished = true;
        car.finishTime = state.raceTime;
        state.finishedCount += 1;
        if (car.isPlayer) events |= EVENT_FINISH;
      }
    }

    // Dust where a car drifts or slides on sand; skid stamps on the asphalt.
    for (const car of cars) {
      car.dustTimer -= dt;
      car.skidTimer -= dt;
      if (car.drifting && car.dustTimer <= 0) {
        particles.puff(car.x, car.y, -car.vx, -car.vy, false);
        car.dustTimer = 0.05;
      }
      if (car.offroad && car.speed > 120 && car.dustTimer <= 0) {
        particles.puff(car.x, car.y, -car.vx, -car.vy, true);
        car.dustTimer = 0.06;
      }
      if (car.drifting && car.skidTimer <= 0) {
        particles.stamp(car.x, car.y, car.angle);
        car.skidTimer = 0.09;
      }
    }
    particles.step(dt);

    if (state.finishedCount === cars.length) {
      state.over = true;
    } else if (player.finished) {
      // Let the rest of the field come home, then call it.
      state.overTimer += dt;
      if (state.overTimer > 12) state.over = true;
    }
    return events;
  }

  buildGrid();
  return { state, reset, step };
}
