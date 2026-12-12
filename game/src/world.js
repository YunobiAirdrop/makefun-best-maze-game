// The rules of a run through the Lantern Hedge.
//
// Three named systems carry the game:
//   * The Lantern Chain — lanterns lit in quick succession multiply the
//     score; dawdle, or let a keeper touch you, and the chain breaks.
//   * Shortcut Memory — every junction you reuse is remembered. The keepers
//     walk to wait at your most-trodden crossings, and their memory meter
//     shows how well they know your habits.
//   * The Dusk Clock — each garden must be escaped before dark. Lanterns
//     push the dusk back a few seconds; a keeper's touch steals twelve.
//
// The hedge map fills in as you walk: fog lifts around you, and what you
// have seen stays drawn.

import { GARDENS, KEEPERS, BOONS, TUNING } from './config.js';
import { mulberry32, shuffle } from './random.js';
import { generateMaze, isPath, pathCells, distancesFrom, routeTo, farthestCell, DIRS } from './maze.js';

export class HedgeRun {
  constructor(seed = 20261212) {
    this.seed = seed;
    this.screen = 'title';        // title | play | boon | win | lose
    this.paused = false;
    this.events = [];             // drained by main.js for sound + particles
    this.resetRun();
    this.startGarden(0, true);    // a living garden behind the title screen
  }

  resetRun() {
    this.gardenIndex = 0;
    this.score = 0;
    this.totalSteps = 0;
    this.totalLanterns = 0;
    this.totalTime = 0;
    this.bestChain = 0;
    this.keeperTouches = 0;
    this.boons = {};              // id -> stacks taken
    this.boonChoices = [];
    this.message = '';
    this.messageUntil = 0;
  }

  boonCount(id) { return this.boons[id] || 0; }

  get garden() { return GARDENS[this.gardenIndex]; }
  get gateOpen() { return this.lanternsLit >= this.garden.required; }
  get chainWindow() { return TUNING.chainWindowSeconds + 8 * this.boonCount('chain'); }
  get revealRadius() { return TUNING.revealRadius + this.boonCount('chalk'); }
  get playerSpeed() { return TUNING.playerSpeed * Math.pow(1.10, this.boonCount('boots')); }
  get visionRadius() {
    const duskFraction = Math.max(0, Math.min(1, this.timeLeft / this.garden.dusk));
    return (215 + 150 * duskFraction) * Math.pow(1.18, this.boonCount('wick'));
  }
  // 0..1 — how well the keepers know your shortcuts in this garden.
  get keeperMemory() {
    return Math.min(1, this.revisitedJunctions / 26) * Math.pow(0.5, this.boonCount('blindfold'));
  }

  startRun() {
    this.resetRun();
    this.startGarden(0);
    this.screen = 'play';
    this.say('Light 4 lanterns, then find the Moon Gate.');
  }

  startGarden(index, forTitle = false) {
    this.gardenIndex = index;
    const g = this.garden;
    const rng = mulberry32(this.seed + index * 7919);
    this.grid = generateMaze(g.cols, g.rows, rng, 0.13 + index * 0.012);
    this.entrance = { x: 1, y: 1 };
    const cells = pathCells(this.grid);
    this.gate = farthestCell(this.grid, this.entrance, cells).cell;
    this.lanterns = this.placeLanterns(rng, cells);
    this.keepers = this.placeKeepers(rng, cells);
    this.player = { x: 1, y: 1, cellX: 1, cellY: 1, targetX: 1, targetY: 1, facing: 'east', moving: false };
    this.route = [];              // click-to-stroll path
    this.seen = new Set();
    this.visits = new Map();      // "x,y" -> times entered (Shortcut Memory)
    this.revisitedJunctions = 0;
    this.steps = 0;
    this.lanternsLit = 0;
    this.chain = 0;
    this.chainTimer = 0;
    this.timeLeft = g.dusk + 25 * this.boonCount('wind');
    this.gardenTime = 0;
    this.flash = 0;
    this.gateWarned = false;
    this.revealAround(1, 1);
    this.noteVisit(1, 1);
    if (!forTitle) this.say(`${g.name} — light ${g.required} of ${TUNING.lanternsPerGarden} lanterns.`);
  }

  placeLanterns(rng, cells) {
    // Lanterns favour dead ends and far corners, spread across the garden:
    // greedily take the candidate farthest from those already chosen.
    const { dist } = distancesFrom(this.grid, this.entrance);
    const deadEnds = cells.filter((c) =>
      DIRS.filter((d) => isPath(this.grid, c.x + d.x, c.y + d.y)).length === 1);
    const pool = shuffle(rng, deadEnds.length >= 7 ? deadEnds : cells)
      .filter((c) => dist[c.y][c.x] >= 6 && !(c.x === this.gate.x && c.y === this.gate.y));
    const chosen = [];
    while (chosen.length < TUNING.lanternsPerGarden && pool.length) {
      let best = pool[0], bestScore = -1;
      for (const c of pool) {
        const spread = chosen.length
          ? Math.min(...chosen.map((o) => Math.abs(o.x - c.x) + Math.abs(o.y - c.y)))
          : dist[c.y][c.x];
        const score = spread * 2 + dist[c.y][c.x] * 0.35 + rng() * 2;
        if (score > bestScore) { bestScore = score; best = c; }
      }
      chosen.push(best);
      pool.splice(pool.indexOf(best), 1);
    }
    return chosen.map((c) => ({ x: c.x, y: c.y, lit: false, glow: rng() * Math.PI * 2 }));
  }

  placeKeepers(rng, cells) {
    const { dist } = distancesFrom(this.grid, this.entrance);
    const far = shuffle(rng, cells.filter((c) => dist[c.y][c.x] >= 14));
    const keepers = [];
    for (let i = 0; i < this.garden.keepers; i++) {
      const spot = far[Math.floor((i * far.length) / Math.max(1, this.garden.keepers))] || this.gate;
      keepers.push({
        ...KEEPERS[i % KEEPERS.length],
        x: spot.x, y: spot.y, cellX: spot.x, cellY: spot.y,
        targetX: spot.x, targetY: spot.y, facing: 'west',
        route: [], repathIn: rng() * 0.8, phase: rng() * Math.PI * 2,
      });
    }
    return keepers;
  }

  say(text, seconds = 4.5) {
    this.message = text;
    this.messageUntil = this.totalTime + seconds;
  }

  revealAround(cx, cy) {
    const r = this.revealRadius;
    for (let y = cy - r; y <= cy + r; y++)
      for (let x = cx - r; x <= cx + r; x++)
        if (Math.abs(x - cx) + Math.abs(y - cy) <= r + 1 &&
            y >= 0 && y < this.grid.length && x >= 0 && x < this.grid[0].length)
          this.seen.add(`${x},${y}`);
  }

  isSeen(x, y) { return this.seen.has(`${x},${y}`); }

  noteVisit(x, y) {
    const key = `${x},${y}`;
    const count = (this.visits.get(key) || 0) + 1;
    this.visits.set(key, count);
    const exits = DIRS.filter((d) => isPath(this.grid, x + d.x, y + d.y)).length;
    if (count > 1 && exits >= 3) this.revisitedJunctions++;
  }

  // The crossing the keepers remember best: most-visited junction cell.
  rememberedJunction() {
    let best = null, bestCount = 1;
    for (const [key, count] of this.visits) {
      if (count <= bestCount) continue;
      const [x, y] = key.split(',').map(Number);
      if (DIRS.filter((d) => isPath(this.grid, x + d.x, y + d.y)).length >= 3) {
        best = { x, y }; bestCount = count;
      }
    }
    return best;
  }

  setRouteTo(cell) {
    if (!isPath(this.grid, cell.x, cell.y)) return false;
    this.route = routeTo(this.grid, { x: this.player.cellX, y: this.player.cellY }, cell);
    return this.route.length > 0;
  }

  update(dt, input) {
    this.events.length = 0;
    if (this.screen !== 'play' || this.paused) return;
    this.totalTime += dt;
    this.gardenTime += dt;
    this.timeLeft -= dt;
    this.flash = Math.max(0, this.flash - dt * 2.2);
    if (this.chain > 0) {
      this.chainTimer -= dt;
      if (this.chainTimer <= 0) {
        this.chain = 0;
        this.events.push({ type: 'chainBreak' });
        this.say('The lantern chain breaks. Light another to begin again.');
      }
    }
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.screen = 'lose';
      this.events.push({ type: 'duskFalls' });
      return;
    }
    this.movePlayer(dt, input);
    for (const keeper of this.keepers) this.moveKeeper(dt, keeper);
    this.checkKeeperTouch();
    this.checkLanterns();
    this.checkGate();
  }

  movePlayer(dt, input) {
    const p = this.player;
    const speed = this.playerSpeed * (input.hurry ? TUNING.hurryMultiplier : 1);
    let budget = speed * dt;
    while (budget > 0) {
      const dx = p.targetX - p.x, dy = p.targetY - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.001) {
        if (!this.chooseNextCell(input)) { p.moving = false; return; }
        continue;
      }
      p.moving = true;
      const step = Math.min(budget, dist);
      p.x += (dx / dist) * step;
      p.y += (dy / dist) * step;
      budget -= step;
      if (step >= dist - 0.0001) this.arriveAtCell(p.targetX, p.targetY);
    }
  }

  chooseNextCell(input) {
    const p = this.player;
    let next = null;
    if (input.dir) {
      this.route = [];
      const nx = p.cellX + input.dir.x, ny = p.cellY + input.dir.y;
      if (isPath(this.grid, nx, ny)) next = { x: nx, y: ny };
      else if (!input.bumped) { input.bumped = true; this.events.push({ type: 'bump' }); }
    } else if (this.route.length) {
      next = this.route.shift();
    }
    if (!next) return false;
    p.facing = next.x > p.cellX ? 'east' : next.x < p.cellX ? 'west' : next.y > p.cellY ? 'south' : 'north';
    p.targetX = next.x;
    p.targetY = next.y;
    return true;
  }

  arriveAtCell(x, y) {
    const p = this.player;
    p.cellX = x; p.cellY = y; p.x = x; p.y = y;
    this.steps++;
    this.totalSteps++;
    this.revealAround(x, y);
    this.noteVisit(x, y);
    this.events.push({ type: 'footstep', x, y });
  }

  moveKeeper(dt, keeper) {
    keeper.repathIn -= dt;
    const speed = TUNING.keeperBaseSpeed
      * (1 + this.gardenIndex * 0.07)
      * (1 + this.keeperMemory * 0.35)
      * Math.pow(0.88, this.boonCount('blindfold'));
    let budget = speed * dt;
    while (budget > 0) {
      const dx = keeper.targetX - keeper.x, dy = keeper.targetY - keeper.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.001) {
        keeper.cellX = keeper.targetX; keeper.cellY = keeper.targetY;
        if (!this.keeperNextCell(keeper)) return;
        continue;
      }
      const step = Math.min(budget, dist);
      keeper.x += (dx / dist) * step;
      keeper.y += (dy / dist) * step;
      budget -= step;
    }
  }

  keeperNextCell(keeper) {
    if (!keeper.route.length || keeper.repathIn <= 0) {
      keeper.repathIn = 1.6;
      const p = this.player;
      const { dist } = distancesFrom(this.grid, { x: keeper.cellX, y: keeper.cellY });
      const playerDist = dist[p.cellY][p.cellX];
      let goal;
      if (playerDist >= 0 && playerDist <= 6) {
        goal = { x: p.cellX, y: p.cellY };                    // close: give chase
      } else if (this.keeperMemory > 0.12 && this.rememberedJunction()) {
        goal = this.rememberedJunction();                    // wait at your shortcut
      } else {
        const cells = pathCells(this.grid);
        goal = cells[Math.floor(Math.random() * cells.length)]; // patrol the rows
      }
      keeper.route = routeTo(this.grid, { x: keeper.cellX, y: keeper.cellY }, goal);
    }
    const next = keeper.route.shift();
    if (!next) return false;
    keeper.facing = next.x > keeper.cellX ? 'east' : next.x < keeper.cellX ? 'west'
      : next.y > keeper.cellY ? 'south' : 'north';
    keeper.targetX = next.x;
    keeper.targetY = next.y;
    return true;
  }

  checkKeeperTouch() {
    const p = this.player;
    for (const keeper of this.keepers) {
      if (Math.hypot(keeper.x - p.x, keeper.y - p.y) < 0.45) {
        this.keeperTouches++;
        this.timeLeft = Math.max(0.01, this.timeLeft - TUNING.keeperCatchSeconds);
        this.chain = 0;
        this.flash = 1;
        this.events.push({ type: 'keeperTouch', keeper: keeper.name, x: p.x, y: p.y });
        this.say(`${keeper.name} caught you — ${TUNING.keeperCatchSeconds} seconds of dusk, gone. Back to the entrance.`);
        p.x = p.cellX = p.targetX = this.entrance.x;
        p.y = p.cellY = p.targetY = this.entrance.y;
        this.route = [];
        keeper.route = [];
        keeper.repathIn = 2.5;
        return;
      }
    }
  }

  checkLanterns() {
    const p = this.player;
    const magnet = this.boonCount('magnet') > 0;
    for (const lantern of this.lanterns) {
      if (lantern.lit) continue;
      const near = Math.abs(lantern.x - p.cellX) + Math.abs(lantern.y - p.cellY);
      if (near === 0 || (magnet && near <= 2)) this.lightLantern(lantern);
    }
  }

  lightLantern(lantern) {
    lantern.lit = true;
    this.lanternsLit++;
    this.totalLanterns++;
    this.chain++;
    this.bestChain = Math.max(this.bestChain, this.chain);
    this.chainTimer = this.chainWindow;
    this.timeLeft += TUNING.lanternRelightSeconds;
    const points = (100 + 60 * this.boonCount('purse')) * this.chain;
    this.score += points;
    this.events.push({ type: 'lantern', chain: this.chain, points, x: lantern.x, y: lantern.y });
    if (this.lanternsLit === this.garden.required) {
      this.events.push({ type: 'gateOpen' });
      this.say('The Moon Gate is open. Follow the gold light out.');
    } else if (!this.gateOpen) {
      this.say(`Lantern lit — ${this.garden.required - this.lanternsLit} more to open the Moon Gate.`);
    }
  }

  checkGate() {
    const p = this.player;
    if (p.cellX !== this.gate.x || p.cellY !== this.gate.y) return;
    if (!this.gateOpen) {
      if (!this.gateWarned) {
        this.gateWarned = true;
        this.say(`The Moon Gate is sealed. It wants ${this.garden.required} lit lanterns; you carry ${this.lanternsLit}.`);
      }
      return;
    }
    const timeBonus = Math.round(this.timeLeft) * 10;
    const stepBonus = Math.max(0, 600 - this.steps) * 2;
    this.score += timeBonus + stepBonus;
    this.events.push({ type: 'gardenClear', timeBonus, stepBonus });
    if (this.gardenIndex >= GARDENS.length - 1) {
      this.screen = 'win';
      return;
    }
    const rng = mulberry32(this.seed + this.totalSteps * 31 + this.gardenIndex * 101);
    this.boonChoices = shuffle(rng, BOONS).slice(0, 3);
    this.screen = 'boon';
  }

  chooseBoon(index) {
    const boon = this.boonChoices[index];
    if (!boon) return;
    this.boons[boon.id] = this.boonCount(boon.id) + 1;
    this.events.push({ type: 'boon', boon });
    this.startGarden(this.gardenIndex + 1);
    this.screen = 'play';
  }

  // A careful gardener for demo mode and playtesting: nearest unlit lantern
  // first (giving keepers a wide berth), then the Moon Gate once it opens.
  autopilotInput() {
    const p = this.player;
    if (!this.route.length && p.x === p.targetX && p.y === p.targetY) {
      const danger = (x, y) => this.keepers.some((k) =>
        Math.abs(k.cellX - x) + Math.abs(k.cellY - y) <= 2) ? 14 : 0;
      let goal = null;
      if (this.gateOpen) goal = this.gate;
      else {
        const { dist } = distancesFrom(this.grid, { x: p.cellX, y: p.cellY }, danger);
        let best = Infinity;
        for (const lantern of this.lanterns) {
          if (lantern.lit) continue;
          const d = dist[lantern.y][lantern.x];
          if (d >= 0 && d < best) { best = d; goal = lantern; }
        }
      }
      if (goal) this.route = routeTo(this.grid, { x: p.cellX, y: p.cellY }, goal, danger);
    }
    return { dir: null, hurry: false };
  }

  summary() {
    return {
      screen: this.screen, garden: this.gardenIndex + 1, gardenName: this.garden.name,
      score: this.score, steps: this.steps, totalSteps: this.totalSteps,
      lanterns: `${this.lanternsLit}/${TUNING.lanternsPerGarden}`,
      totalLanterns: `${this.totalLanterns}/${TUNING.totalLanterns}`,
      chain: this.chain, bestChain: this.bestChain,
      timeLeft: Math.round(this.timeLeft), gateOpen: this.gateOpen,
      keeperMemory: Math.round(this.keeperMemory * 100) + '%',
      seenCells: this.seen.size,
    };
  }
}
