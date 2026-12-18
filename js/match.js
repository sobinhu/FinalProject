import { practiceMaps } from './practice-arena.js';
import { knockoutMaps } from './knockout-arena.js';
import { advanceParticles, knockoutBurst, sampleTrail } from './hit-effects.js';
import { koWritingDuration } from './ko-lettering.js';
import { itemIntervals, updateItems } from './items.js';
import { characters, randomCpuCharacter } from './characters.js';
import { fighter, updateF } from './player.js';
import { actionFrame, hit, knockDown, moveData, updateCutlets, updateSoundWaves } from './combat.js';

export const introSeconds = 3;
export const countdownSeconds = 3;
const openingSeconds = introSeconds + countdownSeconds;

export function randomMapIndex(mode) {
  const maps = mode === 'knockout' ? knockoutMaps : practiceMaps;
  return Math.floor(Math.random() * maps.length);
}

export function createMatch(mode, playerCharacter, opponentCharacter = randomCpuCharacter(), mapIndex = randomMapIndex(mode)) {
  const game = {
    mapIndex,
    ironImpact: null, stickImpacts: [], cutscene: null, W: 960, H: 540, GROUND: 447, mode, koElapsed: null, kills: {player: 0, cpu: 0},
    cutlets: [], soundWaves: [], items: [], itemSpawns: {}, itemTimers: { ...itemIntervals },
    clock: 90, state: 'countdown', fightAt: performance.now() + openingSeconds * 1000, openingRemaining: openingSeconds, pendingResult: null, aiTimer: 0, shake: 0, particles: []
  };
  game.player = fighter(game, 235, '#35d9f3', '#c8fbff', false, playerCharacter);
  game.cpu = fighter(game, 725, '#ff547b', '#ffd2df', true, opponentCharacter);
  return game;
}

export function moveFighter(f, axis) {
  if (f.hp <= 0 || f.falling || f.hitStun > 0 || f.action === 'down') return;
  const speed = 270;
  if (f.actionTime <= 0) {
    if (axis) f.vx = axis * speed;
    return;
  }
  if (f.action !== 'special' || f.comboWhip) return;
  const limit = speed * (characters[f.characterId]?.specialMoveScale ?? 0.6);
  // Keep natural deceleration on release, capped at the casting speed.
  f.vx = axis ? axis * limit : Math.max(-limit, Math.min(limit, f.vx));
}

export function fighterGap(p, c) {
  const higher = p.y < c.y ? p : c;
  const canJumpOver = !higher.airJumpAvailable && Math.abs(p.y-c.y) >= 90;
  const differentLevels = p.grounded && c.grounded && p.y !== c.y;
  return p.hp > 0 && c.hp > 0 && !p.falling && !c.falling && !canJumpOver && !differentLevels ? 48 : 0;
}

export function updateMatch(game, dt, controlFighters){
  if (game.state === 'countdown' || game.state === 'playing') {
    game.openingRemaining = (game.fightAt - performance.now()) / 1000;
    if (game.state === 'countdown') {
      if (game.openingRemaining > 0) return;
      game.state = 'playing';
      dt = Math.min(dt, -game.openingRemaining);
    }
  }
  if(game.state!=='playing')return;
  // Overlapping impacts share one pause. Resume physics only for the unused time.
  const step = dt;
  if (game.ironImpact) {
    game.ironImpact.age += step;
    dt = Math.min(dt, game.ironImpact.age);
    if (game.ironImpact.age >= 0.65) game.ironImpact = null;
  }
  for (let i = game.stickImpacts.length - 1; i >= 0; i--) {
    const impact = game.stickImpacts[i];
    impact.age += step;
    if (Math.abs(impact.age) < 1e-9) impact.age = 0;
    dt = Math.min(dt, impact.age);
    if (impact.age >= (impact.strike === 3 ? 0.65 : 0.28)) game.stickImpacts.splice(i, 1);
  }
  if (dt <= 1e-9) return;
  game.clock=Math.max(0,game.clock-dt);
  if(game.clock===0&&!game.pendingResult){
    const killLead = game.mode === 'knockout' ? game.kills.player - game.kills.cpu : 0;
    const lead = killLead || (game.player.hp - game.cpu.hp);
    game.state = lead > 0 ? 'win' : lead < 0 ? 'lose' : 'draw';
    return;
  }
  const p=game.player,c=game.cpu;
  p.face=c.x>=p.x?1:-1;c.face=-p.face;
  if (!game.pendingResult) controlFighters(p, c, dt);
  if (game.state === 'cutscene') return; // AI can trigger a video during this tick.
  const lost = game.pendingResult ? (p.hp <= 0 ? p : c) : null;
  const wasGrounded = lost?.grounded;
  updateF(game,p,dt);updateF(game,c,dt);
  if (lost) {
    lost.koGroundTime = wasGrounded && lost.grounded ? (lost.koGroundTime ?? 0) + dt : 0;
    if (lost.koGroundTime + 1e-9 >= koWritingDuration + 1.5) {
      game.state = game.pendingResult;
      game.pendingResult = null;
    }
    advanceParticles(game, dt);
    game.shake = Math.max(0, game.shake - 30 * dt);
    return;
  }
  const minDist = fighterGap(p, c);
  if(Math.abs(p.x-c.x)<minDist){
    const mid=(p.x+c.x)/2,dir=p.x<=c.x?1:-1;
    p.x=mid-dir*minDist/2;
    c.x=mid+dir*minDist/2;
    if(game.mode==='practice'){
      p.x=Math.max(38,Math.min(game.W-38,p.x));
      c.x=Math.max(38,Math.min(game.W-38,c.x));
    }
  }
  for(const f of [p,c]){
    sampleTrail(game, f);
    const move=moveData(f.action, f.characterId);
    const active = f.action === 'kick' && characters[f.characterId]?.throwsCutlet ? move.duration / 2 : move?.active;
    const foodThrow = characters[f.characterId]?.specialEffect === 'hotpot';
    let ready = foodThrow ? actionFrame(f, 3) >= 1 : f.actionTime <= active;
    if (move?.hitFrames) {
      ready = move.frameIndex(f) >= move.hitFrames[f.nextStrike];
    } else if (f.action === 'kick' && characters[f.characterId]?.throwsCross) {
      ready = actionFrame(f, 4) === 3;
    }
    if(move && f.actionTime > 0 && !f.attackDone && ready){
      if(game.mode==='knockout' && f.hp===0)continue;
      hit(game,f,f===p?c:p);
    }
  }
  updateCutlets(game, dt);
  updateSoundWaves(game, dt);
  if (!game.pendingResult) updateItems(game, dt);
  if(game.mode==='knockout'){
    if (game.koElapsed !== null) game.koElapsed += dt;
    for(const [side,opponent] of [['player','cpu'],['cpu','player']]){
      const lost=game[side];
      if(lost.hp>0 && !lost.falling)continue;
      if(!lost.koCounted){
        knockoutBurst(game, lost);
        game.koElapsed = 0;
        game.kills[opponent]++;
        game[opponent].normalHitStreak = 0;
        lost.koCounted=true;
        lost.hp=0;
        knockDown(lost);
        lost.respawnDelay = 0.65;
        game[opponent].attackDone = true;
        game.soundWaves = game.soundWaves.filter(wave => wave.owner !== side);
        for (const shot of game.cutlets) if (shot.owner === side) shot.remaining = 0;
      }
      if (lost.falling) {
        if (lost.y < game.H + 100) continue;
      } else {
        if (!lost.grounded) continue;
        lost.respawnDelay -= dt;
        if (lost.respawnDelay > 0) continue;
      }
      const spawnX=game[opponent].x<game.W/2?725:235;
      game[side]=fighter(game,spawnX,lost.color,lost.accent,lost.isCPU,lost.characterId);
      game[side].matchStats = lost.matchStats;
    }
  }
  advanceParticles(game, dt);
  game.shake=Math.max(0,game.shake-30*dt);
}

