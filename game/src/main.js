// Sunset Strikers: the entry point the browser loads. It wires the world,
// the renderer, the input and the sounds together, runs the game loop, and
// stages the ?shot= scenes for screenshots. No network request is made.
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { stageShot } from './shots.js';
import { World, PHASE_FULLTIME, PHASE_PLAY, PHASE_TITLE } from './world.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7) || 7;

const world = new World(seed);
const renderer = new Renderer(canvas, world);
renderer.resize();
const input = new Input(canvas);
const sounds = new SoundBank();
input.onFirstGesture = () => sounds.unlock();
input.onKey = (code) => {
  if (code === 'KeyM') {
    const muted = sounds.toggleMute();
    setStatus(muted ? 'Sound muted.' : 'Sound on.');
  }
};

function setStatus(text) {
  if (statusLine) statusLine.textContent = text;
}

let paused = false;
let lastTime = performance.now();
let previousOwner = null;
let previousPhase = world.phase;

function setPaused(value) {
  paused = value;
  setStatus(value ? 'Paused. Press P to resume.' : 'Playing.');
}

function handleMenuKeys() {
  if (input.wasPressed('Enter') && world.phase === PHASE_TITLE) {
    sounds.click();
    world.startMatch();
    setStatus('Kickoff! Ember Foxes against Azure Herons.');
  }
  if (input.wasPressed('KeyR') && (world.phase === PHASE_FULLTIME || paused)) {
    sounds.click();
    world.startMatch();
    setPaused(false);
    setStatus('Kickoff! Ember Foxes against Azure Herons.');
  }
  if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
    if (world.phase === PHASE_PLAY) setPaused(!paused);
  }
}

/** Play the sounds the world's latest events ask for. */
function playEvents() {
  if (world.events.whistle === 1) sounds.whistle(1);
  if (world.events.whistle === 3) sounds.whistle(3);
  if (world.events.goal >= 0) {
    sounds.cheer();
    sounds.whistle(1);
    setStatus(`Goal! ${world.banner ? world.banner.sub : ''}`);
  }
  if (world.events.fullTime) {
    setStatus(`Full time. ${world.finalResultText()}. Press R to play again.`);
  }
  // A kick: the ball just left a player's feet.
  if (previousOwner !== null && world.ball.owner === null && world.phase === PHASE_PLAY) {
    sounds.kick(1);
  }
  // A trap: the ball just settled at a player's feet.
  if (previousOwner === null && world.ball.owner !== null && world.phase === PHASE_PLAY) {
    sounds.kick(0.4);
  }
  previousOwner = world.ball.owner;
  previousPhase = world.phase;
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  handleMenuKeys();
  if (!paused) {
    world.step(dt, input);
    playEvents();
  }
  renderer.draw(paused ? 0 : dt);
  if (paused) drawPaused();
  input.endFrame();
  requestAnimationFrame(frame);
}

function drawPaused() {
  const ctx = renderer.ctx;
  ctx.fillStyle = 'rgba(20,9,43,0.55)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('PAUSED', canvas.width / 2, canvas.height / 2);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#d8cfe8';
  ctx.fillText('Press P to resume', canvas.width / 2, canvas.height / 2 + 44);
}

// A screenshot scene: stage the world, draw a few frames so the canvas is
// settled, then signal the screenshot tool that the frame is ready.
if (shotName) {
  stageShot(shotName, world);
  for (let i = 0; i < 3; i += 1) renderer.draw(1 / 60);
  window.__shotReady = true;
  setStatus(`Sunset Strikers, ${shotName} scene.`);
} else {
  setStatus('Sunset Strikers. Press Enter to kick off.');
  requestAnimationFrame(frame);
}
