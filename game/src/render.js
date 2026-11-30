// FERNVALE's renderer: everything the player sees is drawn here from the
// simulation state alone — the island, the castaway, the Nightfangs, the
// campfire light, the rain, and the HUD — all vector shapes on one canvas,
// so a screenshot is always a real frame of the game.
import {
  COLOR,
  PLAYER,
  RECIPE,
  RESOURCE,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  DAY_LENGTH,
  DAYS_TO_WIN,
  NIGHT_START,
  DUSK_START,
} from './config.js';
import { lightLevel } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const DARKNESS = document.createElement('canvas');
DARKNESS.width = VIEW_WIDTH;
DARKNESS.height = VIEW_HEIGHT;

/** A stable hash of a tile coordinate, so the grass never shimmers. */
function tileHash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function drawGrass(ctx, camera, time) {
  // One flat meadow first, then soft variation laid over it, so the ground
  // never shows the seams of the tiles it is painted from.
  ctx.fillStyle = COLOR.grassDay;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const tile = 96;
  const x0 = Math.max(0, Math.floor(camera.x / tile) * tile);
  const y0 = Math.max(0, Math.floor(camera.y / tile) * tile);
  for (let y = y0; y < camera.y + VIEW_HEIGHT + tile && y < WORLD_HEIGHT; y += tile) {
    for (let x = x0; x < camera.x + VIEW_WIDTH + tile && x < WORLD_WIDTH; x += tile) {
      const h = tileHash(x, y);
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = h < 0.5 ? COLOR.grassLight : COLOR.grassDark;
      ctx.fillRect(x - camera.x, y - camera.y, tile, tile);
      ctx.globalAlpha = 1;
      // A few darker blades per tile, swaying gently with the wind.
      ctx.strokeStyle = 'rgba(30, 60, 25, 0.35)';
      ctx.lineWidth = 2;
      const sway = Math.sin(time * 1.4 + x * 0.05 + y * 0.03) * 3;
      for (let i = 0; i < 5; i += 1) {
        const bx = x + 12 + tileHash(x + i * 31, y) * (tile - 24);
        const by = y + 14 + tileHash(x, y + i * 47) * (tile - 28);
        ctx.beginPath();
        ctx.moveTo(bx - camera.x, by - camera.y);
        ctx.quadraticCurveTo(bx + sway - camera.x, by - 9 - camera.y, bx + sway * 1.6 - camera.x, by - 14 - camera.y);
        ctx.stroke();
      }
    }
  }
  // The pond the castaway woke beside, ringed with reeds.
  const px = 1950 - camera.x;
  const py = 1250 - camera.y;
  ctx.fillStyle = COLOR.water;
  ctx.beginPath();
  ctx.ellipse(px, py, 210, 160, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.beginPath();
  ctx.ellipse(px - 40, py - 30, 120, 70, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3d6b35';
  ctx.lineWidth = 3;
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * Math.PI * 2;
    const rx = px + Math.cos(a) * 215;
    const ry = py + Math.sin(a) * 165;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + Math.sin(time + i) * 4, ry - 16);
    ctx.stroke();
  }
}

function drawTree(ctx, r, camera, time) {
  const x = r.x - camera.x;
  const y = r.y - camera.y;
  const sway = Math.sin(time * 0.9 + r.sway) * 3;
  ctx.fillStyle = COLOR.treeTrunk;
  ctx.fillRect(x - 5, y - 6, 10, 26);
  ctx.fillStyle = COLOR.treeLeaf;
  ctx.beginPath();
  ctx.moveTo(x + sway - 26, y - 6);
  ctx.lineTo(x + sway, y - 58);
  ctx.lineTo(x + sway + 26, y - 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLOR.treeLeafLight;
  ctx.beginPath();
  ctx.moveTo(x + sway - 18, y - 22);
  ctx.lineTo(x + sway, y - 62);
  ctx.lineTo(x + sway + 18, y - 22);
  ctx.closePath();
  ctx.fill();
}

function drawRock(ctx, r, camera) {
  const x = r.x - camera.x;
  const y = r.y - camera.y;
  ctx.fillStyle = COLOR.rockDark;
  ctx.beginPath();
  ctx.ellipse(x, y + 4, 26, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLOR.rock;
  ctx.beginPath();
  ctx.ellipse(x - 3, y - 2, 22, 15, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b9b9c0';
  ctx.beginPath();
  ctx.ellipse(x - 8, y - 7, 8, 5, -0.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawBush(ctx, r, camera, time) {
  const x = r.x - camera.x;
  const y = r.y - camera.y;
  const sway = Math.sin(time * 1.1 + r.sway) * 2;
  ctx.fillStyle = '#2a5c26';
  ctx.beginPath();
  ctx.arc(x - 10 + sway, y, 13, 0, Math.PI * 2);
  ctx.arc(x + 10 + sway, y - 2, 13, 0, Math.PI * 2);
  ctx.arc(x + sway, y - 10, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLOR.berry;
  for (let i = 0; i < 5; i += 1) {
    const bx = x - 12 + tileHash(r.x + i * 17, r.y) * 24 + sway;
    const by = y - 12 + tileHash(r.x, r.y + i * 23) * 16;
    ctx.beginPath();
    ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFlax(ctx, r, camera, time) {
  const x = r.x - camera.x;
  const y = r.y - camera.y;
  ctx.strokeStyle = COLOR.flax;
  ctx.lineWidth = 2.5;
  for (let i = -2; i <= 2; i += 1) {
    const sway = Math.sin(time * 1.6 + r.sway + i) * 4;
    ctx.beginPath();
    ctx.moveTo(x + i * 6, y + 6);
    ctx.quadraticCurveTo(x + i * 6 + sway, y - 8, x + i * 7 + sway * 1.5, y - 18);
    ctx.stroke();
  }
}

function drawCampfire(ctx, b, camera, time) {
  const x = b.x - camera.x;
  const y = b.y - camera.y;
  const flicker = 1 + Math.sin(time * 9 + b.x) * 0.08 + Math.sin(time * 23) * 0.05;
  ctx.fillStyle = '#6e6e75';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 26, y + Math.sin(a) * 18, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#5a3d24';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x - 16, y + 4);
  ctx.lineTo(x + 16, y - 4);
  ctx.moveTo(x - 16, y - 4);
  ctx.lineTo(x + 16, y + 4);
  ctx.stroke();
  // The flame: three nested tongues that never sit still.
  const flame = (scale, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - 13 * scale * flicker, y - 2);
    ctx.quadraticCurveTo(x - 9 * scale, y - 30 * scale * flicker, x, y - 42 * scale * flicker);
    ctx.quadraticCurveTo(x + 9 * scale, y - 30 * scale * flicker, x + 13 * scale * flicker, y - 2);
    ctx.closePath();
    ctx.fill();
  };
  flame(1, COLOR.fireEdge);
  flame(0.7, COLOR.fireMid);
  flame(0.4, COLOR.fireCore);
}

function drawFence(ctx, b, camera) {
  const x = b.x - camera.x;
  const y = b.y - camera.y;
  ctx.fillStyle = COLOR.fenceWood;
  for (let i = -1; i <= 1; i += 1) {
    const sx = x + i * 20;
    ctx.beginPath();
    ctx.moveTo(sx - 7, y + 16);
    ctx.lineTo(sx - 7, y - 14);
    ctx.lineTo(sx, y - 28);
    ctx.lineTo(sx + 7, y - 14);
    ctx.lineTo(sx + 7, y + 16);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#5f4526';
  ctx.fillRect(x - 26, y - 8, 52, 5);
  ctx.fillRect(x - 26, y + 6, 52, 5);
  if (b.hp < RECIPE.fence.hp * 0.5) {
    ctx.strokeStyle = 'rgba(20, 10, 5, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 20, y - 20);
    ctx.lineTo(x + 10, y + 10);
    ctx.stroke();
  }
}

function drawWolf(ctx, w, camera, time) {
  const x = w.x - camera.x;
  const y = w.y - camera.y;
  const bob = w.state === 'chase' ? Math.sin(time * 14 + w.x) * 3 : Math.sin(time * 3 + w.x) * 1.5;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(w.facing);
  ctx.fillStyle = COLOR.wolfFurDark;
  ctx.beginPath();
  ctx.moveTo(-14, 4);
  ctx.lineTo(-30, 0);
  ctx.lineTo(-14, -6);
  ctx.closePath();
  ctx.fill();
  // A pale outline, so the beast still reads against the night.
  ctx.fillStyle = COLOR.wolfFur;
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8d8da0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 11, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLOR.wolfFur;
  ctx.beginPath();
  ctx.arc(24, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(18, -8);
  ctx.lineTo(22, -18);
  ctx.lineTo(27, -8);
  ctx.closePath();
  ctx.moveTo(28, -8);
  ctx.lineTo(32, -18);
  ctx.lineTo(36, -7);
  ctx.closePath();
  ctx.fill();
  // The eyes glow: a soft halo first, then two bright dots.
  const glow = ctx.createRadialGradient(29, 0, 1, 29, 0, 12);
  glow.addColorStop(0, 'rgba(255, 207, 77, 0.55)');
  glow.addColorStop(1, 'rgba(255, 207, 77, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(29, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLOR.wolfEye;
  ctx.beginPath();
  ctx.arc(29, -4, 3.2, 0, Math.PI * 2);
  ctx.arc(29, 4, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#22222a';
  ctx.beginPath();
  ctx.arc(35, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  // Legs, mid-stride when chasing.
  ctx.strokeStyle = COLOR.wolfFurDark;
  ctx.lineWidth = 4;
  const stride = w.state === 'chase' ? Math.sin(time * 14) * 6 : 0;
  for (const [lx, ly] of [[-14, -7], [-14, 7], [12, -7], [12, 7]]) {
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx + (ly < 0 ? stride : -stride), ly + (ly < 0 ? 9 : 9));
    ctx.stroke();
  }
  ctx.restore();
  if (w.hp < 30) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x - 18, y - 34, 36, 5);
    ctx.fillStyle = '#ff6b57';
    ctx.fillRect(x - 18, y - 34, 36 * (w.hp / 30), 5);
  }
}

function drawPlayer(ctx, p, camera, time) {
  const x = p.x - camera.x;
  const y = p.y - camera.y;
  const bob = p.moving ? Math.sin(time * 11) * 2 : Math.sin(time * 2) * 1;
  // Soft shadow under the boots.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + 14, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(p.facing + Math.PI / 2);
  // The castaway's rust-red cloak, hood up against the wild.
  ctx.fillStyle = COLOR.playerCoat;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.quadraticCurveTo(14, -8, 13, 10);
  ctx.quadraticCurveTo(0, 17, -13, 10);
  ctx.quadraticCurveTo(-14, -8, 0, -18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8f2f1d';
  ctx.fillRect(-13, 2, 26, 4);
  ctx.fillStyle = COLOR.playerSkin;
  ctx.beginPath();
  ctx.arc(0, -2, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLOR.playerHair;
  ctx.beginPath();
  ctx.arc(0, -5, 7.5, Math.PI, 0);
  ctx.fill();
  // The axe, raised while swinging.
  const swingAngle = p.swing > 0 ? -1.3 + (1 - p.swing / PLAYER.swingTime) * 2.4 : 0.5;
  ctx.save();
  ctx.translate(12, 2);
  ctx.rotate(swingAngle);
  ctx.strokeStyle = '#7a5a34';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -22);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd4';
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(11, -18);
  ctx.lineTo(0, -13);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
  // Gathering progress ring over the work at hand.
  if (p.gatherTarget !== null && p.gatherProgress > 0) {
    const gx = p.gatherTarget.x - camera.x;
    const gy = p.gatherTarget.y - camera.y - 34;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(gx - 18, gy, 36, 6);
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(gx - 18, gy, 36 * p.gatherProgress, 6);
  }
}

function drawParticles(ctx, state, camera) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x - camera.x, pt.y - camera.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - camera.x, f.y - camera.y);
  }
  ctx.globalAlpha = 1;
}

function drawDayNight(ctx, state, camera) {
  const light = lightLevel(state);
  const rainDim = state.raining ? state.rainAmount * 0.18 : 0;
  const dark = Math.max(0, (1 - light) * 0.82 + rainDim);
  if (dark <= 0.01) return;
  const dc = DARKNESS.getContext('2d');
  dc.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  dc.fillStyle = state.phase === 'night' ? `rgba(8, 12, 38, ${dark})` : `rgba(40, 26, 66, ${dark})`;
  dc.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  // Campfire light punches a warm hole in the dark; the castaway carries a
  // small glow of their own, so the player never vanishes at night.
  dc.globalCompositeOperation = 'destination-out';
  const hole = (x, y, radius, strength) => {
    const g = dc.createRadialGradient(x, y, 8, x, y, radius);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(0.55, `rgba(0,0,0,${strength * 0.92})`);
    g.addColorStop(0.8, `rgba(0,0,0,${strength * 0.45})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    dc.fillStyle = g;
    dc.beginPath();
    dc.arc(x, y, radius, 0, Math.PI * 2);
    dc.fill();
  };
  for (const b of state.buildings) {
    if (b.kind === 'campfire') hole(b.x - camera.x, b.y - camera.y, RECIPE.campfire.light, 0.96);
  }
  hole(state.player.x - camera.x, state.player.y - camera.y, 110, 0.55);
  dc.globalCompositeOperation = 'source-over';
  ctx.drawImage(DARKNESS, 0, 0);
  // A warm halo stays visible even through the dark overlay.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of state.buildings) {
    if (b.kind !== 'campfire') continue;
    const x = b.x - camera.x;
    const y = b.y - camera.y;
    const g = ctx.createRadialGradient(x, y, 10, x, y, RECIPE.campfire.light * 0.8);
    g.addColorStop(0, 'rgba(255, 150, 50, 0.20)');
    g.addColorStop(1, 'rgba(255, 150, 50, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, RECIPE.campfire.light * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRain(ctx, state, camera) {
  if (!state.raining) return;
  ctx.strokeStyle = 'rgba(180, 200, 220, 0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 70; i += 1) {
    const seedX = tileHash(i, 7) * (VIEW_WIDTH + 200);
    const seedY = tileHash(i, 13) * VIEW_HEIGHT;
    const speed = 520 + tileHash(i, 21) * 160;
    const y = (seedY + state.time * speed) % (VIEW_HEIGHT + 40) - 20;
    const x = (seedX + state.time * 60) % (VIEW_WIDTH + 40) - 20;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 16);
    ctx.stroke();
  }
}

function bar(ctx, x, y, w, h, fraction, fill, label, valueText) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, (w - 4) * Math.max(0, Math.min(1, fraction)), h - 4);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = COLOR.hudText;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 8, y + h / 2 + 4.5);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w - 8, y + h / 2 + 4.5);
  ctx.textAlign = 'left';
}

function drawHud(ctx, state) {
  const p = state.player;
  ctx.fillStyle = COLOR.hudPanel;
  ctx.fillRect(14, 14, 268, 92);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.strokeRect(14.5, 14.5, 268, 92);
  const hpColor = p.health < 30 ? COLOR.hudWarn : '#e0523e';
  bar(ctx, 26, 26, 244, 20, p.health / PLAYER.maxHealth, hpColor, '♥ HEALTH', `${Math.ceil(p.health)}`);
  const hungerColor = p.hunger < 25 ? COLOR.hudWarn : '#e08a2e';
  bar(ctx, 26, 52, 244, 20, p.hunger / PLAYER.maxHunger, hungerColor, 'HUNGER', `${Math.ceil(p.hunger)}`);
  ctx.fillStyle = COLOR.hudText;
  ctx.font = '13px Georgia, serif';
  ctx.fillText(`Wren the castaway — Day ${state.day} of ${DAYS_TO_WIN}`, 26, 96);

  // The day dial: a bar of the whole day, daylight gold sliding into dusk
  // orange and night indigo, with a sun (or moon) riding along it.
  const dialX = VIEW_WIDTH / 2 - 120;
  const dialW = 240;
  ctx.fillStyle = COLOR.hudPanel;
  ctx.fillRect(dialX, 14, dialW, 62);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.strokeRect(dialX + 0.5, 14.5, dialW, 62);
  const phaseName = state.phase === 'day' ? 'DAY' : state.phase === 'dusk' ? 'DUSK' : 'NIGHT';
  ctx.fillStyle = COLOR.hudText;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`DAY ${state.day} · ${phaseName}${state.raining ? ' · RAIN' : ''}`, VIEW_WIDTH / 2, 36);
  const trackX = dialX + 14;
  const trackW = dialW - 28;
  const trackY = 46;
  const dayGrad = ctx.createLinearGradient(trackX, 0, trackX + trackW, 0);
  dayGrad.addColorStop(0, '#ffd23f');
  dayGrad.addColorStop(0.58, '#ff9a3d');
  dayGrad.addColorStop(0.71, '#7a5a8a');
  dayGrad.addColorStop(1, '#1c2340');
  ctx.fillStyle = '#0c1410';
  ctx.fillRect(trackX, trackY, trackW, 12);
  ctx.fillStyle = dayGrad;
  ctx.fillRect(trackX, trackY, trackW * (state.time / DAY_LENGTH), 12);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(trackX + 0.5, trackY + 0.5, trackW, 12);
  const markerX = trackX + trackW * (state.time / DAY_LENGTH);
  ctx.fillStyle = state.phase === 'night' ? '#e8e4c8' : '#ffd23f';
  ctx.beginPath();
  ctx.arc(markerX, trackY + 6, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.stroke();
  ctx.textAlign = 'left';

  // Score, top right: what the castaway has gathered and driven off.
  ctx.fillStyle = COLOR.hudPanel;
  ctx.fillRect(VIEW_WIDTH - 214, 14, 200, 66);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.strokeRect(VIEW_WIDTH - 213.5, 14.5, 200, 66);
  ctx.fillStyle = COLOR.hudText;
  ctx.font = '13px Georgia, serif';
  ctx.fillText(`Gathered: ${state.stats.gathered}`, VIEW_WIDTH - 200, 34);
  ctx.fillText(`Built: ${state.stats.built}`, VIEW_WIDTH - 200, 54);
  ctx.fillText(`Nightfangs driven off: ${state.stats.wolvesRepelled}`, VIEW_WIDTH - 200, 72);

  // The pack: a small inventory with the keys that spend it. The icons are
  // drawn, not emoji, so they read the same on every machine.
  const drawPackIcon = (kind, x, y) => {
    if (kind === 'wood') {
      ctx.fillStyle = '#7a5a34';
      ctx.fillRect(x - 8, y - 3, 16, 7);
      ctx.fillStyle = '#c9a06a';
      ctx.beginPath();
      ctx.arc(x + 8, y + 0.5, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'stone') {
      ctx.fillStyle = '#9a9aa2';
      ctx.beginPath();
      ctx.ellipse(x, y + 1, 8, 6, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c6c6cc';
      ctx.beginPath();
      ctx.ellipse(x - 2, y - 1, 4, 2.5, -0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'berry') {
      ctx.fillStyle = COLOR.berry;
      ctx.beginPath();
      ctx.arc(x - 4, y + 2, 4, 0, Math.PI * 2);
      ctx.arc(x + 4, y + 2, 4, 0, Math.PI * 2);
      ctx.arc(x, y - 3, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'fiber') {
      ctx.strokeStyle = COLOR.flax;
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + i * 5, y + 6);
        ctx.lineTo(x + i * 6, y - 6);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#d98a3d';
      ctx.beginPath();
      ctx.arc(x, y + 1, 8, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f2e2b8';
      ctx.beginPath();
      ctx.arc(x, y + 1, 5, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
    }
  };
  const slots = [
    ['wood', 'Wood', state.inventory.wood, ''],
    ['stone', 'Stone', state.inventory.stone, ''],
    ['berry', 'Berries', state.inventory.berry, 'Q eat'],
    ['fiber', 'Fiber', state.inventory.fiber, ''],
    ['meal', 'Meal', state.inventory.meal, 'Q eat · 2 cook'],
  ];
  const slotW = 96;
  const totalW = slots.length * slotW + (slots.length - 1) * 8;
  const startX = (VIEW_WIDTH - totalW) / 2;
  const y = VIEW_HEIGHT - 80;
  slots.forEach(([kind, name, count, hint], i) => {
    const x = startX + i * (slotW + 8);
    ctx.fillStyle = COLOR.hudPanel;
    ctx.fillRect(x, y, slotW, 56);
    ctx.strokeStyle = count > 0 ? 'rgba(255, 210, 63, 0.55)' : 'rgba(255,255,255,0.18)';
    ctx.strokeRect(x + 0.5, y + 0.5, slotW, 56);
    drawPackIcon(kind, x + 14, y + 16);
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillStyle = COLOR.hudText;
    ctx.fillText(`${count}`, x + 28, y + 22);
    ctx.font = '12px Georgia, serif';
    ctx.fillStyle = '#cfc4a8';
    ctx.fillText(name, x + 10, y + 38);
    if (hint !== '') {
      ctx.font = '10px Georgia, serif';
      ctx.fillStyle = '#9fb08a';
      ctx.fillText(hint, x + 10, y + 52);
    }
  });

  // The objective line, and the build costs beside it.
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  const objective =
    state.phase === 'night'
      ? 'Night — stay by the fire, axe ready (Space / click)'
      : state.buildings.some((b) => b.kind === 'campfire')
        ? 'Gather, cook meals (2), raise fences (4) — night is coming'
        : 'Gather wood & stone (hold E), then build a campfire (3) before nightfall';
  ctx.fillText(objective, VIEW_WIDTH / 2, VIEW_HEIGHT - 92);
  ctx.textAlign = 'left';

  // Toasts, newest last, fading as they age.
  ctx.font = '15px Georgia, serif';
  ctx.textAlign = 'center';
  state.toasts.forEach((t, i) => {
    ctx.globalAlpha = Math.max(0, Math.min(1, t.life));
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(t.text, VIEW_WIDTH / 2, 118 + i * 22);
  });
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawTitle(ctx, state, time) {
  ctx.fillStyle = '#1d2b1a';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawGrass(ctx, { x: 660, y: 540 }, time);
  // A painted backdrop: the isle at golden hour, fire already lit.
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  g.addColorStop(0, 'rgba(255, 170, 80, 0.25)');
  g.addColorStop(0.6, 'rgba(255, 170, 80, 0)');
  g.addColorStop(1, 'rgba(10, 16, 10, 0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.fillStyle = 'rgba(8, 14, 8, 0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('FERNVALE', VIEW_WIDTH / 2, 210);
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'italic 26px Georgia, serif';
  ctx.fillText('Survive five nights on the wild isle', VIEW_WIDTH / 2, 258);
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = '#cfc4a8';
  ctx.fillText('Gather wood, stone, berries and fiber by day. Build a campfire, raise spike fences,', VIEW_WIDTH / 2, 330);
  ctx.fillText('cook hearty meals — and when the Nightfangs hunt at night, stay in the firelight.', VIEW_WIDTH / 2, 358);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('WASD / arrows move · hold E gather · Space or click attack · Q eat · 2 cook · 3 campfire · 4 fence', VIEW_WIDTH / 2, 420);
  const blink = 0.65 + Math.sin(time * 3) * 0.35;
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('Click or press Enter to begin', VIEW_WIDTH / 2, 490);
  ctx.globalAlpha = 1;
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = '#9fb08a';
  ctx.fillText('An original game — every name, creature and sound made for this entry.', VIEW_WIDTH / 2, 560);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, state, won) {
  ctx.fillStyle = won ? 'rgba(20, 40, 18, 0.82)' : 'rgba(24, 8, 8, 0.82)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd23f' : '#ff6b57';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText(won ? 'THE ISLE IS YOURS' : 'THE ISLE CLAIMS YOU', VIEW_WIDTH / 2, 250);
  ctx.fillStyle = '#f2ead8';
  ctx.font = '22px Georgia, serif';
  ctx.fillText(state.endReason, VIEW_WIDTH / 2, 310);
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = '#cfc4a8';
  ctx.fillText(`Days survived: ${state.day} · Gathered: ${state.stats.gathered} · Built: ${state.stats.built} · Nightfangs driven off: ${state.stats.wolvesRepelled} · Meals cooked: ${state.stats.mealsCooked}`, VIEW_WIDTH / 2, 380);
  const blink = 0.65 + Math.sin(performance.now() / 300) * 0.35;
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('Press Enter or click to play again', VIEW_WIDTH / 2, 460);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

/** Draw one frame: the world, the dark, the weather, the HUD, or a screen. */
export function renderGame(ctx, state, camera, screen, time) {
  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  if (screen === SCREEN_TITLE) {
    drawTitle(ctx, state, time);
    return;
  }
  drawGrass(ctx, camera, state.time);
  const drawables = [];
  for (const r of state.resources) drawables.push({ y: r.y, draw: () => ({ tree: drawTree, rock: drawRock, bush: drawBush, flax: drawFlax })[r.kind](ctx, r, camera, state.time) });
  for (const b of state.buildings) drawables.push({ y: b.y, draw: () => (b.kind === 'campfire' ? drawCampfire : drawFence)(ctx, b, camera, state.time) });
  for (const w of state.wolves) drawables.push({ y: w.y, draw: () => drawWolf(ctx, w, camera, state.time) });
  drawables.push({ y: state.player.y, draw: () => drawPlayer(ctx, state.player, camera, state.time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();
  drawParticles(ctx, state, camera);
  drawDayNight(ctx, state, camera);
  drawRain(ctx, state, camera);
  drawHud(ctx, state);
  if (screen === SCREEN_OVER) drawEnd(ctx, state, false);
  if (screen === SCREEN_WIN) drawEnd(ctx, state, true);
}
