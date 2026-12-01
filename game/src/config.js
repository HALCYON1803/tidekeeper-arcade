// TIDEKEEPER tuning: every number the rules run on, in one place. The island is an ellipse
// in a 1280x720 sea; the lighthouse lamp sits at its heart. The tide is the clock: a full
// rise-and-fall lasts TIDE_PERIOD seconds, the beach shrinks as the water comes in, and
// salvage taken from the shallows at high tide pays TRIPLE.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;

export const ISLAND = { cx: 640, cy: 430, rx: 330, ry: 185 };
export const LAMP = { x: 640, y: 318 };
export const LIGHTHOUSE = { x: 640, y: 398, w: 74, h: 96 };

export const TIDE_PERIOD = 48;
export const TIDE_HIGH = 0.72;
export const TIDE_DANGER = 0.86;

export const PLAYER = {
  radius: 15,
  speed: 265,
  fireCooldown: 0.16,
  heatPerShot: 21,
  heatCool: 34,
  overheatLock: 1.15,
  boltSpeed: 940,
  boltRadius: 6,
};

export const WRAITH = {
  radius: 17,
  baseSpeed: 62,
  speedPerWave: 9,
  spawnIntervalBase: 1.5,
  spawnIntervalMin: 0.42,
  quotaBase: 7,
  quotaPerWave: 3,
};

export const FLOTSAM = {
  radius: 14,
  value: 50,
  dangerValue: 150,
  drift: 14,
  maxOnSea: 6,
  spawnEvery: 2.6,
};

export const SCORE = {
  kill: 100,
  nearMissSave: 50,
  salvage: 50,
  dangerSalvage: 150,
  waveClear: 250,
  graze: 10,
};

export const COMBO = { perKill: 1, perSalvage: 1, step: 4, cap: 8 };
export const FLAMES_START = 3;

export const COLORS = {
  seaDeep: '#06182e',
  sea: '#0a2a4a',
  seaLight: '#0f3a5e',
  foam: '#9fd8ef',
  sand: '#d9b380',
  sandWet: '#a97e4e',
  grass: '#3f7d4e',
  rock: '#5d6b7a',
  lamp: '#ffd166',
  lampHot: '#fff3c4',
  beam: '#ffe9a8',
  mara: '#ff8c42',
  maraDark: '#c85a1e',
  wraith: '#2b1d3a',
  wraithEye: '#ff4d6d',
  crate: '#e8a33d',
  crateDark: '#8a5a16',
  hud: '#eaf6ff',
  hudDim: '#9db8cc',
  danger: '#ff5964',
  good: '#7dffb2',
  panel: 'rgba(4, 18, 34, 0.78)',
  panelEdge: '#2a5a7a',
};

export const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  fire: ['Space'],
  start: ['Enter'],
  restart: ['KeyR'],
  pause: ['KeyP'],
  mute: ['KeyM'],
};
