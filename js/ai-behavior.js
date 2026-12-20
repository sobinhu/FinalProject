export const levels = {
  easy:   { label: '簡單', memory: 8,  min: .35, max: .50, chance: .30, error: 100, weight: .5 },
  normal: { label: '普通', memory: 15, min: .18, max: .28, chance: .60, error: 55, pressureSeconds: .8, jumpEvade: true, weight: 1 },
  hard:   { label: '困難', memory: 25, min: .08, max: .13, chance: .90, error: 12, pressureSeconds: 1.5, jumpEvade: true, advancedCombat: true, weight: 1.3 }
};

export const traits = {
  jump: '頻繁跳躍', attack: '連續普攻', far: '保持距離', close: '貼身進攻',
  special: '立即開大', item: '搶奪道具', escape: '受擊起跳', retaliate: '受擊反打'
};

function remember(list, value, limit = 3) {
  list.push(value);
  if (list.length > limit) list.shift();
}

// Use elapsed simulation time so pause, videos and hit stops don't age observations.
export function createAnalysis(difficulty) {
  return {
    level: levels[difficulty] ?? levels.normal, time: 0, nextSample: 0, nextUpdate: 1,
    scores: Object.fromEntries(Object.keys(traits).map(key => [key, 0])),
    events: [], samples: [], reactions: [], specials: [], contests: [], drops: new Map(), seen: new WeakSet(),
    readyAt: null, recovering: false, reactionUntil: null,
    record(type) {
      this.events.push({ type, time: this.time });
      if (type === 'special') {
        remember(this.specials, this.time - (this.readyAt ?? this.time));
        this.readyAt = null;
      }
      if (this.reactionUntil !== null && type !== 'hit') {
        remember(this.reactions, type, 5);
        this.reactionUntil = null;
      }
    }
  };
}

function summarize(ai) {
  const { events, samples, reactions, specials, contests, scores, time, level } = ai;
  const jumps = events.filter(e => e.type === 'jump' || e.type === 'double').length;
  const kicks = events.filter(e => e.type === 'kick' && time - e.time <= 5).length;
  const count = samples.length || 1;
  const ratio = test => samples.filter(test).length / count;
  ai.averageDistance = samples.reduce((sum, s) => sum + s.gap, 0) / count;
  const attempts = events.filter(e => e.type === 'kick').length;
  ai.accuracy = attempts ? Math.min(1, events.filter(e => e.type === 'hit').length / attempts) : 0;
  const observed = {
    jump: jumps / Math.max(3, Math.min(time, level.memory) * .4),
    attack: kicks / 5,
    far: ratio(s => s.gap > 280) / .6 * Math.min(1, ratio(s => s.direction < 0) / .15),
    close: ratio(s => s.gap < 130) / .6 * Math.min(1, ratio(s => s.direction > 0) / .15),
    special: specials.filter(t => t <= 1).length / 2,
    item: contests.filter(Boolean).length / 2,
    escape: reactions.filter(t => t === 'jump' || t === 'double').length / 3,
    retaliate: reactions.filter(t => t === 'kick').length / 3
  };
  for (const key of Object.keys(scores)) {
    scores[key] = .8 * scores[key] + .2 * Math.min(1, observed[key]);
  }
}

export function observe(game, dt) {
  const { ai, player: p, cpu } = game;
  ai.time += dt;
  const now = ai.time;
  if (ai.player !== p) {
    ai.player = p;
    ai.readyAt = ai.warningAt = ai.reactionUntil = null;
    ai.recovering = false;
  }
  ai.warningAt = p.energy >= 43 && p.energy < 50 ? (ai.warningAt ?? now) : null;
  ai.readyAt = p.energy >= 50 ? (ai.readyAt ?? now) : null;
  const stunned = p.hitStun > 0 || p.paralysisTime > 0 || p.action === 'down';
  if (stunned) ai.reactionUntil = null;
  else if (ai.recovering) ai.reactionUntil = now + .65;
  ai.recovering = stunned;
  if (ai.reactionUntil !== null && now > ai.reactionUntil) {
    remember(ai.reactions, 'other', 5);
    ai.reactionUntil = null;
  }
  if (now < ai.nextSample) return;
  ai.nextSample += .1;
  const moving = !stunned && !p.falling && Math.abs(p.vx) > 100;
  if (p.hp > 0 && cpu.hp > 0 && !p.falling && !cpu.falling) {
    ai.samples.push({ time: now, gap: Math.abs(cpu.x - p.x),
      direction: moving ? Math.sign((cpu.x - p.x) * p.vx) : 0 });
  }
  // Each visible spawn counts once, even when pickup happens on the first frame.
  for (const drop of [...Object.values(game.itemSpawns), ...game.items]) {
    if (ai.seen.has(drop)) continue;
    ai.seen.add(drop);
    ai.drops.set(drop, { progress: 0 });
  }
  for (const [drop, attempt] of ai.drops) {
    if (game.clock < drop.spawnClock - 2 || !game.items.includes(drop) && game.clock <= drop.spawnClock) {
      remember(ai.contests, attempt.progress >= .3);
      ai.drops.delete(drop);
    } else if (moving && (drop.x - p.x) * p.vx > 0) attempt.progress += .1;
  }
  for (const list of [ai.samples, ai.events]) {
    while (list.length && list[0].time < now - ai.level.memory) list.shift();
  }
  if (now >= ai.nextUpdate) {
    ai.nextUpdate++;
    summarize(ai);
  }
}
