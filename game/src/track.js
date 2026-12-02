// The island circuit: a closed Catmull-Rom spline through the control points, sampled
// into a dense polyline. Everything else — cars, AI, laps, the minimap-free full-track
// view — reads from this one table: position, direction and curvature at any distance.
import { TRACK_POINTS } from './config.js';

/** Samples per spline segment: the loop ends up with about 430 points, ~7 px apart. */
const SAMPLES_PER_SEGMENT = 33;

/** Corner names, by fraction of the lap, so the track reads as a place, not an oval. */
export const CORNERS = [
  { at: 0.0, name: 'START/FINISH' },
  { at: 0.16, name: 'PALM BEND' },
  { at: 0.33, name: 'COAST KINK' },
  { at: 0.55, name: 'SOUTH HAIRPIN' },
  { at: 0.74, name: 'S-CURVES' },
  { at: 0.9, name: 'BEACH STRAIGHT' },
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

function buildSamples() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < SAMPLES_PER_SEGMENT; k += 1) {
      samples.push(catmullRom(p0, p1, p2, p3, k / SAMPLES_PER_SEGMENT));
    }
  }
  // Cumulative distance along the loop, and the heading + curvature at each sample.
  let length = 0;
  const count = samples.length;
  for (let i = 0; i < count; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % count];
    a.s = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  for (let i = 0; i < count; i += 1) {
    const prev = samples[(i - 1 + count) % count];
    const next = samples[(i + 1) % count];
    const here = samples[i];
    here.angle = Math.atan2(next.y - prev.y, next.x - prev.x);
    const a1 = Math.atan2(here.y - prev.y, here.x - prev.x);
    const a2 = Math.atan2(next.y - here.y, next.x - here.x);
    let turn = a2 - a1;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    const seg = Math.max(1, Math.hypot(next.x - here.x, next.y - here.y));
    here.curvature = turn / seg;
  }
  return { samples, length, count };
}

const built = buildSamples();

export const TRACK = {
  samples: built.samples,
  length: built.length,
  count: built.count,
};

/** Point on the centreline at distance `s` (wraps around the loop). */
export function pointAt(s) {
  const { samples, length, count } = TRACK;
  const wrapped = ((s % length) + length) % length;
  let lo = 0;
  let hi = count - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].s <= wrapped) lo = mid;
    else hi = mid - 1;
  }
  return samples[lo];
}

/** Nearest centreline sample to (x, y), searching a window around `hint` (the car's
 *  last sample index) so a car can never teleport across the track. */
export function nearestSample(x, y, hint) {
  const { samples, count } = TRACK;
  const WINDOW = 48;
  let best = hint;
  let bestDist = Infinity;
  for (let k = -WINDOW; k <= WINDOW; k += 1) {
    const i = (((hint + k) % count) + count) % count;
    const p = samples[i];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return { index: best, dist: Math.sqrt(bestDist), point: samples[best] };
}

/** Signed lateral offset from the centreline: positive is left of travel direction. */
export function lateralOffset(x, y, sample) {
  const dx = x - sample.x;
  const dy = y - sample.y;
  const nx = -Math.sin(sample.angle);
  const ny = Math.cos(sample.angle);
  return dx * nx + dy * ny;
}

/** The fastest safe speed at a sample, from its curvature: tight bends force braking. */
export function cornerSpeed(sample, topSpeed) {
  const bend = Math.abs(sample.curvature);
  if (bend < 0.0004) return topSpeed;
  return Math.min(topSpeed, Math.sqrt(420 / bend));
}

/** The corner name nearest to a lap fraction, for the HUD's "next corner" callout. */
export function cornerNameAt(fraction) {
  let name = CORNERS[0].name;
  for (const corner of CORNERS) {
    if (fraction >= corner.at) name = corner.name;
  }
  return name;
}
