import { drawComboBackdrop, drawComboWind, drawComboImpact, flashCombo } from './stickman-fx.js';
import { drawResults } from './results.js';
import { drawVersus } from './versus.js';
import { countdownSeconds, introSeconds } from './match.js';
import { drawKO } from './ko-lettering.js';
import { updateCamera, drawArenaImage } from './camera.js';
import { practiceArena } from './practice-arena.js';
import { itemSize, previewDuration, sparkLifetime } from './items.js';
import { drawCity, drawKnockoutArena, knockoutArena } from './knockout-arena.js';
import { game } from './state.js';
import { drawJumpLock } from './jump-lock.js';

import { drawLightningWhip, drawParalysis } from './lightning-whip.js';
import { drawIronFist, drawIronImpact, flashIronImpact } from './iron-fist.js';
import { drawNiulaiSpecial } from './niulai-effects.js';
import { isHitStopped, actionFrame, comboCount, isEvading, moveData, pixelationDuration, soundWaveRadius } from './combat.js';
import { characters } from './characters.js';

function drawSoundWaves(c) {
  for (const wave of game.soundWaves ?? []) {
    c.save();
    c.translate(wave.x, wave.y);
    c.scale(wave.face, 1);
    c.strokeStyle = '#91ffe0';
    c.shadowColor = '#37e7bf';
    c.shadowBlur = 7;
    for (let i = 0; i < 5; i++) {
      const distance = wave.distance - i * 12;
      if (distance < 0) break;
      const fraction = distance / wave.range;
      const radius = soundWaveRadius(fraction);
      c.globalAlpha = (1 - i * 0.11) * (1 - fraction * 0.45);
      c.lineWidth = 3 - i * 0.3;
      c.beginPath();
      c.ellipse(distance, 0, 2 + 5 * fraction, radius, 0, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
  }
}

function drawCutlets(c) {
  for (const shot of game.cutlets ?? []) {
    if (shot.delay > 0) continue;
    const image = game.images.thrownFood[shot.kind ?? 'cutlet'];
    if (!image?.complete || !image.naturalWidth) continue;
    const width = shot.kind === 'hotpot' ? 102 : 40;
    const height = width * image.naturalHeight / image.naturalWidth;
    c.save();
    c.translate(shot.x, shot.y);
    c.scale(shot.face, 1);
    c.rotate(shot.rotation);
    c.globalAlpha = shot.opacity;
    c.drawImage(image, -width / 2, -height / 2, width, height);
    c.restore();
  }
}

function drawSpawn(c, spawn) {
  const age = spawn.spawnClock - game.clock;
  const elapsed = previewDuration + age;
  const color = spawn.type === 'hp' ? '#ff6483' : '#ffd358';
  c.save();
  c.translate(spawn.x, spawn.y);
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = color;
  c.shadowColor = color;
  c.shadowBlur = 7;
  // Reconstruct each spark from its emission time so both clients see the same arc.
  const rate = 24;
  const last = Math.min(Math.floor(elapsed * rate), previewDuration * rate - 1);
  for (let i = Math.max(0, Math.ceil((elapsed - sparkLifetime) * rate)); i <= last; i++) {
    const t = elapsed - i / rate;
    const angle = i * 2.4;
    const x = Math.cos(angle) * 48 * t;
    const y = -(66 + 22 * Math.sin(angle)) * t + 146 * t * t;
    c.globalAlpha = Math.max(0, 1 - t / sparkLifetime);
    c.beginPath();
    c.arc(x, y, 1.6 + (i % 3) * 0.5, 0, Math.PI * 2);
    c.fill();
  }
  if (age >= 0 && age < 0.36) {
    const progress = age / 0.36;
    const radius = 9 + 25 * progress;
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, radius);
    glow.addColorStop(0, '#fff9df');
    glow.addColorStop(0.45, color);
    glow.addColorStop(1, 'transparent');
    c.globalAlpha = 1 - progress;
    c.fillStyle = glow;
    c.fillRect(-radius, -radius, radius * 2, radius * 2);
    c.strokeStyle = color;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, radius, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
}

function drawItems(c) {
  for (const spawn of Object.values(game.itemSpawns)) drawSpawn(c, spawn);
  for (const item of game.items) {
    const image = game.images.itemSprites[item.type];
    if (image.complete && image.naturalWidth) {
      const age = (item.spawnClock ?? game.clock + 1) - game.clock;
      const progress = Math.min(1, Math.max(0, age / 0.28));
      const size = itemSize * (1 - 0.85 * (1 - progress) ** 3);
      c.drawImage(image, item.x - size / 2, item.y - size / 2, size, size);
    }
  }
}


function healthColor(ratio) {
  // Red, orange, yellow and light green at 0%, 25%, 50% and 100%.
  const stops = [[255, 48, 63], [255, 138, 38], [255, 226, 60], [80, 255, 112]];
  const position = ratio <= 0.5 ? ratio * 4 : 2 + (ratio - 0.5) * 2;
  const i = Math.min(2, Math.floor(position));
  const rgb = stops[i].map((v, channel) =>
    Math.round(v + (stops[i + 1][channel] - v) * (position - i)));
  return rgb.join(',');
}

// Online snapshots replace fighter objects, so keep the visual state per side.
const damageTrails = [{}, {}];

function damageTrailRatio(trail, ratio, now) {
  const holdMs = 180, shrinkMs = 450;
  if (trail.target == null || ratio > trail.target || game.state === 'countdown') {
    trail.from = trail.target = ratio;
    trail.start = now;
    return ratio;
  }

  const t = Math.max(0, Math.min(1, (now - trail.start - holdMs) / shrinkMs));
  const progress = t * t * (3 - 2 * t);
  const edge = trail.from + (trail.target - trail.from) * progress;
  if (ratio < trail.target) {
    // Resume from the visible edge when another hit lands mid-animation.
    trail.from = edge;
    trail.target = ratio;
    trail.start = now;
  }
  return edge;
}

function drawHealthBar(x, y, fighter, now, flip = false) {
  const c = game.ctx;
  const ratio = Math.max(0, Math.min(1, fighter.hp / fighter.stats.maxHp));
  const width = healthBarWidth - 10, height = 22;
  c.save();
  c.translate(x + (flip ? width : 10), y);
  c.scale(flip ? -1 : 1, 1);
  // Shear both the frame and fill so the moving edge stays parallel to the ends.
  c.transform(1, 0, -10 / height, 1, 0, 0);
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(width, 0);
  c.lineTo(width, height / 2);
  c.lineTo(width / 2, height / 2);
  c.lineTo(width / 2, height);
  c.lineTo(0, height);
  c.closePath();

  c.lineJoin = 'round';
  c.strokeStyle = '#aab8d6';
  c.lineWidth = 8;
  c.stroke();
  c.strokeStyle = '#09101e';
  c.lineWidth = 5;
  c.stroke();
  c.clip();
  const filled = width * ratio;
  // Keep the dark track behind only the missing HP so the arena shows through.
  c.fillStyle = 'rgba(18, 30, 51, 0.74)';
  c.fillRect(filled, 0, width - filled, height);

  const edge = damageTrailRatio(damageTrails[flip ? 1 : 0], ratio, now);
  if (edge > ratio) {
    c.fillStyle = '#ff5329';
    c.fillRect(filled, 0, width * (edge - ratio), height);
  }

  const rgb = healthColor(ratio);
  const tint = c.createLinearGradient(0, 0, 0, height);
  tint.addColorStop(0, 'rgba(' + rgb + ',0.9)');
  tint.addColorStop(0.5, 'rgba(' + rgb + ',0.85)');
  tint.addColorStop(1, 'rgba(' + rgb + ',0.76)');
  c.fillStyle = tint;
  c.fillRect(0, 0, filled, height);
  const gloss = c.createLinearGradient(0, 0, 0, height / 2);
  gloss.addColorStop(0, 'rgba(255,255,255,0.35)');
  gloss.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = gloss;
  c.fillRect(0, 0, filled, height / 2);
  c.restore();
}

function drawPlayerMarker(c, fighter, spriteTop) {
  if (fighter.ghost) return;
  if (fighter.hp > 0 && (fighter.jumpLock > 0 || fighter.chainBreak > 0)) {
    drawJumpLock(c, fighter, spriteTop);
  }
  const tip = spriteTop - 8 + Math.sin(performance.now() / 220) * 2.5;
  c.save();
  c.globalAlpha = 1;
  c.scale(fighter.face, 1); // Keep the lit facet on the screen's left as the fighter turns.
  c.fillStyle = fighter.color;
  c.shadowColor = fighter.color;
  c.shadowBlur = 5;
  c.beginPath();
  c.moveTo(-7, tip - 9);
  c.lineTo(7, tip - 9);
  c.lineTo(0, tip);
  c.closePath();
  c.fill();
  c.shadowBlur = 0;
  c.globalAlpha = 0.72;
  c.fillStyle = fighter.accent;
  c.beginPath();
  c.moveTo(-7, tip - 9);
  c.lineTo(-1, tip - 8);
  c.lineTo(0, tip);
  c.closePath();
  c.fill();
  if (fighter === game.cpu && showEnemyGoal()) {
    c.globalAlpha = 1;
    drawGoalCaption(c, spriteTop);
  }
  c.restore();
}

const dodgeLayers = [
  { offset: 40, delay: 0.18, alpha: 0.11 },
  { offset: 27, delay: 0.12, alpha: 0.2 },
  { offset: 14, delay: 0.06, alpha: 0.34 }
];
const dodgeHistory = { player: [], cpu: [] };

// Each animation frame needs at most three small pixelated copies.
const pixelFrames = new WeakMap();

function pixelatedFrame(sprite, width, height, remaining) {
  let pixelHeight = 32;
  if (remaining > pixelationDuration - 0.15) pixelHeight = 16;
  else if (remaining <= 0.3) pixelHeight = 64;
  let frames = pixelFrames.get(sprite);
  if (!frames) {
    frames = new Map();
    pixelFrames.set(sprite, frames);
  }
  if (!frames.has(pixelHeight)) {
    const canvas = document.createElement('canvas');
    canvas.height = pixelHeight;
    canvas.width = Math.max(1, Math.round(pixelHeight * width / height));
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sprite, 0, 0, canvas.width, canvas.height);
    frames.set(pixelHeight, canvas);
  }
  return frames.get(pixelHeight);
}

function delayedHeight(history, time) {
  const next = history.findIndex(sample => sample.time >= time);
  if (next < 0) return history.at(-1).y;
  if (next === 0) return history[0].y;
  const a = history[next - 1], b = history[next];
  const fraction = (time - a.time) / (b.time - a.time);
  return a.y + (b.y - a.y) * fraction;
}

function drawDown(c, f) {
  const poses = game.images.sprites[f.characterId];
  const down = poses?.down;
  const useIdle = !down?.complete || !down.naturalWidth;
  const image = useIdle ? poses?.idle : down;
  if (!image?.complete || !image.naturalWidth) return;
  const length = (characters[f.characterId].size?.h ?? 184) * 0.85;
  const scale = length / Math.max(image.naturalWidth, image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  c.save();
  if (useIdle) {
    // Characters without a down pose lie on their side.
    c.translate(0, 5 - w / 2);
    c.rotate(-Math.PI / 2);
    c.drawImage(image, -w / 2, -h / 2, w, h);
  } else {
    c.drawImage(image, -w / 2, 5 - h, w, h);
  }
  c.restore();
  drawPlayerMarker(c, f, 5 - (useIdle ? w : h));
}

export function drawF(f){const c=game.ctx;c.save();c.translate(f.x,f.y);c.scale(f.face,1);const bob=f.grounded&&Math.abs(f.vx)>30?Math.sin(f.step)*3:0;c.translate(0,bob);if(f.ghost)c.globalAlpha=Math.min(0.38,f.life*1.5);
  if(f.hitStun>0)c.globalAlpha=.65;if(!f.ghost){c.fillStyle='#0005';c.beginPath();c.ellipse(0,3,35,9,0,0,Math.PI*2);c.fill();}
  if (f.action === 'down' || f.hp === 0) {
    drawDown(c, f);
    c.restore();
    return;
  }
  const history = dodgeHistory[f.isCPU ? 'cpu' : 'player'];
  const evading = !f.ghost && isEvading(f);
  const time = -game.clock;
  if (!f.ghost) {
    if (!evading || time < history.at(-1)?.time) history.length = 0;
    if (evading && time !== history.at(-1)?.time) {
      history.push({ time, y: f.y });
      while (history.length > 1 && history[1].time <= time - dodgeLayers[0].delay) history.shift();
    }
  }
  const characterSprites = game.images.sprites[f.characterId];
  const specialFrames = characterSprites?.special;
  const specialPose = f.action === 'special';
  const kicks = characterSprites?.kick;
  const kickPose = f.action === 'kick' && (f.grounded || Array.isArray(kicks));
  const pose = kickPose ? 'kick' : f.grounded ? 'idle' : 'jump';
  const elapsed = f.actionDuration - f.actionTime;
  const timedFrame = frames => actionFrame(f, frames.length);
  let frame = specialPose && specialFrames ? timedFrame(specialFrames) : 0;
  const character = characters[f.characterId];
  const specialMove = moveData('special', f.characterId);
  if (specialPose && specialMove.sequence) {
    frame = specialMove.sequence[specialMove.frameIndex(f)] - 1;
  } else if (specialPose && specialMove.frameInterval && specialFrames?.length) {
    frame = Math.floor(elapsed / specialMove.frameInterval + 1e-9) % specialFrames.length;
  } else if (specialPose && specialFrames?.length === 2) {
    frame = f.actionTime <= specialMove.active ? 1 : 0;
  }
  let kick = kicks;
  if (Array.isArray(kicks)) {
    const index = character.animateKick ? timedFrame(kicks) : (f.comboAtAttack ?? 0) % kicks.length;
    kick = kicks[index];
  }
  let sprite = characterSprites?.[pose];
  if (kickPose) sprite = kick;
  if (specialPose) sprite = specialFrames?.[frame] ?? kick;
  const localCpu = f.isCPU && !game.onlineSide;
  if (localCpu && !(sprite?.complete && sprite.naturalWidth)) sprite = characterSprites?.idle;
  if (sprite?.complete && sprite.naturalWidth) {
    const size = character?.size ?? { w:94, h:184 };
    const fitHeight = character?.fitSpriteHeight || (specialPose && specialMove.sequence);
    const sourceHeight = fitHeight ? sprite.naturalHeight : character?.sourceHeight;
    const scale = sourceHeight ? size.h / sourceHeight : 0;
    const poseScale = character?.poseScale?.[specialPose ? 'special' : pose] ?? 1;
    const width = (scale ? sprite.naturalWidth * scale : size.w) * poseScale;
    const height = (scale ? sprite.naturalHeight * scale : size.h) * poseScale;
    c.save();
    const mirrorPose = character?.mirroredPoses?.some(poseName => characterSprites[poseName] === sprite);
    if (character?.facesLeft || mirrorPose || (specialPose && character?.specialEffect === 'dodge')) c.scale(-1, 1);
    if (f.pixelationTime > 0) {
      sprite = pixelatedFrame(sprite, width, height, f.pixelationTime);
      c.imageSmoothingEnabled = false;
    }
    if (evading) {
      const strength = Math.min(1, specialPose ? 1 : f.dodgeProtection * 3);
      c.save();
      c.shadowColor = '#76fff3';
      c.shadowBlur = 9;
      const trailDirection = specialPose ? -1 : 1;
      for (const { offset, delay, alpha } of dodgeLayers) {
        const lagY = delayedHeight(history, time - delay) - f.y;
        c.globalAlpha = alpha * strength;
        c.drawImage(sprite, trailDirection * offset - width / 2, 5 - height + lagY, width, height);
      }
      c.restore();
      c.shadowColor = '#76fff3';
      c.shadowBlur = 9 * strength;
    }
    const anchorX = specialPose ? character?.specialAnchorX ?? 0.5 : 0.5;
    c.drawImage(sprite, -width * anchorX, 5 - height, width, height);
    c.restore();
    if (!f.ghost && specialPose && character?.specialEffect === 'stickmanCombo') {
      drawComboWind(c, frame, f);
    } else if (!f.ghost && specialPose && character?.specialEffect === 'niulai') {
      drawNiulaiSpecial(c, frame, elapsed, f.actionDuration, specialMove, character.chargeCenter);
    } else if (!f.ghost && specialPose && character?.specialEffect === 'ironFist') {
      drawIronFist(c, frame, elapsed / f.actionDuration, width, height);
    } else if (!f.ghost && specialPose && character?.specialEffect === 'lightningWhip') {
      drawLightningWhip(c, frame, elapsed, specialMove);
    }
    drawParalysis(c, f, height);
    drawPlayerMarker(c, f, 5 - height);
    c.restore();
    return;
  }
  if (localCpu) {
    c.restore();
    return;
  }
  c.strokeStyle=f.color;c.lineWidth=13;c.lineCap='round';c.beginPath();c.moveTo(-10,-38);c.lineTo(-17,0);c.moveTo(10,-38);c.lineTo(19,0);c.stroke();c.fillStyle=f.color;c.fillRect(-22,-98,44,62);c.fillStyle=f.accent;c.fillRect(-19,-95,38,8);c.fillStyle='#f6c7a3';c.beginPath();c.arc(0,-116,21,0,Math.PI*2);c.fill();c.fillStyle='#192238';c.fillRect(5,-120,6,4);c.fillStyle=f.color;c.fillRect(-20,-137,40,8);c.strokeStyle=f.accent;c.lineWidth=12;c.beginPath();c.moveTo(-18,-84);c.lineTo(-30,-56);if(f.action==='special'){c.moveTo(18,-84);c.lineTo(74,-83);}else{c.moveTo(18,-84);c.lineTo(30,-59);}c.stroke();if(f.action==='kick'||f.action==='special'){c.strokeStyle=f.accent;c.lineWidth=15;c.beginPath();c.moveTo(12,-37);c.lineTo(91,-62);c.stroke();}if(f.action==='special'){c.strokeStyle='#ffe879';c.lineWidth=5;c.beginPath();c.arc(55,-80,25,0,Math.PI*2);c.stroke();}
  drawParalysis(c, f, 137);
  drawPlayerMarker(c, f, -137);
  c.restore();}

function drawEnergyBar(c, x, energy, flip = false) {
  const cellWidth = 106, height = 12, gap = 8;
  c.save();
  c.translate(x, 74);
  c.scale(flip ? -1 : 1, 1);
  c.transform(1, 0, -0.5, 1, 6, 0);
  const tint = c.createLinearGradient(0, 0, 2 * cellWidth + gap, 0);
  tint.addColorStop(0, '#30baff');
  tint.addColorStop(0.5, '#9257ff');
  tint.addColorStop(1, '#ff62c4');
  for (let i = 0; i < 2; i++) {
    const start = i * (cellWidth + gap);
    const charge = Math.max(0, Math.min(1, energy / 50 - i));
    c.fillStyle = 'rgba(13, 21, 45, 0.82)';
    c.fillRect(start, 0, cellWidth, height);
    if (charge > 0) {
      c.fillStyle = tint;
      c.fillRect(start, 0, cellWidth * charge, height);
      c.fillStyle = 'rgba(255,255,255,0.24)';
      c.fillRect(start, 0, cellWidth * charge, 3);
    }
    c.strokeStyle = charge === 1 ? '#fff0ff' : '#7989ad';
    c.shadowColor = '#cb73ff';
    c.shadowBlur = charge === 1 ? 6 : 0;
    c.lineWidth = charge === 1 ? 2 : 1;
    c.strokeRect(start, 0, cellWidth, height);
    c.shadowBlur = 0;
  }
  c.restore();

  c.save();
  c.font = 'bold 12px system-ui';
  c.textAlign = flip ? 'right' : 'left';
  c.fillStyle = '#d0deff';
  c.fillText('ENERGY', x + (flip ? -236 : 236), 85);
  c.restore();
}

function drawCombo(c, fighter, x, align, now) {
  const durationMs = 250;
  const remaining = fighter.comboHitAt == null ? 0 :
    Math.max(0, 1 - (now - fighter.comboHitAt) / durationMs);
  const size = 16 + 10 * remaining ** 2;
  c.font = `bold ${size}px system-ui`;
  c.textAlign = align;
  c.fillStyle = fighter.color;
  c.fillText('COMBO ' + comboCount(fighter), x, 115 + (size - 16) / 2);
}

function showEnemyGoal() {
  return game.showEnemyGoal && !game.onlineSide && game.cpu.aiGoal && game.state === 'playing';
}

function drawEnemyGoal(c) {
  if (!showEnemyGoal()) return;
  const { cpu } = game;
  const { x, y } = cpu.aiGoal;
  c.save();
  c.strokeStyle = '#ffdd89';
  c.lineWidth = 2;
  c.setLineDash([4, 5]);
  c.beginPath();
  c.moveTo(cpu.x, cpu.y - cpu.h / 2);
  c.lineTo(x, y);
  c.stroke();
  c.setLineDash([]);
  c.beginPath();
  c.arc(x, y, 7, 0, Math.PI * 2);
  c.stroke();
  c.restore();
}

function drawGoalCaption(c, spriteTop) {
  c.save();
  c.font = 'bold 15px system-ui';
  const caption = 'CPU · ' + game.cpu.aiGoal.label;
  const width = c.measureText(caption).width + 16;
  // The marker's origin is at the fighter's feet, with facing already undone.
  const screenX = game.W / 2 + (game.cpu.x - camera.x) * camera.zoom;
  const screenY = game.H / 2 + (game.cpu.y - camera.y) * camera.zoom;
  const left = Math.max((4 - screenX) / camera.zoom,
    Math.min((game.W - 4 - screenX) / camera.zoom - width, -width / 2));
  const top = Math.max((8 - screenY) / camera.zoom, spriteTop - 54);
  c.fillStyle = '#10182eec';
  c.fillRect(left, top, width, 24);
  c.fillStyle = '#ffdd89';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(caption, left + width / 2, top + 12);
  c.restore();
}

function drawHitParticles(c, particles) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.lineCap = 'round';
  for (const p of particles) {
    if (p.ghost) continue;
    if (p.shape === 'diamond') {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rotation);
      c.globalAlpha = Math.min(1, p.life * 5);
      c.strokeStyle = p.color;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, -6);
      c.lineTo(3, 0);
      c.lineTo(0, 6);
      c.lineTo(-3, 0);
      c.closePath();
      c.stroke();
      c.restore();
      continue;
    }
    if (!p.streak) {
      c.globalAlpha = Math.min(1, p.life * 2);
      c.fillStyle = p.color;
      c.fillRect(p.x, p.y, 6, 6);
      continue;
    }
    const brightness = Math.min(1, p.life * 9);
    c.beginPath();
    c.moveTo(p.x, p.y);
    c.lineTo(p.x - p.vx * 0.06, p.y - p.vy * 0.06);
    c.strokeStyle = p.color;
    c.lineWidth = 10;
    c.globalAlpha = brightness * 0.20;
    c.stroke();
    c.lineWidth = 5;
    c.globalAlpha = brightness * 0.95;
    c.stroke();
    c.strokeStyle = '#fffbea';
    c.lineWidth = 2;
    c.stroke();
  }
  c.restore();
}

function drawArena(c) {
  const arena = practiceArena(game);
  const background = game.images.background;
  if (arena && background?.complete && background.naturalWidth) {
    drawArenaImage(c, game, camera, background, arena);
    return;
  }
  if (game.mode === 'knockout' && game.state !== 'menu') {
    const map = knockoutArena(game);
    const image = background;
    if (image?.complete && image.naturalWidth) {
      drawArenaImage(c, game, camera, image, map.layout);
    } else {
      drawKnockoutArena(c, map);
    }
    return;
  }
  drawCity(c);
  c.fillStyle='#17243d';c.fillRect(-game.W,game.GROUND,game.W*3,game.H*2);c.strokeStyle='#536f9c';c.lineWidth=2;c.beginPath();c.moveTo(0,game.GROUND);c.lineTo(game.W,game.GROUND);c.stroke();for(let i=0;i<14;i++){c.strokeStyle='#314664';c.beginPath();c.moveTo(i*80,game.GROUND);c.lineTo(480+(i-7)*140,game.H);c.stroke();}
}

const healthBarWidth = 336;

function drawFighterHud(c, fighter, now, flip = false) {
  const portrait = game.images.portraits[fighter.characterId];
  const size = 56;
  const x = flip ? game.W - 14 - size : 14;
  const y = 53 - size / 2;
  const anchor = flip ? x - 12 : x + size + 12;
  c.save();
  c.fillStyle = '#09101e';
  c.fillRect(x - 3, y - 3, size + 6, size + 6);
  if (portrait?.complete && portrait.naturalWidth) {
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.drawImage(portrait, x, y, size, size);
  }
  c.strokeStyle = fighter.color;
  c.lineWidth = 2;
  c.strokeRect(x - 1, y - 1, size + 2, size + 2);

  drawHealthBar(flip ? anchor - healthBarWidth : anchor, 40, fighter, now, flip);
  drawEnergyBar(c, anchor, fighter.energy, flip);
  const align = flip ? 'right' : 'left';
  drawCombo(c, fighter, anchor, align, now);
  const side = flip ? 'cpu' : 'player';
  const label = flip ? 'CPU' : 'PLAYER';
  let title = label;
  if (game.onlineSide) title = (flip ? 'P2' : 'P1') + (game.onlineSide === side ? ' · 你' : '');
  if (game.mode === 'knockout') title += '　擊殺 ' + game.kills[side];
  c.textAlign = align;
  c.font = 'bold 17px system-ui';
  c.fillStyle = '#e9f4ff';
  c.fillText(title, anchor, 30);
  c.restore();
}

const camera = { x: game.W / 2, y: game.H / 2, zoom: 1 };

// Project the caster into the frozen frame using the last rendered camera.
export function cutsceneFocus(f) {
  const { w, h } = characters[f.characterId].size;
  const poses = game.images.sprites[f.characterId];
  return {
    x: game.W / 2 + (f.x - camera.x) * camera.zoom,
    y: game.H / 2 + (f.y + 5 - h / 2 - camera.y) * camera.zoom,
    width: w * camera.zoom, height: h * camera.zoom, face: f.face,
    sprite: f.grounded ? poses.idle : poses.jump, portrait: poses.idle
  };
}

export function draw(dt, resultsProgress = 0) {
  const c = game.ctx;
  const frozen = isHitStopped(game);
  if (!frozen) updateCamera(camera, game, dt);
  c.clearRect(0, 0, game.W, game.H);
  if (!game.player || !game.cpu) return;
  if (resultsProgress === 1) {
    drawResults(c, game);
    return;
  }
  c.save();
  c.translate(game.W / 2, game.H / 2);
  const finisher = game.stickImpacts.findLast(hit => hit.strike === 3);
  const zoom = finisher ? 1 + 0.08 * Math.max(0, 1 - Math.max(0, finisher.age) / 0.32) ** 2 : 1;
  c.scale(camera.zoom * zoom, camera.zoom * zoom);
  c.translate(-camera.x, -camera.y);
  drawArena(c);
  if (finisher?.age < 0) {
    c.save();
    c.fillStyle = '#fff';
    c.globalAlpha = Math.min(0.91, -finisher.age * 14);
    c.fillRect(camera.x - 750, camera.y - 420, 1500, 840);
    c.restore();
  }
  drawComboBackdrop(c, game, camera, drawF);
  if (!frozen) c.translate((Math.random() - .5) * game.shake, (Math.random() - .5) * game.shake);
  drawItems(c);
  for (const p of game.particles) if (p.ghost) drawF(p);
  drawF(game.player);drawF(game.cpu);drawCutlets(c);drawSoundWaves(c);drawEnemyGoal(c);drawHitParticles(c, game.particles);
  for (const impact of game.stickImpacts) drawComboImpact(c, impact, game[impact.side]);
  if (game.ironImpact) drawIronImpact(c, game.ironImpact, game[game.ironImpact.side], camera);
  c.restore();
  if (finisher?.age < 0) flashCombo(c, game.W, game.H, finisher.age);
  if (game.ironImpact?.age < 0) flashIronImpact(c, game.W, game.H);
  const now = performance.now();
  drawFighterHud(c, game.player, now);
  drawFighterHud(c, game.cpu, now, true);
  c.textAlign='center';c.fillStyle='#0a1327';c.fillRect(447,20,66,68);c.strokeStyle='#e8b85a';c.strokeRect(447,20,66,68);c.fillStyle='#ffd17a';c.font='bold 35px system-ui';c.fillText(Math.ceil(game.clock),480,66);
  drawKO(c, game);
  if (resultsProgress > 0) return drawResults(c, game, resultsProgress);
  const counting = game.state === 'countdown';
  if (counting && game.openingRemaining > countdownSeconds) {
    drawVersus(c, game.player.characterId, game.cpu.characterId,
      introSeconds - (game.openingRemaining - countdownSeconds));
    return;
  }
  if (counting || (game.state === 'playing' && game.openingRemaining > -0.65)) {
    const label = counting ? String(Math.ceil(game.openingRemaining)) : 'fight';
    c.save();
    c.font = '900 126px system-ui';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = 10;
    c.strokeStyle = '#111b32';
    c.fillStyle = counting ? '#fff' : '#ffd17a';
    c.strokeText(label, game.W / 2, game.H / 2);
    c.fillText(label, game.W / 2, game.H / 2);
    c.restore();
  }
}
