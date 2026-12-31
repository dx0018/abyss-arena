import { DifficultyId, QuestDef } from '../types';

const DIFF_LABELS: Record<DifficultyId, string> = {
  normal: '标准试炼',
  nightmare: '噩梦深渊',
  hell: '地狱狂潮',
  unarmed: '空手试炼'
};

function makeWaveMilestones(): QuestDef[] {
  const list: QuestDef[] = [];
  const tiers: Array<{ wave: number; rewards: Record<'normal' | 'nightmare' | 'hell', number>; icon: string }> = [
    { wave: 5, rewards: { normal: 20, nightmare: 34, hell: 55 }, icon: '🛡️' },
    { wave: 10, rewards: { normal: 45, nightmare: 80, hell: 130 }, icon: '⚔️' },
    { wave: 15, rewards: { normal: 70, nightmare: 115, hell: 185 }, icon: '🔥' },
    { wave: 20, rewards: { normal: 125, nightmare: 210, hell: 320 }, icon: '👑' }
  ];

  for (const t of tiers) {
    for (const diff of ['normal', 'nightmare', 'hell'] as const) {
      list.push({
        id: `ms_w${t.wave}_${diff}`,
        category: 'milestone',
        icon: t.icon,
        name: `${DIFF_LABELS[diff]} · 存活第 ${t.wave} 波`,
        desc: `在「${DIFF_LABELS[diff]}」或更高难度中抵达并完成第 ${t.wave} 波试炼`,
        rewardShards: t.rewards[diff],
        target: t.wave,
        difficultyId: diff,
        metric: 'wave_reached'
      });
    }
  }
  list.push(
    {
      id: 'ms_w5_unarmed',
      category: 'milestone',
      icon: '🧘',
      name: '空手试炼 · 存活第 5 波',
      desc: '在「🚫 空手试炼」难度中完成第 5 波试炼',
      rewardShards: 42,
      target: 5,
      difficultyId: 'unarmed',
      metric: 'wave_reached'
    },
    {
      id: 'ms_w10_unarmed',
      category: 'milestone',
      icon: '🏆',
      name: '空手试炼 · 征服第 10 波',
      desc: '在「🚫 空手试炼」难度通关第 10 波（同步解锁无手行者与专属秘宝！）',
      rewardShards: 95,
      target: 10,
      difficultyId: 'unarmed',
      metric: 'wave_reached'
    }
  );
  return list;
}

export const MILESTONE_QUESTS: QuestDef[] = makeWaveMilestones();

export const ACHIEVEMENT_QUESTS: QuestDef[] = [
  // === 公开高难成就与英雄解锁试炼 ===
  {
    id: 'ach_unarmed_clear',
    category: 'achievement',
    icon: '🧘',
    name: '赤手空拳',
    desc: '在「🚫 空手试炼」难度或使用 0 武器英雄通关第 10 波（同步解锁神兵【虚空回响法轮】与遗物【无相气劲指环】）',
    rewardShards: 100,
    target: 1,
    unlocksHeroId: 'handless',
    metric: 'unarmed_clear'
  },
  {
    id: 'ach_slime_titan',
    category: 'achievement',
    icon: '🟢',
    name: '软泥大吞噬',
    desc: '单局将最大生命上限堆叠至 ≥ 190，并成功通关第 10 波',
    rewardShards: 85,
    target: 1,
    unlocksHeroId: 'slime_king',
    metric: 'slime_titan_clear'
  },
  {
    id: 'ach_golem_expedition',
    category: 'achievement',
    icon: '💠',
    name: '远征征服者',
    desc: '在任意地图成功通关「远征 20 波」赛制（同步解锁神兵【星穹审判刃】、遗物【远征者星盘】与永久共鸣！）',
    rewardShards: 110,
    target: 1,
    unlocksHeroId: 'golem_alchemist',
    metric: 'golem_expedition'
  },
  {
    id: 'ach_perfect_pickup',
    category: 'achievement',
    icon: '🧲',
    name: '完美清道夫',
    desc: '累计达成 3 次波次拾取回收率 ≥ 95%（颗粒归仓！）',
    rewardShards: 45,
    target: 3,
    metric: 'perfect_pickup'
  },
  {
    id: 'ach_first_t4',
    category: 'achievement',
    icon: '✨',
    name: '神兵锻造师',
    desc: '累计在商店中成功合成出 2 把 T4 传说级武器',
    rewardShards: 55,
    target: 2,
    metric: 'tier4_merge'
  },
  {
    id: 'ach_combo_60',
    category: 'achievement',
    icon: '🔥',
    name: '百斩无双',
    desc: '单局达成 100 连杀（100 COMBO）',
    rewardShards: 50,
    target: 100,
    metric: 'max_combo'
  },
  {
    id: 'ach_combo_120',
    category: 'achievement',
    icon: '💥',
    name: '深渊杀神',
    desc: '单局达成 200 连杀（200 COMBO）',
    rewardShards: 95,
    target: 200,
    metric: 'max_combo'
  },
  {
    id: 'ach_barrels_20',
    category: 'achievement',
    icon: '💣',
    name: '爆破艺术大师',
    desc: '累计引爆 45 次地图元素爆裂桶 / 孢囊 / 晶核',
    rewardShards: 55,
    target: 45,
    metric: 'barrels_exploded'
  },
  {
    id: 'ach_seals_5',
    category: 'achievement',
    icon: '🗿',
    name: '封印破除者',
    desc: '累计守住 10 次地图随机「封印魔碑」精英挑战',
    rewardShards: 75,
    target: 10,
    metric: 'seals_run'
  },
  {
    id: 'ach_endless_25',
    category: 'achievement',
    icon: '♾️',
    name: '无尽深渊行者',
    desc: '在无尽模式中存活突破至第 25 波',
    rewardShards: 140,
    target: 25,
    metric: 'endless_wave'
  },

  // === 隐藏探索成就（含 3 位神秘隐藏英雄解锁！）===
  {
    id: 'ach_secret_pacifist',
    category: 'achievement',
    icon: '🕊️',
    name: '不杀圣咏',
    desc: '单局存活至少 5 波，全场怪物击杀率低于 35%（经历 ≥ 80 只刷怪），且 0 次复活',
    rewardShards: 110,
    target: 1,
    hidden: true,
    hint: '有人说，在深渊里克制杀戮的欲望，坚持渡过前半程试炼且不借复活续命，便能听见和平圣咏……',
    hintEn: 'Restrain your slaughter through the first half of a run without reviving, and a sacred song may awaken...',
    unlocksHeroId: 'pacifist',
    metric: 'pacifist_trial'
  },
  {
    id: 'ach_secret_cyber',
    category: 'achievement',
    icon: '🤖',
    name: '机械飞升 · 协议 0',
    desc: '单局在铁匠炉累计附魔武器 ≥ 3 次、攻速加成达到 ≥ +75%，并成功通关第 10 波',
    rewardShards: 120,
    target: 1,
    hidden: true,
    hint: '反复在铁匠炉改造武装，并将攻速超频至超越血肉极限，方能唤醒沉睡的赛博零号机……',
    hintEn: 'Repeatedly modify your weapons at the Forge and overclock Attack Speed past mortal limits to awaken Unit-0...',
    unlocksHeroId: 'cyber_ninja',
    metric: 'cyber_ascension'
  },
  {
    id: 'ach_secret_reaper',
    category: 'achievement',
    icon: '☠️',
    name: '死神的交易',
    desc: '单局内签下至少 2 份「深渊魔契」，并带着诅咒成功通关第 10 波',
    rewardShards: 115,
    target: 1,
    hidden: true,
    hint: '唯有敢于在深渊黑市中屡次出卖灵魂与恶魔立契、却仍能走到终局之人，配执死神之镰……',
    hintEn: 'Only a soul bold enough to sign multiple cursed Abyssal Pacts and still conquer the run may claim the Scythe...',
    unlocksHeroId: 'reaper',
    metric: 'reaper_pact_clear'
  },
  {
    id: 'ach_secret_untouched',
    category: 'achievement',
    icon: '👻',
    name: '无伤幽影',
    desc: '在第 3 波及之后的任意非首领波次中，全程未受到任何伤害完成清波',
    rewardShards: 85,
    target: 1,
    hidden: true,
    hint: '当怪潮渐盛之时，若能如幽灵般毫发无伤地渡过一整波倒计时……',
    hintEn: 'Once the horde intensifies, glide through an entire survival wave without taking a single scratch...',
    metric: 'flawless_wave'
  },
  {
    id: 'ach_secret_hoarder',
    category: 'achievement',
    icon: '🐉',
    name: '守财巨龙',
    desc: '单局内某刻同时持有 ≥ 400 枚可用金币而不挥霍',
    rewardShards: 75,
    target: 1,
    hidden: true,
    hint: '忍住商店消费的冲动，将随身金库堆叠到令贪婪恶魔都嫉妒的高度……',
    hintEn: 'Resist the urge to spend in the Shop and amass a fortune large enough to make demons envious...',
    metric: 'hoarder_run'
  },
  {
    id: 'ach_secret_bare_survival',
    category: 'achievement',
    icon: '🩸',
    name: '绝境生还',
    desc: '在生命值低于 15% 的濒死状态下，正面斩杀第 10 波或更高波次的终极首领',
    rewardShards: 95,
    target: 1,
    hidden: true,
    hint: '在屏幕泛起致命红光的绝境边缘，于最后一丝生机中弑神夺胜……',
    hintEn: 'Stand on the razor edge of crimson death and fell a Major Boss with almost no life remaining...',
    metric: 'bare_survival'
  },
  {
    id: 'ach_secret_hell_expedition',
    category: 'achievement',
    icon: '🔥',
    name: '炼狱远征至尊',
    desc: '在「地狱狂潮」难度下完整征服 20 波远征赛制',
    rewardShards: 220,
    target: 1,
    hidden: true,
    hint: '踏入最残酷的炼狱狂潮，亲手走完二十波漫长征途的尽头……',
    hintEn: 'Step into the cruelest Hellfire and survive to the very end of the 20-wave expedition...',
    metric: 'hell_expedition'
  },

  // === 24 职业第 10 波征服勋章 ===
  {
    id: 'ach_hero_paladin',
    category: 'achievement',
    icon: '🛡️',
    name: '圣殿荣耀',
    desc: '使用「圣骑士」通关第 10 波',
    rewardShards: 40,
    target: 10,
    heroId: 'paladin',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_archmage',
    category: 'achievement',
    icon: '🔮',
    name: '奥术至高',
    desc: '使用「秘法师」通关第 10 波',
    rewardShards: 40,
    target: 10,
    heroId: 'archmage',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_ranger',
    category: 'achievement',
    icon: '🏹',
    name: '逐风传奇',
    desc: '使用「游侠」通关第 10 波',
    rewardShards: 40,
    target: 10,
    heroId: 'ranger',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_assassin',
    category: 'achievement',
    icon: '🗡️',
    name: '血月魅影',
    desc: '使用「暗影刺客」通关第 10 波',
    rewardShards: 40,
    target: 10,
    heroId: 'assassin',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_necromancer',
    category: 'achievement',
    icon: '💀',
    name: '亡灵君主',
    desc: '使用「死灵法师」通关第 10 波',
    rewardShards: 45,
    target: 10,
    heroId: 'necromancer',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_berserker',
    category: 'achievement',
    icon: '🪓',
    name: '不灭狂战',
    desc: '使用「狂战士」通关第 10 波',
    rewardShards: 45,
    target: 10,
    heroId: 'berserker',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_artificer',
    category: 'achievement',
    icon: '⚙️',
    name: '魔导大师',
    desc: '使用「机械工匠」通关第 10 波',
    rewardShards: 45,
    target: 10,
    heroId: 'artificer',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_seraph',
    category: 'achievement',
    icon: '👼',
    name: '圣域炽天',
    desc: '使用「炽天使」通关第 10 波',
    rewardShards: 45,
    target: 10,
    heroId: 'seraph',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_gambler',
    category: 'achievement',
    icon: '💰',
    name: '深渊巨贾',
    desc: '使用「贪婪商主」通关第 10 波',
    rewardShards: 50,
    target: 10,
    heroId: 'gambler',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_chronomancer',
    category: 'achievement',
    icon: '⏳',
    name: '时序主宰',
    desc: '使用「时空魔导」通关第 10 波',
    rewardShards: 50,
    target: 10,
    heroId: 'chronomancer',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_bloodmancer',
    category: 'achievement',
    icon: '🩸',
    name: '猩红女皇',
    desc: '使用「猩红血魔」通关第 10 波',
    rewardShards: 55,
    target: 10,
    heroId: 'bloodmancer',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_colossus',
    category: 'achievement',
    icon: '⚔️',
    name: '三兵巨神',
    desc: '使用「巨像剑圣」通关第 10 波',
    rewardShards: 55,
    target: 10,
    heroId: 'colossus',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_juggernaut',
    category: 'achievement',
    icon: '🔥',
    name: '无兵战神',
    desc: '使用「炼狱怒牛」通关第 10 波',
    rewardShards: 65,
    target: 10,
    heroId: 'juggernaut',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_arcanist',
    category: 'achievement',
    icon: '⚡',
    name: '禁咒至尊',
    desc: '使用「禁咒贤者」通关第 10 波',
    rewardShards: 65,
    target: 10,
    heroId: 'arcanist',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_plaguedoctor',
    category: 'achievement',
    icon: '☠️',
    name: '瘟疫使徒',
    desc: '使用「瘟疫医生」通关第 10 波',
    rewardShards: 60,
    target: 10,
    heroId: 'plaguedoctor',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_gunslinger',
    category: 'achievement',
    icon: '🎯',
    name: '午时死神',
    desc: '使用「孤胆枪神」通关第 10 波',
    rewardShards: 60,
    target: 10,
    heroId: 'gunslinger',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_mirage',
    category: 'achievement',
    icon: '👥',
    name: '万象剑圣',
    desc: '使用「幻影剑圣」通关第 10 波',
    rewardShards: 60,
    target: 10,
    heroId: 'mirage',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_shaman',
    category: 'achievement',
    icon: '⚡',
    name: '万灵雷尊',
    desc: '使用「荒漠先知」通关第 10 波',
    rewardShards: 60,
    target: 10,
    heroId: 'shaman',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_handless',
    category: 'achievement',
    icon: '🧘',
    name: '无相宗师',
    desc: '使用「无手行者」通关第 10 波',
    rewardShards: 70,
    target: 10,
    heroId: 'handless',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_pacifist',
    category: 'achievement',
    icon: '🕊️',
    name: '和平传颂者',
    desc: '使用「和平之歌」通关第 10 波',
    rewardShards: 75,
    target: 10,
    heroId: 'pacifist',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_slime_king',
    category: 'achievement',
    icon: '🟢',
    name: '王族软泥霸主',
    desc: '使用「深渊史莱姆」通关第 10 波',
    rewardShards: 65,
    target: 10,
    heroId: 'slime_king',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_cyber_ninja',
    category: 'achievement',
    icon: '🤖',
    name: '零号超频传说',
    desc: '使用「赛博义体」通关第 10 波',
    rewardShards: 75,
    target: 10,
    heroId: 'cyber_ninja',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_reaper',
    category: 'achievement',
    icon: '☠️',
    name: '冥界大收割者',
    desc: '使用「死神契约」通关第 10 波',
    rewardShards: 75,
    target: 10,
    heroId: 'reaper',
    metric: 'hero_wave10'
  },
  {
    id: 'ach_hero_golem_alchemist',
    category: 'achievement',
    icon: '💠',
    name: '七星奇点主宰',
    desc: '使用「炼金魔偶」通关第 10 波',
    rewardShards: 70,
    target: 10,
    heroId: 'golem_alchemist',
    metric: 'hero_wave10'
  }
];

export const BOUNTY_POOL: QuestDef[] = [
  {
    id: 'bty_kills_180',
    category: 'bounty',
    icon: '💀',
    name: '深渊清剿悬赏',
    desc: '累计击杀 450 名深渊怪物（可跨局累计）',
    rewardShards: 20,
    target: 450,
    metric: 'kills_run'
  },
  {
    id: 'bty_kills_400',
    category: 'bounty',
    icon: '☠️',
    name: '大规模净化悬赏',
    desc: '累计击杀 900 名深渊怪物（可跨局累计）',
    rewardShards: 38,
    target: 900,
    metric: 'kills_run'
  },
  {
    id: 'bty_elites_3',
    category: 'bounty',
    icon: '⚠️',
    name: '精英猎杀悬赏',
    desc: '累计击败 7 名地图精英或首领',
    rewardShards: 30,
    target: 7,
    metric: 'elites_run'
  },
  {
    id: 'bty_shrines_3',
    category: 'bounty',
    icon: '⛩️',
    name: '祭坛朝圣悬赏',
    desc: '累计充能激活 6 座深渊祭坛',
    rewardShards: 26,
    target: 6,
    metric: 'shrines_run'
  },
  {
    id: 'bty_barrels_6',
    category: 'bounty',
    icon: '💥',
    name: '爆裂引爆悬赏',
    desc: '累计引爆 14 次地图元素爆裂桶 / 孢囊 / 晶核',
    rewardShards: 24,
    target: 14,
    metric: 'barrels_exploded'
  },
  {
    id: 'bty_goblins_2',
    category: 'bounty',
    icon: '💰',
    name: '追缉哥布林悬赏',
    desc: '累计击杀 4 只黄金宝藏哥布林',
    rewardShards: 28,
    target: 4,
    metric: 'goblins_run'
  },
  {
    id: 'bty_seals_1',
    category: 'bounty',
    icon: '🗿',
    name: '魔碑试炼悬赏',
    desc: '累计开启并完成 3 次地图「封印魔碑」挑战',
    rewardShards: 34,
    target: 3,
    metric: 'seals_run'
  }
];

export const ALL_QUESTS: QuestDef[] = [...MILESTONE_QUESTS, ...ACHIEVEMENT_QUESTS, ...BOUNTY_POOL];

export function getQuestById(id: string): QuestDef | undefined {
  return ALL_QUESTS.find((q) => q.id === id);
}
