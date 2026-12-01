// Keyboard + mouse input, translated into the world's language: a move axis (-1..1 on each
// axis), an aim point in canvas pixels, and edge-triggered fire / start / restart / pause /
// mute presses. The canvas is scaled by CSS, so mouse coordinates are mapped back into the
// 1280x720 playfield.
import { KEYS, VIEW } from './config.js';

function matches(list, code) {
  return list.indexOf(code) !== -1;
}

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouse = { x: VIEW.width / 2, y: VIEW.height / 2 - 120, down: false };
    this.pressed = new Set();
    this.queue = [];
    canvas.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    canvas.addEventListener('mousemove', (e) => this.onMouse(e));
    canvas.addEventListener('mousedown', (e) => {
      this.onMouse(e);
      this.mouse.down = true;
      this.queue.push('fire');
    });
    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.tabIndex = 0;
  }

  onKey(e, down) {
    const gameKeys = [...KEYS.up, ...KEYS.down, ...KEYS.left, ...KEYS.right, ...KEYS.fire, ...KEYS.start, 'Space'];
    if (gameKeys.indexOf(e.code) !== -1) e.preventDefault();
    if (down && !this.keys.has(e.code)) {
      if (matches(KEYS.fire, e.code)) this.queue.push('fire');
      if (matches(KEYS.start, e.code)) this.queue.push('start');
      if (matches(KEYS.restart, e.code)) this.queue.push('restart');
      if (matches(KEYS.pause, e.code)) this.queue.push('pause');
      if (matches(KEYS.mute, e.code)) this.queue.push('mute');
    }
    if (down) this.keys.add(e.code);
    else this.keys.delete(e.code);
  }

  onMouse(e) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = ((e.clientX - rect.left) / rect.width) * VIEW.width;
    this.mouse.y = ((e.clientY - rect.top) / rect.height) * VIEW.height;
  }

  /** The move axis this frame, normalised so diagonals are not faster. */
  axis() {
    let x = 0;
    let y = 0;
    for (const code of this.keys) {
      if (matches(KEYS.left, code)) x -= 1;
      if (matches(KEYS.right, code)) x += 1;
      if (matches(KEYS.up, code)) y -= 1;
      if (matches(KEYS.down, code)) y += 1;
    }
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }

  get firing() {
    if (this.mouse.down) return true;
    for (const code of this.keys) if (matches(KEYS.fire, code)) return true;
    return false;
  }

  /** Take and clear the queued edge presses (fire/start/restart/pause/mute). */
  takeQueue() {
    const out = this.queue;
    this.queue = [];
    return out;
  }

  blur() {
    this.keys.clear();
    this.mouse.down = false;
  }
}
