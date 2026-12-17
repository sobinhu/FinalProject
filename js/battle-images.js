import { characters, spritePaths } from './characters.js';
import { practiceMaps } from './practice-arena.js';
import { knockoutArena } from './knockout-arena.js';
import { prepareIntroArt } from './versus.js';

// Keep only the current match's images. Both fighters can share the same poses.
export async function loadBattleImages(match) {
  const images = new Map();
  function load(path) {
    if (!images.has(path)) {
      const img = new Image();
      img.decoding = 'async';
      img.src = path;
      images.set(path, img);
    }
    return images.get(path);
  }

  const map = match.mode === 'knockout' ? knockoutArena(match).artwork : practiceMaps[match.mapIndex];
  const background = map ? load('./assets/images/background/' + map.src) : null;
  const sprites = {}, portraits = {}, thrownFood = {};
  const ids = new Set([match.player.characterId, match.cpu.characterId]);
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
  const itemSprites = { hp: item('血量道具'), energy: item('能量道具') };
  await Promise.all([
    ...Array.from(ids, prepareIntroArt),
    ...Array.from(images.values(), img => img.decode())
  ]);
  return { background, sprites, portraits, thrownFood, itemSprites };
}
