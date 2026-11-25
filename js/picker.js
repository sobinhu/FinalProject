import { characters, spritePaths } from './characters.js';
import { game } from './state.js';

export function setupPicker() {
  const dialog = document.getElementById('fighter-picker');
  const options = document.getElementById('fighter-options');
  const selectedName = document.getElementById('selected-name');
  const fields = [
    ['攻擊', 'attack', ''],
    ['防禦', 'defense', ''],
    ['血量', 'maxHp', ' HP'],
    ['速度', 'moveSpeed', ' px/s'],
    ['大招傷害', 'specialDamage', ' HP']
  ];
  let previewId;
  function preview(id) {
    previewId = id;
    const { name, stats } = characters[id];
    document.getElementById('fighter-name').textContent = name;
    document.getElementById('fighter-portrait').src = spritePaths[id].idle;
    const rows = fields.flatMap(([label, key, unit]) => {
      const term = document.createElement('dt');
      const value = document.createElement('dd');
      term.textContent = label;
      value.textContent = stats[key] + unit;
      return [term, value];
    });
    document.getElementById('fighter-stats').replaceChildren(...rows);
    for (const button of options.children) {
      button.setAttribute('aria-pressed', String(button.dataset.id === id));
    }
  }
  for (const [id, character] of Object.entries(characters)) {
    const button = document.createElement('button');
    button.dataset.id = id;
    button.textContent = character.name;
    button.addEventListener('click', () => preview(id));
    options.append(button);
  }
  selectedName.textContent = characters[game.selectedCharacter].name;
  document.getElementById('open-picker').addEventListener('click', () => {
    preview(game.selectedCharacter);
    dialog.showModal();
    options.querySelector('[aria-pressed="true"]').focus();
  });
  document.getElementById('confirm-fighter').addEventListener('click', () => {
    game.selectedCharacter = previewId;
    selectedName.textContent = characters[previewId].name;
    dialog.close();
  });
}
