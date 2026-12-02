// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh race for a fixed number of steps, the player's car steered
// by the same autopilot the AI uses, so the frame is what a real race looks like
// and the same seed always gives the same frame.
import { STEP } from './config.js';
import { driveAutopilot } from './ai.js';
import { SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Seconds of countdown shown in the start scene (the "3" light). */
const START_COUNTDOWN = 3;
/** Seconds of racing in the play scene: lap 2, mid-pack, mid-corner. */
const PLAY_SECONDS = 14;
/** Hard cap for the end scene: the race always finishes inside this. */
const END_LIMIT_SECONDS = 300;

/**
 * Set `race` to the named scene (start, play or end; any other name is start) and
 * return the screen to draw over it, the countdown value, and the best time.
 */
export function stageShot(name, race) {
  race.reset();
  const state = race.state;
  if (name !== 'play' && name !== 'end') {
    return { screen: SCREEN_TITLE, countdown: START_COUNTDOWN, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const player = state.cars[0];
  for (let index = 0; index < limit / STEP; index += 1) {
    const drive = driveAutopilot(player, player.progress);
    race.step(STEP, drive);
    if (state.over) break;
  }
  if (name === 'end') {
    return { screen: SCREEN_OVER, countdown: 0, best: state.raceTime };
  }
  return { screen: SCREEN_PLAY, countdown: 0, best: 0 };
}
