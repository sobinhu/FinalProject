export const game = {
  canvas: document.getElementById('game'),
  ctx: document.getElementById('game').getContext('2d'),
  W: 960, H: 540, GROUND: 447,
  keys: new Set(), player: null, cpu: null, particles: [],
  state: 'menu', clock: 90, last: 0, aiTimer: 0, shake: 0, pendingResult: null,
  mode: 'practice', kills: {player: 0, cpu: 0},
  selectedCharacter: 'stickman'
};

export const knockoutDeathY = game.GROUND + 90;

export const platforms = [
  {left: 220, right: 390, y: 343},
  {left: 570, right: 740, y: 343},
  {left: 90, right: 870, y: game.GROUND}
];
