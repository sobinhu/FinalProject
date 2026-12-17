import { characters, spritePaths, randomCpuCharacter } from './characters.js';
import { randomMapIndex } from './match.js';
import { practiceMaps } from './practice-arena.js';
import { knockoutArena } from './knockout-arena.js';
import { prepareIntroArt } from './versus.js';

// The plan belongs to one picker session. Confirmation reuses even in-flight requests.
export function preloadSoloMatch(mode) {
  const opponent = randomCpuCharacter();
  const mapIndex = randomMapIndex(mode);
  const images = new Map();
  const preview = { mode, mapIndex, cpu: { characterId: opponent } };
  loadBattleImages(preview, images).catch(error => {
    console.warn('Opponent preload incomplete, retrying on confirmation', error);
  });
  return { opponent, mapIndex, images };
}

export async function loadBattleImages(match, images = new Map()) {
  function load(path) {
    if (!images.has(path)) {
      const img = new Image();
      img.decoding = 'async';
      if (!match.player) img.fetchPriority = 'low';
      img.src = path;
      const ready = img.decode().catch(error => {
        images.delete(path);
        throw error;
      });
      images.set(path, { img, ready });
    }
    return images.get(path).img;
  }

  const map = match.mode === 'knockout' ? knockoutArena(match).artwork : practiceMaps[match.mapIndex];
  const background = map ? load('./assets/images/background/' + map.src) : null;
  const sprites = {}, portraits = {}, thrownFood = {};
  const ids = new Set();
  if (match.player) ids.add(match.player.characterId);
  ids.add(match.cpu.characterId);
  const item = name => load('./assets/images/items/' + name + '.png');
  for (const id of ids) {
    const fighter = characters[id];
    const folder = id === 'stickman' ? id : fighter.name;
    portraits[id] = load(`./assets/images/characters/${folder}/${fighter.name}頭像.png`);
    sprites[id] = {};
    for (const [pose, path] of Object.entries(spritePaths[id])) {
      sprites[id][pose] = Array.isArray(path) ? path.map(load) : load(path);
    }
    if (fighter.throwsCross) thrownFood.cross = item('十字架素材');
    if (fighter.throwsCutlet) thrownFood.cutlet = item('雞排素材');
    if (fighter.specialEffect === 'hotpot') {
      thrownFood.hotpot = item('hotpot');
      thrownFood.tofu = item('豆腐');
      thrownFood.duckBlood = item('鴨血');
    }
  }
  const itemSprites = match.player ? { hp: item('血量道具'), energy: item('能量道具') } : {};
  await Promise.all([
    ...Array.from(ids, prepareIntroArt),
    ...Array.from(images.values(), entry => entry.ready)
  ]);
  return { background, sprites, portraits, thrownFood, itemSprites };
}
