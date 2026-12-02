// Boot and the one loop: input is read every frame, the race advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, countdown,
// play, paused and race over.
//
// ?seed=N fixes the race. ?car=0|1|2 picks the starting car. ?shot=start|play|end
// (with &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot. No wall-clock and no unseeded
// random anywhere: the default seed is fixed, so two loads show the same race.
import { BEST_KEY, CARS, STEP } from './config.js';
import { createRace } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** The fixed seed when no ?seed= is given: the same race every load. */
const DEFAULT_SEED = 20261203;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : DEFAULT_SEED;
const carParam = Number.parseInt(params.get('car') ?? '', 10);
const startCar = Number.isInteger(carParam) && carParam >= 0 && carParam < CARS.length ? carParam : 1;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
let race = createRace(seed, startCar);
let raceCar = startCar;
const renderer = createRenderer(canvas, race.state.lineRandom);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, race);
  let painted = 0;
  function paint() {
    renderer.draw(race.state, scene.screen, { carIndex: startCar, best: scene.best, countdown: scene.countdown });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let carIndex = startCar;
  let accumulator = 0;
  let last = 0;
  let countdownLeft = 3;
  let lastCount = 4;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    if (carIndex !== raceCar) {
      race = createRace(seed, carIndex);
      raceCar = carIndex;
    }
    race.reset();
    accumulator = 0;
    countdownLeft = 3;
    lastCount = 4;
    screen = SCREEN_COUNTDOWN;
    announce('Lights out in 3, 2, 1. Go!');
  }

  function endRace() {
    screen = SCREEN_OVER;
    const player = race.state.cars[0];
    if (player.finishTime > 0 && (best === 0 || player.finishTime < best)) {
      best = player.finishTime;
      saveBest(best);
    }
    announce(`Race over. You finish ${player.position}.`);
  }

  function playerDrive() {
    return { steer: input.steer(), throttle: input.throttle(), brake: input.brake() };
  }

  function handleActions() {
    const actions = input.takeActions();
    const choice = input.takeCarChoice();
    if (choice >= 0 && screen === SCREEN_TITLE) {
      carIndex = choice;
      announce(`${CARS[choice].name} selected.`);
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_PLAY || screen === SCREEN_OVER || screen === SCREEN_PAUSED)) {
      startRace();
    } else if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) {
      audio.start();
      startRace();
    } else if (actions & ACTION_CONFIRM && screen === SCREEN_OVER) {
      startRace();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Racing.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const delta = last === 0 ? STEP : Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    accumulator += delta;
    handleActions();
    if (screen === SCREEN_COUNTDOWN) {
      countdownLeft -= delta;
      const whole = Math.ceil(countdownLeft);
      if (whole !== lastCount && whole > 0) {
        lastCount = whole;
        audio.beep(440, 0);
      }
      if (countdownLeft <= 0) {
        screen = SCREEN_PLAY;
        accumulator = 0;
        audio.beep(880, 0);
        announce('Go!');
      }
      // Cars sit on the grid, engines idling, until the lights go out.
      renderer.draw(race.state, SCREEN_COUNTDOWN, { carIndex, best, countdown: Math.max(0, countdownLeft) });
      return;
    }
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        race.step(STEP, playerDrive());
        accumulator -= STEP;
        if (race.state.over) {
          endRace();
          break;
        }
      }
      const player = race.state.cars[0];
      audio.update(Math.hypot(player.vx, player.vy) / player.def.topSpeed, player.drifting, true);
    } else {
      accumulator = 0;
      audio.update(0, false, false);
    }
    renderer.draw(race.state, screen, { carIndex, best, countdown: 0 });
  }

  // Leaving the tab pauses a running race rather than letting rivals drive off.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunset Coast GP. Pick a car with 1, 2 or 3, then press Space to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
