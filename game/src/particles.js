// Dust, skid marks and speed lines: the feedback that makes speed visible in a
// still frame. One fixed pool, allocated once — a frame never allocates.
// Dust puffs rise where a car drifts or slides on sand; skid marks are stamped on
// the road and fade slowly; speed lines streak past at high speed.
import { createRandom } from './random.js';

const DUST_MAX = 220;
const SKID_MAX = 320;

export function createParticles(random) {
  const dust = [];
  for (let i = 0; i < DUST_MAX; i += 1) {
    dust.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, size: 0 });
  }
  const skids = [];
  for (let i = 0; i < SKID_MAX; i += 1) {
    skids.push({ active: false, x: 0, y: 0, angle: 0, life: 0 });
  }
  let dustNext = 0;
  let skidNext = 0;
  void random;

  function puff(x, y, vx, vy, sand) {
    const p = dust[dustNext];
    dustNext = (dustNext + 1) % DUST_MAX;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx * 0.3 + (random() - 0.5) * 40;
    p.vy = vy * 0.3 + (random() - 0.5) * 40;
    p.life = sand ? 0.9 : 0.6;
    p.size = sand ? 7 + random() * 7 : 4 + random() * 5;
  }

  function stamp(x, y, angle) {
    const s = skids[skidNext];
    skidNext = (skidNext + 1) % SKID_MAX;
    s.active = true;
    s.x = x;
    s.y = y;
    s.angle = angle;
    s.life = 1;
  }

  function step(dt) {
    for (const p of dust) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.size += 6 * dt;
    }
    for (const s of skids) {
      if (!s.active) continue;
      s.life -= dt * 0.14;
      if (s.life <= 0) s.active = false;
    }
  }

  return { dust, skids, puff, stamp, step };
}

/** Speed lines for one car: short streaks behind it, longer the faster it goes. */
export function speedLines(random, car, count) {
  const lines = [];
  const speed = Math.hypot(car.vx, car.vy);
  if (speed < 300) return lines;
  const behind = Math.atan2(car.vy, car.vx) + Math.PI;
  for (let i = 0; i < count; i += 1) {
    const side = (random() - 0.5) * 60;
    const back = 30 + random() * 70;
    const len = 14 + (speed / 470) * 34;
    const x = car.x + Math.cos(behind) * back + Math.cos(behind + Math.PI / 2) * side;
    const y = car.y + Math.sin(behind) * back + Math.sin(behind + Math.PI / 2) * side;
    lines.push({ x, y, len, angle: behind });
  }
  return lines;
}

export function createLineRandom(seed) {
  return createRandom(seed);
}
