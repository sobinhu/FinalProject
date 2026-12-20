// Milliseconds shared by browser animations and the online match clock.
export const cutsceneTiming = {
  enter: 350, exit: 250
};

export const defaultStats = {
  attack: 10,
  normalAttackEnergy: 10,
  defense: 5,
  maxHp: 100,
  specialDamage: 35
};

const niulaiStyle = { size: { w: 128, h: 192 }, specialEffect: 'niulai' };

const tongRoot = './assets/images/characters/統神';
const nikeRoot = './assets/images/characters/尼克星';
const throwReach = 180;
const chaoRoot = './assets/images/characters/超哥';

export const characters = {
  stickman: {
    specialMoveScale: 1,
    specialEffect: 'stickmanCombo', specialAnchorX: 200 / 480,
    name: '火柴人', menuBackground: './assets/images/characters/stickman/stickman_背景.png', stats: { ...defaultStats, attack: 12, specialDamage: 13 } },
  niulai: {
    specialMoveScale: 0.6,
    specialVideo: { title: '媽媽', src: './assets/videos/牛來大招影片.mp4', duration: 3.901, framing: 'inset' },
    name: '牛來', menuBackground: './assets/images/characters/牛來/牛來_背景.jpg', ...niulaiStyle, specialReach: 250, stats: { ...defaultStats, attack: 12, defense: 7 }
  },
  guanzhang: {
    specialMoveScale: 0.65,
    specialVideo: { title: '館長的反擊', src: './assets/videos/館長大招影片.mp4', duration: 3.321, framing: 'portrait' },
    name: '館長', menuBackground: './assets/images/characters/館長/館長_背景.jpg',
    stats: { ...defaultStats, attack: 11, defense: 8, specialDamage: 10 }, specialEffect: 'tripleStrike', specialReach: 250
  },
  naiwa: {
    specialMoveScale: 0.5,
    specialVideo: { title: '超音波咆哮', style: 'burst', timing: { enter: 900, exit: 440 }, src: './assets/videos/奶蛙大招影片.mp4', duration: 4.668 },
    name: '奶蛙', menuBackground: './assets/images/characters/奶蛙/奶蛙背景.png', ...niulaiStyle, stats: { ...defaultStats, attack: 12, defense: 7, specialDamage: 40 }, specialEffect: 'soundWave', specialReach: 300
  },
  shanshenbu: {
    specialMoveScale: 0,
    specialVideo: { title: '閃身步', style: 'comic', timing: { enter: 400, exit: 560 }, src: './assets/videos/閃身步大招影片.mp4', duration: 2.2 },
    name: '閃身步', menuBackground: './assets/images/characters/閃身步/閃身步_背景.png', ...niulaiStyle, stats: { ...defaultStats, attack: 15, defense: 5, normalAttackEnergy: 15, specialDamage: 0 },
    specialEffect: 'dodge', sourceHeight: 1536, animateKick: true, mirroredPoses: ['idle', 'jump']
  },
  mabaoguo: {
    specialMoveScale: 0.5,
    specialVideo: { title: '閃電五連鞭', src: './assets/videos/馬保國大招影片.mp4', duration: 4.784, framing: 'high' },
    name: '馬保國', menuBackground: './assets/images/characters/馬保國/馬保國_背景.png', ...niulaiStyle, stats: { ...defaultStats, attack: 11, defense: 5 },
    sourceHeight: 1536, facesLeft: true, specialEffect: 'lightningWhip', specialReach: 250, specialParalysis: 2
  },
  chaoge: {
    specialMoveScale: 0.8,
    specialVideo: { title: '超派鐵拳', src: './assets/videos/超哥大招影片.mp4', sound: './assets/sounds/超哥大招音效.mp3', duration: 2.867, square: true },
    name: '超哥', menuBackground: chaoRoot + '/超哥背景.png', size: niulaiStyle.size, specialEffect: 'ironFist', specialReach: 250, stats: { ...defaultStats, attack: 9, defense: 5 },
    sourceHeight: 1536, animateKick: true, throwsCutlet: true, kickReach: throwReach
  },
  nikexing: {
    specialMoveScale: 0.5,
    specialVideo: { title: '狗叫', src: './assets/videos/尼克星大招影片.mp4', duration: 3.925 },
    name: '尼克星', menuBackground: nikeRoot + '/尼克星背景.png', stats: { ...defaultStats, attack: 9, defense: 6 }, size: niulaiStyle.size,
    fitSpriteHeight: true, poseScale: { kick: 0.8, jump: 0.8 },
    animateKick: true, kickReach: throwReach, throwsCross: true,
    specialEffect: 'roar', specialReach: 250, jumpLockDuration: 3
  },
  tongshen: {
    specialMoveScale: 0.4,
    specialVideo: { title: '豆腐鴨血', src: './assets/videos/統神大招影片.mp4', duration: 1.036 },
    name: '統神', stats: { ...defaultStats, attack: 10, defense: 7 }, size: niulaiStyle.size, sourceHeight: 1536,
    animateKick: true, kickReach: throwReach, specialEffect: 'hotpot', specialReach: 250
  }
};

const maRoot = './assets/images/characters/馬保國';
const maKickFrames = [1, 2, 3, 4, 5];

const shanRoot = './assets/images/characters/閃身步';
const shanAttack = [1, 2, 3].map(i => shanRoot + '/閃身步atk' + i + '.png');

export const spritePaths={
  nikexing: {
    idle: nikeRoot + '/尼克星待機.png',
    jump: nikeRoot + '/尼克星jump.png',
    kick: [1, 2, 3, 4].map(i => nikeRoot + '/尼克星atk' + i + '.png'),
    special: [1, 2].map(i => nikeRoot + '/尼克星大招/尼克星大招' + i + '.png')
  },
  tongshen: {
    idle: tongRoot + '/統神待機 (1).png',
    jump: tongRoot + '/統神_jump (1).png',
    kick: [1, 2, 3].map(i => tongRoot + '/統神大招' + i + '.png'),
    special: [tongRoot + '/統神atk.png']
  },
  chaoge: {
    idle: chaoRoot + '/超哥_待機.png',
    jump: chaoRoot + '/超哥_jump.png',
    kick: [1, 2, 3, 4].map(i => chaoRoot + '/超哥_atk' + i + '.png'),
    special: [1, 2, 3].map(i => chaoRoot + '/超哥大招/超哥大招' + i + '.png')
  },
  shanshenbu: {
    idle: shanRoot + '/閃身步_待機.png',
    jump: shanRoot + '/閃身步_jump.png',
    kick: shanAttack,
    special: [1, 2].map(i => shanRoot + '/閃身步大招/閃身步大招' + i + '-透明.png')
  },
  mabaoguo: {
    idle: maRoot + '/馬保國_待機.png',
    jump: maRoot + '/馬保國_jump.png',
    kick: maKickFrames.map(i => maRoot + '/馬保國_atk' + i + '.png'),
    special: [1, 2, 3, 4, 5, 6].map(i => maRoot + '/馬保國大招/馬保國_大招' + i + '.png')
  },
  stickman:{
    idle:'./assets/images/characters/stickman/stickman_idle_01.png',
    jump:'./assets/images/characters/stickman/stickman_jump_01.png',
    kick:'./assets/images/characters/stickman/stickman_kick_01.png',
    special: [1, 2, 3, 4, 5, 6, 7].map(i => './assets/images/characters/stickman/stickman_ult_0' + i + '.png')
  },
  naiwa:{
    idle:'./assets/images/characters/奶蛙/sprites/idle.png',
    jump:'./assets/images/characters/奶蛙/sprites/jump.png',
    kick:'./assets/images/characters/奶蛙/sprites/kick.png',
    special:[
      './assets/images/characters/奶蛙/sprites/charge.png',
      './assets/images/characters/奶蛙/sprites/release.png'
    ]
  },
  guanzhang:{
    idle:'./assets/images/characters/館長/館長待機.png',
    jump:'./assets/images/characters/館長/館長_jump.png',
    kick:'./assets/images/characters/館長/館長_atk.png',
    special: [1, 2, 3, 4, 5].map(i => './assets/images/characters/館長/館長大招/館長大招' + i + '.png')
  },
  niulai:{
    idle:'./assets/images/characters/牛來/牛來_待機1.png',
    jump:'./assets/images/characters/牛來/牛來jump1.png',
    kick:'./assets/images/characters/牛來/牛來_atk2.png',
    special:[
      './assets/images/characters/牛來/牛來大招/01-prepare.png',
      './assets/images/characters/牛來/牛來大招/02-spark.png',
      './assets/images/characters/牛來/牛來大招/03-small-charge.png',
      './assets/images/characters/牛來/牛來大招/04-medium-charge.png',
      './assets/images/characters/牛來/牛來大招/05-max-charge.png',
      './assets/images/characters/牛來/牛來大招/06-windup.png',
      './assets/images/characters/牛來/牛來大招/07-release.png',
      './assets/images/characters/牛來/牛來大招/08-recoil.png',
      './assets/images/characters/牛來/牛來大招/9-recovery.png'
    ]
  }
};

for (const [id, { name }] of Object.entries(characters)) {
  if (id !== 'stickman') spritePaths[id].down = `./assets/images/characters/${name}/${name}倒地.png`;
}

const cpuRoster = Object.keys(characters).filter(id => spritePaths[id]?.idle);

export function randomCpuCharacter() {
  return cpuRoster[Math.floor(Math.random() * cpuRoster.length)];
}
