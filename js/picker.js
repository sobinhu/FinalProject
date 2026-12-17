import { playFighterSwitch } from './battle-audio.js';
import { registerIntroArt } from './versus.js';
import { characters } from './characters.js';
import { moveData } from './combat.js';
import { game } from './state.js';

const crops = await fetch(new URL('../assets/images/characters/picker-layers.json', import.meta.url))
  .then(response => response.json())
  .catch(() => ({})); // Original layers still work if the manifest is unavailable.

// Keep insertion order aligned with the RANK printed on each card.
const cardTitles = {
  stickman: 'not alan becker',
  niulai: '媽媽',
  naiwa: '捧腹大笑',
  shanshenbu: '浪子踢球',
  guanzhang: '惡名昭彰',
  mabaoguo: '渾元形意太極門',
  chaoge: '超派鐵拳',
  tongshen: '我一步都沒有退誒',
  nikexing: characters.nikexing.specialVideo.title
};

function fighterCard(id) {
  const { name: fighterName, stats } = characters[id];
  const folder = id === 'stickman' ? id : fighterName;
  const specialReach = characters[id].specialEffect === 'dodge'
    ? '自身（無攻擊）' : `${moveData('special', id).reach} px`;
  const hits = id === 'guanzhang' ? moveData('special', id).hitFrames.length : 1;
  const damage = hits > 1 ? `${stats.specialDamage} × ${hits}` : String(stats.specialDamage);
  const card = document.createElement('article');
  card.className = 'fighter-card ' + id;
  card.setAttribute('role', 'img');
  const heading = [fighterName, cardTitles[id]].filter(Boolean).join('，');
  card.setAttribute('aria-label', `${heading}。攻擊 ${stats.attack}，防禦 ${stats.defense}，大招 ${damage}，血量 ${stats.maxHp}，普攻蓄能 ${stats.normalAttackEnergy}，大招距離 ${specialReach}`);

  // Animate in original card coordinates so pivots, translations and clips
  // keep their reference box. Only the inner bitmap occupies the crop.
  function layer(name, parent = card) {
    const box = document.createElement('span');
    box.className = 'card-layer ' + name;
    const img = new Image();
    const crop = crops[folder]?.[name];
    const base = `./assets/images/characters/${folder}/layers/`;
    if (crop) {
      const { x, y, width, height, originalWidth, originalHeight } = crop;
      img.style.left = x / originalWidth * 100 + '%';
      img.style.top = y / originalHeight * 100 + '%';
      img.style.width = width / originalWidth * 100 + '%';
      img.style.height = height / originalHeight * 100 + '%';
    }
    img.src = base + (crop ? 'optimized/' : '') + name + '.png';
    img.alt = '';
    img.draggable = false;
    box.append(img);
    parent.append(box);
    return box;
  }
  function group(name) {
    const box = document.createElement('div');
    box.className = name + '-group';
    card.append(box);
    layer(name, box);
    return box;
  }
  const background = layer('background');
  // Isolate the four strokes from the shared transparent effects sheet.
  for (let i = 0; i < 4; i++) {
    const spark = layer('effect');
    spark.classList.add('spark-' + i);
    spark.style.setProperty('--delay', (240 + i * 310) + 'ms');
  }
  const character = layer('character');
  registerIntroArt(id,
    { img: background.firstElementChild, crop: crops[folder]?.background },
    { img: character.firstElementChild, crop: crops[folder]?.character });
  layer('attribute');
  layer('slogan');
  const rank = group('rank');
  const starCount = { stickman: 9, mabaoguo: 10, chaoge: 10, shanshenbu: 9, nikexing: 10, tongshen: 10 }[id] ?? 8;
  const [startX, startY, stepX, stepY] = {
    nikexing: [58.74, 55.27, 3.003, .215],
    tongshen: [58.45, 54.92, 3.062, .326]
  }[id] ?? {
    8: [58.8, 55.3, 3.58, .32],
    9: [58.89, 55.34, 3.174, .358],
    10: [58.89, 55.34, 2.88, .326]
  }[starCount];
  for (let i = 0; i < starCount; i++) {
    const star = layer('star' + (i + 1), rank);
    star.classList.add('star');
    star.style.transformOrigin = `${startX + stepX * i}% ${startY + stepY * i}%`;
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
  const ready = slides.map(prepareCardArt);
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
    if (slides.length < 2) return;
    showSlide(index + direction);
    playFighterSwitch();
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
  const ids = Object.keys(cardTitles);
  const slides = ids.map(fighterCard);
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
