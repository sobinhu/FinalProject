export const defaultStats = {
  attack: 1,
  defense: 0,
  maxHp: 100,
  moveSpeed: 270,
  specialDamage: 5
};

export const characters = {
  stickman: { name: '火柴人', stats: { ...defaultStats } },
  niulai: { name: '牛來', stats: { ...defaultStats } },
  guanzhang: { name: '館長', stats: { ...defaultStats } }
};

export const spritePaths={
  stickman:{idle:'./assets/images/characters/stickman/stickman_idle_01.png',jump:'./assets/images/characters/stickman/stickman_jump_01.png',kick:'./assets/images/characters/stickman/stickman_kick_01.png'},
  guanzhang:{
    idle:'./assets/images/characters/館長/館長待機.png',
    jump:'./assets/images/characters/館長/館長_jump.png',
    kick:'./assets/images/characters/館長/館長_atk.png'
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
