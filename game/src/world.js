// Sunset Strikers: the match itself. World holds every moving part — the
// players, the ball, the clock, the score, the crowd's mood and the confetti
// — and steps it forward in fixed slices. Rendering lives in render.js and
// only reads this state, so a screenshot scene can stage a world and draw it.
import { BALL, COLORS, FORMATION, FORMATION_VARIANTS, MATCH, PITCH, PLAYER, TEAMS } from './config.js';
import { angleTo, clamp, distance, lerp, makeRandom, range } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

const STEP = 1 / 60;
const GOAL_MOUTH_HALF = PITCH.goalWidth / 2;
const GOAL_CENTRE_Y = PITCH.y + PITCH.height / 2;

export class World {
  constructor(seed = 7) {
    this.random = makeRandom(seed);
    this.seed = seed;
    this.phase = PHASE_TITLE;
    this.phaseTimer = 0;
    this.countdownSeconds = MATCH.kickoffCountdownSeconds;
    this.clockSeconds = MATCH.lengthSeconds;
    this.score = [0, 0];
    this.ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: 0 };
    this.players = [];
    this.controlled = 4; // Index into team 0's players; the striker starts on the ball.
    this.crowd = 0.25;
    this.confetti = [];
    this.banner = null;
    this.shotFlash = 0;
    this.goalScorer = null;
    this.events = { goal: -1, fullTime: false, kickoff: false, whistle: 0 };
    this.kickoffTeam = 0;
    this.buildPlayers();
    this.placeKickoff(0);
  }

  buildPlayers() {
    this.players = [];
    for (const team of TEAMS) {
      for (let i = 0; i < team.players.length; i += 1) {
        const def = team.players[i];
        this.players.push({
          team: team.id,
          index: i,
          name: def.name,
          number: def.number,
          role: def.role,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          face: team.attackDirection,
          stamina: 100,
          kickCooldown: 0,
          stealTimer: 0,
          homeX: 0,
          homeY: 0,
          targetX: 0,
          targetY: 0,
          speed: PLAYER.walkSpeed,
          diving: 0,
        });
      }
    }
  }

  teamPlayers(teamId) {
    return this.players.filter((p) => p.team === teamId);
  }

  /** Line every player up for a kickoff; `teamId` takes the ball. */
  placeKickoff(teamId) {
    this.kickoffTeam = teamId;
    for (const player of this.players) {
      const team = TEAMS[player.team];
      const spot = FORMATION[player.role];
      const variant = FORMATION_VARIANTS[player.role];
      let v = spot.v;
      if (variant) {
        const sameRole = this.teamPlayers(player.team).filter((p) => p.role === player.role);
        const slot = sameRole.indexOf(player);
        v = variant[slot % variant.length];
      }
      const u = player.role === 'keeper' ? spot.u : spot.u;
      const x = team.attackDirection === 1
        ? PITCH.x + u * PITCH.width
        : PITCH.x + (1 - u) * PITCH.width;
      const y = PITCH.y + v * PITCH.height;
      player.x = x;
      player.y = y;
      player.vx = 0;
      player.vy = 0;
      player.face = team.attackDirection;
      player.homeX = x;
      player.homeY = y;
      player.targetX = x;
      player.targetY = y;
      player.kickCooldown = 0;
      player.diving = 0;
    }
    // The kickoff striker stands on the ball at the centre spot.
    const striker = this.teamPlayers(teamId).find((p) => p.role === 'striker');
    striker.x = PITCH.x + PITCH.width / 2 - teamId * 0 + (TEAMS[teamId].attackDirection === 1 ? -26 : 26);
    striker.y = GOAL_CENTRE_Y;
    this.ball.x = PITCH.x + PITCH.width / 2;
    this.ball.y = GOAL_CENTRE_Y;
    this.ball.z = 0;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.owner = striker;
    this.ball.lastTouch = teamId;
    this.controlled = this.teamPlayers(0).findIndex((p) => p.role === 'striker');
    this.events.goal = -1;
  }

  resetMatch() {
    this.score = [0, 0];
    this.clockSeconds = MATCH.lengthSeconds;
    this.crowd = 0.25;
    this.confetti = [];
    this.banner = null;
    this.goalScorer = null;
    this.placeKickoff(0);
  }

  startMatch() {
    this.resetMatch();
    this.phase = PHASE_COUNTDOWN;
    this.phaseTimer = 0;
    this.countdownSeconds = MATCH.kickoffCountdownSeconds;
    this.events.whistle = 1;
  }

  /** Begin the countdown after a goal; `teamId` conceded, so they kick off. */
  kickoffAfterGoal(concededTeam) {
    this.placeKickoff(concededTeam);
    this.phase = PHASE_COUNTDOWN;
    this.phaseTimer = 0;
    this.countdownSeconds = 1.2;
    this.events.kickoff = true;
  }

  goalCentreX(teamId) {
    // The goal team `teamId` attacks: team 0 attacks the right-hand goal.
    return teamId === 0 ? PITCH.x + PITCH.width : PITCH.x;
  }

  goalDirection(teamId) {
    return TEAMS[teamId].attackDirection;
  }

  /** The nearest player of `teamId` to a point, optionally excluding one. */
  nearestPlayer(teamId, x, y, exclude = null) {
    let best = null;
    let bestDistance = Infinity;
    for (const player of this.teamPlayers(teamId)) {
      if (player === exclude) continue;
      const d = distance(player.x, player.y, x, y);
      if (d < bestDistance) {
        bestDistance = d;
        best = player;
      }
    }
    return best;
  }

  carrier() {
    return this.ball.owner;
  }

  teamHasBall(teamId) {
    return this.ball.owner !== null && this.ball.owner.team === teamId;
  }

  // ---- actions the controlled player (and the AI) can take ----

  /** Pass from `player` toward the best teammate in `angle` (radians). */
  passBall(player, angle) {
    if (this.ball.owner !== player || player.kickCooldown > 0) return false;
    const mates = this.teamPlayers(player.team).filter((p) => p !== player);
    let best = null;
    let bestScore = -Infinity;
    for (const mate of mates) {
      const a = angleTo(player.x, player.y, mate.x, mate.y);
      let diff = Math.abs(a - angle);
      if (diff > Math.PI) diff = 2 * Math.PI - diff;
      // Prefer a mate roughly in the aimed direction, far upfield, and open.
      const nearestFoe = this.nearestPlayer(1 - player.team, mate.x, mate.y);
      const foeDistance = nearestFoe ? distance(mate.x, mate.y, nearestFoe.x, nearestFoe.y) : 999;
      const forward = (mate.x - player.x) * TEAMS[player.team].attackDirection;
      const score = -diff * 220 + forward * 0.55 + Math.min(foeDistance, 220) * 0.6;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (!best) return false;
    const lead = 0.35;
    const tx = best.x + best.vx * lead;
    const ty = best.y + best.vy * lead;
    const a = angleTo(player.x, player.y, tx, ty);
    const d = distance(player.x, player.y, tx, ty);
    const speed = Math.min(BALL.passSpeed, 300 + d * 1.1);
    this.launchBall(player, a, speed, 0);
    return true;
  }

  /** Shoot from `player` at the goal they attack, with a rising ball. */
  shootBall(player) {
    if (this.ball.owner !== player || player.kickCooldown > 0) return false;
    const goalX = this.goalCentreX(player.team);
    const aimY = GOAL_CENTRE_Y + range(this.random, -GOAL_MOUTH_HALF + 18, GOAL_MOUTH_HALF - 18);
    const a = angleTo(player.x, player.y, goalX, aimY);
    const d = distance(player.x, player.y, goalX, aimY);
    const speed = Math.min(BALL.shotSpeed, 520 + d * 0.9);
    this.launchBall(player, a, speed, range(this.random, 26, BALL.maxRise));
    this.shotFlash = 0.12;
    return true;
  }

  launchBall(player, angle, speed, rise) {
    this.ball.owner = null;
    this.ball.x = player.x + Math.cos(angle) * (PLAYER.radius + BALL.radius + 2);
    this.ball.y = player.y + Math.sin(angle) * (PLAYER.radius + BALL.radius + 2);
    this.ball.vx = Math.cos(angle) * speed;
    this.ball.vy = Math.sin(angle) * speed;
    this.ball.vz = rise * 3.2;
    this.ball.lastTouch = player.team;
    player.kickCooldown = PLAYER.kickCooldownSeconds;
  }

  // ---- the step ----

  /** Advance the world by `dt` seconds. `input` drives the controlled player. */
  step(dt, input) {
    this.events.goal = -1;
    this.events.fullTime = false;
    this.events.kickoff = false;
    this.events.whistle = 0;
    this.shotFlash = Math.max(0, this.shotFlash - dt);
    this.crowd = Math.max(0.12, this.crowd - dt * 0.06);
    this.updateConfetti(dt);

    if (this.phase === PHASE_TITLE || this.phase === PHASE_FULLTIME) {
      this.idleDrift(dt);
      return;
    }
    if (this.phase === PHASE_COUNTDOWN) {
      this.phaseTimer += dt;
      if (this.phaseTimer >= this.countdownSeconds) {
        this.phase = PHASE_PLAY;
        this.events.whistle = 1;
      }
      return;
    }
    if (this.phase === PHASE_GOAL) {
      this.phaseTimer += dt;
      this.celebrateDrift(dt);
      if (this.phaseTimer >= MATCH.goalBannerSeconds) {
        this.banner = null;
        this.kickoffAfterGoal(1 - this.goalScorer);
      }
      return;
    }

    // PHASE_PLAY
    this.clockSeconds -= dt;
    if (this.clockSeconds <= 0) {
      this.clockSeconds = 0;
      this.phase = PHASE_FULLTIME;
      this.banner = { text: 'FULL TIME', sub: this.finalResultText(), timer: 0 };
      this.events.fullTime = true;
      this.events.whistle = 3;
      return;
    }

    for (const player of this.players) {
      player.kickCooldown = Math.max(0, player.kickCooldown - dt);
      player.stealTimer = Math.max(0, player.stealTimer - dt);
      player.diving = Math.max(0, player.diving - dt);
    }

    this.controlledPlayerAction(dt, input);
    this.updateAi(dt);
    this.movePlayers(dt);
    this.separatePlayers();
    this.updateBall(dt);
    this.checkGoal();
    this.checkOutOfBounds();
  }

  finalResultText() {
    const [home, away] = this.score;
    if (home > away) return `Ember Foxes win ${home}–${away}`;
    if (away > home) return `Azure Herons win ${away}–${home}`;
    return `Honours even at ${home}–${away}`;
  }

  /** The controlled player's movement, pass, shoot, sprint and switching. */
  controlledPlayerAction(dt, input) {
    const team = this.teamPlayers(0);
    let me = team[this.controlled];
    if (!me) {
      this.controlled = 0;
      me = team[0];
    }
    // Switch control with Tab or Q: to the teammate nearest the ball.
    if (input.wasPressed('Tab') || input.wasPressed('KeyQ')) {
      const nearest = this.nearestPlayer(0, this.ball.x, this.ball.y, me);
      if (nearest) this.controlled = team.indexOf(nearest);
      me = team[this.controlled];
    }
    const move = input.moveVector();
    const sprinting = (input.isDown('ShiftLeft') || input.isDown('ShiftRight')) && me.stamina > 1 && (move.x !== 0 || move.y !== 0);
    me.speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    if (me.stamina <= 12) me.speed = PLAYER.walkSpeed * 0.85;
    me.stamina = clamp(me.stamina + (sprinting ? -PLAYER.sprintDrainPerSecond : PLAYER.staminaRegenPerSecond) * dt, 0, 100);
    me.vx = move.x * me.speed;
    me.vy = move.y * me.speed;
    if (move.x !== 0 || move.y !== 0) me.face = move.x !== 0 ? Math.sign(move.x) : me.face;
    me.targetX = me.x + move.x * 40;
    me.targetY = me.y + move.y * 40;

    if (this.ball.owner === me) {
      if (input.mouse.leftPressed) {
        const angle = angleTo(me.x, me.y, input.mouse.x, input.mouse.y);
        this.passBall(me, angle);
      } else if (input.wasPressed('KeyX')) {
        // Pass upfield toward the best-placed mate.
        this.passBall(me, me.face > 0 ? 0 : Math.PI);
      } else if (input.wasPressed('Space') || input.mouse.rightPressed) {
        this.shootBall(me);
      }
    }
  }

  /** Every non-controlled player: chase, press, support, shoot, keep goal. */
  updateAi(dt) {
    const ball = this.ball;
    const carrier = ball.owner;
    for (const player of this.players) {
      if (player.team === 0 && this.teamPlayers(0).indexOf(player) === this.controlled) continue;
      const team = TEAMS[player.team];
      const hasBall = carrier !== null && carrier.team === player.team;
      const isCarrier = carrier === player;

      if (player.role === 'keeper') {
        this.keeperThink(player, dt);
        continue;
      }
      if (isCarrier) {
        this.carrierThink(player, dt);
        continue;
      }
      if (ball.owner === null) {
        // Loose ball: the nearest of each team chases it, the rest hold shape.
        const nearest = this.nearestPlayer(player.team, ball.x, ball.y);
        if (nearest === player) {
          player.targetX = ball.x + ball.vx * 0.18;
          player.targetY = ball.y + ball.vy * 0.18;
          player.speed = PLAYER.sprintSpeed * 0.96;
        } else {
          this.holdShape(player, hasBall);
        }
        continue;
      }
      if (hasBall) {
        // Support the carrier: push upfield into space, ahead of the ball.
        const push = team.attackDirection * 90;
        player.targetX = clamp(player.homeX + push, PITCH.x + 30, PITCH.x + PITCH.width - 30);
        player.targetY = clamp(player.homeY + (ball.y - GOAL_CENTRE_Y) * 0.35, PITCH.y + 30, PITCH.y + PITCH.height - 30);
        player.speed = PLAYER.walkSpeed;
      } else {
        // Defending: the closest presses the carrier, the rest fall back.
        const nearest = this.nearestPlayer(player.team, ball.x, ball.y);
        if (nearest === player) {
          player.targetX = ball.x;
          player.targetY = ball.y;
          player.speed = PLAYER.sprintSpeed * 0.98;
          this.tryTackle(player, carrier);
        } else {
          this.holdShape(player, false);
        }
      }
    }
  }

  holdShape(player, attacking) {
    const team = TEAMS[player.team];
    const shift = attacking ? team.attackDirection * 55 : -team.attackDirection * 35;
    player.targetX = clamp(player.homeX + shift, PITCH.x + 24, PITCH.x + PITCH.width - 24);
    player.targetY = clamp(player.homeY + (this.ball.y - GOAL_CENTRE_Y) * 0.22, PITCH.y + 24, PITCH.y + PITCH.height - 24);
    player.speed = PLAYER.walkSpeed;
  }

  keeperThink(player, dt) {
    const ball = this.ball;
    const ownGoalX = this.goalCentreX(1 - player.team);
    const goalY = GOAL_CENTRE_Y;
    // Track the ball along the line, staying a step off it.
    const trackY = clamp(ball.y, goalY - GOAL_MOUTH_HALF + 12, goalY + GOAL_MOUTH_HALF - 12);
    const offLine = 26;
    player.targetX = ownGoalX + (player.team === 0 ? offLine : -offLine);
    player.targetY = lerp(player.y, trackY, 0.12);
    player.speed = PLAYER.walkSpeed;
    // Dive at a fast ball heading for the goal.
    if (ball.owner === null && ball.z < 30) {
      const headingForGoal = player.team === 0 ? ball.vx < -260 : ball.vx > 260;
      const close = distance(ball.x, ball.y, ownGoalX, goalY) < 260;
      if (headingForGoal && close && player.diving <= 0) {
        const interceptY = clamp(ball.y + ball.vy * 0.25, goalY - GOAL_MOUTH_HALF, goalY + GOAL_MOUTH_HALF);
        player.targetY = interceptY;
        player.targetX = ownGoalX + (player.team === 0 ? 6 : -6);
        player.speed = PLAYER.sprintSpeed * 1.15;
        player.diving = 0.45;
      }
    }
    // A keeper with the ball at their feet clears it upfield after a beat.
    if (ball.owner === player && player.kickCooldown <= 0) {
      const upfield = TEAMS[player.team].attackDirection;
      this.passBall(player, upfield > 0 ? range(this.random, -0.5, 0.5) : Math.PI + range(this.random, -0.5, 0.5));
    }
  }

  carrierThink(player, dt) {
    const goalX = this.goalCentreX(player.team);
    const dGoal = distance(player.x, player.y, goalX, GOAL_CENTRE_Y);
    const nearestFoe = this.nearestPlayer(1 - player.team, player.x, player.y);
    const foeDistance = nearestFoe ? distance(player.x, player.y, nearestFoe.x, nearestFoe.y) : 999;
    // Shoot when close and the lane is there; dribble upfield otherwise.
    if (dGoal < 300 && player.kickCooldown <= 0 && this.random() < dt * 2.2) {
      this.shootBall(player);
      return;
    }
    if (foeDistance < 55 && player.kickCooldown <= 0 && this.random() < dt * 1.6) {
      const upfield = TEAMS[player.team].attackDirection > 0 ? 0 : Math.PI;
      this.passBall(player, upfield + range(this.random, -0.7, 0.7));
      return;
    }
    const attackX = goalX - TEAMS[player.team].attackDirection * 60;
    player.targetX = attackX;
    player.targetY = clamp(player.y + range(this.random, -14, 14), PITCH.y + 24, PITCH.y + PITCH.height - 24);
    player.speed = foeDistance < 90 ? PLAYER.sprintSpeed * 0.92 : PLAYER.walkSpeed * 1.05;
  }

  /** A defender overlapping the carrier wins the ball back after a short duel. */
  tryTackle(player, carrier) {
    if (!carrier || player.kickCooldown > 0) return;
    const d = distance(player.x, player.y, carrier.x, carrier.y);
    if (d < PLAYER.tackleRadius) {
      player.stealTimer += STEP;
      if (player.stealTimer > 0.22) {
        player.stealTimer = 0;
        this.stealBall(player, carrier);
      }
    } else {
      player.stealTimer = 0;
    }
  }

  stealBall(player, carrier) {
    const a = angleTo(carrier.x, carrier.y, player.x, player.y);
    this.ball.owner = null;
    this.ball.x = carrier.x + Math.cos(a) * (PLAYER.radius + BALL.radius + 2);
    this.ball.y = carrier.y + Math.sin(a) * (PLAYER.radius + BALL.radius + 2);
    this.ball.vx = Math.cos(a) * 170;
    this.ball.vy = Math.sin(a) * 170;
    this.ball.vz = 0;
    this.ball.lastTouch = player.team;
    player.kickCooldown = PLAYER.kickCooldownSeconds;
    carrier.kickCooldown = Math.max(carrier.kickCooldown, 0.3);
    if (player.team === 0) {
      // Control follows the steal.
      this.controlled = this.teamPlayers(0).indexOf(player);
    }
  }

  movePlayers(dt) {
    for (const player of this.players) {
      const isControlled = player.team === 0 && this.teamPlayers(0).indexOf(player) === this.controlled;
      if (!isControlled) {
        const dx = player.targetX - player.x;
        const dy = player.targetY - player.y;
        const d = Math.hypot(dx, dy);
        if (d > 4) {
          const speed = Math.min(player.speed, d / dt);
          player.vx = (dx / d) * speed;
          player.vy = (dy / d) * speed;
          if (Math.abs(dx) > 2) player.face = Math.sign(dx);
        } else {
          player.vx = 0;
          player.vy = 0;
        }
      }
      player.x = clamp(player.x + player.vx * dt, PITCH.x - 6, PITCH.x + PITCH.width + 6);
      player.y = clamp(player.y + player.vy * dt, PITCH.y - 6, PITCH.y + PITCH.height + 6);
      // Keep everyone out of the goals themselves.
      if (player.x < PITCH.x && Math.abs(player.y - GOAL_CENTRE_Y) < GOAL_MOUTH_HALF) player.x = PITCH.x;
      if (player.x > PITCH.x + PITCH.width && Math.abs(player.y - GOAL_CENTRE_Y) < GOAL_MOUTH_HALF) player.x = PITCH.x + PITCH.width;
    }
  }

  separatePlayers() {
    for (let i = 0; i < this.players.length; i += 1) {
      for (let j = i + 1; j < this.players.length; j += 1) {
        const a = this.players[i];
        const b = this.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = PLAYER.radius * 2 - 4;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  updateBall(dt) {
    const ball = this.ball;
    if (ball.owner) {
      const owner = ball.owner;
      const a = owner.vx !== 0 || owner.vy !== 0 ? Math.atan2(owner.vy, owner.vx) : owner.face > 0 ? 0 : Math.PI;
      ball.x = owner.x + Math.cos(a) * (PLAYER.radius + 2);
      ball.y = owner.y + Math.sin(a) * (PLAYER.radius + 2);
      ball.z = Math.max(0, ball.z - dt * 60);
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      return;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;
    if (ball.z > 0) ball.vz -= 520 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
    ball.vx *= Math.pow(BALL.friction, dt * 60);
    ball.vy *= Math.pow(BALL.friction, dt * 60);
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > BALL.maxSpeed) {
      ball.vx = (ball.vx / speed) * BALL.maxSpeed;
      ball.vy = (ball.vy / speed) * BALL.maxSpeed;
    }
    // A loose ball is trapped by the first player close enough and slow enough.
    if (speed < 430 && ball.z < 18) {
      for (const player of this.players) {
        const trap = player.role === 'keeper' ? 30 : PLAYER.trapRadius;
        if (distance(player.x, player.y, ball.x, ball.y) < trap) {
          ball.owner = player;
          ball.vx = 0;
          ball.vy = 0;
          ball.vz = 0;
          ball.lastTouch = player.team;
          if (player.team === 0) this.controlled = this.teamPlayers(0).indexOf(player);
          break;
        }
      }
    }
  }

  checkGoal() {
    const ball = this.ball;
    if (ball.owner) return;
    const inMouth = Math.abs(ball.y - GOAL_CENTRE_Y) < GOAL_MOUTH_HALF - 2;
    if (!inMouth) return;
    // A ball crossing the line above the crossbar (z over 40) rattles the bar
    // and drops back into play instead of counting.
    if (ball.z > 40) {
      if (ball.x < PITCH.x - 2) {
        ball.x = PITCH.x - 2;
        ball.vx = Math.abs(ball.vx) * 0.35;
        ball.vz = -Math.abs(ball.vz) * 0.5;
      } else if (ball.x > PITCH.x + PITCH.width + 2) {
        ball.x = PITCH.x + PITCH.width + 2;
        ball.vx = -Math.abs(ball.vx) * 0.35;
        ball.vz = -Math.abs(ball.vz) * 0.5;
      }
      return;
    }
    // Left line is team 1's goal (team 0 scores there); right line is team
    // 0's goal (team 1 scores there).
    if (ball.x < PITCH.x - 2) {
      this.scoreGoal(0);
    } else if (ball.x > PITCH.x + PITCH.width + 2) {
      this.scoreGoal(1);
    }
  }

  scoreGoal(goalIndex) {
    // goalIndex 0: the ball crossed the left line, into the goal team 0
    // defends (they attack right), so team 1 scored. goalIndex 1: the right
    // line, into the goal team 1 defends, so team 0 scored.
    const scoringTeam = goalIndex === 0 ? 1 : 0;
    this.score[scoringTeam] += 1;
    this.goalScorer = scoringTeam;
    this.phase = PHASE_GOAL;
    this.phaseTimer = 0;
    const scorerName = TEAMS[scoringTeam].name;
    this.banner = {
      text: 'GOAL!',
      sub: `${scorerName} score — ${this.score[0]} : ${this.score[1]}`,
      timer: MATCH.goalBannerSeconds,
    };
    this.events.goal = scoringTeam;
    this.events.whistle = 1;
    this.crowd = 1;
    this.spawnConfetti(goalIndex === 0 ? PITCH.x + 10 : PITCH.x + PITCH.width - 10);
    this.ball.owner = null;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
  }

  spawnConfetti(x) {
    const colors = ['#ffd23e', '#ff7a1a', '#19b8d6', '#ffffff', '#ff5c8a'];
    for (let i = 0; i < 110; i += 1) {
      this.confetti.push({
        x: x + range(this.random, -30, 30),
        y: GOAL_CENTRE_Y + range(this.random, -70, 70),
        vx: range(this.random, -160, 160),
        vy: range(this.random, -260, -40),
        size: range(this.random, 4, 9),
        color: colors[Math.floor(this.random() * colors.length)],
        life: range(this.random, 1.2, 2.4),
        rot: range(this.random, 0, Math.PI * 2),
        spin: range(this.random, -6, 6),
      });
    }
  }

  updateConfetti(dt) {
    for (const piece of this.confetti) {
      piece.vy += 420 * dt;
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.rot += piece.spin * dt;
      piece.life -= dt;
    }
    this.confetti = this.confetti.filter((p) => p.life > 0 && p.y < PITCH.y + PITCH.height + 80);
  }

  checkOutOfBounds() {
    const ball = this.ball;
    if (ball.owner) return;
    const left = PITCH.x;
    const right = PITCH.x + PITCH.width;
    const top = PITCH.y;
    const bottom = PITCH.y + PITCH.height;
    const inMouth = Math.abs(ball.y - GOAL_CENTRE_Y) < GOAL_MOUTH_HALF;
    // Goal lines outside the mouth act as a wall (the ball stays in play).
    if (!inMouth) {
      if (ball.x < left) {
        ball.x = left;
        ball.vx = Math.abs(ball.vx) * BALL.wallBounce;
      } else if (ball.x > right) {
        ball.x = right;
        ball.vx = -Math.abs(ball.vx) * BALL.wallBounce;
      }
    }
    // Touchlines: a throw-in — the ball comes back into play near where it
    // went out, loose, for the nearest players to chase.
    if (ball.y < top) {
      ball.y = top + 24;
      ball.vy = Math.abs(ball.vy) * 0.3;
    } else if (ball.y > bottom) {
      ball.y = bottom - 24;
      ball.vy = -Math.abs(ball.vy) * 0.3;
    }
  }

  /** Gentle drift on the title and full-time screens: players mill about. */
  idleDrift(dt) {
    for (const player of this.players) {
      player.x = clamp(player.homeX + Math.sin(this.phaseTimer * 0.4 + player.index) * 6, PITCH.x, PITCH.x + PITCH.width);
      player.y = clamp(player.homeY + Math.cos(this.phaseTimer * 0.33 + player.index * 2) * 6, PITCH.y, PITCH.y + PITCH.height);
    }
    this.phaseTimer += dt;
  }

  /** During a goal celebration the scorer's team jumps and the crowd roars. */
  celebrateDrift(dt) {
    for (const player of this.players) {
      const jumping = player.team === this.goalScorer;
      player.y = player.homeY + (jumping ? -Math.abs(Math.sin(this.phaseTimer * 9)) * 14 : 0);
    }
  }

  /** Seconds left, as "M:SS". */
  clockText() {
    const total = Math.max(0, Math.ceil(this.clockSeconds));
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }

  /** Countdown number shown during kickoff (3, 2, 1). */
  countdownText() {
    const left = this.countdownSeconds - this.phaseTimer;
    return String(Math.max(1, Math.ceil(left)));
  }
}
