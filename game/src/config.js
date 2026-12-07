// Sunset Strikers: every number that shapes the match lives here, so tuning
// the game means editing this file and nothing else.
export const VIEW = { width: 1280, height: 800 };

// The pitch, in world units (the canvas maps the pitch into the view with a
// margin for the stands and the scoreboard strip on top).
export const PITCH = {
  x: 90,
  y: 128,
  width: 1100,
  height: 560,
  goalDepth: 34,
  goalWidth: 170,
  lineWidth: 3,
};

export const MATCH = {
  // A match lasts two minutes of play; the clock counts down to full time.
  lengthSeconds: 120,
  kickoffCountdownSeconds: 3,
  goalBannerSeconds: 2.2,
  playersPerTeam: 5,
  winByGoals: 0,
};

export const BALL = {
  radius: 9,
  friction: 0.985,
  wallBounce: 0.62,
  maxSpeed: 980,
  passSpeed: 520,
  shotSpeed: 880,
  // A shot rises: z is the ball's height above the pitch, drawn as a lift
  // with a shadow that stays on the ground.
  maxRise: 46,
};

export const PLAYER = {
  radius: 15,
  walkSpeed: 235,
  sprintSpeed: 330,
  sprintDrainPerSecond: 34,
  staminaRegenPerSecond: 16,
  tackleRadius: 30,
  // How close the ball must be for a player to trap it.
  trapRadius: 22,
  kickCooldownSeconds: 0.35,
};

export const TEAMS = [
  {
    id: 0,
    name: 'Ember Foxes',
    short: 'FOX',
    kit: '#ff7a1a',
    kitDark: '#c24e00',
    trim: '#ffd23e',
    socks: '#7a2d00',
    // Attacks the right-hand goal.
    attackDirection: 1,
    players: [
      { name: 'Riko', number: 1, role: 'keeper' },
      { name: 'Bara', number: 4, role: 'defender' },
      { name: 'Sinta', number: 6, role: 'defender' },
      { name: 'Danu', number: 8, role: 'midfield' },
      { name: 'Kiko', number: 9, role: 'striker' },
    ],
  },
  {
    id: 1,
    name: 'Azure Herons',
    short: 'HER',
    kit: '#19b8d6',
    kitDark: '#0a6d84',
    trim: '#e8fbff',
    socks: '#083e4d',
    // Attacks the left-hand goal.
    attackDirection: -1,
    players: [
      { name: 'Nara', number: 1, role: 'keeper' },
      { name: 'Timo', number: 3, role: 'defender' },
      { name: 'Luas', number: 5, role: 'defender' },
      { name: 'Mira', number: 7, role: 'midfield' },
      { name: 'Odin', number: 10, role: 'striker' },
    ],
  },
];

// Where each role lines up at kickoff, as fractions of the pitch from its own
// goal line (u) and from the top touchline (v). The keeper stands on the line.
export const FORMATION = {
  keeper: { u: 0.045, v: 0.5 },
  defender: { u: 0.24, v: 0.3 },
  midfield: { u: 0.42, v: 0.5 },
  striker: { u: 0.46, v: 0.62 },
};
export const FORMATION_VARIANTS = {
  defender: [0.3, 0.7],
  midfield: [0.38, 0.62],
  striker: [0.55, 0.72],
};

// The sunset palette: the stands, sky and floodlights around the pitch.
export const COLORS = {
  skyTop: '#2b1055',
  skyMid: '#e2543e',
  skyLow: '#ffb347',
  standDark: '#241536',
  standLight: '#3a2350',
  seatA: '#ff8a5c',
  seatB: '#ffd23e',
  seatC: '#19b8d6',
  seatD: '#f4f1e8',
  grassA: '#3f9e4d',
  grassB: '#379144',
  line: 'rgba(255,255,255,0.92)',
  net: 'rgba(255,255,255,0.85)',
  board: '#14092b',
  boardEdge: '#ffb347',
  text: '#ffffff',
  textDim: '#d8cfe8',
};
