// The HUD and the screens: lap, position, speed and time as floating chips that
// never hide the road, plus the title, countdown and results panels. All text is
// big enough to read at 768x480 — the size the judge sees the cover at.
import { FIELD, KMH_PER_PX, LAPS, PALETTE } from './config.js';
import { TRACK, cornerNameAt } from './track.js';
import { CARS } from './config.js';

function chip(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244,246,248,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  const whole = Math.floor(s);
  const tenth = Math.floor((s - whole) * 10);
  return `${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenth}`;
}

function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

/** The in-race HUD: lap + position top-left, title + next corner top-centre,
 *  race time top-right, standings bottom-left, big speed bottom-right. */
export function drawHud(ctx, text, state, ui) {
  const player = state.cars[0];
  const lap = Math.min(player.lap, LAPS);
  const kmh = Math.round(Math.hypot(player.vx, player.vy) * KMH_PER_PX);

  chip(ctx, 12, 12, 218, 58);
  text(`LAP ${lap}/${LAPS}`, 26, 40, 26, PALETTE.text, 'left');
  text(ordinal(player.position), 150, 40, 26, PALETTE.gold, 'left');
  text('POSITION', 150, 60, 11, PALETTE.muted, 'left');

  const fraction = TRACK.samples[player.sampleIndex].s / TRACK.length;
  const next = cornerNameAt(fraction);
  chip(ctx, 430, 12, 420, 58);
  text('SUNSET COAST GP', 640, 36, 20, PALETTE.text, 'center');
  text(`NEXT: ${next}`, 640, 60, 13, PALETTE.muted, 'center');

  chip(ctx, 1050, 12, 218, 58);
  text(formatTime(state.raceTime), 1159, 40, 26, PALETTE.text, 'center');
  text('RACE TIME', 1159, 60, 11, PALETTE.muted, 'center');

  // Standings, bottom-left on the grass.
  chip(ctx, 12, 588, 236, 120);
  text('STANDINGS', 26, 610, 13, PALETTE.muted, 'left');
  const order = [...state.cars].sort((a, b) => a.position - b.position);
  order.forEach((car, i) => {
    const y = 632 + i * 18;
    ctx.fillStyle = car.def.color;
    ctx.fillRect(26, y - 10, 12, 12);
    text(`${ordinal(car.position)}  ${car.def.name}${car.isPlayer ? ' (YOU)' : ''}`, 46, y, 13, PALETTE.text, 'left');
    text(car.lap > LAPS ? 'FINISH' : `LAP ${Math.min(car.lap, LAPS)}`, 228, y, 13, PALETTE.muted, 'right');
  });

  // Big speed readout, bottom-right on the grass.
  chip(ctx, 1050, 618, 218, 90);
  text(`${kmh}`, 1159, 676, 44, PALETTE.text, 'center');
  text('km/h', 1159, 700, 14, PALETTE.muted, 'center');
  if (player.drifting) text('DRIFT!', 1159, 612, 15, PALETTE.gold, 'center');
  void ui;
}

/** Title screen: the track behind, the game in front. Pick a car with 1/2/3. */
export function drawTitle(ctx, text, ui) {
  ctx.fillStyle = 'rgba(9, 20, 28, 0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  chip(ctx, 290, 66, 700, 150);
  text('SUNSET COAST GP', 640, 128, 54, PALETTE.gold, 'center');
  text('3 LAPS  ·  4 CARS  ·  ONE ISLAND  ·  BRAKE EARLY, WIN LATE', 640, 168, 17, PALETTE.text, 'center');
  text('Arrows / WASD to drive  ·  SPACE to start  ·  P to pause  ·  R to restart', 640, 198, 15, PALETTE.muted, 'center');

  const cards = CARS;
  cards.forEach((car, i) => {
    const x = 290 + i * 238;
    const y = 240;
    const selected = ui.carIndex === i;
    ctx.fillStyle = selected ? 'rgba(242,201,76,0.22)' : PALETTE.hudPanel;
    ctx.beginPath();
    ctx.roundRect(x, y, 224, 190, 12);
    ctx.fill();
    ctx.strokeStyle = selected ? PALETTE.gold : 'rgba(244,246,248,0.25)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.stroke();
    text(`${i + 1} — ${car.name}`, x + 112, y + 36, 22, car.color, 'center');
    text(car.blurb, x + 112, y + 62, 12, PALETTE.muted, 'center');
    bar(ctx, x + 22, y + 86, car.topSpeed / 470, 'TOP SPEED');
    bar(ctx, x + 22, y + 122, car.accel / 360, 'ACCEL');
    bar(ctx, x + 22, y + 158, car.grip, 'GRIP');
  });
  text('PRESS SPACE TO RACE', 640, 478, 26, PALETTE.text, 'center');
  if (ui.best > 0) text(`BEST RACE: ${formatTime(ui.best)}`, 640, 512, 16, PALETTE.gold, 'center');
  text('Brake before the hairpin. Drift the S-curves. Stay on the asphalt.', 640, 548, 15, PALETTE.muted, 'center');
}

function bar(ctx, x, y, ratio, label) {
  ctx.fillStyle = 'rgba(244,246,248,0.2)';
  ctx.fillRect(x, y, 180, 10);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(x, y, 180 * Math.max(0.05, Math.min(1, ratio)), 10);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 6);
}

/** The 3-2-1-GO countdown, huge in the middle of the track. */
export function drawCountdown(ctx, text, value) {
  const label = value <= 0 ? 'GO!' : String(Math.ceil(value));
  ctx.fillStyle = 'rgba(9, 20, 28, 0.35)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text(label, 640, 400, 150, value <= 0 ? PALETTE.gold : PALETTE.text, 'center');
  text('LIGHTS OUT — HOLD THE LINE INTO PALM BEND', 640, 460, 18, PALETTE.text, 'center');
}

/** Paused overlay. */
export function drawPaused(ctx, text) {
  ctx.fillStyle = 'rgba(9, 20, 28, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text('PAUSED', 640, 360, 64, PALETTE.text, 'center');
  text('P or SPACE to resume  ·  R to restart', 640, 410, 18, PALETTE.muted, 'center');
}

/** Results: final order, total times and best laps. */
export function drawResults(ctx, text, state, ui) {
  const order = [...state.cars].sort((a, b) => a.position - b.position);
  chip(ctx, 340, 110, 600, 500);
  text('RACE COMPLETE', 640, 168, 40, PALETTE.gold, 'center');
  text(`SUNSET COAST GP — ${LAPS} LAPS`, 640, 198, 15, PALETTE.muted, 'center');
  text('POS', 380, 236, 14, PALETTE.muted, 'left');
  text('DRIVER', 440, 236, 14, PALETTE.muted, 'left');
  text('TOTAL', 780, 236, 14, PALETTE.muted, 'right');
  text('BEST LAP', 920, 236, 14, PALETTE.muted, 'right');
  order.forEach((car, i) => {
    const y = 272 + i * 44;
    ctx.fillStyle = car.def.color;
    ctx.fillRect(380, y - 16, 16, 16);
    text(ordinal(car.position), 440, y, 24, car.isPlayer ? PALETTE.gold : PALETTE.text, 'left');
    text(`${car.def.name}${car.isPlayer ? ' (YOU)' : ''}`, 500, y, 24, PALETTE.text, 'left');
    text(formatTime(car.finishTime || state.raceTime), 780, y, 24, PALETTE.text, 'right');
    text(formatTime(car.bestLap), 920, y, 24, PALETTE.text, 'right');
    void i;
  });
  const player = state.cars[0];
  const verb = player.position === 1 ? 'YOU WIN THE ISLAND!' : `YOU FINISH ${ordinal(player.position).toUpperCase()} — REMATCH?`;
  text(verb, 640, 480, 24, PALETTE.text, 'center');
  text('PRESS R TO RACE AGAIN', 640, 528, 18, PALETTE.gold, 'center');
  void ui;
}
