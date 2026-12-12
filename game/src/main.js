// Boot and heartbeat: wires input, world, painting and sound together,
// runs the frame loop, turns world events into chimes and sparks, and
// offers a demo mode (?demo=SECONDS&garden=N) where the careful gardener
// autopilot plays on its own — handy for watching, and for screenshots.

import { VIEW } from './config.js';
import { HedgeRun } from './world.js';
import { SoundBank } from './audio.js';
import { GardenInput } from './input.js';
import { drawScene, screenToCell, boonCardX, BOON_CARD, cameraFor } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261212;
const run = new HedgeRun(seed);
const sound = new SoundBank();
const particles = [];
let demo = params.has('demo');
let lastStepAt = 0;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function burst(cellX, cellY, color, count = 16, speed = 90) {
  // Particles live in screen space; convert from the garden cell.
  const cam = { x: 0, y: 0 };
  void cam;
  const px = (cellX + 0.5) * VIEW.cell - cameraOffset.x;
  const py = (cellY + 0.5) * VIEW.cell - cameraOffset.y;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    particles.push({
      x: px, y: py,
      vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 34,
      size: 1.6 + Math.random() * 2.6,
      life: 0.55 + Math.random() * 0.6, maxLife: 1.1, color,
    });
  }
}

// Mirrors render's camera so bursts land on the right stones.
const cameraOffset = { x: 0, y: 0 };
function refreshCameraOffset() {
  const cam = cameraFor(run);
  cameraOffset.x = cam.x * VIEW.cell;
  cameraOffset.y = cam.y * VIEW.cell;
}

function handleEvents() {
  for (const event of run.events) {
    if (event.type === 'footstep') sound.footstep(input.hurry);
    else if (event.type === 'bump') sound.bump();
    else if (event.type === 'lantern') {
      sound.lantern(event.chain);
      burst(event.x, event.y, '#ffd97a', 22, 110);
    } else if (event.type === 'gateOpen') {
      sound.gateOpen();
      burst(run.gate.x, run.gate.y, '#ffe9a3', 34, 130);
    } else if (event.type === 'keeperTouch') {
      sound.keeperTouch();
      burst(event.x, event.y, '#e05a4e', 20, 100);
    } else if (event.type === 'chainBreak') sound.chainBreak();
    else if (event.type === 'gardenClear') sound.gardenClear();
    else if (event.type === 'boon') sound.boon();
    else if (event.type === 'duskFalls') sound.duskFalls();
  }
}

function onKey(code) {
  sound.wake();
  if (code === 'KeyM') { run.say(sound.toggleMute() ? 'Sound off.' : 'Sound on.'); return; }
  if (code === 'KeyP' && run.screen === 'play') { run.paused = !run.paused; return; }
  if (code === 'Enter' || code === 'Space') {
    if (run.screen === 'title' || run.screen === 'win' || run.screen === 'lose') run.startRun();
    return;
  }
  if (run.screen === 'boon' && ['Digit1', 'Digit2', 'Digit3'].includes(code)) {
    run.chooseBoon(Number(code.slice(-1)) - 1);
    handleEvents();
  }
  if (code === 'KeyR' && (run.screen === 'play' || run.screen === 'boon')) run.startRun();
}

function onTap(x, y) {
  sound.wake();
  if (run.screen === 'title' || run.screen === 'win' || run.screen === 'lose') {
    run.startRun();
    return;
  }
  if (run.screen === 'boon') {
    for (let i = 0; i < 3; i++) {
      const cx = boonCardX(i);
      if (x >= cx && x <= cx + BOON_CARD.w && y >= BOON_CARD.y && y <= BOON_CARD.y + BOON_CARD.h) {
        run.chooseBoon(i);
        handleEvents();
        return;
      }
    }
    return;
  }
  if (run.screen === 'play' && x < VIEW.mazeWidth) {
    const cell = screenToCell(run, x, y);
    if (!run.setRouteTo(cell)) run.say('The hedge is too thick there. Click a stone path.');
  }
}

const input = new GardenInput(canvas, { onTap, onKey });

// Demo mode: fast-forward the autopilot before the first frame so a single
// screenshot can show a run honestly in progress — map half-charted, chain
// alive, keepers remembering. ?until=boon|win stops at that screen.
function fastForwardDemo() {
  const seconds = Math.min(2400, Number(params.get('demo')) || 0);
  const until = params.get('until');
  run.startRun();
  const startGarden = Math.max(0, Math.min(6, Number(params.get('garden')) || 0));
  if (startGarden > 0) {
    // Plausible totals for a run that has already escaped the earlier gardens.
    run.gardenIndex = startGarden;
    run.totalLanterns = startGarden * 6;
    run.totalSteps = startGarden * 148;
    run.totalTime = startGarden * 97;
    run.bestChain = 4;
    run.score = startGarden * 4200;
    run.startGarden(startGarden);
    run.screen = 'play';
  }
  const dt = 1 / 20;
  let elapsed = 0;
  let boonWait = 0;
  while (elapsed < seconds) {
    if (run.screen === 'boon') {
      if (until === 'boon') break;
      boonWait += dt;
      if (boonWait > 0.5) { run.chooseBoon(0); boonWait = 0; }
    } else if (run.screen === 'play') {
      run.update(dt, run.autopilotInput());
    } else break;
    if (until === 'win' && run.screen === 'win') break;
    elapsed += dt;
  }
  run.events.length = 0;
  refreshCameraOffset();
}
if (demo) fastForwardDemo();

let previous = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - previous) / 1000);
  previous = nowMs;
  if (demo && run.screen === 'play') {
    run.update(dt, run.autopilotInput());
  } else {
    const snap = input.snapshot();
    if (snap.dir) input.bumped = snap.bumped;
    run.update(dt, snap);
    input.bumped = snap.bumped;
  }
  refreshCameraOffset();
  handleEvents();
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 130 * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  sound.ambient(dt, run.screen === 'play' && !run.paused);
  drawScene(ctx, run, now, particles);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// For playtesting from the console: the whole run, inspectable.
window.__lanternHedge = { run, sound, summary: () => run.summary() };
void lastStepAt;
