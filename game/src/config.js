// SUNSET COAST GP — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Laps in one race. */
export const LAPS = 3;

/** Half the road width, in pixels. */
export const ROAD_HALF = 58;

/** Centreline control points of the Sunset Coast island circuit, in order. The
 *  shape is the game's signature: a long beach straight, a tight hairpin at the
 *  south point, S-curves through the palms, and a fast kink back to the start. */
export const TRACK_POINTS = [
  { x: 330, y: 118 },
  { x: 640, y: 96 },
  { x: 930, y: 104 },
  { x: 1092, y: 190 },
  { x: 1128, y: 360 },
  { x: 1042, y: 512 },
  { x: 872, y: 606 },
  { x: 660, y: 622 },
  { x: 470, y: 640 },
  { x: 300, y: 600 },
  { x: 178, y: 496 },
  { x: 138, y: 330 },
  { x: 196, y: 186 },
];

/** Cars you can pick. Same track, three different ways to drive it. */
export const CARS = [
  {
    id: 'comet',
    name: 'COMET',
    color: '#ff4d4d',
    dark: '#a11f1f',
    light: '#ffb3b3',
    topSpeed: 380,
    accel: 290,
    brake: 620,
    grip: 0.82,
    turn: 2.55,
    blurb: 'Top speed king, slides wide.',
  },
  {
    id: 'falcon',
    name: 'FALCON',
    color: '#3f8cff',
    dark: '#1c4f9e',
    light: '#bcd7ff',
    topSpeed: 350,
    accel: 265,
    brake: 640,
    grip: 0.94,
    turn: 2.8,
    blurb: 'Balanced everywhere. Safe pick.',
  },
  {
    id: 'bison',
    name: 'BISON',
    color: '#37c978',
    dark: '#157a3d',
    light: '#b8f2cf',
    topSpeed: 325,
    accel: 305,
    brake: 700,
    grip: 1.0,
    turn: 3.0,
    blurb: 'Grips hard, brakes latest.',
  },
];

/** The fourth car, driven only by the AI. */
export const AI_ONLY_CAR = {
  id: 'viper',
  name: 'VIPER',
  color: '#f2c94c',
  dark: '#9a7410',
  light: '#fbe89a',
  topSpeed: 365,
  accel: 275,
  brake: 630,
  grip: 0.88,
  turn: 2.7,
  blurb: 'Quick and nervous. Loves the S-curves.',
};

/** How fast the display speed reads: 1 px/s of road speed is this many km/h. */
export const KMH_PER_PX = 0.55;

/** Off-road (sand/grass) rules: heavy drag and a low speed cap. */
export const OFFROAD = { drag: 1.9, maxSpeed: 175 };

export const PALETTE = {
  water: '#0d4f63',
  waterDeep: '#093a4a',
  sand: '#e8d29a',
  grass: '#3f9e4d',
  grassDark: '#35853f',
  palm: '#2c7a35',
  asphalt: '#3a3f47',
  asphaltEdge: '#f4f6f8',
  curbRed: '#e5534b',
  curbWhite: '#f4f6f8',
  line: '#f2c94c',
  hud: '#10151d',
  hudPanel: 'rgba(13, 18, 26, 0.82)',
  text: '#f4f6f8',
  muted: '#aab4c0',
  gold: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best race time is kept between visits (this browser only). */
export const BEST_KEY = 'sunset-coast-gp.best';
