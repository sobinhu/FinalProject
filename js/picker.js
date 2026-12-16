import { characters, spritePaths } from './characters.js';
import { moveData } from './combat.js';
import { game } from './state.js';

function guanzhangCard() {
  const { stats, specialReach } = characters.guanzhang;
  const hits = moveData('special', 'guanzhang').hitFrames.length;
  const card = document.createElement('article');
  card.className = 'guan-card';
  card.setAttribute('role', 'img');
  card.setAttribute('aria-label', `館長，惡名昭彰。攻擊 ${stats.attack}，防禦 ${stats.defense}，大招 ${stats.specialDamage} × ${hits}，血量 ${stats.maxHp}，普攻蓄能 ${stats.normalAttackEnergy}，大招距離 ${specialReach} px`);

  // All transparent PNGs share the same 1448 × 1086 coordinate system.
  function layer(name, parent = card) {
    const img = new Image();
    img.src = `./assets/images/characters/館長/layers/${name}.png`;
    img.alt = '';
    img.draggable = false;
    img.className = name;
    parent.append(img);
    return img;
  }
  function group(name) {
    const box = document.createElement('div');
    box.className = name + '-group';
    card.append(box);
    layer(name, box);
    return box;
  }
  layer('background');
  // Isolate the four strokes from the shared transparent effects sheet.
  for (let i = 0; i < 4; i++) {
    const spark = layer('effect');
    spark.classList.add('spark-' + i);
    spark.style.setProperty('--delay', (240 + i * 310) + 'ms');
  }
  layer('character');
  layer('attribute');
  layer('slogan');
  const rank = group('rank');
  for (let i = 0; i < 8; i++) {
    const star = layer('star' + (i + 1), rank);
    star.className = 'star';
    star.style.transformOrigin = `${58.8 + 3.58 * i}% ${55.3 + .32 * i}%`;
    star.style.animationDelay = (870 + 85 * i) + 'ms';
  }
  const panel = group('stats');
  const rows = [
    [stats.attack, 15, stats.attack],
    [stats.defense, 15, stats.defense],
    [stats.specialDamage * hits, 35, `${stats.specialDamage} × ${hits}`]
  ];
  rows.forEach(([amount, scale, label], i) => {
    const row = document.createElement('div');
    row.className = 'meter meter-' + i;
    const fill = document.createElement('span');
    fill.style.width = Math.min(100, amount / scale * 100) + '%';
    fill.style.animationDelay = (1100 + i * 165) + 'ms';
    const value = document.createElement('b');
    value.textContent = label;
    row.append(fill, value);
    panel.append(row);
  });
  layer('power', group('nameplate'));
  return card;
}

function prepareCardArt(track) {
  const art = track.querySelector('.guan-card');
  if (!art) return;
  const images = [...art.querySelectorAll('img')];
  Promise.all(images.map(img => img.decode())).then(() => {
    track.classList.add('art-ready');
  }).catch(() => {
    // Keep the character selectable even if a layer is unavailable.
    track.querySelectorAll('.guan-card').forEach(card => {
      card.replaceChildren(card.querySelector('.character'), card.getAttribute('aria-label'));
      card.classList.add('art-fallback');
    });
  });
}

function setupCarousel(dialog, slides, names) {
  const track = dialog.querySelector('.picker-track');
  const position = dialog.querySelector('.picker-position');
  const [previous, next] = dialog.querySelectorAll('.picker-carousel button');
  const confirm = dialog.querySelector('.picker-confirm');
  track.replaceChildren(...slides);
  let index;
  function showSlide(nextIndex) {
    index = (nextIndex + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      slide.hidden = i !== index;
      slide.setAttribute('aria-hidden', String(slide.hidden));
    });
    position.textContent = `${index + 1} / ${slides.length}`;
    position.setAttribute('aria-label', `${names[index]}，${position.textContent}`);
  }
  previous.disabled = next.disabled = slides.length === 1;
  function shift(direction) {
    if (slides.length > 1) showSlide(index + direction);
  }
  previous.addEventListener('click', () => shift(-1));
  next.addEventListener('click', () => shift(1));
  dialog.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    shift(event.key === 'ArrowRight' ? 1 : -1);
  });
  return {
    open(selectedIndex) {
      dialog.showModal();
      showSlide(Math.max(0, selectedIndex));
      (next.disabled ? confirm : next).focus();
    },
    onConfirm(callback) {
      confirm.addEventListener('click', () => {
        dialog.close();
        callback(index);
      });
    }
  };
}

export function setupPicker(onSelected) {
  const dialog = document.getElementById('fighter-picker');
  const template = document.getElementById('fighter-slide');
  const fields = [
    ['攻擊', 'attack', ''],
    ['防禦', 'defense', ''],
    ['血量', 'maxHp', ' HP'],
    ['普攻蓄能', 'normalAttackEnergy', ' 點'],
    ['大招傷害', 'specialDamage', ' HP'],
    ['大招攻擊距離', 'specialReach', '']
  ];
  const ids = ['stickman', 'guanzhang'];
  const slides = ids.map(id => {
    if (id === 'guanzhang') return guanzhangCard();
    const { name, stats, facesLeft, mirroredPoses, specialEffect } = characters[id];
    const slide = template.content.firstElementChild.cloneNode(true);
    slide.querySelector('h3').textContent = name;
    const portrait = slide.querySelector('img');
    portrait.src = spritePaths[id].idle;
    if (facesLeft || mirroredPoses?.includes('idle')) portrait.style.transform = 'scaleX(-1)';
    const values = {
      ...stats,
      specialReach: specialEffect === 'dodge' ? '自身（無攻擊）' : `${moveData('special', id).reach} px`
    };
    const rows = fields.flatMap(([label, key, unit]) => {
      const term = document.createElement('dt');
      const value = document.createElement('dd');
      term.textContent = label;
      value.textContent = values[key] + unit;
      return [term, value];
    });
    slide.querySelector('dl').replaceChildren(...rows);
    return slide;
  });

  const carousel = setupCarousel(dialog, slides, ids.map(id => characters[id].name));
  prepareCardArt(dialog.querySelector('.picker-track'));
  let pendingMode;
  carousel.onConfirm(index => {
    game.selectedCharacter = ids[index];
    onSelected(pendingMode);
  });
  return mode => {
    pendingMode = mode;
    carousel.open(ids.indexOf(game.selectedCharacter));
  };
}
