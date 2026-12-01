// TIDEKEEPER's entry point: the fixed-step loop, screen flow, and the ?shot= staging
// hook the screenshots are taken from. In shot mode the world is staged once and drawn
// once, then left frozen so a headless screenshot catches exactly that frame.
import { STEP } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';
import {
  EVENT_DANGER, EVENT_GRAZE, EVENT_HIT, EVENT_HORN, EVENT_HURT, EVENT_NEAR_MISS,
  EVENT_OVER, EVENT_PICKUP, EVENT_SHOOT, EVENT_WAVE_CLEAR,
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, World,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

const world = new World(20261201);
const input = new Input(canvas);
const sounds = new SoundBank();
let muted = false;
let lastStatus = '';

function playEvents(events) {
  for (const e of events) {
    if (e === EVENT_SHOOT) sounds.shoot();
    else if (e === EVENT_HIT) sounds.hit();
    else if (e === EVENT_GRAZE) sounds.graze();
    else if (e === EVENT_PICKUP) sounds.pickup(false);
    else if (e === EVENT_DANGER) sounds.pickup(true);
    else if (e === EVENT_NEAR_MISS) sounds.nearMiss();
    else if (e === EVENT_HURT) sounds.hurt();
    else if (e === EVENT_WAVE_CLEAR) sounds.waveClear();
    else if (e === EVENT_HORN) sounds.horn();
    else if (e === EVENT_OVER) {
      sounds.gameOver();
      sounds.stopDrone();
    }
  }
}

function announce() {
  const s = world.state;
  const text = s.screen === SCREEN_PLAY
    ? `Score ${s.score}, wave ${s.wave}, ${s.flames} flames, tide ${Math.round(s.tide * 100)} percent.`
    : s.screen === SCREEN_OVER
      ? `Game over. Final score ${s.score}, wave ${s.wave}. Press R to play again.`
      : 'Tidekeeper. Press Enter or click to begin.';
  if (text !== lastStatus) {
    lastStatus = text;
    statusEl.textContent = text;
  }
}

function frameInput() {
  return {
    axis: input.axis(),
    aim: { x: input.mouse.x, y: input.mouse.y },
    firing: input.firing,
    queue: input.takeQueue(),
  };
}

function handleQueue(queue) {
  const s = world.state;
  for (const q of queue) {
    if (q === 'mute') {
      muted = !muted;
      sounds.setMuted(muted);
    }
    if (q === 'start' && (s.screen === SCREEN_TITLE || s.screen === SCREEN_OVER)) {
      sounds.ensure();
      sounds.click();
      world.startGame();
      sounds.startDrone();
    }
    if (q === 'restart') {
      sounds.ensure();
      world.startGame();
      sounds.startDrone();
    }
    if (q === 'pause' && (s.screen === SCREEN_PLAY || s.screen === SCREEN_PAUSED)) {
      world.state.screen = s.screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
    }
    if (q === 'fire' && s.screen === SCREEN_TITLE) {
      sounds.ensure();
      sounds.click();
      world.startGame();
      sounds.startDrone();
    }
  }
}

if (shotName) {
  // Screenshot mode: stage the scene, draw one frame, and stop. No sound, no loop.
  const staged = stageShot(shotName, world);
  void staged;
  draw(ctx, world, { x: 760, y: 240 }, false);
  document.title = `TIDEKEEPER — ${shotName}`;
} else {
  let last = performance.now();
  let acc = 0;
  canvas.focus();
  const loop = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const queue = input.takeQueue();
    handleQueue(queue);
    const s = world.state;
    if (s.screen === SCREEN_PLAY) {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        const events = world.step(STEP, frameInput());
        playEvents(events);
      }
    } else if (s.screen === SCREEN_TITLE) {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        world.step(STEP, null);
      }
    }
    draw(ctx, world, { x: input.mouse.x, y: input.mouse.y }, muted);
    announce();
    requestAnimationFrame(loop);
  };
  canvas.addEventListener('mousedown', () => sounds.ensure(), { once: true });
  window.addEventListener('keydown', () => sounds.ensure(), { once: true });
  requestAnimationFrame(loop);
}
