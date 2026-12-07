// The screenshot scenes behind ?shot=start|play|goal|end. Each one stages a
// real world state — the same state a match reaches in play — then lets the
// world run a few steps so the players settle into natural poses. The same
// seed always gives the same frame.
import { PITCH } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_TITLE } from './world.js';

const STEP = 1 / 60;

/** A do-nothing input: the staged scenes need no human hands. */
const IDLE_INPUT = {
  moveVector: () => ({ x: 0, y: 0 }),
  isDown: () => false,
  wasPressed: () => false,
  mouse: { x: 0, y: 0, leftPressed: false, rightPressed: false, inside: false },
};

/** Run the world forward `seconds` with the idle input. */
function runFor(world, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) world.step(STEP, IDLE_INPUT);
}

/** Put a team into an attacking shape around (bx, by); the ball carrier leads. */
function attackingShape(world, teamId, bx, by) {
  const mates = world.teamPlayers(teamId);
  const spots = [
    [bx - 260, by - 120],
    [bx - 220, by + 130],
    [bx - 120, by - 60],
    [bx - 60, by + 90],
    [bx, by],
  ];
  mates.forEach((player, i) => {
    const [x, y] = spots[i];
    player.x = x;
    player.y = y;
    player.homeX = x;
    player.homeY = y;
    player.targetX = x;
    player.targetY = y;
  });
}

/** Spread a team out to defend its own goal against an attack at (bx, by). */
function defendingShape(world, teamId, bx, by) {
  const mates = world.teamPlayers(teamId);
  const spots = [
    [bx + 90, by - 20], // Keeper, a step off the line.
    [bx - 60, by - 170],
    [bx - 40, by + 180],
    [bx + 30, by - 260],
    [bx + 90, by + 230],
  ];
  mates.forEach((player, i) => {
    const [x, y] = spots[i];
    player.x = x;
    player.y = y;
    player.homeX = x;
    player.homeY = y;
    player.targetX = x;
    player.targetY = y;
  });
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Unknown names stage the title screen.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    world.resetMatch();
    world.startMatch();
    world.phase = 'play';
    world.score = [1, 0];
    world.clockSeconds = 72; // 01:12 on the clock.
    // Foxes attack the right goal: Kiko carries the ball at the edge of the
    // box, Danu supports, the Herons spread to defend and Nara comes off
    // her line.
    attackingShape(world, 0, 1000, 400);
    defendingShape(world, 1, 1000, 400);
    const kiko = world.teamPlayers(0).find((p) => p.role === 'striker');
    world.ball.owner = kiko;
    world.ball.x = kiko.x + 18;
    world.ball.y = kiko.y;
    world.ball.z = 0;
    world.crowd = 0.55;
    runFor(world, 0.5);
    return { screen: 'play' };
  }
  if (name === 'goal') {
    world.resetMatch();
    world.startMatch();
    world.phase = 'play';
    world.clockSeconds = 41; // 00:41 on the clock.
    world.score = [1, 1];
    attackingShape(world, 0, 1080, 400);
    defendingShape(world, 1, 1080, 400);
    // The ball is in the net: stage it just over the right goal line, then
    // let the world record the goal the way a real shot would.
    world.ball.owner = null;
    world.ball.x = PITCH.x + PITCH.width + 8;
    world.ball.y = PITCH.y + PITCH.height / 2 - 10;
    world.ball.z = 0;
    world.ball.vx = 120;
    world.ball.vy = 0;
    world.ball.vz = 0;
    world.scoreGoal(1); // Right line: team 0 scored, now 2–1.
    runFor(world, 0.6);
    return { screen: 'goal' };
  }
  if (name === 'end') {
    world.resetMatch();
    world.score = [3, 2];
    world.clockSeconds = 0;
    world.phase = PHASE_FULLTIME;
    world.banner = { text: 'FULL TIME', sub: world.finalResultText(), timer: 0 };
    world.ball.x = PITCH.x + PITCH.width / 2;
    world.ball.y = PITCH.y + PITCH.height / 2;
    world.ball.z = 0;
    world.ball.owner = null;
    world.crowd = 0.7;
    runFor(world, 0.8);
    return { screen: 'end' };
  }
  // start: the title screen over a lined-up pitch.
  world.resetMatch();
  world.phase = PHASE_TITLE;
  world.phaseTimer = 0;
  runFor(world, 2);
  return { screen: 'title' };
}
