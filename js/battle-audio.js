import { countdownSeconds } from './match.js';

const common = '普攻(館長、奶蛙、火柴人、統神、牛來).mp3';
const throwing = '投擲(超哥、尼克星).wav';
const attacks = {
  stickman: common, guanzhang: common, naiwa: common, tongshen: common, niulai: common,
  chaoge: throwing, nikexing: throwing,
  mabaoguo: '普攻(馬寶國).mp3', shanshenbu: '普攻（閃身步）.m4a'
};

const buttonSound = new Audio('./assets/sounds/按鈕.mp3');
const switchSound = new Audio('./assets/sounds/切換選角.mp3');
const countdownSound = new Audio('./assets/sounds/countdown.mp3');
const fightSound = new Audio('./assets/sounds/startfight.mp3');
const defeatSound = new Audio('./assets/sounds/菜就多練.mp3');
const battleTracks = ['./assets/sounds/battle.mp3', './assets/sounds/battle2.mp3'];
const music = new Audio(battleTracks[0]);
const menuMusic = new Audio('./assets/sounds/character-select.mp3');
const lobby = document.getElementById('lobby');
music.loop = menuMusic.loop = true;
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
    if (slider.id === 'music-volume') music.volume = menuMusic.volume = level;
    else {
      effectsVolume = level;
      buttonSound.volume = switchSound.volume = level;
      countdownSound.volume = fightSound.volume = defeatSound.volume = level;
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
const heardImpacts = new Set();
let previousState;
let lastNumber = 0;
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
  // Retry if the browser blocked autoplay on the initial menu.
  if (previousState === 'menu' && !lobby.open && menuMusic.paused) {
    menuMusic.play().catch(() => {});
  }
  if (music.paused && (!primed || previousState === 'playing')) {
    primed = true;
    music.play().catch(() => {});
    if (previousState !== 'playing') music.pause();
  }
}
function playEffect(sound) {
  if (!effectsVolume) return;
  sound.currentTime = 0;
  sound.play().catch(() => {});
}

export function playFighterSwitch() {
  playEffect(switchSound);
}

document.addEventListener('click', event => {
  if (event.target.closest('#touch-pad')) return;
  if (event.target.closest('button:enabled, input[type="checkbox"]:enabled')) {
    playEffect(buttonSound);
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
  playAttack(side, name);
}

function playAttack(side, name) {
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

function syncStickImpacts(impacts) {
  // Online snapshots recreate each impact, but its target and strike stay the same.
  for (const key of heardImpacts) {
    if (!impacts.some(hit => hit.side + hit.strike === key)) heardImpacts.delete(key);
  }
  for (const { side, strike } of impacts) {
    const key = side + strike;
    if (heardImpacts.has(key)) continue;
    heardImpacts.add(key);
    const attacker = side === 'player' ? 'cpu' : 'player';
    playAttack(attacker, attacks.stickman);
  }
}

export function syncBattleAudio(game) {
  // Online rooms keep game.state set to menu after character confirmation.
  const state = game.state === 'menu' && lobby.open ? 'lobby' : game.state;
  // Match the displayed digit, including repeated online frames and the VS intro.
  if (state === 'countdown') {
    const number = Math.ceil(game.openingRemaining);
    if (number > 0 && number <= countdownSeconds && number !== lastNumber) {
      playEffect(countdownSound);
    }
    lastNumber = number;
  }
  if (state !== previousState) {
    // Select once during the VS intro so pauses and specials resume the same track.
    if (state === 'countdown') {
      music.src = battleTracks[Math.floor(Math.random() * battleTracks.length)];
    }
    if (previousState === 'lose') defeatSound.pause();
    if (previousState === 'countdown') {
      lastNumber = 0;
      countdownSound.pause();
      if (state === 'playing') playEffect(fightSound);
    }
    if (previousState === 'playing') fightSound.pause();
    if (previousState === 'menu') {
      menuMusic.pause();
      menuMusic.currentTime = 0;
    }
    previousState = state;
    if (state === 'menu') menuMusic.play().catch(() => {});
    if (game.state === 'playing') {
      music.play().catch(() => {});
    } else {
      music.pause();
      // Online results are already relative to the local player.
      if (state === 'lose') playEffect(defeatSound);
      for (const source of voices.values()) source.stop();
      voices.clear();
      if (game.state !== 'paused' && game.state !== 'cutscene') {
        music.currentTime = 0;
        attacking.clear();
        heardImpacts.clear();
      }
    }
  }
  if (game.state !== 'playing') return;
  syncAttack('player', game.player);
  syncAttack('cpu', game.cpu);
  syncStickImpacts(game.stickImpacts ?? []);
}
