import { characters, spritePaths } from './characters.js';
import { moveData } from './combat.js';
import { knockoutMaps, drawKnockoutArena, islandMap } from './knockout-arena.js';
import { game } from './state.js';

function setupCarousel(dialog, slides, names) {
  const track = dialog.querySelector('.picker-track');
  const position = dialog.querySelector('.picker-position');
  const [previous, next] = dialog.querySelectorAll('.picker-carousel button');
  const confirm = dialog.querySelector('.picker-confirm');
  // The two edge copies let the last and first slides slide past each other.
  const pages = [slides.at(-1).cloneNode(true), ...slides, slides[0].cloneNode(true)];
  track.replaceChildren(...pages);
  let index;
  let page;
  function place(nextPage, animate) {
    page = nextPage;
    track.classList.toggle('is-sliding', animate);
    track.style.transform = `translateX(${-100 * page}%)`;
    if (!animate) track.getBoundingClientRect(); // Commit the position before the next transition.
  }
  function updatePreview() {
    index = (page - 1 + slides.length) % slides.length;
    pages.forEach((slide, i) => slide.setAttribute('aria-hidden', String(i !== page)));
    position.textContent = `${index + 1} / ${slides.length}`;
    position.setAttribute('aria-label', `${names[index]}，${position.textContent}`);
  }
  previous.disabled = next.disabled = slides.length === 1;
  function shift(direction) {
    if (slides.length === 1) return;
    if (page + direction < 0 || page + direction >= pages.length) place(index + 1, false);
    place(page + direction, true);
    updatePreview();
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
      place(Math.max(0, selectedIndex) + 1, false);
      updatePreview();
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

export function setupPicker() {
  const dialog = document.getElementById('fighter-picker');
  const template = document.getElementById('fighter-slide');
  const menuPortrait = document.getElementById('menu-portrait');
  const selectedName = document.getElementById('selected-name');
  const fields = [
    ['攻擊', 'attack', ''],
    ['防禦', 'defense', ''],
    ['血量', 'maxHp', ' HP'],
    ['普攻蓄能', 'normalAttackEnergy', ' 點'],
    ['大招傷害', 'specialDamage', ' HP'],
    ['大招攻擊距離', 'specialReach', '']
  ];
  const ids = Object.keys(characters);
  const slides = ids.map(id => {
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
  function updateMenu() {
    const index = ids.indexOf(game.selectedCharacter);
    selectedName.textContent = characters[game.selectedCharacter]?.name ?? '';
    // Reuse the idle sprite and orientation shown in the picker.
    menuPortrait.replaceChildren();
    if (index >= 0) menuPortrait.append(slides[index].querySelector('img').cloneNode());
  }
  updateMenu();
  document.getElementById('open-picker').addEventListener('click', () => {
    carousel.open(ids.indexOf(game.selectedCharacter));
  });
  carousel.onConfirm(index => {
    game.selectedCharacter = ids[index];
    updateMenu();
  });
}

export function setupBackgroundPicker(startPractice) {
  const dialog = document.getElementById('background-picker');
  const slides = [...dialog.querySelectorAll('.background-slide')];
  const images = slides.map(slide => slide.querySelector('img'));
  const carousel = setupCarousel(dialog, slides, images.map(image => image.alt));
  carousel.onConfirm(index => {
    game.practiceBackground = images[index];
    startPractice();
  });
  return () => carousel.open(images.indexOf(game.practiceBackground));
}

export function setupKnockoutPicker(startKnockout) {
  const dialog = document.getElementById('knockout-picker');
  for (const image of document.querySelectorAll('#background-picker img[data-knockout]')) {
    knockoutMaps.push(islandMap(image));
  }
  const slides = knockoutMaps.map((map, index) => {
    const slide = document.createElement('div');
    slide.className = 'background-slide';
    const preview = document.createElement('canvas');
    preview.width = 960;
    preview.height = 540;
    preview.dataset.map = index;
    preview.setAttribute('aria-label', map.name);
    const caption = document.createElement('strong');
    caption.textContent = map.name;
    slide.append(preview, caption);
    return slide;
  });
  const carousel = setupCarousel(dialog, slides, knockoutMaps.map(map => map.name));
  // Cloned canvases start blank. Paint the two wraparound slides as well.
  for (const canvas of dialog.querySelectorAll('canvas')) {
    const map = knockoutMaps[canvas.dataset.map];
    const paint = () => drawKnockoutArena(canvas.getContext('2d'), map);
    paint();
    if (map.image && !map.image.complete) map.image.addEventListener('load', paint, { once: true });
  }
  carousel.onConfirm(index => {
    game.knockoutMap = index;
    startKnockout();
  });
  return () => carousel.open(game.knockoutMap);
}
