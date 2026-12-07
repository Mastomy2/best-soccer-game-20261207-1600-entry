# Sunset Strikers — the best soccer game

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Mastomy2/best-soccer-game-20261207-1600-entry/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Mastomy2/best-soccer-game-20261207-1600-entry/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete, original 2D soccer game that plays offline in a desktop browser
from its own static files — no network request, no library, no build step.
Built for the make.fun bounty
[Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600).

**Sunset Strikers** pits the Ember Foxes (orange) against the Azure Herons
(teal) on a striped sunset pitch. Two-minute matches, five players a side
including a diving goalkeeper, a living crowd that erupts on every goal,
and a full-time whistle with a result screen.

## How to play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and open
http://localhost:8080). No install, no network.

| Control | Action |
| --- | --- |
| WASD / Arrow keys | Move your player (ringed in white) |
| Mouse click (left) | Pass toward the click / nearest teammate that way |
| X | Pass to the best-placed teammate |
| Space / right-click | Shoot at the opposing goal (hold nothing, it is instant) |
| Shift | Sprint (drains stamina, shown under your player) |
| Tab / Q | Switch to the teammate nearest the ball |
| P / Esc | Pause |
| R | Restart after full time |
| M | Mute / unmute |
| Enter | Kick off from the title screen |

## What is in the game

- A marked pitch: halfway line, centre circle and spot, penalty and
  six-yard boxes, corner arcs, two goals with nets.
- Two teams of five with distinct kits, numbers, names and roles
  (goalkeeper, defenders, midfielders, striker), plus a referee-free
  flow: kickoff after every goal, throw-in style reset on the touchline.
- A ball with real physics: friction, wall bounces, goal-mouth detection,
  rising shots with a shrinking shadow, and a short trail at speed.
- Passing, pressing, shooting and stamina: sprinting drains stamina and
  slows you when empty; teammates make runs; opponents press the carrier,
  tackle, and shoot when they smell a chance.
- Scoreboard and clock: score, match clock counting down from 2:00, goal
  flashes, and a full-time screen with the result and a restart prompt.
- Feel: goal banner, confetti, a crowd that jumps and cheers, a whistle,
  kick thumps and a cheer swell — all synthesised live with WebAudio,
  no audio files.
- Screenshots: `screenshots/` holds four real renders of this code
  (title, open play, goal celebration, full time), staged through
  `?shot=start|play|goal|end` in `game/src/shots.js`.

## Layout

- `game/index.html` — the page; loads `game/src/main.js` as a module.
- `game/src/config.js` — pitch size, teams, colours, match length.
- `game/src/random.js` — seeded random numbers (deterministic replays).
- `game/src/audio.js` — synthesised sounds (kick, whistle, crowd, click).
- `game/src/input.js` — keyboard and mouse state.
- `game/src/world.js` — match state, ball physics, AI, goals, clock.
- `game/src/render.js` — canvas drawing: pitch, crowd, players, HUD.
- `game/src/shots.js` — deterministic screenshot scenes.
- `game/src/main.js` — game loop and screen wiring.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json` with the vendored
  `vendor/makefun-game.ts` library; it also refuses screenshots whose
  short side is under 480 px or long side over 1280 px.
- `serve.ts` — a tiny static server for local play-testing.

## Hand-in check

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

It must exit 0 and write `out/dossier.json` beside `out/game/` and
`out/screenshots/`.
