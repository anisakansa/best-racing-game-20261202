// Drawing only: the island, the circuit, the cars and the race. The 1280x720
// playfield is scaled to fit the window and centred; the margin is filled with
// the backdrop colour. Flat shapes and canvas text, no images, no network.
import { FIELD, FONT, PALETTE, ROAD_HALF } from './config.js';
import { TRACK, CORNERS } from './track.js';
import { createRandom } from './random.js';
import { CAR_LENGTH, CAR_WIDTH } from './cars.js';
import { drawHud, drawTitle, drawCountdown, drawResults, drawPaused } from './hud.js';
import { speedLines } from './particles.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Deterministic island decoration, fixed at boot from a fixed seed. Palms only
 *  grow on the grass, clear of the road, so none ever lands in the sea. */
const decorRandom = createRandom(20261203);
const PALMS = [];
for (let i = 0; i < 40 && PALMS.length < 22; i += 1) {
  const x = 60 + decorRandom() * 1160;
  const y = 60 + decorRandom() * 600;
  const inGrass = ((x - 640) / 540) * ((x - 640) / 540) + ((y - 360) / 288) * ((y - 360) / 288) < 0.8;
  let clearOfRoad = true;
  for (const s of TRACK.samples) {
    const dx = s.x - x;
    const dy = s.y - y;
    if (dx * dx + dy * dy < 95 * 95) {
      clearOfRoad = false;
      break;
    }
  }
  if (inGrass && clearOfRoad) PALMS.push({ x, y, s: 0.8 + decorRandom() * 0.5 });
}
const WAVES = [];
for (let i = 0; i < 90; i += 1) {
  WAVES.push({ x: decorRandom() * FIELD.width, y: decorRandom() * FIELD.height, r: 3 + decorRandom() * 9 });
}

export function createRenderer(canvas, lineRandom) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function pathSamples() {
    const { samples, count } = TRACK;
    context.beginPath();
    context.moveTo(samples[0].x, samples[0].y);
    for (let i = 1; i < count; i += 1) context.lineTo(samples[i].x, samples[i].y);
    context.closePath();
  }

  function drawIsland() {
    // Sea, then the island: sand ring, grass infield.
    context.fillStyle = PALETTE.water;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = 'rgba(255,255,255,0.05)';
    for (const w of WAVES) {
      context.beginPath();
      context.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = PALETTE.sand;
    context.beginPath();
    context.ellipse(640, 360, 590, 330, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.grass;
    context.beginPath();
    context.ellipse(640, 360, 556, 298, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.grassDark;
    for (const p of PALMS) {
      context.beginPath();
      context.arc(p.x, p.y, 5 * p.s, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.palm;
      context.lineWidth = 2;
      for (let k = 0; k < 5; k += 1) {
        const a = (k / 5) * Math.PI * 2 + 0.4;
        context.beginPath();
        context.moveTo(p.x, p.y);
        context.lineTo(p.x + Math.cos(a) * 13 * p.s, p.y + Math.sin(a) * 13 * p.s);
        context.stroke();
      }
    }
  }

  function drawTrack() {
    // White edge, then asphalt, then the dashed centre line.
    context.lineJoin = 'round';
    context.lineCap = 'round';
    pathSamples();
    context.strokeStyle = PALETTE.asphaltEdge;
    context.lineWidth = ROAD_HALF * 2 + 6;
    context.stroke();
    pathSamples();
    context.strokeStyle = PALETTE.asphalt;
    context.lineWidth = ROAD_HALF * 2;
    context.stroke();
    context.setLineDash([26, 30]);
    pathSamples();
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 4;
    context.stroke();
    context.setLineDash([]);

    // Red/white curbs where the road bends hard: the corners you must brake for.
    const { samples, count } = TRACK;
    for (let i = 0; i < count; i += 6) {
      const s = samples[i];
      if (Math.abs(s.curvature) < 0.0022) continue;
      const side = s.curvature > 0 ? 1 : -1;
      const nx = -Math.sin(s.angle) * side;
      const ny = Math.cos(s.angle) * side;
      const cx = s.x + nx * (ROAD_HALF + 2);
      const cy = s.y + ny * (ROAD_HALF + 2);
      context.fillStyle = Math.floor(i / 6) % 2 === 0 ? PALETTE.curbRed : PALETTE.curbWhite;
      context.save();
      context.translate(cx, cy);
      context.rotate(s.angle);
      context.fillRect(-7, -5, 14, 10);
      context.restore();
    }

    // Chequered start/finish line: 8 squares across the road, 4 thin rows along it.
    const start = samples[0];
    context.save();
    context.translate(start.x, start.y);
    context.rotate(start.angle);
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        context.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
        context.fillRect(c * 14.5 - 58, r * 4 - 8, 14.5, 4);
      }
    }
    context.restore();

    // Corner names on the grass beside the road, clamped inside the field.
    context.textAlign = 'center';
    for (const corner of CORNERS) {
      const idx = Math.floor(corner.at * count) % count;
      const s = samples[idx];
      const ox = -Math.sin(s.angle) * (ROAD_HALF + 42);
      const oy = Math.cos(s.angle) * (ROAD_HALF + 42);
      const lx = Math.max(90, Math.min(FIELD.width - 90, s.x + ox));
      const ly = Math.max(28, Math.min(FIELD.height - 12, s.y + oy));
      text(corner.name, lx, ly, 15, 'rgba(244,246,248,0.75)', 'center');
    }
  }

  function drawCar(car) {
    const def = car.def;
    context.save();
    context.translate(car.x, car.y);
    // Soft shadow, offset down-right.
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.beginPath();
    context.ellipse(3, 4, CAR_LENGTH / 2 + 2, CAR_WIDTH / 2 + 2, car.angle, 0, Math.PI * 2);
    context.fill();
    context.rotate(car.angle);
    // Body: rounded nose, rear wing, roof, windshield, number plate.
    context.fillStyle = def.dark;
    context.fillRect(-CAR_LENGTH / 2 - 3, -CAR_WIDTH / 2, 6, CAR_WIDTH);
    context.fillStyle = def.color;
    context.beginPath();
    context.moveTo(-CAR_LENGTH / 2, -CAR_WIDTH / 2);
    context.lineTo(CAR_LENGTH / 2 - 8, -CAR_WIDTH / 2);
    context.lineTo(CAR_LENGTH / 2, -CAR_WIDTH / 2 + 5);
    context.lineTo(CAR_LENGTH / 2, CAR_WIDTH / 2 - 5);
    context.lineTo(CAR_LENGTH / 2 - 8, CAR_WIDTH / 2);
    context.lineTo(-CAR_LENGTH / 2, CAR_WIDTH / 2);
    context.closePath();
    context.fill();
    context.fillStyle = def.light;
    context.fillRect(-2, -CAR_WIDTH / 2 + 3, 10, CAR_WIDTH - 6);
    context.fillStyle = '#10151d';
    context.fillRect(4, -CAR_WIDTH / 2 + 4, 6, CAR_WIDTH - 8);
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(-CAR_LENGTH / 2 + 7, 0, 6.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#10151d';
    context.font = `bold 11px ${FONT}`;
    context.textAlign = 'center';
    context.fillText(String(car.number), -CAR_LENGTH / 2 + 7, 4);
    if (car.isPlayer) {
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 2.5;
      context.stroke();
      context.rotate(-car.angle);
      context.font = `bold 13px ${FONT}`;
      context.textAlign = 'center';
      context.fillStyle = PALETTE.gold;
      context.fillText('YOU', 0, -CAR_WIDTH / 2 - 10);
    }
    context.restore();
  }

  function drawSkids(particles) {
    context.fillStyle = 'rgba(20,20,24,0.5)';
    for (const s of particles.skids) {
      if (!s.active) continue;
      context.save();
      context.globalAlpha = Math.max(0, s.life) * 0.55;
      context.translate(s.x, s.y);
      context.rotate(s.angle);
      context.fillRect(-9, -2, 18, 4);
      context.restore();
    }
    context.globalAlpha = 1;
  }

  function drawDust(particles) {
    for (const p of particles.dust) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life) * 0.5;
      context.fillStyle = '#d8cbb0';
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawSpeedLines(cars) {
    context.strokeStyle = 'rgba(244,246,248,0.5)';
    context.lineWidth = 2;
    for (const car of cars) {
      for (const line of speedLines(lineRandom, car, 3)) {
        context.beginPath();
        context.moveTo(line.x, line.y);
        context.lineTo(line.x + Math.cos(line.angle) * line.len, line.y + Math.sin(line.angle) * line.len);
        context.stroke();
      }
    }
  }

  /** Paint one frame. `screen` is one of the SCREEN_* constants. */
  function draw(state, screen, ui) {
    resize();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawIsland();
    drawTrack();
    drawSkids(state.particles);
    drawDust(state.particles);
    drawSpeedLines(state.cars);
    const order = [...state.cars].sort((a, b) => a.y - b.y);
    for (const car of order) drawCar(car);

    if (screen === SCREEN_TITLE) drawTitle(context, text, ui);
    else if (screen === SCREEN_COUNTDOWN) {
      drawHud(context, text, state, ui);
      drawCountdown(context, text, ui.countdown);
    } else if (screen === SCREEN_PLAY) drawHud(context, text, state, ui);
    else if (screen === SCREEN_PAUSED) {
      drawHud(context, text, state, ui);
      drawPaused(context, text);
    } else if (screen === SCREEN_OVER) drawResults(context, text, state, ui);
  }

  return { draw, resize };
}
