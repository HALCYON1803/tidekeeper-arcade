// TIDEKEEPER's rules, in one file: Mara on a shrinking island, gale-wraiths hunting the
// lamp, flotsam to salvage, and the tide as the clock. Nothing here draws or sounds: it
// steps a plain state forward and reports what happened as events, so the screenshots can
// stage it and the renderer can read it.
//
// The loop, learned in ten seconds: move (WASD/arrows), aim (mouse), fire (click/Space).
// Wraiths fly at the lamp — shoot them. Crates drift in on the waves — walk over them.
// The tide rises and falls on a 48-second cycle: the beach shrinks as it rises, and
// salvage taken from the shallows at high tide pays TRIPLE. Chained kills and salvages
// raise the combo multiplier to x8; a missed bolt or a lost flame resets it. A wraith
// shot down inches from the lamp is a Near-Miss Save. Every point is written into the
// Salvage Ledger as a receipt, with a running audit count.
import {
  COMBO, COLORS, FLAMES_START, FLOTSAM, ISLAND, LAMP, PLAYER, SCORE, STEP,
  TIDE_DANGER, TIDE_HIGH, TIDE_PERIOD, VIEW, WRAITH,
} from './config.js';
import { makeRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_PAUSED = 'paused';

export const EVENT_SHOOT = 'shoot';
export const EVENT_HIT = 'hit';
export const EVENT_GRAZE = 'graze';
export const EVENT_PICKUP = 'pickup';
export const EVENT_DANGER = 'danger';
export const EVENT_NEAR_MISS = 'nearmiss';
export const EVENT_HURT = 'hurt';
export const EVENT_WAVE_CLEAR = 'waveclear';
export const EVENT_HORN = 'horn';
export const EVENT_OVER = 'over';
export const EVENT_CLICK = 'click';

let boltId = 1;

function islandRadii(tide) {
  return { rx: ISLAND.rx - 95 * tide, ry: ISLAND.ry - 58 * tide };
}

function onIsland(x, y, tide, margin) {
  const { rx, ry } = islandRadii(tide);
  const dx = (x - ISLAND.cx) / (rx - margin);
  const dy = (y - ISLAND.cy) / (ry - margin);
  return dx * dx + dy * dy <= 1;
}

function clampToIsland(p, tide, margin) {
  const { rx, ry } = islandRadii(tide);
  const dx = (p.x - ISLAND.cx) / (rx - margin);
  const dy = (p.y - ISLAND.cy) / (ry - margin);
  const d = Math.hypot(dx, dy);
  if (d > 1) {
    p.x = ISLAND.cx + (dx / d) * (rx - margin);
    p.y = ISLAND.cy + (dy / d) * (ry - margin);
  }
}

export function comboMultiplier(combo) {
  return Math.min(1 + Math.floor(combo / COMBO.step), COMBO.cap);
}

export function waveQuota(wave) {
  return WRAITH.quotaBase + WRAITH.quotaPerWave * (wave - 1);
}

export function spawnInterval(wave, tide) {
  const base = Math.max(
    WRAITH.spawnIntervalMin,
    WRAITH.spawnIntervalBase - 0.09 * (wave - 1),
  );
  return tide > TIDE_HIGH ? base * 0.8 : base;
}

export class World {
  constructor(seed = 20261201) {
    this.seed = seed;
    this.best = 0;
    this.reset();
  }

  reset() {
    this.rng = makeRandom(this.seed);
    this.state = {
      screen: SCREEN_TITLE,
      time: 0,
      tidePhase: 0.12,
      tide: 0,
      score: 0,
      flames: FLAMES_START,
      wave: 1,
      combo: 0,
      bestCombo: 0,
      heat: 0,
      overheat: 0,
      fireTimer: 0,
      shots: 0,
      hits: 0,
      kills: 0,
      salvaged: 0,
      dangerSalvaged: 0,
      nearMisses: 0,
      grazes: 0,
      waveKills: 0,
      waveQuota: waveQuota(1),
      spawnTimer: 1.2,
      flotsamTimer: 1.0,
      lull: 0,
      shake: 0,
      flash: 0,
      player: { x: ISLAND.cx, y: ISLAND.cy + 60, aim: -Math.PI / 2, moving: false },
      bolts: [],
      wraiths: [],
      crates: [],
      particles: [],
      popups: [],
      ledger: [],
      receipts: 0,
      finalStats: null,
    };
    this.updateTide();
    this.stageTitleAmbient();
  }

  /** A few wraiths circling the isle and crates bobbing, so the title screen is alive. */
  stageTitleAmbient() {
    const s = this.state;
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      s.wraiths.push({
        x: ISLAND.cx + Math.cos(a) * 430,
        y: ISLAND.cy + Math.sin(a) * 250,
        angle: a,
        orbit: 430,
        speed: 0.25 + i * 0.03,
        radius: WRAITH.radius,
        ambient: true,
        minLamp: 999,
        grazedBy: 0,
        wobble: this.rng.range(0, Math.PI * 2),
      });
    }
    for (let i = 0; i < 3; i += 1) {
      const a = this.rng.angle();
      s.crates.push(this.makeCrate(a, 1.15 + i * 0.12));
    }
  }

  updateTide() {
    const s = this.state;
    s.tide = 0.5 - 0.5 * Math.cos(s.tidePhase * Math.PI * 2);
  }

  /** Seconds until the next high tide (the tide peaks at phase 0.5). */
  secondsToHighTide() {
    const p = this.state.tidePhase % 1;
    const ahead = p < 0.5 ? 0.5 - p : 1.5 - p;
    return ahead * TIDE_PERIOD;
  }

  startGame() {
    const best = this.best;
    this.reset();
    this.best = best;
    this.state.screen = SCREEN_PLAY;
  }

  toTitle() {
    this.reset();
  }

  addLedger(text, pts) {
    const s = this.state;
    s.ledger.push({ text, pts, total: s.score });
    if (s.ledger.length > 40) s.ledger.shift();
    s.receipts += 1;
  }

  addScore(base, text, x, y, color) {
    const s = this.state;
    const mult = comboMultiplier(s.combo);
    const pts = base * mult;
    s.score += pts;
    s.popups.push({ x, y, text: `${text} +${pts}`, life: 1.1, color: color || COLORS.hud });
    this.addLedger(`${text} x${mult}`, pts);
    return pts;
  }

  burst(x, y, color, n, speed) {
    const s = this.state;
    for (let i = 0; i < n; i += 1) {
      const a = this.rng.angle();
      const v = this.rng.range(speed * 0.3, speed);
      s.particles.push({
        x, y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: this.rng.range(0.3, 0.7), maxLife: 0.7,
        color, size: this.rng.range(2, 5),
      });
    }
  }

  makeCrate(angle, radiusScale) {
    const { rx, ry } = islandRadii(0);
    return {
      x: ISLAND.cx + Math.cos(angle) * rx * radiusScale,
      y: ISLAND.cy + Math.sin(angle) * ry * radiusScale * 0.9 + 30,
      angle,
      radius: FLOTSAM.radius,
      bob: this.rng.range(0, Math.PI * 2),
      kind: this.rng.pick(['crate', 'barrel', 'chest']),
      value: FLOTSAM.value,
    };
  }

  spawnWraith() {
    const s = this.state;
    const angle = this.rng.angle();
    const r = this.rng.range(520, 600);
    const speed = WRAITH.baseSpeed + WRAITH.speedPerWave * (s.wave - 1) + this.rng.range(-6, 14);
    s.wraiths.push({
      x: ISLAND.cx + Math.cos(angle) * r,
      y: Math.min(VIEW.height - 30, ISLAND.cy + Math.sin(angle) * r * 0.62),
      angle,
      speed,
      radius: WRAITH.radius,
      ambient: false,
      minLamp: 999,
      grazedBy: 0,
      wobble: this.rng.range(0, Math.PI * 2),
    });
  }

  spawnCrate() {
    const s = this.state;
    if (s.crates.length >= FLOTSAM.maxOnSea) return;
    const angle = this.rng.angle();
    s.crates.push(this.makeCrate(angle, this.rng.range(1.05, 1.45)));
  }

  fireBolt(aimX, aimY) {
    const s = this.state;
    const p = s.player;
    const dx = aimX - p.x;
    const dy = aimY - p.y;
    const d = Math.hypot(dx, dy) || 1;
    s.bolts.push({
      id: boltId,
      x: p.x, y: p.y,
      vx: (dx / d) * PLAYER.boltSpeed,
      vy: (dy / d) * PLAYER.boltSpeed,
      life: 0.85,
      radius: PLAYER.boltRadius,
    });
    boltId += 1;
    s.fireTimer = PLAYER.fireCooldown;
    s.heat += PLAYER.heatPerShot;
    s.shots += 1;
    if (s.heat >= 100) {
      s.heat = 100;
      s.overheat = PLAYER.overheatLock;
    }
    return EVENT_SHOOT;
  }

  killWraith(w, index) {
    const s = this.state;
    s.wraiths.splice(index, 1);
    s.kills += 1;
    s.hits += 1;
    s.waveKills += 1;
    s.combo += COMBO.perKill;
    if (s.combo > s.bestCombo) s.bestCombo = s.combo;
    this.burst(w.x, w.y, COLORS.wraithEye, 14, 190);
    this.burst(w.x, w.y, COLORS.lamp, 8, 120);
    const events = [];
    this.addScore(SCORE.kill, 'WRAITH DOWN', w.x, w.y - 18, COLORS.good);
    if (w.minLamp < 90) {
      s.nearMisses += 1;
      this.addScore(SCORE.nearMissSave, 'NEAR-MISS SAVE', w.x, w.y + 8, COLORS.lamp);
      events.push(EVENT_NEAR_MISS);
    }
    if (s.waveKills >= s.waveQuota) events.push(...this.clearWave());
    return events;
  }

  clearWave() {
    const s = this.state;
    const bonus = SCORE.waveClear * s.wave;
    s.score += bonus;
    this.addLedger(`WAVE ${s.wave} CLEAR`, bonus);
    s.popups.push({
      x: ISLAND.cx, y: 190,
      text: `WAVE ${s.wave} CLEAR  +${bonus}`, life: 1.6, color: COLORS.good,
    });
    s.wave += 1;
    s.waveKills = 0;
    s.waveQuota = waveQuota(s.wave);
    s.lull = 2.5;
    s.spawnTimer = 1.4;
    return [EVENT_WAVE_CLEAR, EVENT_HORN];
  }

  loseFlame(w) {
    const s = this.state;
    s.flames -= 1;
    s.combo = 0;
    s.shake = 0.5;
    s.flash = 0.35;
    this.burst(LAMP.x, LAMP.y, COLORS.danger, 22, 260);
    this.addLedger('LAMP STRUCK — FLAME LOST', 0);
    s.popups.push({
      x: LAMP.x, y: LAMP.y - 60,
      text: 'THE LAMP IS STRUCK!', life: 1.4, color: COLORS.danger,
    });
    if (s.flames <= 0) return this.gameOver();
    return [EVENT_HURT];
  }

  gameOver() {
    const s = this.state;
    s.screen = SCREEN_OVER;
    const accuracy = s.shots === 0 ? 0 : Math.round((s.hits / s.shots) * 100);
    s.finalStats = {
      score: s.score, wave: s.wave, bestCombo: s.bestCombo,
      kills: s.kills, salvaged: s.salvaged, accuracy, receipts: s.receipts,
    };
    if (s.score > this.best) this.best = s.score;
    return [EVENT_HURT, EVENT_OVER];
  }

  /**
   * Step the world one fixed step. `input` is {axis, aim, firing, queue} or null for a
   * staged scene. Returns the events that happened, for sounds and the HUD.
   */
  step(dt, input) {
    const s = this.state;
    const events = [];
    s.time += dt;
    s.tidePhase = (s.tidePhase + dt / TIDE_PERIOD) % 1;
    this.updateTide();
    if (s.shake > 0) s.shake = Math.max(0, s.shake - dt);
    if (s.flash > 0) s.flash = Math.max(0, s.flash - dt);
    if (s.overheat > 0) s.overheat = Math.max(0, s.overheat - dt);
    if (s.fireTimer > 0) s.fireTimer = Math.max(0, s.fireTimer - dt);
    s.heat = Math.max(0, s.heat - PLAYER.heatCool * dt);

    for (const p of s.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
      p.life -= dt;
    }
    s.particles = s.particles.filter((p) => p.life > 0);
    for (const p of s.popups) {
      p.y -= 34 * dt;
      p.life -= dt;
    }
    s.popups = s.popups.filter((p) => p.life > 0);
    for (const c of s.crates) c.bob += dt * 2;

    if (s.screen === SCREEN_TITLE) {
      for (const w of s.wraiths) {
        w.angle += w.speed * dt * 0.4;
        w.x = ISLAND.cx + Math.cos(w.angle) * w.orbit;
        w.y = ISLAND.cy + Math.sin(w.angle) * w.orbit * 0.58;
      }
      return events;
    }
    if (s.screen !== SCREEN_PLAY) return events;

    // --- Mara moves ---
    const p = s.player;
    if (input) {
      const a = input.axis;
      p.x += a.x * PLAYER.speed * dt;
      p.y += a.y * PLAYER.speed * dt;
      p.moving = a.x !== 0 || a.y !== 0;
      p.aim = Math.atan2(input.aim.y - p.y, input.aim.x - p.x);
      clampToIsland(p, s.tide, 26);
      if (input.firing && s.fireTimer <= 0 && s.overheat <= 0) {
        events.push(this.fireBolt(input.aim.x, input.aim.y));
      }
    }

    // --- Spawning ---
    if (s.lull > 0) {
      s.lull -= dt;
    } else {
      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0) {
        this.spawnWraith();
        s.spawnTimer = spawnInterval(s.wave, s.tide);
      }
    }
    s.flotsamTimer -= dt;
    if (s.flotsamTimer <= 0) {
      this.spawnCrate();
      s.flotsamTimer = FLOTSAM.spawnEvery + this.rng.range(0, 1.2);
    }

    // --- Wraiths hunt the lamp ---
    for (let i = s.wraiths.length - 1; i >= 0; i -= 1) {
      const w = s.wraiths[i];
      if (w.ambient) continue;
      w.wobble += dt * 3;
      const dx = LAMP.x - w.x;
      const dy = LAMP.y - w.y;
      const d = Math.hypot(dx, dy) || 1;
      const wob = Math.sin(w.wobble) * 0.35;
      const nx = dx / d;
      const ny = dy / d;
      const px = -ny * wob;
      const py = nx * wob;
      const tideBoost = s.tide > TIDE_HIGH ? 1.18 : 1;
      w.x += (nx + px) * w.speed * tideBoost * dt;
      w.y += (ny + py) * w.speed * tideBoost * dt;
      const lampDist = Math.hypot(w.x - LAMP.x, w.y - LAMP.y);
      if (lampDist < w.minLamp) w.minLamp = lampDist;
      if (lampDist < 30) {
        events.push(...this.loseFlame(w));
        s.wraiths.splice(i, 1);
        if (s.screen !== SCREEN_PLAY) return events;
      }
    }

    // --- Bolts fly ---
    for (let i = s.bolts.length - 1; i >= 0; i -= 1) {
      const b = s.bolts[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      let dead = b.life <= 0 || b.x < -20 || b.x > VIEW.width + 20 || b.y < -20 || b.y > VIEW.height + 20;
      if (!dead) {
        for (let j = s.wraiths.length - 1; j >= 0; j -= 1) {
          const w = s.wraiths[j];
          if (w.ambient) continue;
          const d = Math.hypot(b.x - w.x, b.y - w.y);
          if (d < b.radius + w.radius) {
            events.push(EVENT_HIT);
            events.push(...this.killWraith(w, j));
            dead = true;
            break;
          }
          if (d < b.radius + w.radius + 16 && w.grazedBy !== b.id) {
            w.grazedBy = b.id;
          }
        }
      }
      if (dead) {
        if (b.life > 0) {
          // A bolt that died on impact: check grazes it caused on the way.
          for (const w of s.wraiths) {
            if (w.grazedBy === b.id) {
              s.grazes += 1;
              this.addScore(SCORE.graze, 'GRAZE', w.x, w.y - 14, COLORS.hudDim);
              events.push(EVENT_GRAZE);
              w.grazedBy = 0;
            }
          }
        } else {
          // A bolt that flew out or fizzled without a hit breaks the combo.
          if (s.combo > 0) {
            s.combo = 0;
            s.popups.push({ x: b.x, y: b.y, text: 'MISS — COMBO LOST', life: 0.8, color: COLORS.danger });
          }
          for (const w of s.wraiths) if (w.grazedBy === b.id) w.grazedBy = 0;
        }
        s.bolts.splice(i, 1);
      }
    }

    // --- Crates drift and get salvaged ---
    for (let i = s.crates.length - 1; i >= 0; i -= 1) {
      const c = s.crates[i];
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      if (d < PLAYER.radius + c.radius + 6) {
        const danger = s.tide > TIDE_HIGH && !onIsland(c.x, c.y, s.tide, 0);
        s.crates.splice(i, 1);
        s.salvaged += 1;
        if (danger) s.dangerSalvaged += 1;
        s.combo += COMBO.perSalvage;
        if (s.combo > s.bestCombo) s.bestCombo = s.combo;
        this.burst(c.x, c.y, COLORS.crate, 10, 130);
        this.addScore(
          danger ? SCORE.dangerSalvage : SCORE.salvage,
          danger ? 'DANGER SALVAGE' : 'SALVAGE',
          c.x, c.y - 16,
          danger ? COLORS.danger : COLORS.good,
        );
        events.push(danger ? EVENT_DANGER : EVENT_PICKUP);
      }
    }
    return events;
  }
}
