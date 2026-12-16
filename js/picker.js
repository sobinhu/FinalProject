import { characters, spritePaths } from './characters.js';
import { moveData } from './combat.js';
import { game } from './state.js';

const cardTitles = { guanzhang: '惡名昭彰', naiwa: '捧腹大笑', niulai: '媽媽', mabaoguo: '渾元形意太極門' };

function fighterCard(id) {
  const { name: fighterName, stats, specialReach } = characters[id];
  const hits = id === 'guanzhang' ? moveData('special', id).hitFrames.length : 1;
  const damage = hits > 1 ? `${stats.specialDamage} × ${hits}` : String(stats.specialDamage);
  const card = document.createElement('article');
  card.className = 'fighter-card ' + id;
  card.setAttribute('role', 'img');
  card.setAttribute('aria-label', `${fighterName}，${cardTitles[id]}。攻擊 ${stats.attack}，防禦 ${stats.defense}，大招 ${damage}，血量 ${stats.maxHp}，普攻蓄能 ${stats.normalAttackEnergy}，大招距離 ${specialReach} px`);

  // All transparent PNGs share the same 1448 × 1086 coordinate system.
  function layer(name, parent = card) {
    const img = new Image();
    img.src = `./assets/images/characters/${fighterName}/layers/${name}.png`;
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
  const starCount = id === 'mabaoguo' ? 10 : 8;
  for (let i = 0; i < starCount; i++) {
    const star = layer('star' + (i + 1), rank);
    star.className = 'star';
    star.style.transformOrigin = id === 'mabaoguo'
      ? `${58.89 + 2.88 * i}% ${55.34 + .326 * i}%`
      : `${58.8 + 3.58 * i}% ${55.3 + .32 * i}%`;
    star.style.animationDelay = (870 + 85 * i) + 'ms';
  }
  const panel = group('stats');
  const rows = [
    [stats.attack, 15, stats.attack],
    [stats.defense, 15, stats.defense],
    [stats.specialDamage * hits, 35, damage]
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

async function prepareCardArt(card) {
  try {
    await Promise.all([...card.querySelectorAll('img')].map(img => img.decode()));
    card.classList.add('art-ready');
  } catch {
    // A missing layer only affects its own fighter.
    card.replaceChildren(card.querySelector('.character'), card.getAttribute('aria-label'));
    card.classList.add('art-fallback');
  }
}

function setupCarousel(dialog, slides, names) {
  const track = dialog.querySelector('.picker-track');
  const position = dialog.querySelector('.picker-position');
  const [previous, next] = dialog.querySelectorAll('.picker-carousel button');
  const confirm = dialog.querySelector('.picker-confirm');
  track.replaceChildren(...slides);
  const ready = slides.map(slide => slide.classList.contains('fighter-card')
    ? prepareCardArt(slide) : null);
  let index;
  let activation = 0;
  function stopReveal() {
    activation++;
    slides[index]?.classList.remove('revealing');
  }
  dialog.addEventListener('close', () => {
    if (!dialog.open) stopReveal();
  });
  function showSlide(nextIndex) {
    stopReveal();
    index = (nextIndex + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      slide.hidden = i !== index;
      slide.setAttribute('aria-hidden', String(slide.hidden));
    });
    const card = slides[index];
    const current = activation;
    ready[index]?.then(() => {
      if (current !== activation || !dialog.open || !card.classList.contains('art-ready')) return;
      // Commit the reset before replaying, even on fast switches or reopen.
      void card.offsetWidth;
      card.classList.add('revealing');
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
  const ids = ['stickman', ...Object.keys(cardTitles)];
  const slides = ids.map(id => {
    if (cardTitles[id]) return fighterCard(id);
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
