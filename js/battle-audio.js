const common = '普攻(館長、奶蛙、火柴人、統神、牛來).mp3';
const throwing = '投擲(超哥、尼克星).wav';
const attacks = {
  stickman: common, guanzhang: common, naiwa: common, tongshen: common, niulai: common,
  chaoge: throwing, nikexing: throwing,
  mabaoguo: '普攻(馬寶國).mp3', shanshenbu: '普攻（閃身步）.m4a'
};

const buttonSound = new Audio('./assets/sounds/按鈕.mp3');
const switchSound = new Audio('./assets/sounds/切換選角.mp3');
const music = new Audio('./assets/sounds/battle.mp3');
music.loop = true;
const toggle = document.getElementById('volume-toggle');
const panel = document.getElementById('volume-panel');
export let effectsVolume = 1;

for (const slider of panel.querySelectorAll('input')) {
  const key = 'quanshang.' + slider.id;
  try {
    slider.value = localStorage.getItem(key) ?? slider.defaultValue;
  } catch { /* Use defaults when storage is blocked. */ }
  function applyVolume() {
    const level = slider.valueAsNumber / 100;
    if (slider.id === 'music-volume') music.volume = level;
    else {
      effectsVolume = level;
      buttonSound.volume = switchSound.volume = level;
    }
    slider.previousElementSibling.querySelector('output').value = slider.value + '%';
    slider.setAttribute('aria-valuetext', slider.value + '%');
    toggle.classList.toggle('muted', !effectsVolume && !music.volume);
  }
  applyVolume();
  slider.oninput = () => {
    applyVolume();
    try { localStorage.setItem(key, slider.value); } catch { /* Session only. */ }
  };
}

let context;
const buffers = new Map();
const voices = new Map();
const attacking = new Set();
let previousState;
let primed = false;

// Unlock playback during a menu interaction, before the countdown or online wait.
function enableAudio() {
  if (!context && window.AudioContext) {
    context = new AudioContext();
    for (const name of new Set(Object.values(attacks))) {
      fetch('./assets/sounds/' + name)
        .then(response => response.arrayBuffer())
        .then(bytes => context.decodeAudioData(bytes))
        .then(buffer => buffers.set(name, buffer))
        .catch(error => console.warn('無法載入普攻音效', name, error));
    }
  }
  if (context?.state === 'suspended') context.resume().catch(() => {});
  if (music.paused && (!primed || previousState === 'playing')) {
    primed = true;
    music.play().catch(() => {});
    if (previousState !== 'playing') music.pause();
  }
}
function playMenuSound(sound) {
  if (!effectsVolume) return;
  sound.currentTime = 0;
  sound.play().catch(() => {});
}

export function playFighterSwitch() {
  playMenuSound(switchSound);
}

document.addEventListener('click', event => {
  if (event.target.closest('button:enabled, input[type="checkbox"]:enabled')) {
    playMenuSound(buttonSound);
  }
  enableAudio();
}, true);
document.addEventListener('keydown', event => {
  if (!event.repeat) enableAudio();
});

function syncAttack(side, fighter) {
  const name = attacks[fighter.characterId];
  if (fighter.action !== 'kick' || fighter.hp <= 0 || fighter.falling) {
    attacking.delete(side);
    return;
  }
  // The server and local simulation both mark the frame that releases the projectile.
  if (attacking.has(side) || (name === throwing && !fighter.attackDone)) return;
  attacking.add(side);
  const buffer = buffers.get(name);
  if (!buffer) return;
  voices.get(side)?.stop();
  const source = context.createBufferSource();
  source.buffer = buffer;
  const gain = context.createGain();
  gain.gain.value = effectsVolume;
  source.connect(gain);
  gain.connect(context.destination);
  source.start();
  voices.set(side, source);
}

export function syncBattleAudio(game) {
  if (game.state !== previousState) {
    previousState = game.state;
    if (game.state === 'playing') {
      music.play().catch(() => {});
    } else {
      music.pause();
      for (const source of voices.values()) source.stop();
      voices.clear();
      if (game.state !== 'paused' && game.state !== 'cutscene') {
        music.currentTime = 0;
        attacking.clear();
      }
    }
  }
  if (game.state !== 'playing') return;
  syncAttack('player', game.player);
  syncAttack('cpu', game.cpu);
}
