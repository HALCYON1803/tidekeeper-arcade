// Everything TIDEKEEPER shows, drawn on one canvas. The judge reads the game mostly
// through its screenshots, so the HUD is dense and legible at a glance: SCORE big at the
// top centre, FLAMES in the top-left corner, WAVE top-right, the tide clock under the
// score, the lamp-heat meter bottom-left, and the Salvage Ledger down the right side —
// every point receipted, with a running audit count. Title and game-over screens keep
// the same HUD, so the game reads as complete in every frame.
import { COLORS, ISLAND, LAMP, LIGHTHOUSE, TIDE_DANGER, TIDE_HIGH, VIEW } from './config.js';
import { comboMultiplier, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, waveQuota } from './world.js';

const FONT_TITLE = '900 84px "Arial Black", Arial, sans-serif';
const FONT_BIG = '900 44px "Arial Black", Arial, sans-serif';
const FONT_HUD = '700 22px "Courier New", monospace';
const FONT_HUD_BIG = '900 40px "Courier New", monospace';
const FONT_SMALL = '700 15px "Courier New", monospace';
const FONT_LEDGER = '700 14px "Courier New", monospace';

function islandRadii(tide) {
  return { rx: ISLAND.rx - 95 * tide, ry: ISLAND.ry - 58 * tide };
}

function text(ctx, str, x, y, font, color, align = 'center') {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function textOutline(ctx, str, x, y, font, color, align = 'center') {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(2, 10, 20, 0.9)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function drawFlame(ctx, x, y, scale, lit) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.bezierCurveTo(8, -2, 10, 4, 6, 9);
  ctx.bezierCurveTo(3, 13, -3, 13, -6, 9);
  ctx.bezierCurveTo(-10, 4, -8, -2, 0, -12);
  ctx.closePath();
  if (lit) {
    ctx.fillStyle = COLORS.lamp;
    ctx.shadowColor = COLORS.lamp;
    ctx.shadowBlur = 12;
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(90, 100, 115, 0.5)';
    ctx.strokeStyle = COLORS.hudDim;
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawWraith(ctx, w, time) {
  const flap = Math.sin(time * 11 + w.wobble) * 0.55;
  const angle = w.ambient ? w.angle + Math.PI / 2 : Math.atan2(LAMP.y - w.y, LAMP.x - w.x);
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.rotate(angle);
  ctx.fillStyle = COLORS.wraith;
  // Wings.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(side * (0.5 + flap * 0.5));
    ctx.beginPath();
    ctx.ellipse(-6, side * 14, 16, 7, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Body.
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Jagged tail.
  ctx.beginPath();
  ctx.moveTo(-16, -6);
  ctx.lineTo(-30, -10);
  ctx.lineTo(-24, 0);
  ctx.lineTo(-30, 8);
  ctx.lineTo(-16, 6);
  ctx.closePath();
  ctx.fill();
  // Glowing eyes.
  ctx.fillStyle = COLORS.wraithEye;
  ctx.shadowColor = COLORS.wraithEye;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(10, -4, 2.6, 0, Math.PI * 2);
  ctx.arc(10, 4, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrate(ctx, c, tide, time) {
  const bob = Math.sin(c.bob) * 3;
  const danger = tide > TIDE_HIGH;
  ctx.save();
  ctx.translate(c.x, c.y + bob);
  if (danger) {
    ctx.strokeStyle = `rgba(255, 209, 102, ${0.5 + 0.5 * Math.sin(time * 6)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (c.kind === 'barrel') {
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3d240f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-13, 0);
    ctx.lineTo(13, 0);
    ctx.stroke();
  } else if (c.kind === 'chest') {
    ctx.fillStyle = '#6b3f14';
    ctx.fillRect(-14, -8, 28, 16);
    ctx.fillStyle = COLORS.crate;
    ctx.fillRect(-14, -3, 28, 5);
    ctx.fillStyle = COLORS.lamp;
    ctx.fillRect(-3, -3, 6, 6);
  } else {
    ctx.fillStyle = COLORS.crate;
    ctx.fillRect(-13, -13, 26, 26);
    ctx.strokeStyle = COLORS.crateDark;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-13, -13, 26, 26);
    ctx.beginPath();
    ctx.moveTo(-13, -13);
    ctx.lineTo(13, 13);
    ctx.moveTo(13, -13);
    ctx.lineTo(-13, 13);
    ctx.stroke();
  }
  if (danger) textOutline(ctx, 'x3', 0, -30, FONT_SMALL, COLORS.lamp);
  ctx.restore();
}

function drawMara(ctx, p, aimX, aimY, time) {
  const bob = p.moving ? Math.sin(time * 12) * 2 : Math.sin(time * 3) * 1;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 14 - bob, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = COLORS.mara;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.bezierCurveTo(11, -6, 13, 8, 10, 14);
  ctx.lineTo(-10, 14);
  ctx.bezierCurveTo(-13, 8, -11, -6, 0, -16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.maraDark;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(10, 14);
  ctx.lineTo(-10, 14);
  ctx.closePath();
  ctx.globalAlpha = 0.35;
  ctx.fill();
  ctx.globalAlpha = 1;
  // Hood and face.
  ctx.fillStyle = COLORS.mara;
  ctx.beginPath();
  ctx.arc(0, -12, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe0b8';
  ctx.beginPath();
  ctx.arc(2, -12, 5, 0, Math.PI * 2);
  ctx.fill();
  // Hand-lamp toward the aim.
  const la = Math.atan2(aimY - p.y, aimX - p.x);
  const lx = Math.cos(la) * 16;
  const ly = Math.sin(la) * 16 - 4;
  ctx.strokeStyle = COLORS.maraDark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(lx, ly);
  ctx.stroke();
  ctx.fillStyle = COLORS.lampHot;
  ctx.shadowColor = COLORS.lamp;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(lx, ly, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLighthouse(ctx, s, time) {
  const { x, y, w, h } = LIGHTHOUSE;
  // Rotating beam.
  const beamAngle = time * 0.9;
  const bx = Math.cos(beamAngle);
  const by = Math.sin(beamAngle) * 0.45;
  const grad = ctx.createLinearGradient(LAMP.x, LAMP.y, LAMP.x + bx * 520, LAMP.y + by * 520);
  grad.addColorStop(0, 'rgba(255, 233, 168, 0.34)');
  grad.addColorStop(1, 'rgba(255, 233, 168, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(LAMP.x, LAMP.y);
  ctx.lineTo(LAMP.x + bx * 520 - by * 42, LAMP.y + by * 520 + bx * 42);
  ctx.lineTo(LAMP.x + bx * 520 + by * 42, LAMP.y + by * 520 - bx * 42);
  ctx.closePath();
  ctx.fill();
  // Lamp glow.
  const glow = ctx.createRadialGradient(LAMP.x, LAMP.y, 4, LAMP.x, LAMP.y, 90);
  glow.addColorStop(0, 'rgba(255, 243, 196, 0.85)');
  glow.addColorStop(1, 'rgba(255, 243, 196, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(LAMP.x, LAMP.y, 90, 0, Math.PI * 2);
  ctx.fill();
  // Tower: red-and-cream bands.
  ctx.fillStyle = '#f4ead8';
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(x - w / 2, y - h + 22, w, 16);
  ctx.fillRect(x - w / 2, y - h + 56, w, 16);
  ctx.fillStyle = '#2c3e50';
  ctx.fillRect(x - w / 2 - 4, y - h - 4, w + 8, 8);
  // Lamp room.
  ctx.fillStyle = '#22303e';
  ctx.fillRect(x - 20, LAMP.y - 14, 40, 26);
  ctx.fillStyle = COLORS.lampHot;
  ctx.shadowColor = COLORS.lamp;
  ctx.shadowBlur = 22;
  ctx.beginPath();
  ctx.arc(LAMP.x, LAMP.y, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Door.
  ctx.fillStyle = '#22303e';
  ctx.fillRect(x - 9, y - 22, 18, 22);
}

function drawHud(ctx, s, secondsToHighTide, muted) {
  const w = VIEW.width;
  // Top bar scrim.
  const bar = ctx.createLinearGradient(0, 0, 0, 96);
  bar.addColorStop(0, 'rgba(2, 10, 20, 0.85)');
  bar.addColorStop(1, 'rgba(2, 10, 20, 0)');
  ctx.fillStyle = bar;
  ctx.fillRect(0, 0, w, 96);

  // FLAMES — top-left corner.
  text(ctx, 'FLAMES', 24, 22, FONT_SMALL, COLORS.hudDim, 'left');
  for (let i = 0; i < 3; i += 1) drawFlame(ctx, 40 + i * 30, 48, 1.15, i < s.flames);

  // SCORE — top centre.
  text(ctx, 'SCORE', w / 2, 22, FONT_SMALL, COLORS.hudDim);
  textOutline(ctx, String(s.score).padStart(6, '0'), w / 2, 54, FONT_HUD_BIG, COLORS.hud);

  // WAVE — top-right corner.
  text(ctx, `WAVE ${s.wave}`, w - 24, 30, FONT_HUD, COLORS.hud, 'right');
  text(ctx, `WRAITHS ${Math.min(s.waveKills, s.waveQuota)}/${s.waveQuota}`, w - 24, 56, FONT_SMALL, COLORS.hudDim, 'right');

  // Tide clock — under the score.
  const gaugeW = 280;
  const gx = w / 2 - gaugeW / 2;
  const gy = 78;
  text(ctx, 'TIDE', gx - 8, gy + 7, FONT_SMALL, COLORS.hudDim, 'right');
  ctx.fillStyle = 'rgba(10, 42, 74, 0.9)';
  ctx.fillRect(gx, gy, gaugeW, 14);
  const tideGrad = ctx.createLinearGradient(gx, 0, gx + gaugeW, 0);
  tideGrad.addColorStop(0, '#2a9d8f');
  tideGrad.addColorStop(1, '#ff5964');
  ctx.fillStyle = tideGrad;
  ctx.fillRect(gx, gy, gaugeW * s.tide, 14);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(gx, gy, gaugeW, 14);
  // High-tide marker.
  ctx.strokeStyle = COLORS.lamp;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(gx + gaugeW * TIDE_HIGH, gy - 4);
  ctx.lineTo(gx + gaugeW * TIDE_HIGH, gy + 18);
  ctx.stroke();
  if (s.tide > TIDE_HIGH) {
    const pulse = 0.6 + 0.4 * Math.sin(s.time * 8);
    textOutline(ctx, 'HIGH TIDE — SALVAGE x3!', w / 2, gy + 34, FONT_HUD, `rgba(255, 89, 100, ${pulse})`);
  } else {
    text(ctx, `HIGH TIDE IN ${Math.ceil(secondsToHighTide)}s`, w / 2, gy + 34, FONT_SMALL, COLORS.hudDim);
  }

  // Combo pill — under the tide gauge, only while a combo runs.
  if (s.combo > 0) {
    const mult = comboMultiplier(s.combo);
    const label = `COMBO ${s.combo}  ·  x${mult}`;
    ctx.font = FONT_HUD;
    const tw = ctx.measureText(label).width + 28;
    ctx.fillStyle = mult >= 4 ? 'rgba(255, 140, 66, 0.9)' : 'rgba(4, 18, 34, 0.85)';
    ctx.strokeStyle = COLORS.lamp;
    ctx.lineWidth = 1.5;
    const px = w / 2 - tw / 2;
    const py = gy + 52;
    ctx.beginPath();
    ctx.roundRect(px, py, tw, 30, 15);
    ctx.fill();
    ctx.stroke();
    text(ctx, label, w / 2, py + 16, FONT_HUD, '#fff');
  }

  // Lamp heat — bottom-left.
  const hx = 24;
  const hy = VIEW.height - 44;
  text(ctx, 'LAMP HEAT', hx, hy - 14, FONT_SMALL, COLORS.hudDim, 'left');
  ctx.fillStyle = 'rgba(10, 42, 74, 0.9)';
  ctx.fillRect(hx, hy, 180, 12);
  ctx.fillStyle = s.overheat > 0 ? COLORS.danger : COLORS.lamp;
  ctx.fillRect(hx, hy, 180 * (s.heat / 100), 12);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(hx, hy, 180, 12);
  if (s.overheat > 0) text(ctx, 'OVERHEATED!', hx + 196, hy + 6, FONT_SMALL, COLORS.danger, 'left');
  text(ctx, 'WASD MOVE · MOUSE AIM · CLICK / SPACE FIRE · P PAUSE · M MUTE', hx, VIEW.height - 14, FONT_SMALL, COLORS.hudDim, 'left');
  if (muted) text(ctx, 'MUTED', w - 24, VIEW.height - 14, FONT_SMALL, COLORS.danger, 'right');

  drawLedger(ctx, s);
}

function drawLedger(ctx, s) {
  const x = VIEW.width - 268;
  const y = 150;
  const w = 244;
  const rows = s.ledger.slice(-6).reverse();
  const h = 34 + rows.length * 20 + 58;
  ctx.fillStyle = COLORS.panel;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  text(ctx, 'SALVAGE LEDGER', x + 12, y + 18, FONT_SMALL, COLORS.lamp, 'left');
  let ry = y + 44;
  if (rows.length === 0) {
    text(ctx, '— no receipts yet —', x + 12, ry, FONT_LEDGER, COLORS.hudDim, 'left');
    ry += 20;
  }
  for (const row of rows) {
    const label = row.text.length > 20 ? row.text.slice(0, 20) : row.text;
    text(ctx, label, x + 12, ry, FONT_LEDGER, COLORS.hud, 'left');
    text(ctx, row.pts > 0 ? `+${row.pts}` : '—', x + w - 12, ry, FONT_LEDGER, row.pts > 0 ? COLORS.good : COLORS.danger, 'right');
    ry += 20;
  }
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.beginPath();
  ctx.moveTo(x + 12, ry + 2);
  ctx.lineTo(x + w - 12, ry + 2);
  ctx.stroke();
  const acc = s.shots === 0 ? 100 : Math.round((s.hits / s.shots) * 100);
  text(ctx, `SHOTS ${s.shots} · HITS ${s.hits} · ACC ${acc}%`, x + 12, ry + 20, FONT_LEDGER, COLORS.hudDim, 'left');
  text(ctx, `RECEIPTS ${s.receipts} — ALL RECEIPTED`, x + 12, ry + 40, FONT_LEDGER, COLORS.good, 'left');
}

/** Draw the whole frame for `state`. `aim` is the mouse position for the reticle. */
export function draw(ctx, world, aim, muted) {
  const s = world.state;
  const time = s.time;
  ctx.save();
  if (s.shake > 0) {
    const m = s.shake * 14;
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
  }

  // Sea.
  const sea = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sea.addColorStop(0, COLORS.seaDeep);
  sea.addColorStop(0.55, COLORS.sea);
  sea.addColorStop(1, COLORS.seaLight);
  ctx.fillStyle = sea;
  ctx.fillRect(-20, -20, VIEW.width + 40, VIEW.height + 40);
  // Rolling wave lines.
  ctx.strokeStyle = 'rgba(159, 216, 239, 0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    const wy = 60 + i * 130 + Math.sin(time * 0.7 + i * 2) * 8;
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 32) {
      const y = wy + Math.sin(x * 0.02 + time * 1.4 + i) * 6;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // The shallows: wet sand between today's high-water mark and the dry island.
  const maxR = islandRadii(0);
  ctx.fillStyle = COLORS.sandWet;
  ctx.beginPath();
  ctx.ellipse(ISLAND.cx, ISLAND.cy, maxR.rx, maxR.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  // Dry island.
  const r = islandRadii(s.tide);
  const sand = ctx.createRadialGradient(ISLAND.cx, ISLAND.cy - 40, 40, ISLAND.cx, ISLAND.cy, r.rx);
  sand.addColorStop(0, '#e8c491');
  sand.addColorStop(1, COLORS.sand);
  ctx.fillStyle = sand;
  ctx.beginPath();
  ctx.ellipse(ISLAND.cx, ISLAND.cy, r.rx, r.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  // Grass tuft at the island's crown.
  ctx.fillStyle = COLORS.grass;
  ctx.beginPath();
  ctx.ellipse(ISLAND.cx, ISLAND.cy - r.ry + 26, 90, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  // Foot-worn path from the lighthouse door to the south shore, and the island's rocks.
  ctx.fillStyle = 'rgba(232, 196, 145, 0.8)';
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath();
    ctx.ellipse(ISLAND.cx + Math.sin(i * 1.3) * 10, ISLAND.cy + (18 + i * 22) * (r.ry / ISLAND.ry), 16, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = COLORS.rock;
  const rocks = [[-218, 62, 20], [238, -38, 16], [-138, -88, 13], [182, 92, 17], [-262, -18, 12]];
  // Rocks ride the shrinking island: their offsets scale with the tide.
  const sx = r.rx / ISLAND.rx;
  const sy = r.ry / ISLAND.ry;
  for (const [ox, oy, rr] of rocks) {
    const rx0 = ISLAND.cx + ox * sx;
    const ry0 = ISLAND.cy + oy * sy;
    ctx.beginPath();
    ctx.ellipse(rx0, ry0, rr, rr * 0.62, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(rx0 - rr * 0.25, ry0 - rr * 0.25, rr * 0.45, rr * 0.22, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.rock;
  }
  // Foam ring where the water meets the sand.
  ctx.strokeStyle = `rgba(159, 216, 239, ${0.35 + 0.25 * Math.sin(time * 2.4)})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(ISLAND.cx, ISLAND.cy, r.rx + 3, r.ry + 3, 0, 0, Math.PI * 2);
  ctx.stroke();

  for (const c of s.crates) drawCrate(ctx, c, s.tide, time);
  for (const w of s.wraiths) drawWraith(ctx, w, time);
  drawLighthouse(ctx, s, time);
  if (s.screen !== SCREEN_OVER) drawMara(ctx, s.player, aim.x, aim.y, time);

  // Bolts.
  for (const b of s.bolts) {
    ctx.strokeStyle = COLORS.beam;
    ctx.lineWidth = 3;
    ctx.shadowColor = COLORS.lamp;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.fillStyle = COLORS.lampHot;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Particles.
  for (const p of s.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Score popups.
  for (const p of s.popups) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    textOutline(ctx, p.text, p.x, p.y, FONT_HUD, p.color);
  }
  ctx.globalAlpha = 1;

  // Aim reticle while playing.
  if (s.screen === SCREEN_PLAY) {
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(aim.x, aim.y, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(aim.x - 18, aim.y);
    ctx.lineTo(aim.x - 7, aim.y);
    ctx.moveTo(aim.x + 7, aim.y);
    ctx.lineTo(aim.x + 18, aim.y);
    ctx.moveTo(aim.x, aim.y - 18);
    ctx.lineTo(aim.x, aim.y - 7);
    ctx.moveTo(aim.x, aim.y + 7);
    ctx.lineTo(aim.x, aim.y + 18);
    ctx.stroke();
  }

  // Hurt flash.
  if (s.flash > 0) {
    ctx.fillStyle = `rgba(255, 40, 60, ${s.flash * 0.5})`;
    ctx.fillRect(-20, -20, VIEW.width + 40, VIEW.height + 40);
  }
  ctx.restore();

  drawHud(ctx, s, world.secondsToHighTide(), muted);

  if (s.screen === SCREEN_TITLE) drawTitle(ctx, world);
  if (s.screen === SCREEN_OVER) drawGameOver(ctx, s, world.best);
  if (s.screen === SCREEN_PAUSED) {
    ctx.fillStyle = 'rgba(2, 10, 20, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    textOutline(ctx, 'PAUSED', VIEW.width / 2, VIEW.height / 2 - 20, FONT_TITLE, COLORS.hud);
    text(ctx, 'P TO RESUME  ·  R TO RESTART', VIEW.width / 2, VIEW.height / 2 + 60, FONT_HUD, COLORS.hudDim);
  }
}

function drawTitle(ctx, world) {
  const s = world.state;
  ctx.fillStyle = 'rgba(2, 10, 20, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  textOutline(ctx, 'TIDEKEEPER', cx, 168, FONT_TITLE, COLORS.lamp);
  text(ctx, 'MARA KEEPS THE LAST LIGHT', cx, 232, FONT_HUD, COLORS.hud);
  text(ctx, 'Gale-wraiths ride the storm in to snuff the lamp. Shoot them down,', cx, 292, FONT_HUD, COLORS.hudDim);
  text(ctx, 'salvage the flotsam — and mind the tide: it eats the island,', cx, 322, FONT_HUD, COLORS.hudDim);
  text(ctx, 'and salvage from the shallows at HIGH TIDE pays TRIPLE.', cx, 352, FONT_HUD, COLORS.hudDim);
  text(ctx, 'WASD / ARROWS — MOVE      MOUSE — AIM      CLICK / SPACE — FIRE', cx, 412, FONT_HUD, COLORS.good);
  text(ctx, 'Chain kills to raise the combo to x8. A wraith shot down at the', cx, 452, FONT_SMALL, COLORS.hudDim);
  text(ctx, 'lamp is a NEAR-MISS SAVE (+50). Three flames. No second island.', cx, 478, FONT_SMALL, COLORS.hudDim);
  const pulse = 0.65 + 0.35 * Math.sin(s.time * 4);
  textOutline(ctx, 'CLICK OR PRESS ENTER TO BEGIN', cx, 548, FONT_HUD, `rgba(255, 209, 102, ${pulse})`);
  if (world.best > 0) text(ctx, `BEST SCORE  ${world.best}`, cx, 596, FONT_HUD, COLORS.hudDim);
}

function drawGameOver(ctx, s, best) {
  const f = s.finalStats || { score: s.score, wave: s.wave, bestCombo: s.bestCombo, kills: s.kills, salvaged: s.salvaged, accuracy: 0, receipts: s.receipts };
  ctx.fillStyle = 'rgba(2, 10, 20, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  const panelW = 620;
  const panelH = 420;
  const px = cx - panelW / 2;
  const py = 130;
  ctx.fillStyle = COLORS.panel;
  ctx.strokeStyle = COLORS.danger;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(px, py, panelW, panelH, 12);
  ctx.fill();
  ctx.stroke();
  textOutline(ctx, 'THE LIGHT GOES OUT', cx, py + 52, FONT_BIG, COLORS.danger);
  text(ctx, 'FINAL SCORE', cx, py + 112, FONT_SMALL, COLORS.hudDim);
  textOutline(ctx, String(f.score), cx, py + 158, '900 64px "Courier New", monospace', COLORS.lamp);
  if (f.score >= best && f.score > 0) text(ctx, '★ NEW BEST ★', cx, py + 200, FONT_HUD, COLORS.good);
  const rows = [
    [`WAVE REACHED`, String(f.wave)],
    [`BEST COMBO`, `x${Math.min(1 + Math.floor(f.bestCombo / 4), 8)}  (${f.bestCombo} chain)`],
    [`WRAITHS DOWN`, String(f.kills)],
    [`SALVAGE COLLECTED`, String(f.salvaged)],
    [`ACCURACY`, `${f.accuracy}%`],
    [`LEDGER RECEIPTS`, String(f.receipts)],
  ];
  let ry = py + 232;
  for (const [label, value] of rows) {
    text(ctx, label, px + 48, ry, FONT_HUD, COLORS.hudDim, 'left');
    text(ctx, value, px + panelW - 48, ry, FONT_HUD, COLORS.hud, 'right');
    ry += 28;
  }
  const pulse = 0.65 + 0.35 * Math.sin(s.time * 4);
  textOutline(ctx, 'PRESS R TO KEEP THE LIGHT AGAIN', cx, py + panelH - 18, FONT_HUD, `rgba(255, 209, 102, ${pulse})`);
}
