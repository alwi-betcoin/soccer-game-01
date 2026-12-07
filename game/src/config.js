// Meridian Strikers vs Harbor Rovers — tuning constants and team data.
// One job: every number the rest of the game reads, in one place.
export const PITCH = {
  width: 1120,
  height: 640,
  marginX: 80,
  marginY: 80,
  goalWidth: 150,
  goalDepth: 34,
};

export const CANVAS = { width: 1280, height: 800 };

export const MATCH_SECONDS = 120;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Meridian Strikers',
    short: 'MER',
    shirt: '#e63946',
    shirtDark: '#a8232f',
    shorts: '#f4f1de',
    socks: '#e63946',
    attackDir: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'Harbor Rovers',
    short: 'HAR',
    shirt: '#2a6fdb',
    shirtDark: '#1b4a94',
    shorts: '#ffffff',
    socks: '#2a6fdb',
    attackDir: -1, // attacks the left-hand goal
  },
};

export const TUNING = {
  playerRadius: 15,
  ballRadius: 9,
  playerAccel: 1500,
  playerMaxSpeed: 250,
  sprintMultiplier: 1.45,
  staminaMax: 100,
  staminaDrainPerSecond: 34,
  staminaRegenPerSecond: 20,
  ballFriction: 0.62, // per second, exponential damping
  ballMaxSpeed: 900,
  passSpeed: 520,
  shotBaseSpeed: 620,
  shotChargeMax: 420,
  shotChargeSeconds: 0.9,
  tackleRadius: 30,
  tackleCooldown: 0.9,
  aiReaction: 0.12,
  goalkeeperRange: 90,
  kickoffCountdown: 3,
  goalBannerSeconds: 2.6,
  crowdCount: 420,
};

// Formation slots as fractions of pitch width/height from the team's own goal.
// [x, y] with x measured from the defending goal line toward the attack.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.28 },
  { role: 'DF', x: 0.24, y: 0.72 },
  { role: 'MF', x: 0.48, y: 0.5 },
  { role: 'FW', x: 0.68, y: 0.5 },
];
