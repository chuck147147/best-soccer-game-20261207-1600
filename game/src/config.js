// Ember Rovers vs Azure Tide: every number that shapes the match lives here, so tuning
// the game means editing this file and nothing else.
export const VIEW = { width: 1280, height: 720 };

// The painted pitch, in world units (a real pitch is 105 x 68). Goals sit at x = 0 (home,
// Ember Rovers, red, attacks right) and x = 105 (away, Azure Tide, blue, attacks left).
export const PITCH = { width: 105, height: 68, goalY0: 29, goalY1: 39 };

// Where the painted pitch sits on the 1280x720 canvas. The painting is 1920x1280; we crop
// it to the touchlines (y 58..1222) so the painted goals stay in frame, then centre it.
export const PITCH_IMAGE = { srcX: 0, srcY: 58, srcW: 1920, srcH: 1164, dstX: 46.1, dstY: 0, dstW: 1187.7, dstH: 720 };
// World -> screen: the left touchline lands at x = 93.7, the right at 1186.1.
export const VIEW_OF_PITCH = { x0: 93.7, y0: 0, scaleX: 1092.4 / 105, scaleY: 720 / 68 };

export const MATCH_SECONDS = 120;
export const GOAL_BANNER_SECONDS = 3.0;

export const HOME = {
  key: 'home', name: 'Ember Rovers', short: 'EMBER', colour: '#d8232a',
  dark: '#8f1218', trim: '#ffffff', attack: +1, goalX: 0,
};
export const AWAY = {
  key: 'away', name: 'Azure Tide', short: 'AZURE', colour: '#1f6fd6',
  dark: '#0f3f8f', trim: '#ffffff', attack: -1, goalX: 105,
};

// Formation spots (fractions of the pitch, from each team's own goal). 6 a side: a
// goalkeeper, two defenders, two midfielders, one forward.
export const FORMATION = [
  { role: 'GK',  x: 0.04, y: 0.50, num: 1 },
  { role: 'DEF', x: 0.20, y: 0.28, num: 2 },
  { role: 'DEF', x: 0.20, y: 0.72, num: 3 },
  { role: 'MID', x: 0.42, y: 0.30, num: 7 },
  { role: 'MID', x: 0.42, y: 0.70, num: 8 },
  { role: 'FWD', x: 0.62, y: 0.50, num: 9 },
];

export const PLAYER = {
  radius: 1.05,          // world units; about 11 px on screen
  speed: 13.5,           // base run speed, units per second
  sprintSpeed: 19.5,
  accel: 90,             // how fast a player reaches their speed
  captureRadius: 1.7,    // how close a free ball must be to trap it
  tackleRadius: 1.9,     // how close a defender must stay to steal
  tackleSeconds: 0.35,   // how long the press must hold to win the ball
  staminaMax: 100,
  sprintDrain: 26,       // stamina per second while sprinting
  staminaRegen: 13,      // stamina per second while not sprinting
  tiredBelow: 25,        // below this a player runs at tiredSpeed
  tiredSpeed: 0.72,
};

export const BALL = {
  radius: 0.62,
  friction: 1.15,        // rolling drag, per second (exponential)
  airFriction: 0.30,     // drag while the ball is in the air
  gravity: 18,           // pulls a rising ball back down, units/s^2
  bounce: 0.45,          // how much height survives a bounce
  passSpeed: 27,
  shotSpeed: 30,         // plus up to 14 from a full charge
  shotRise: 9,           // vertical speed of a full-power shot
  maxTrapSpeed: 26,      // a ball faster than this cannot be trapped
};

export const AI = {
  shootRange: 14,        // shoot when this close to the goal
  shootCooldown: 2.2,    // seconds between AI shots
  passWhenPressed: 2.4,  // pass if a defender is this close
  passCooldown: 1.0,     // seconds a team waits between passes
  pressCount: 2,         // how many outfielders press the carrier
  gkDiveSpeed: 26,
};
