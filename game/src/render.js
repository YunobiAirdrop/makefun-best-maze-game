// Painting the garden: leafy hedge walls with blossom, worn stone paths,
// a lantern-bearer with a real pool of light, keepers in long coats, fireflies,
// and a side panel where the hedge map fills in as you walk. Everything is
// drawn with canvas paths and gradients — no image files at all.

import { VIEW, GARDENS, TUNING } from './config.js';
import { cellHash } from './random.js';

const CELL = VIEW.cell;
const PANEL_X = VIEW.mazeWidth;

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function cameraFor(run) {
  const cols = run.grid[0].length, rows = run.grid.length;
  const viewCols = VIEW.mazeWidth / CELL, viewRows = VIEW.height / CELL;
  // Gardens smaller than the view sit centred, framed by dusk on every side.
  const axis = (pos, size, view) => size <= view
    ? (size - view) / 2
    : Math.max(0, Math.min(size - view, pos + 0.5 - view / 2));
  return { x: axis(run.player.x, cols, viewCols), y: axis(run.player.y, rows, viewRows) };
}

export function screenToCell(run, px, py) {
  const cam = cameraFor(run);
  return { x: Math.floor(px / CELL + cam.x), y: Math.floor(py / CELL + cam.y) };
}

export function drawScene(ctx, run, now, particles) {
  const pal = run.garden.palette;
  ctx.fillStyle = pal.sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawGarden(ctx, run, now);
  drawDarkness(ctx, run, now);
  drawParticles(ctx, particles);
  if (run.flash > 0) {
    ctx.fillStyle = `rgba(190,40,40,${(run.flash * 0.32).toFixed(3)})`;
    ctx.fillRect(0, 0, VIEW.mazeWidth, VIEW.height);
  }
  drawPanel(ctx, run, now);
  if (run.screen === 'title') drawTitle(ctx, run, now);
  if (run.screen === 'boon') drawBoonChoice(ctx, run);
  if (run.screen === 'win' || run.screen === 'lose') drawEndScreen(ctx, run);
  if (run.paused && run.screen === 'play') drawPaused(ctx);
}

function drawGarden(ctx, run, now) {
  const pal = run.garden.palette;
  const cam = cameraFor(run);
  const cols = run.grid[0].length, rows = run.grid.length;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, VIEW.mazeWidth, VIEW.height);
  ctx.clip();
  ctx.translate(-cam.x * CELL, -cam.y * CELL);

  const x0 = Math.max(0, Math.floor(cam.x)), x1 = Math.min(cols - 1, Math.ceil(cam.x + VIEW.mazeWidth / CELL));
  const y0 = Math.max(0, Math.floor(cam.y)), y1 = Math.min(rows - 1, Math.ceil(cam.y + VIEW.height / CELL));

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (run.grid[y][x] === 0) drawPathCell(ctx, run, x, y);
    }
  }
  drawFootprints(ctx, run);
  drawMoonGate(ctx, run, now);
  for (const lantern of run.lanterns) drawGardenLantern(ctx, run, lantern, now);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (run.grid[y][x] === 1) drawHedgeCell(ctx, run, x, y);
    }
  }
  drawFireflies(ctx, run, now, cam);
  for (const keeper of run.keepers) drawKeeper(ctx, keeper, now);
  drawPlayer(ctx, run, now);
  ctx.restore();

  // A soft edge where the garden meets the panel.
  const edge = ctx.createLinearGradient(VIEW.mazeWidth - 26, 0, VIEW.mazeWidth, 0);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = edge;
  ctx.fillRect(VIEW.mazeWidth - 26, 0, 26, VIEW.height);
  void pal;
}

function drawPathCell(ctx, run, x, y) {
  const pal = run.garden.palette;
  const px = x * CELL, py = y * CELL;
  ctx.fillStyle = (x + y) % 2 ? pal.path : pal.pathDark;
  ctx.fillRect(px, py, CELL, CELL);
  // Worn flagstones: two offset slabs with a darker seam.
  const h = cellHash(x, y, 3);
  ctx.fillStyle = 'rgba(70,58,38,0.18)';
  ctx.fillRect(px + 3, py + CELL * (0.42 + h * 0.16), CELL - 6, 2);
  ctx.fillRect(px + CELL * (0.3 + h * 0.4), py + 3, 2, CELL - 6);
  ctx.fillStyle = 'rgba(255,250,230,0.10)';
  ctx.fillRect(px + 2, py + 2, CELL - 4, 3);
  // Moss creeping in from the hedges.
  if (cellHash(x, y, 5) > 0.55) {
    ctx.fillStyle = 'rgba(74,122,72,0.35)';
    ctx.beginPath();
    ctx.ellipse(px + 6 + h * 30, py + CELL - 6, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFootprints(ctx, run) {
  // Chalky prints where you have walked: your route, drawn on the stones.
  ctx.fillStyle = 'rgba(255,244,200,0.5)';
  for (const key of run.visits.keys()) {
    const [x, y] = key.split(',').map(Number);
    const cx = x * CELL + CELL / 2, cy = y * CELL + CELL / 2;
    ctx.beginPath();
    ctx.ellipse(cx - 5, cy + 3, 3.2, 5, 0.3, 0, Math.PI * 2);
    ctx.ellipse(cx + 5, cy - 3, 3.2, 5, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHedgeCell(ctx, run, x, y) {
  const pal = run.garden.palette;
  const px = x * CELL, py = y * CELL;
  const base = ctx.createLinearGradient(px, py, px, py + CELL);
  base.addColorStop(0, pal.leafLight);
  base.addColorStop(0.45, pal.leaf);
  base.addColorStop(1, pal.shade);
  ctx.fillStyle = base;
  roundRect(ctx, px - 2, py - 2, CELL + 4, CELL + 4, 13);
  ctx.fill();
  // Leaf clumps, placed by the cell hash so they never shimmer between frames.
  for (let i = 0; i < 7; i++) {
    const hx = cellHash(x, y, 10 + i), hy = cellHash(x, y, 40 + i);
    const r = 7 + cellHash(x, y, 70 + i) * 8;
    ctx.fillStyle = i % 3 === 0 ? pal.leafLight : pal.leaf;
    ctx.globalAlpha = 0.55 + hx * 0.4;
    ctx.beginPath();
    ctx.arc(px + 6 + hx * (CELL - 12), py + 6 + hy * (CELL - 12), r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Blossom and berries sprinkled through the leaves.
  for (let i = 0; i < 3; i++) {
    const hx = cellHash(x, y, 100 + i), hy = cellHash(x, y, 130 + i);
    if (hx < 0.42) continue;
    ctx.fillStyle = pal.blossom;
    ctx.beginPath();
    ctx.arc(px + 7 + hx * (CELL - 14), py + 7 + hy * (CELL - 14), 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,215,110,0.9)';
    ctx.beginPath();
    ctx.arc(px + 7 + hx * (CELL - 14), py + 7 + hy * (CELL - 14), 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,240,0.13)';
  roundRect(ctx, px + 3, py + 2, CELL - 6, 7, 4);
  ctx.fill();
}

function drawMoonGate(ctx, run, now) {
  const { gate } = run;
  const cx = gate.x * CELL + CELL / 2, cy = gate.y * CELL + CELL / 2;
  const open = run.gateOpen;
  const pulse = 0.75 + Math.sin(now * 2.4) * 0.25;
  if (open) {
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, CELL * 2.3);
    glow.addColorStop(0, `rgba(255,222,130,${0.55 * pulse})`);
    glow.addColorStop(1, 'rgba(255,222,130,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - CELL * 2.3, cy - CELL * 2.3, CELL * 4.6, CELL * 4.6);
  }
  // Stone arch with a crescent moon keystone.
  ctx.fillStyle = open ? '#8a7a52' : '#5d5a4e';
  roundRect(ctx, cx - 19, cy - 21, 9, 42, 4); ctx.fill();
  roundRect(ctx, cx + 10, cy - 21, 9, 42, 4); ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy - 12, 19, Math.PI, 0);
  ctx.lineWidth = 9;
  ctx.strokeStyle = open ? '#a68f5e' : '#6d695c';
  ctx.stroke();
  ctx.fillStyle = open ? '#ffe9a3' : '#9aa3a8';
  ctx.beginPath();
  ctx.arc(cx, cy - 30, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = run.garden.palette.sky;
  ctx.beginPath();
  ctx.arc(cx + 3.4, cy - 32, 6, 0, Math.PI * 2);
  ctx.fill();
  // The way out, labelled in the world itself.
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(20,26,18,0.75)';
  const label = open ? 'MOON GATE — OPEN' : `MOON GATE · ${run.lanternsLit}/${run.garden.required}`;
  const w = ctx.measureText(label).width + 14;
  roundRect(ctx, cx - w / 2, cy + 24, w, 17, 8);
  ctx.fill();
  ctx.fillStyle = open ? '#ffe9a3' : '#cfd6cf';
  ctx.fillText(label, cx, cy + 36);
}

function drawGardenLantern(ctx, run, lantern, now) {
  const cx = lantern.x * CELL + CELL / 2, cy = lantern.y * CELL + CELL / 2;
  const flicker = 0.82 + Math.sin(now * 7 + lantern.glow) * 0.1 + Math.sin(now * 13.7 + lantern.glow) * 0.08;
  if (lantern.lit) {
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, CELL * 1.7);
    glow.addColorStop(0, `rgba(255,196,86,${0.5 * flicker})`);
    glow.addColorStop(1, 'rgba(255,196,86,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - CELL * 1.7, cy - CELL * 1.7, CELL * 3.4, CELL * 3.4);
  } else {
    // Unlit lanterns still call out: a slow breathing halo, findable in fog.
    const breathe = 0.16 + Math.sin(now * 2 + lantern.glow) * 0.07;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, CELL * 1.15);
    glow.addColorStop(0, `rgba(255,214,120,${breathe})`);
    glow.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - CELL * 1.15, cy - CELL * 1.15, CELL * 2.3, CELL * 2.3);
  }
  // Iron post, glass cage, flame.
  ctx.fillStyle = '#2c2c30';
  ctx.fillRect(cx - 1.6, cy + 4, 3.2, 17);
  ctx.beginPath();
  ctx.moveTo(cx - 9, cy - 12); ctx.lineTo(cx + 9, cy - 12); ctx.lineTo(cx, cy - 20);
  ctx.closePath();
  ctx.fillStyle = '#3a3a40';
  ctx.fill();
  const glass = ctx.createLinearGradient(cx, cy - 12, cx, cy + 6);
  if (lantern.lit) { glass.addColorStop(0, '#fff3b0'); glass.addColorStop(1, '#ff9d3c'); }
  else { glass.addColorStop(0, '#c8cfc9'); glass.addColorStop(1, '#7e8a84'); }
  ctx.fillStyle = glass;
  roundRect(ctx, cx - 7.5, cy - 12, 15, 18, 3);
  ctx.fill();
  ctx.strokeStyle = '#2c2c30';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  if (lantern.lit) {
    ctx.fillStyle = '#fff8d6';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 3 + Math.sin(now * 9 + lantern.glow) * 0.8, 3, 5.4 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFireflies(ctx, run, now, cam) {
  ctx.fillStyle = 'rgba(255,236,160,0.85)';
  for (let i = 0; i < 26; i++) {
    const seedX = cellHash(i, 7, 201) * run.grid[0].length;
    const seedY = cellHash(i, 13, 202) * run.grid.length;
    const fx = (seedX + Math.sin(now * 0.35 + i * 1.7) * 0.8) * CELL;
    const fy = (seedY + Math.cos(now * 0.28 + i * 2.3) * 0.8) * CELL;
    if (fx < cam.x * CELL - 20 || fy < cam.y * CELL - 20) continue;
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(now * 1.4 + i));
    ctx.globalAlpha = twinkle;
    ctx.beginPath();
    ctx.arc(fx, fy, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function figureShadow(ctx, cx, cy, r) {
  ctx.fillStyle = 'rgba(20,26,16,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.92, r * 0.95, r * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, run, now) {
  const p = run.player;
  const cx = p.x * CELL + CELL / 2, cy = p.y * CELL + CELL / 2;
  const bob = p.moving ? Math.abs(Math.sin(now * 11)) * 2.4 : Math.sin(now * 2) * 0.7;
  figureShadow(ctx, cx, cy, 15);
  // Cloak.
  const cloak = ctx.createLinearGradient(cx, cy - 18, cx, cy + 16);
  cloak.addColorStop(0, '#b8452e');
  cloak.addColorStop(1, '#7e2c1c');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 17 - bob);
  ctx.quadraticCurveTo(cx + 14, cy - 4 - bob, cx + 11, cy + 15);
  ctx.quadraticCurveTo(cx, cy + 19, cx - 11, cy + 15);
  ctx.quadraticCurveTo(cx - 14, cy - 4 - bob, cx, cy - 17 - bob);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#8f3524';
  ctx.beginPath();
  ctx.arc(cx, cy - 13 - bob, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath();
  ctx.arc(cx, cy - 11.5 - bob, 6.4, 0, Math.PI * 2);
  ctx.fill();
  const look = { east: [2.2, 0], west: [-2.2, 0], south: [0, 1.6], north: [0, -1.2] }[p.facing];
  ctx.fillStyle = '#33241a';
  ctx.beginPath();
  ctx.arc(cx - 2.4 + look[0], cy - 12 + look[1] - bob, 1.15, 0, Math.PI * 2);
  ctx.arc(cx + 2.4 + look[0], cy - 12 + look[1] - bob, 1.15, 0, Math.PI * 2);
  ctx.fill();
  // The carried lantern, swinging as you walk.
  const swing = p.moving ? Math.sin(now * 11) * 3 : Math.sin(now * 2) * 1.2;
  const lx = cx + 15 + swing, ly = cy + 2 - bob * 0.5;
  const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 44);
  glow.addColorStop(0, 'rgba(255,205,100,0.75)');
  glow.addColorStop(1, 'rgba(255,205,100,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lx - 44, ly - 44, 88, 88);
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + 8, cy - 2 - bob);
  ctx.lineTo(lx, ly - 8);
  ctx.stroke();
  ctx.fillStyle = '#ffd97a';
  roundRect(ctx, lx - 5, ly - 7, 10, 13, 2.5);
  ctx.fill();
  ctx.strokeStyle = '#2c2c30';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#fff8d6';
  ctx.beginPath();
  ctx.ellipse(lx, ly, 2.2, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawKeeper(ctx, keeper, now) {
  const cx = keeper.x * CELL + CELL / 2, cy = keeper.y * CELL + CELL / 2;
  const sway = Math.sin(now * 5.2 + keeper.phase) * 1.6;
  figureShadow(ctx, cx, cy, 16);
  // Long coat.
  const coat = ctx.createLinearGradient(cx, cy - 20, cx, cy + 18);
  coat.addColorStop(0, keeper.trim);
  coat.addColorStop(0.35, keeper.coat);
  coat.addColorStop(1, '#1d1a24');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(cx + sway * 0.4, cy - 19);
  ctx.quadraticCurveTo(cx + 13, cy - 6, cx + 12, cy + 17);
  ctx.quadraticCurveTo(cx, cy + 20, cx - 12, cy + 17);
  ctx.quadraticCurveTo(cx - 13, cy - 6, cx + sway * 0.4, cy - 19);
  ctx.fill();
  // Pale face, two watching eyes.
  ctx.fillStyle = '#e8e2d4';
  ctx.beginPath();
  ctx.arc(cx + sway * 0.4, cy - 14, 7.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241f2e';
  ctx.beginPath();
  ctx.arc(cx - 2.6 + sway * 0.4, cy - 14.5, 1.5, 0, Math.PI * 2);
  ctx.arc(cx + 2.6 + sway * 0.4, cy - 14.5, 1.5, 0, Math.PI * 2);
  ctx.fill();
  if (keeper.hat === 'thorn') {
    ctx.strokeStyle = '#4a3520';
    ctx.lineWidth = 2.4;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 4, cy - 20);
      ctx.lineTo(cx + i * 6.5, cy - 30 - Math.abs(i) * -2);
      ctx.stroke();
    }
  } else if (keeper.hat === 'veil') {
    ctx.fillStyle = 'rgba(60,48,88,0.55)';
    ctx.beginPath();
    ctx.arc(cx + sway * 0.4, cy - 12, 10.5, Math.PI * 0.95, Math.PI * 2.05);
    ctx.lineTo(cx + 10, cy + 6);
    ctx.lineTo(cx - 10, cy + 6);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#22384a';
    ctx.beginPath();
    ctx.arc(cx + sway * 0.4, cy - 17, 8.4, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(cx - 11 + sway * 0.4, cy - 18.5, 22, 3);
  }
  // Name tag: the keepers are people, and the game says so.
  ctx.font = 'bold 10.5px Georgia, serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText(keeper.name).width + 12;
  ctx.fillStyle = 'rgba(18,16,26,0.72)';
  roundRect(ctx, cx - w / 2, cy + 22, w, 15, 7);
  ctx.fill();
  ctx.fillStyle = '#e6ddf5';
  ctx.fillText(keeper.name, cx, cy + 33);
}

function drawDarkness(ctx, run, now) {
  // Dusk closes in as the clock runs down; your lantern holds it back.
  const cam = cameraFor(run);
  const px = (run.player.x + 0.5 - cam.x) * CELL;
  const py = (run.player.y + 0.5 - cam.y) * CELL;
  const radius = run.visionRadius;
  const dark = ctx.createRadialGradient(px, py, radius * 0.32, px, py, radius * 1.55);
  dark.addColorStop(0, 'rgba(8,12,26,0)');
  dark.addColorStop(0.62, 'rgba(8,12,26,0.28)');
  dark.addColorStop(1, 'rgba(6,9,22,0.78)');
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, VIEW.mazeWidth, VIEW.height);
  // The open gate shines through the dusk, wherever it stands.
  if (run.gateOpen) {
    const gx = (run.gate.x + 0.5 - cam.x) * CELL, gy = (run.gate.y + 0.5 - cam.y) * CELL;
    const beam = ctx.createRadialGradient(gx, gy, 2, gx, gy, 120);
    beam.addColorStop(0, `rgba(255,224,140,${0.5 + Math.sin(now * 2.4) * 0.14})`);
    beam.addColorStop(1, 'rgba(255,224,140,0)');
    ctx.fillStyle = beam;
    ctx.fillRect(gx - 120, gy - 120, 240, 240);
  }
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---- The side panel: counted run, filling map, remembered shortcuts ----

function drawPanel(ctx, run, now) {
  const pal = run.garden.palette;
  const x = PANEL_X;
  const panel = ctx.createLinearGradient(x, 0, VIEW.width, 0);
  panel.addColorStop(0, '#16241a');
  panel.addColorStop(1, '#0d1811');
  ctx.fillStyle = panel;
  ctx.fillRect(x, 0, VIEW.width - x, VIEW.height);
  ctx.strokeStyle = 'rgba(255,217,122,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 1, 0); ctx.lineTo(x + 1, VIEW.height);
  ctx.stroke();

  const left = x + 22, right = VIEW.width - 22;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9a3';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText('THE LANTERN HEDGE', left, 36);
  ctx.fillStyle = '#9fc4a8';
  ctx.font = 'italic 13.5px Georgia, serif';
  ctx.fillText(`Garden ${run.gardenIndex + 1} of 7 · ${run.garden.name}`, left, 57);
  ctx.fillStyle = '#7fae8b';
  ctx.font = 'italic 12px Georgia, serif';
  wrapText(ctx, run.garden.flavor, left, 75, right - left, 15);

  // Dusk clock, big enough to fear.
  const urgent = run.timeLeft <= 30 && run.screen === 'play';
  ctx.fillStyle = urgent && Math.sin(now * 6) > 0 ? '#ff9d7a' : '#fff3d0';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText(formatClock(run.timeLeft), left, 138);
  ctx.fillStyle = '#9fc4a8';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.fillText('UNTIL DARK', left + 118, 122);
  ctx.fillStyle = '#7fae8b';
  ctx.font = '12px Georgia, serif';
  ctx.fillText(`run ${formatClock(run.totalTime)} · garden ${formatClock(run.gardenTime)}`, left + 118, 140);
  // Dusk bar.
  const frac = Math.max(0, Math.min(1, run.timeLeft / run.garden.dusk));
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  roundRect(ctx, left, 150, right - left, 8, 4); ctx.fill();
  const barGrad = ctx.createLinearGradient(left, 0, right, 0);
  barGrad.addColorStop(0, '#ff9d3c');
  barGrad.addColorStop(1, '#ffe9a3');
  ctx.fillStyle = barGrad;
  roundRect(ctx, left, 150, (right - left) * frac, 8, 4); ctx.fill();

  // Counted run: steps, lanterns, chain, score.
  const stats = [
    ['STEPS', String(run.steps)],
    ['LANTERNS', `${run.lanternsLit} / ${TUNING.lanternsPerGarden}`],
    ['CHAIN', run.chain > 0 ? `×${run.chain}` : '—'],
    ['SCORE', run.score.toLocaleString('en-US')],
  ];
  stats.forEach(([label, value], i) => {
    const sx = left + (i % 2) * ((right - left) / 2);
    const sy = 186 + Math.floor(i / 2) * 52;
    ctx.fillStyle = '#8fb89a';
    ctx.font = 'bold 10.5px Georgia, serif';
    ctx.fillText(label, sx, sy);
    ctx.fillStyle = label === 'CHAIN' && run.chain > 1 ? '#ffd97a' : '#f4ecd8';
    ctx.font = 'bold 27px Georgia, serif';
    ctx.fillText(value, sx, sy + 29);
  });
  if (run.chain > 0) {
    // Chain window bar, tucked under the CHAIN value in the left column.
    ctx.fillStyle = 'rgba(255,217,122,0.25)';
    roundRect(ctx, left + 62, 258, (right - left) / 2 - 74, 5, 2.5); ctx.fill();
    ctx.fillStyle = '#ffd97a';
    roundRect(ctx, left + 62, 258, ((right - left) / 2 - 74) * Math.max(0, run.chainTimer / run.chainWindow), 5, 2.5);
    ctx.fill();
  }
  ctx.fillStyle = '#9fc4a8';
  ctx.font = '12.5px Georgia, serif';
  ctx.fillText(`All gardens: ${run.totalLanterns} / ${TUNING.totalLanterns} lanterns · ${run.totalSteps} steps`, left, 296);

  drawMinimap(ctx, run, left, 312, right - left, 252, now);

  // Objective + Shortcut Memory meter.
  const oy = 586;
  ctx.fillStyle = run.gateOpen ? '#ffe9a3' : '#f4ecd8';
  ctx.font = 'bold 15.5px Georgia, serif';
  const objective = run.gateOpen
    ? '☾  The Moon Gate is OPEN — go out by the gold light.'
    : `☾  Moon Gate sealed: light ${run.garden.required - run.lanternsLit} more lantern${run.garden.required - run.lanternsLit === 1 ? '' : 's'} (${run.lanternsLit}/${run.garden.required}).`;
  wrapText(ctx, objective, left, oy, right - left, 19);
  ctx.fillStyle = '#8fb89a';
  ctx.font = 'bold 10.5px Georgia, serif';
  ctx.fillText('KEEPERS REMEMBER YOUR SHORTCUTS', left, oy + 44);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  roundRect(ctx, left, oy + 52, right - left - 52, 8, 4); ctx.fill();
  ctx.fillStyle = '#b79ce0';
  roundRect(ctx, left, oy + 52, (right - left - 52) * run.keeperMemory, 8, 4); ctx.fill();
  ctx.fillStyle = '#e6ddf5';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText(`${Math.round(run.keeperMemory * 100)}%`, right - 44, oy + 60);
  ctx.fillStyle = '#7fae8b';
  ctx.font = '11.5px Georgia, serif';
  ctx.fillText(run.keepers.map((k) => k.name).join(' · ') + ' — a touch costs 12s', left, oy + 80);
  ctx.fillStyle = '#5f8a6c';
  ctx.font = '11px Georgia, serif';
  ctx.fillText('WASD/arrows walk · click a path to stroll · Shift hurries · P pause · M mute', left, VIEW.height - 14);

  if (run.message && run.totalTime < run.messageUntil && run.screen === 'play') {
    ctx.fillStyle = 'rgba(10,18,12,0.82)';
    roundRect(ctx, 18, VIEW.height - 58, VIEW.mazeWidth - 36, 42, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,122,0.4)';
    ctx.stroke();
    ctx.fillStyle = '#fff3d0';
    ctx.font = 'italic 16.5px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(run.message, VIEW.mazeWidth / 2, VIEW.height - 31);
    ctx.textAlign = 'left';
  }
  void pal;
}

function drawMinimap(ctx, run, x, y, w, h, now) {
  const cols = run.grid[0].length, rows = run.grid.length;
  ctx.fillStyle = '#8fb89a';
  ctx.font = 'bold 10.5px Georgia, serif';
  ctx.textAlign = 'left';
  const explored = Math.round((run.seen.size / (cols * rows)) * 100);
  ctx.fillText(`HEDGE MAP — FILLS AS YOU WALK · ${explored}% CHARTED`, x, y - 6);
  ctx.fillStyle = '#0a120d';
  roundRect(ctx, x - 4, y, w + 8, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(159,196,168,0.35)';
  ctx.stroke();
  const cw = w / cols, ch = (h - 12) / rows;
  const s = Math.min(cw, ch);
  const ox = x + (w - s * cols) / 2, oy = y + 6 + ((h - 12) - s * rows) / 2;
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const px = ox + gx * s, py = oy + gy * s;
      if (!run.isSeen(gx, gy)) {
        ctx.fillStyle = (gx + gy) % 2 ? '#101c13' : '#0d1710';
        ctx.fillRect(px, py, s, s);
        continue;
      }
      ctx.fillStyle = run.grid[gy][gx] === 1 ? run.garden.palette.leaf : '#e4d7b4';
      ctx.fillRect(px, py, s, s);
    }
  }
  // Lanterns and gate appear once charted; the open gate always shines.
  for (const lantern of run.lanterns) {
    if (!run.isSeen(lantern.x, lantern.y) && !lantern.lit) continue;
    ctx.fillStyle = lantern.lit ? '#ffb84d' : '#fff3b0';
    ctx.beginPath();
    ctx.arc(ox + (lantern.x + 0.5) * s, oy + (lantern.y + 0.5) * s, Math.max(2.6, s * 0.3), 0, Math.PI * 2);
    ctx.fill();
  }
  if (run.isSeen(run.gate.x, run.gate.y) || run.gateOpen) {
    const gx = ox + (run.gate.x + 0.5) * s, gy = oy + (run.gate.y + 0.5) * s;
    ctx.fillStyle = run.gateOpen ? '#ffe9a3' : '#aeb8ad';
    ctx.beginPath();
    ctx.arc(gx, gy, Math.max(3.4, s * 0.42), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0a120d';
    ctx.beginPath();
    ctx.arc(gx + s * 0.18, gy - s * 0.14, Math.max(2.8, s * 0.34), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const keeper of run.keepers) {
    if (!run.isSeen(keeper.cellX, keeper.cellY)) continue;
    ctx.fillStyle = '#e05a4e';
    ctx.beginPath();
    ctx.arc(ox + (keeper.x + 0.5) * s, oy + (keeper.y + 0.5) * s, Math.max(2.8, s * 0.32), 0, Math.PI * 2);
    ctx.fill();
  }
  const px = ox + (run.player.x + 0.5) * s, py = oy + (run.player.y + 0.5) * s;
  ctx.strokeStyle = `rgba(255,255,255,${0.55 + Math.sin(now * 4) * 0.3})`;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(4.4, s * 0.52), 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px, py, Math.max(2.6, s * 0.3), 0, Math.PI * 2);
  ctx.fill();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, cy);
  return cy;
}

function veil(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(7,13,10,${alpha})`;
  ctx.fillRect(0, 0, VIEW.mazeWidth, VIEW.height);
}

function drawTitle(ctx, run, now) {
  veil(ctx, 0.55);
  const cx = VIEW.mazeWidth / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a3';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText('THE LANTERN HEDGE', cx, 168);
  ctx.fillStyle = '#f4ecd8';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText('7 gardens · 49 lanterns · 3 keepers who remember every shortcut you take', cx, 204);
  ctx.font = '16.5px Georgia, serif';
  ctx.fillStyle = '#cfe3d2';
  const lines = [
    'Light enough lanterns to unseal each Moon Gate, and get out before dusk.',
    'Chain lanterns quickly to multiply your score — but reuse a crossing',
    'too often and Bramble, Widow Moth and Old Sef will be waiting there.',
    'Your hedge map fills in as you walk. A keeper\u2019s touch costs 12 seconds.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 248 + i * 25));
  // The seven gardens, named.
  ctx.font = 'bold 13px Georgia, serif';
  GARDENS.forEach((g, i) => {
    const gx = cx - 330 + i * 110;
    ctx.fillStyle = g.palette.leafLight;
    roundRect(ctx, gx - 48, 372, 96, 54, 9);
    ctx.fill();
    ctx.fillStyle = '#0d1811';
    ctx.fillText(`${i + 1}`, gx, 392);
    ctx.font = '10.5px Georgia, serif';
    wrapCentered(ctx, g.name.replace('The ', ''), gx, 406, 92, 12);
    ctx.font = 'bold 13px Georgia, serif';
  });
  const pulse = 0.75 + Math.sin(now * 3) * 0.25;
  ctx.fillStyle = `rgba(255,233,163,${pulse})`;
  ctx.font = 'bold 23px Georgia, serif';
  ctx.fillText('Press ENTER or click to enter the first garden', cx, 492);
  ctx.fillStyle = '#9fc4a8';
  ctx.font = '14.5px Georgia, serif';
  ctx.fillText('WASD / arrows walk · click a path to stroll there · Shift hurries · P pauses · M mutes', cx, 526);
  ctx.fillText('Same seed, same gardens, every run — learn the route, then outwit the keepers.', cx, 550);
  ctx.textAlign = 'left';
  void run;
}

function wrapCentered(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, cx, cy);
      line = word;
      cy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, cx, cy);
}

export const BOON_CARD = { y: 300, w: 252, h: 196, gap: 26 };
export function boonCardX(index) {
  const total = BOON_CARD.w * 3 + BOON_CARD.gap * 2;
  return (VIEW.mazeWidth - total) / 2 + index * (BOON_CARD.w + BOON_CARD.gap);
}

function drawBoonChoice(ctx, run) {
  veil(ctx, 0.68);
  const cx = VIEW.mazeWidth / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a3';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText(`${run.garden.name} — escaped!`, cx, 150);
  ctx.fillStyle = '#f4ecd8';
  ctx.font = '17px Georgia, serif';
  ctx.fillText(`Score ${run.score.toLocaleString('en-US')} · ${run.totalLanterns} of 49 lanterns · ${run.totalSteps} steps · best chain ×${run.bestChain}`, cx, 186);
  ctx.fillStyle = '#cfe3d2';
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText('The gardeners leave one boon on the bench. Choose — keys 1, 2, 3 or click.', cx, 222);
  run.boonChoices.forEach((boon, i) => {
    const x = boonCardX(i), y = BOON_CARD.y;
    const card = ctx.createLinearGradient(x, y, x, y + BOON_CARD.h);
    card.addColorStop(0, '#22402c');
    card.addColorStop(1, '#14271a');
    ctx.fillStyle = card;
    roundRect(ctx, x, y, BOON_CARD.w, BOON_CARD.h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,122,0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#ffd97a';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(`— ${i + 1} —`, x + BOON_CARD.w / 2, y + 36);
    ctx.fillStyle = '#fff3d0';
    ctx.font = 'bold 21px Georgia, serif';
    wrapCentered(ctx, boon.title, x + BOON_CARD.w / 2, y + 72, BOON_CARD.w - 34, 25);
    ctx.fillStyle = '#cfe3d2';
    ctx.font = '15px Georgia, serif';
    wrapCentered(ctx, boon.text, x + BOON_CARD.w / 2, y + 128, BOON_CARD.w - 40, 20);
    const stacks = run.boonCount(boon.id);
    if (stacks) {
      ctx.fillStyle = '#9fc4a8';
      ctx.font = 'italic 13px Georgia, serif';
      ctx.fillText(`already held ×${stacks}`, x + BOON_CARD.w / 2, y + BOON_CARD.h - 18);
    }
  });
  ctx.fillStyle = '#9fc4a8';
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillText(`Next: ${GARDENS[run.gardenIndex + 1].name} — ${GARDENS[run.gardenIndex + 1].flavor}`, cx, 560);
  ctx.textAlign = 'left';
}

function drawEndScreen(ctx, run) {
  veil(ctx, 0.7);
  const cx = VIEW.mazeWidth / 2;
  const won = run.screen === 'win';
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffe9a3' : '#ffb59d';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(won ? '☾  ALL SEVEN GARDENS LIT' : 'DUSK HAS FALLEN', cx, 196);
  ctx.fillStyle = '#f4ecd8';
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText(won
    ? 'The keepers bow as you pass. They will remember this route too.'
    : `The hedges close over ${run.garden.name}. The keepers keep your lantern.`, cx, 234);
  const rows = [
    ['Final score', run.score.toLocaleString('en-US')],
    ['Lanterns lit', `${run.totalLanterns} of 49`],
    ['Steps taken', run.totalSteps.toLocaleString('en-US')],
    ['Best lantern chain', `×${run.bestChain}`],
    ['Keeper touches', String(run.keeperTouches)],
    ['Time in the gardens', formatClock(run.totalTime)],
    ['Gardens escaped', won ? '7 of 7' : `${run.gardenIndex} of 7`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 292 + i * 36;
    ctx.fillStyle = 'rgba(9,17,12,0.78)';
    roundRect(ctx, cx - 240, y - 24, 480, 32, 8);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9fc4a8';
    ctx.font = '15.5px Georgia, serif';
    ctx.fillText(label, cx - 218, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff3d0';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText(value, cx + 218, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a3';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText('Press ENTER or click to walk the hedge again', cx, 292 + rows.length * 36 + 34);
  ctx.textAlign = 'left';
}

function drawPaused(ctx) {
  veil(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a3';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('Paused', VIEW.mazeWidth / 2, 330);
  ctx.fillStyle = '#cfe3d2';
  ctx.font = '16px Georgia, serif';
  ctx.fillText('The dusk waits with you. Press P to go on.', VIEW.mazeWidth / 2, 366);
  ctx.textAlign = 'left';
}
