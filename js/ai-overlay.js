import { traits } from './ai-behavior.js';

const panel = document.getElementById('ai-analysis');
const [heading, list, style, tactic] = panel.children;
const rows = Object.entries(traits).map(([key, label]) => {
  const row = document.createElement('div');
  const bar = document.createElement('i');
  const value = document.createElement('span');
  row.append(label, bar, value);
  list.append(row);
  return { key, label, bar, value };
});

let previous, nextUpdate;
export function renderAnalysis(game, online) {
  const { ai, cpu } = game;
  const visible = !!(ai && cpu && !online && game.showEnemyGoal && game.state === 'playing' && !game.pendingResult);
  if (panel.hidden === visible) panel.hidden = !visible;
  if (!visible) return;
  if (previous !== ai || nextUpdate !== ai.nextUpdate) {
    previous = ai;
    nextUpdate = ai.nextUpdate;
    heading.textContent = 'AI 分析 · ' + ai.level.label + ' / ' + ai.level.memory + ' 秒';
    let strongest = .3, name = '觀察中';
    for (const { key, label, bar, value } of rows) {
      const score = ai.scores[key];
      bar.style.setProperty('--value', score);
      bar.style.setProperty('--tone', score >= .7 ? '#ff774e' : score >= .4 ? '#ffcd78' : '#64e7ff');
      value.textContent = Math.round(score * 100) + '%';
      if (score > strongest) { strongest = score; name = label; }
    }
    style.textContent = '傾向 · ' + name;
  }
  const text = '戰術 · ' + (cpu.aiGoal?.label ?? '等待恢復');
  if (tactic.textContent !== text) {
    tactic.textContent = text;
    tactic.animate([{ color: 'white' }, { color: '#ffcd78' }], 350);
  }
}
