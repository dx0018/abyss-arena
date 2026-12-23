import { HeroDef } from '../types';

export const HEROES: HeroDef[] = [
  {
    id: 'paladin',
    name: '圣骑士 · 艾德里克',
    title: '黎明壁垒',
    spriteKey: 'hero_paladin',
    accentColor: '#f7ca48',
    description: '身披黄金翼盔与重甲的圣殿骑士，擅长近战格挡反击与圣剑护体。',
    passiveName: '神圣荆棘',
    passiveDesc: '生命 +24，护甲 +5，近战伤害 +4；受击时爆发圣光震退并反伤周围敌人。',
    skillName: '圣光审判',
    skillDesc: '爆发金色冲击波击退并晕眩周围敌人 1.1 秒，同时回复 10% 最大生命。',
    skillCooldown: 9.2,
    skillManaCost: 30,
    ultName: '天罚圣剑阵',
    ultDesc: '召唤 6 柄旋转圣光巨剑环绕护体 4.8 秒，切割一切近身敌人并减伤 30%！',
    ultCooldown: 17,
    ultManaCost: 65,
    startWeaponId: 'broadsword',
    baseStatMods: {
      maxHp: 24,
      maxMp: 5,
      armor: 5,
      hpRegen: 0.8,
      meleeDamage: 4,
      moveSpeed: -8
    },
    specialTrait: 'paladin_thorns'
  },
  {
    id: 'archmage',
    name: '秘法师 · 薇拉',
    title: '烬炎织者',
    spriteKey: 'hero_archmage',
    accentColor: '#c472ff',
    description: '高法力高回蓝的元素魔女，依靠法术控场与元素超新星毁灭怪潮。',
    passiveName: '奥术洪流',
    passiveDesc: '法力 +35，回蓝 +2.2/秒，法术伤害 +6，范围 +20%，最大生命 -14。',
    skillName: '陨星秘爆',
    skillDesc: '锁定场上最强敌群，坠落 3 颗延迟奥术陨星并留存灼烧火海。',
    skillCooldown: 7.5,
    skillManaCost: 30,
    ultName: '三重元素超新星',
    ultDesc: '依次引爆极寒冰环、12 连跳雷暴与炽焰新星，控场与爆发拉满！',
    ultCooldown: 16,
    ultManaCost: 68,
    startWeaponId: 'flame_staff',
    baseStatMods: {
      maxHp: -14,
      maxMp: 35,
      mpRegen: 2.2,
      magicDamage: 6,
      damagePct: 10,
      rangePct: 20,
      cooldownReduction: 12,
      luck: 6
    },
    specialTrait: 'mage_arcana'
  },
  {
    id: 'ranger',
    name: '游侠 · 凯兰',
    title: '逐风猎手',
    spriteKey: 'hero_ranger',
    accentColor: '#4be892',
    description: '身手矫健的丛林猎魔游侠，依靠高速走位与漫天追踪箭雨风筝强敌。',
    passiveName: '疾风箭意',
    passiveDesc: '移速 +28，攻速 +18%，远程伤害 +5，暴击率 +9%，拾取范围 +30。',
    skillName: '疾风幻步',
    skillDesc: '向移动方向无敌翻滚突进，并在沿途布设 3 枚爆裂猎魔雷箭。',
    skillCooldown: 6.2,
    skillManaCost: 24,
    ultName: '星陨追踪箭雨',
    ultDesc: '2.8 秒内连续倾泻 26 支自动锁敌的翡翠贯穿魔箭，扫荡全场！',
    ultCooldown: 16,
    ultManaCost: 60,
    startWeaponId: 'hunter_bow',
    baseStatMods: {
      maxHp: -6,
      maxMp: 10,
      mpRegen: 0.8,
      moveSpeed: 28,
      attackSpeedPct: 18,
      rangedDamage: 5,
      critChance: 9,
      pickupRange: 30
    },
    specialTrait: 'ranger_haste'
  },
  {
    id: 'assassin',
    name: '暗影刺客 · 尼克斯',
    title: '猩红夜刃',
    spriteKey: 'hero_assassin',
    accentColor: '#ff527d',
    description: '高风险高回报的鬼面影忍，脆皮但拥有极致暴击、闪避与血月收割。',
    passiveName: '暗影收割',
    passiveDesc: '暴击率 +15%，暴伤 +42%，闪避 +14%，吸血 +8%，暴击回蓝，生命 -18。',
    skillName: '影舞千刃',
    skillDesc: '1.2 秒暗影无敌疾走，移速飙升并向四周狂甩 16 把穿透剧毒影刃。',
    skillCooldown: 7.2,
    skillManaCost: 26,
    ultName: '绯红血月领域',
    ultDesc: '展开血月结界 5 秒：期间暴击率 +38%、攻速 +50%、吸血翻倍并脉冲斩击！',
    ultCooldown: 17,
    ultManaCost: 62,
    startWeaponId: 'thunder_katana',
    baseStatMods: {
      maxHp: -18,
      maxMp: 10,
      mpRegen: 1.2,
      moveSpeed: 22,
      critChance: 15,
      critDamage: 42,
      dodge: 14,
      lifesteal: 8,
      attackSpeedPct: 10
    },
    specialTrait: 'assassin_crit'
  }
];

export function getHeroById(id: string): HeroDef {
  return HEROES.find((h) => h.id === id) ?? HEROES[0];
}
