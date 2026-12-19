import { characters } from './characters.js';
import { drawSide } from './versus.js';
import { introSeconds } from './match.js';

const gold = '#ffcd4a';
const seats = ['player', 'cpu'];
const accents = ['#61e6ff', '#ff7897'];
const stickerColors = {
  '夯': '#ff4038', '頂級': '#ff9426', '普通': '#ffdf24', npc: '#fff3a8', '拉完了': '#ffffff'
};

function rating(game, index, winner) {
  const side = seats[index];
  if (game.mode === 'knockout') {
    const lead = game.kills[side] - game.kills[seats[1 - index]];
    if (lead >= 3) return '夯';
    if (lead > 0) return '頂級';
    if (lead === 0) return '普通';
    return lead >= -2 ? 'npc' : '拉完了';
  }
  if (winner !== null && winner !== index) return '拉完了';
  const hp = game[side].hp;
  if (hp >= 80) return '夯';
  if (hp >= 50) return '頂級';
  if (hp >= 30) return '普通';
  return hp > 0 ? 'npc' : '拉完了';
}

function drawSticker(c, label, x, angle) {
  c.save();
  c.translate(x, 476);
  c.rotate(angle);
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(-54, -19);
  for (const [dx, dy] of [[-29,-19],[-24,-25],[-13,-20],[33,-20],[49,-26],
    [47,-16],[57,-13],[51,0],[56,16],[34,18],[28,24],[19,19],
    [-32,19],[-49,24],[-46,15],[-57,12],[-51,1]]) c.lineTo(dx, dy);
  c.closePath();
  c.shadowColor = '#000b';
  c.shadowOffsetY = 5;
  c.strokeStyle = '#fffdf3';
  c.lineWidth = 9;
  c.stroke();
  c.shadowColor = 'transparent';
  c.fillStyle = stickerColors[label];
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = c.fillStyle = '#191226';
  c.stroke();
  c.textAlign = 'center';
  c.font = '900 ' + (label === '夯' ? 33 : 26) + 'px system-ui, "PingFang TC", sans-serif';
  c.lineWidth = 1;
  c.strokeText(label, 0, 0);
  c.fillText(label, 0, 0);
  c.restore();
}

function values(fighter) {
  const stats = fighter.matchStats;
  if (!stats) return ['—', '—', '—'];
  const rate = stats.attempts ? Math.round(100 * stats.hits / stats.attempts) : 0;
  return [stats.damage, rate + '%', stats.bestCombo];
}

export function drawResults(c, game, progress = 1) {
  // Online P2 receives win/lose relative to their seat. Columns always follow spawn order.
  const local = game.onlineSide === 'cpu' ? 1 : 0;
  const winner = game.state === 'draw' ? null : game.state === 'win' ? local : 1 - local;
  const columns = seats.map(side => values(game[side]));
  const labels = ['總傷害', '命中率', '最高 Combo'];
  if (game.mode === 'knockout') {
    labels.push('擊殺數');
    seats.forEach((side, i) => columns[i].push(game.kills[side]));
    if (game.kills.player === game.kills.cpu) {
      labels.push('剩餘血量');
      seats.forEach((side, i) => columns[i].push(game[side].hp));
    }
  }

  c.save();
  c.textBaseline = 'middle';
  function text(value, x, y, size, color, align = 'center', italic = false) {
    if (game.touchLayout) size = Math.max(size, 23);
    c.textAlign = align;
    c.font = (italic ? 'italic ' : '') + '900 ' + size + 'px system-ui, "PingFang TC", sans-serif';
    c.fillStyle = color;
    c.fillText(String(value), x, y);
  }

  // Reverse the opening cut, keeping the arena visible between the two edges.
  const offset = 604 * (1 - progress) ** 2;
  function edge() {
    c.beginPath();
    c.moveTo(480, 0);
    c.lineTo(360, 540);
  }
  function goldLine() {
    edge();
    c.strokeStyle = gold;
    c.lineWidth = 6;
    c.stroke();
  }
  c.save();
  c.translate(-offset, 0);
  c.save();
  edge();
  c.lineTo(0, 540);
  c.lineTo(0, 0);
  c.closePath();
  c.clip();
  c.fillStyle = '#110f20';
  c.fillRect(0, 0, 960, 540);
  if (winner === null) {
    c.save();
    c.translate(0, 145);
    c.scale(.44, .44);
    seats.forEach((side, i) => drawSide(c, game[side].characterId, !!i, introSeconds, 0));
    c.restore();
    text('DRAW', 212, 88, 68, gold, 'center', true);
    text('平 手', 200, 445, 36, '#fff');
  } else {
    drawSide(c, game[seats[winner]].characterId, false, introSeconds, 0);
  }

  c.restore();
  goldLine();
  c.restore();

  c.translate(offset, 0);
  const panel = c.createLinearGradient(420, 0, 960, 540);
  panel.addColorStop(0, '#292035');
  panel.addColorStop(1, '#090b17');
  c.fillStyle = panel;
  edge();
  c.lineTo(960, 540);
  c.lineTo(960, 0);
  c.closePath();
  c.fill();
  goldLine();

  text(winner === null ? '平手' : 'P' + (winner + 1) + ' 勝利', 493, 57, 44, gold, 'left', true);
  text(game.mode === 'knockout' ? '擊飛模式' : '練習模式', 919, 62, 19, '#e1d9ed', 'right');
  c.fillStyle = '#ffffff35';
  c.fillRect(485, 96, 434, 2);
  text('戰鬥統計', 483, 143, 24, '#fff', 'left');
  const centers = [710, 854];
  seats.forEach((side, i) => {
    text('P' + (i + 1), centers[i], 129, 25, accents[i], 'center', true);
    text(characters[game[side].characterId].name, centers[i], 158, 17, '#fff');
  });
  const step = 244 / labels.length;
  labels.forEach((label, row) => {
    const y = 182 + (row + .5) * step;
    c.fillStyle = row % 2 ? '#ffffff09' : '#ffffff16';
    c.fillRect(460, y - step / 2, 460, step - 3);
    text(label, 481, y, 20, '#e8e3f1', 'left');
    columns.forEach((column, i) => text(column[row], centers[i], y, 28, accents[i]));
  });
  centers.forEach((x, i) => drawSticker(c, rating(game, i, winner), x, i ? .11 : -.13));
  c.restore();
}
