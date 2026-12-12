// Keyboard and mouse, translated into garden intentions: a direction to walk,
// a cell to stroll to, a boon to take. The world never sees raw key codes.

const KEY_DIRS = {
  ArrowUp: { x: 0, y: -1 }, KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 }, KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 }, KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 }, KeyD: { x: 1, y: 0 },
};

export class GardenInput {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.hooks = hooks;            // { onTap(x, y), onKey(code) }
    this.held = [];                // direction keys, most recent last
    this.hurry = false;
    this.bumped = false;

    window.addEventListener('keydown', (event) => {
      if (KEY_DIRS[event.code]) {
        event.preventDefault();
        if (!this.held.includes(event.code)) this.held.push(event.code);
        this.bumped = false;
      }
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') this.hurry = true;
      if (!event.repeat) this.hooks.onKey(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.held = this.held.filter((code) => code !== event.code);
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') this.hurry = false;
    });
    canvas.addEventListener('pointerdown', (event) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
      const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
      this.hooks.onTap(x, y);
    });
  }

  get dir() {
    const code = this.held[this.held.length - 1];
    return code ? KEY_DIRS[code] : null;
  }

  snapshot() {
    return { dir: this.dir, hurry: this.hurry, bumped: this.bumped };
  }
}
