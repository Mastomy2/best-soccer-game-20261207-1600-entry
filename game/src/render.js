// Sunset Strikers: everything the eye sees. The renderer only reads the
// world — it never changes it — and draws the sunset stadium, the striped
// pitch, the two teams, the ball, the crowd, the scoreboard and the screens.
import { BALL, COLORS, MATCH, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { PHASE_COUNTDOWN, PHASE_FULLTIME, PHASE_GOAL, PHASE_TITLE } from './world.js';
import { clamp, makeRandom, range } from './random.js';

const GOAL_CENTRE_Y = PITCH.y + PITCH.height / 2;
const GOAL_HALF = PITCH.goalWidth / 2;

export class Renderer {
  constructor(canvas, world) {
    this.canvas = canvas;
    this.world = world;
    this.ctx = canvas.getContext('2d');
    this.time = 0;
    this.crowdDots = this.buildCrowd(world.seed + 101);
  }

  /** One dot per spectator: stands on all four sides of the pitch. */
  buildCrowd(seed) {
    const random = makeRandom(seed);
    const dots = [];
    const palette = [COLORS.seatA, COLORS.seatB, COLORS.seatC, COLORS.seatD];
    const addRow = (x0, y0, x1, y1, count) => {
      for (let i = 0; i < count; i += 1) {
        dots.push({
          x: range(random, x0, x1),
          y: range(random, y0, y1),
          r: range(random, 2.2, 3.6),
          color: palette[Math.floor(random() * palette.length)],
          phase: range(random, 0, Math.PI * 2),
          speed: range(random, 6, 11),
        });
      }
    };
    addRow(20, 18, 1260, 104, 260); // Top stand, under the scoreboard strip.
    addRow(20, 706, 1260, 786, 260); // Bottom stand.
    addRow(8, 120, 74, 700, 70); // Left stand.
    addRow(1206, 120, 1272, 700, 70); // Right stand.
    return dots;
  }

  resize() {
    this.canvas.width = VIEW.width;
    this.canvas.height = VIEW.height;
  }

  draw(dt) {
    this.time += dt;
    const ctx = this.ctx;
    const world = this.world;
    this.drawSky(ctx);
    this.drawStands(ctx);
    this.drawPitch(ctx);
    this.drawGoals(ctx);
    this.drawPlayers(ctx);
    this.drawBall(ctx);
    this.drawConfetti(ctx);
    this.drawScoreboard(ctx);
    if (world.phase === PHASE_TITLE) this.drawTitle(ctx);
    else if (world.phase === PHASE_COUNTDOWN) this.drawCountdown(ctx);
    else if (world.phase === PHASE_GOAL) this.drawGoalBanner(ctx);
    else if (world.phase === PHASE_FULLTIME) this.drawFullTime(ctx);
    if (world.shotFlash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${(world.shotFlash / 0.12) * 0.18})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  drawSky(ctx) {
    const gradient = ctx.createLinearGradient(0, 0, 0, 130);
    gradient.addColorStop(0, COLORS.skyTop);
    gradient.addColorStop(0.55, COLORS.skyMid);
    gradient.addColorStop(1, COLORS.skyLow);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // The low sun, setting behind the top stand.
    const sun = ctx.createRadialGradient(640, 96, 4, 640, 96, 120);
    sun.addColorStop(0, 'rgba(255,236,170,0.95)');
    sun.addColorStop(0.35, 'rgba(255,180,90,0.55)');
    sun.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(480, 0, 320, 200);
    // Floodlight glows in the four corners.
    ctx.fillStyle = 'rgba(255,255,240,0.10)';
    for (const [x, y] of [[40, 30], [1240, 30], [40, 770], [1240, 770]]) {
      ctx.beginPath();
      ctx.arc(x, y, 46, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawStands(ctx) {
    const world = this.world;
    ctx.fillStyle = COLORS.standDark;
    ctx.fillRect(0, 0, VIEW.width, 118);
    ctx.fillRect(0, 700, VIEW.width, 100);
    ctx.fillRect(0, 118, 82, 582);
    ctx.fillRect(1198, 118, 82, 582);
    // Stand tiers: thin lighter bands.
    ctx.fillStyle = COLORS.standLight;
    ctx.fillRect(0, 56, VIEW.width, 6);
    ctx.fillRect(0, 742, VIEW.width, 6);
    // The crowd: dots that bounce higher as the excitement rises.
    const excitement = world.crowd;
    for (const dot of this.crowdDots) {
      const jump = Math.abs(Math.sin(this.time * dot.speed + dot.phase)) * excitement * 9;
      ctx.fillStyle = dot.color;
      ctx.globalAlpha = 0.55 + excitement * 0.45;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - jump, dot.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawPitch(ctx) {
    const { x, y, width, height } = PITCH;
    // Mowing stripes, alternating down the pitch.
    const stripes = 11;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? COLORS.grassA : COLORS.grassB;
      ctx.fillRect(x + (width / stripes) * i, y, width / stripes + 1, height);
    }
    // Surround: a darker apron just outside the lines.
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 10;
    ctx.strokeRect(x - 5, y - 5, width + 10, height + 10);
    // Chalk lines.
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = PITCH.lineWidth;
    ctx.strokeRect(x, y, width, height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(x + width / 2, y);
    ctx.lineTo(x + width / 2, y + height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + width / 2, y + height / 2, 82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.line;
    ctx.beginPath();
    ctx.arc(x + width / 2, y + height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes and corner arcs, both ends.
    for (const side of [0, 1]) {
      const gx = side === 0 ? x : x + width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(gx, gx + dir * 150), y + height / 2 - 190, 150, 380);
      ctx.strokeRect(Math.min(gx, gx + dir * 62), y + height / 2 - 110, 62, 220);
      ctx.beginPath();
      ctx.arc(gx + dir * 108, y + height / 2, 5, 0, Math.PI * 2);
      ctx.fill();
      // Penalty arc.
      ctx.beginPath();
      ctx.arc(gx + dir * 108, y + height / 2, 62, side === 0 ? -Math.PI / 3.4 : Math.PI - Math.PI / 3.4, side === 0 ? Math.PI / 3.4 : Math.PI + Math.PI / 3.4);
      ctx.stroke();
      // Corner arcs.
      for (const cy of [y, y + height]) {
        ctx.beginPath();
        ctx.arc(gx, cy, 16, side === 0 ? (cy === y ? 0 : -Math.PI / 2) : (cy === y ? Math.PI / 2 : Math.PI), side === 0 ? (cy === y ? Math.PI / 2 : 0) : (cy === y ? Math.PI : Math.PI / 2));
        ctx.stroke();
      }
    }
  }

  drawGoals(ctx) {
    const { x, y, width, height, goalDepth } = PITCH;
    for (const side of [0, 1]) {
      const gx = side === 0 ? x : x + width;
      const dir = side === 0 ? -1 : 1;
      const netX0 = Math.min(gx, gx + dir * goalDepth);
      // Net: a pale box behind the goal line, with a mesh.
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(netX0, GOAL_CENTRE_Y - GOAL_HALF, goalDepth, PITCH.goalWidth);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 6; i += 1) {
        const ny = GOAL_CENTRE_Y - GOAL_HALF + (PITCH.goalWidth / 6) * i;
        ctx.beginPath();
        ctx.moveTo(netX0, ny);
        ctx.lineTo(netX0 + goalDepth, ny);
        ctx.stroke();
      }
      for (let i = 1; i < 4; i += 1) {
        const nx = netX0 + (goalDepth / 4) * i;
        ctx.beginPath();
        ctx.moveTo(nx, GOAL_CENTRE_Y - GOAL_HALF);
        ctx.lineTo(nx, GOAL_CENTRE_Y + GOAL_HALF);
        ctx.stroke();
      }
      // Posts and crossbar, thick and white.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(gx, GOAL_CENTRE_Y - GOAL_HALF);
      ctx.lineTo(gx + dir * goalDepth, GOAL_CENTRE_Y - GOAL_HALF);
      ctx.moveTo(gx, GOAL_CENTRE_Y + GOAL_HALF);
      ctx.lineTo(gx + dir * goalDepth, GOAL_CENTRE_Y + GOAL_HALF);
      ctx.moveTo(gx, GOAL_CENTRE_Y - GOAL_HALF);
      ctx.lineTo(gx, GOAL_CENTRE_Y + GOAL_HALF);
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
  }

  drawPlayers(ctx) {
    const world = this.world;
    const ordered = [...world.players].sort((a, b) => a.y - b.y);
    for (const player of ordered) {
      const team = TEAMS[player.team];
      const isControlled = player.team === 0 && world.teamPlayers(0).indexOf(player) === world.controlled;
      const isCarrier = world.ball.owner === player;
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.30)';
      ctx.beginPath();
      ctx.ellipse(player.x, player.y + PLAYER.radius * 0.85, PLAYER.radius * 0.95, PLAYER.radius * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      // Controlled player: a pulsing white ring and a marker above.
      if (isControlled && world.phase !== PHASE_TITLE) {
        const pulse = 3 + Math.sin(this.time * 5) * 1.5;
        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(player.x, player.y, PLAYER.radius + 6 + pulse * 0.4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(player.x, player.y - PLAYER.radius - 16);
        ctx.lineTo(player.x - 6, player.y - PLAYER.radius - 26);
        ctx.lineTo(player.x + 6, player.y - PLAYER.radius - 26);
        ctx.closePath();
        ctx.fill();
      }
      // Body: kit colour with a darker rim and trim ring.
      ctx.fillStyle = team.kit;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.kitDark;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius - 4, 0, Math.PI * 2);
      ctx.stroke();
      // Facing tick: a small nose showing which way the player looks.
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.lineTo(player.x + player.face * (PLAYER.radius + 3), player.y);
      ctx.stroke();
      // Shirt number.
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(player.number), player.x, player.y + 0.5);
      // Diving keeper: stretched arms, drawn as a wider ellipse.
      if (player.diving > 0 && player.role === 'keeper') {
        ctx.strokeStyle = team.trim;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(player.x, player.y, PLAYER.radius + 8, PLAYER.radius * 0.55, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Stamina bar under the controlled player.
      if (isControlled && world.phase !== PHASE_TITLE) {
        const w = 44;
        const ratio = clamp(player.stamina / 100, 0, 1);
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(player.x - w / 2, player.y + PLAYER.radius + 8, w, 5);
        ctx.fillStyle = ratio > 0.3 ? '#7dff8a' : '#ff5c5c';
        ctx.fillRect(player.x - w / 2, player.y + PLAYER.radius + 8, w * ratio, 5);
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.font = '10px system-ui, sans-serif';
        ctx.fillText(player.name, player.x, player.y + PLAYER.radius + 24);
      }
      // Name tag for the carrier, so the eye finds the ball.
      if (isCarrier && !isControlled) {
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.fillText(player.name, player.x, player.y - PLAYER.radius - 12);
      }
    }
  }

  drawBall(ctx) {
    const ball = this.world.ball;
    const speed = Math.hypot(ball.vx, ball.vy);
    // Motion trail at speed.
    if (speed > 420 && !ball.owner) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ball.x - (ball.vx / speed) * 34, ball.y - (ball.vy / speed) * 34);
      ctx.lineTo(ball.x, ball.y);
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
    // Shadow stays on the ground; the ball lifts with its height.
    const lift = clamp(ball.z / BALL.maxRise, 0, 1);
    const shadowScale = 1 - lift * 0.35;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + BALL.radius * 0.7, BALL.radius * shadowScale, BALL.radius * 0.45 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = ball.y - ball.z;
    const radius = BALL.radius + lift * 2;
    ctx.fillStyle = '#f8f8f2';
    ctx.beginPath();
    ctx.arc(ball.x, by, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Patches: a centre pentagon and seams, so the ball reads at speed.
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(ball.x, by, radius * 0.34, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + this.time * 0.4;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(a) * radius * 0.72, by + Math.sin(a) * radius * 0.72, radius * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawConfetti(ctx) {
    for (const piece of this.world.confetti) {
      ctx.save();
      ctx.translate(piece.x, piece.y);
      ctx.rotate(piece.rot);
      ctx.globalAlpha = clamp(piece.life, 0, 1);
      ctx.fillStyle = piece.color;
      ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  drawScoreboard(ctx) {
    const world = this.world;
    const cx = VIEW.width / 2;
    const w = 430;
    const h = 64;
    const x = cx - w / 2;
    const y = 22;
    ctx.fillStyle = COLORS.board;
    ctx.strokeStyle = COLORS.boardEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Team names and the score.
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = TEAMS[0].kit;
    ctx.fillText('FOX', x + 62, y + h / 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`${world.score[0]}  –  ${world.score[1]}`, cx, y + h / 2 - 2);
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = TEAMS[1].kit;
    ctx.fillText('HER', x + w - 62, y + h / 2);
    // The clock, under the score, and the match label.
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = world.clockSeconds <= 15 && world.phase !== PHASE_TITLE ? '#ff5c5c' : COLORS.textDim;
    ctx.fillText(world.clockText(), cx, y + h - 12);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = COLORS.textDim;
    ctx.textAlign = 'left';
    ctx.fillText('SUNSET STRIKERS', 18, y + 18);
    ctx.textAlign = 'right';
    ctx.fillText(world.phase === PHASE_TITLE ? 'KICKOFF 2:00' : '2:00 MATCH', VIEW.width - 18, y + 18);
    ctx.textAlign = 'center';
  }

  panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(16,8,32,0.88)';
    ctx.strokeStyle = COLORS.boardEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 16);
    ctx.fill();
    ctx.stroke();
  }

  drawTitle(ctx) {
    ctx.fillStyle = 'rgba(20,9,43,0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    this.panel(ctx, 290, 180, 700, 440);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.fillText('SUNSET STRIKERS', 640, 258);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Ember Foxes  vs  Azure Herons  •  2:00 match', 640, 302);
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — move     Click — pass     X — pass upfield', 640, 352);
    ctx.fillText('Space / right-click — shoot     Shift — sprint     Tab — switch player', 640, 380);
    ctx.fillText('P — pause     R — restart     M — mute', 640, 408);
    ctx.fillStyle = '#7dff8a';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press ENTER to kick off', 640, 470);
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('First to the final whistle wins. Goals bring the crowd to its feet.', 640, 520);
    ctx.fillText('A complete original game — pitch, goals, two teams, ball,', 640, 552);
    ctx.fillText('scoreboard and clock, played offline in your browser.', 640, 576);
  }

  drawCountdown(ctx) {
    const world = this.world;
    ctx.fillStyle = 'rgba(20,9,43,0.35)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 120px system-ui, sans-serif';
    ctx.fillText(world.countdownText(), 640, 420);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText(world.phaseTimer < 0.1 ? 'Kickoff!' : 'Get ready…', 640, 480);
  }

  drawGoalBanner(ctx) {
    const world = this.world;
    const banner = world.banner;
    if (!banner) return;
    ctx.fillStyle = 'rgba(20,9,43,0.30)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    const pop = 1 + Math.sin(Math.min(1, world.phaseTimer * 4) * Math.PI) * 0.06;
    ctx.save();
    ctx.translate(640, 330);
    ctx.scale(pop, pop);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 96px system-ui, sans-serif';
    ctx.fillText(banner.text, 0, 0);
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(banner.sub, 640, 400);
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('The crowd is on its feet!', 640, 436);
  }

  drawFullTime(ctx) {
    const world = this.world;
    ctx.fillStyle = 'rgba(20,9,43,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    this.panel(ctx, 340, 220, 600, 330);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText('FULL TIME', 640, 300);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(`Ember Foxes ${world.score[0]}  –  ${world.score[1]} Azure Herons`, 640, 362);
    ctx.fillStyle = '#7dff8a';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(world.finalResultText(), 640, 410);
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press R to play again', 640, 470);
  }
}
