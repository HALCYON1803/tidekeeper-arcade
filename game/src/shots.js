// The screenshot scenes behind ?shot=title|play|risk|over. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot —
// chase the nearest crate, stand between the lamp and the nearest wraith, fire only on a
// clean line — so the frame is what a real game looks like and the same seed always gives
// the same frame. The 'risk' pilot hunts crates in the shallows at high tide; the 'over'
// pilot never fires, so the lamp is struck down on camera.
import { ISLAND, LAMP, STEP, TIDE_HIGH } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const TITLE_SECONDS = 6;
const PLAY_SECONDS = 30;
const RISK_SECONDS = 46;
const OVER_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** Distance from the lamp the pilot likes to stand at, so bolts meet wraiths mid-flight. */
const STANDOFF = 150;

/** Aim at the wraith's predicted position a bolt-flight ahead; null when none is in range. */
function pickTarget(state) {
  let best = null;
  let bestScore = Infinity;
  for (const w of state.wraiths) {
    if (w.ambient) continue;
    const d = Math.hypot(w.x - state.player.x, w.y - state.player.y);
    if (d > 560) continue;
    const lampD = Math.hypot(w.x - LAMP.x, w.y - LAMP.y);
    const score = lampD * 1.6 + d * 0.4;
    if (score < bestScore) {
      bestScore = score;
      best = w;
    }
  }
  if (!best) return null;
  const flight = Math.hypot(best.x - state.player.x, best.y - state.player.y) / 940;
  const dx = LAMP.x - best.x;
  const dy = LAMP.y - best.y;
  const d = Math.hypot(dx, dy) || 1;
  return {
    x: best.x + (dx / d) * best.speed * flight,
    y: best.y + (dy / d) * best.speed * flight,
  };
}

/** Where the pilot wants to stand: nearest crate, else between lamp and nearest wraith. */
function pickStand(state, risk) {
  const p = state.player;
  if (risk) {
    let crate = null;
    let best = Infinity;
    for (const c of state.crates) {
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < best) {
        best = d;
        crate = c;
      }
    }
    if (crate) return { x: crate.x, y: crate.y };
  }
  let wraith = null;
  let best = Infinity;
  for (const w of state.wraiths) {
    if (w.ambient) continue;
    const lampD = Math.hypot(w.x - LAMP.x, w.y - LAMP.y);
    if (lampD < best) {
      best = lampD;
      wraith = w;
    }
  }
  if (wraith) {
    const dx = wraith.x - LAMP.x;
    const dy = wraith.y - LAMP.y;
    const d = Math.hypot(dx, dy) || 1;
    return { x: LAMP.x + (dx / d) * STANDOFF, y: LAMP.y + (dy / d) * STANDOFF };
  }
  if (!risk) {
    let crate = null;
    let bestC = Infinity;
    for (const c of state.crates) {
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < bestC) {
        bestC = d;
        crate = c;
      }
    }
    if (crate) return { x: crate.x, y: crate.y };
  }
  return { x: ISLAND.cx, y: ISLAND.cy + 60 };
}

/** One autopilot step: move toward the stand point, fire on a clean line. */
function autopilotInput(state, risk) {
  const p = state.player;
  const stand = pickStand(state, risk);
  const dx = stand.x - p.x;
  const dy = stand.y - p.y;
  const d = Math.hypot(dx, dy);
  const axis = d > 10
    ? { x: dx / d, y: dy / d }
    : { x: 0, y: 0 };
  const target = pickTarget(state);
  const aim = target || { x: p.x, y: p.y - 100 };
  // Fire only on a clean line, one bolt in the air at a time, and only at close range:
  // a second bolt chasing a wraith the first already killed is the classic combo-killer.
  let firing = target !== null && state.bolts.length === 0 && state.heat < 62 && state.overheat <= 0
    && Math.hypot(target.x - p.x, target.y - p.y) < 460;
  if (firing) {
    for (const c of state.crates) {
      const t = ((c.x - p.x) * (aim.x - p.x) + (c.y - p.y) * (aim.y - p.y))
        / (Math.hypot(aim.x - p.x, aim.y - p.y) ** 2 || 1);
      if (t > 0 && t < 1) {
        const cx = p.x + (aim.x - p.x) * t;
        const cy = p.y + (aim.y - p.y) * t;
        if (Math.hypot(c.x - cx, c.y - cy) < 26) {
          firing = false;
          break;
        }
      }
    }
  }
  return { axis, aim, firing, queue: [] };
}

/** Run the world forward for `seconds` under the autopilot. */
function simulate(world, seconds, risk) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const input = autopilotInput(world.state, risk);
    const events = world.step(STEP, input);
    if (world.state.screen === SCREEN_OVER) break;
    void events;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it. Any unknown name
 * stages the title.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    world.state.screen = SCREEN_PLAY;
    simulate(world, PLAY_SECONDS, false);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'risk') {
    world.state.screen = SCREEN_PLAY;
    // Start the tide just past its peak so the 46-second simulation ends on the next
    // peak: the final frame is high tide, the shallows paying triple, on camera.
    world.state.tidePhase = 0.542;
    world.updateTide();
    simulate(world, RISK_SECONDS, true);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'over') {
    world.state.screen = SCREEN_PLAY;
    // Mara plays well for a while — score, salvage, a wave clear — then her lamp hand
    // falters: she stands still and never fires, so the lamp is struck down on camera
    // with a real final score and a full ledger behind it.
    simulate(world, 32, false);
    const steps = Math.round(OVER_LIMIT_SECONDS / STEP);
    for (let i = 0; i < steps; i += 1) {
      world.step(STEP, { axis: { x: 0, y: 0 }, aim: { x: 640, y: 200 }, firing: false, queue: [] });
      if (world.state.screen === SCREEN_OVER) break;
    }
    return { screen: SCREEN_OVER };
  }
  // Title: let the ambient wraiths circle a while so the sea is alive behind the text.
  for (let i = 0; i < Math.round(TITLE_SECONDS / STEP); i += 1) world.step(STEP, null);
  return { screen: SCREEN_TITLE };
}
