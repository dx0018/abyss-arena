import { MapDef } from '../types';

export const MAPS: MapDef[] = [
  {
    id: 'whispering_woods',
    name: '幽暗森林',
    subtitle: 'Whispering Woods',
    difficulty: 1,
    difficultyLabel: '难度 ★☆☆☆ · 推荐入门',
    totalWaves: 10,
    description: '古树盘根、萤光沼泽密布的辽阔古林。善用巨树与符文拱门卡位，引爆剧毒孢囊毒杀怪群！',
    hazardName: '生态交互：剧毒爆裂孢囊 & 腐化毒沼',
    hazardDesc: '攻击紫色孢囊可引爆大范围剧毒新星；注意躲避地面周期滋生的绿色腐化毒圈。',
    hazardType: 'spores',
    palette: {
      bgHex: 0x09140e,
      tileA: '#173022',
      tileB: '#0f2117',
      tileAccent: '#254d36',
      wallColor: '#060e0a',
      fogColor: 'rgba(14, 42, 26, 0.42)',
      particleColor: 0x8cff7a,
      accentHex: '#59e88c',
      glowHex: 0x3bd974
    },
    arenaWidth: 2800,
    arenaHeight: 2000,
    enemyPool: ['slime', 'goblin', 'shadow_archer', 'treant_brute'],
    eliteId: 'elite_treant',
    bossId: 'boss_forest_lord'
  },
  {
    id: 'molten_catacombs',
    name: '熔岩地窟',
    subtitle: 'Molten Catacombs',
    difficulty: 2,
    difficultyLabel: '难度 ★★☆☆ · 炼狱试炼',
    totalWaves: 10,
    description: '岩浆裂谷纵横的黑曜石地下巨炉。依托黑曜锻炉桥墩掩体，引爆炼狱火药桶掀起连环火海！',
    hazardName: '生态交互：炼狱爆裂桶 & 熔岩喷口',
    hazardDesc: '攻击场上火药桶可轰飞大片恶魔并点燃火海；红圈预警后会喷发高伤熔岩柱。',
    hazardType: 'lava',
    palette: {
      bgHex: 0x160908,
      tileA: '#2e1614',
      tileB: '#200f0e',
      tileAccent: '#52251a',
      wallColor: '#0f0505',
      fogColor: 'rgba(85, 20, 12, 0.44)',
      particleColor: 0xff823a,
      accentHex: '#ff703d',
      glowHex: 0xff5226
    },
    arenaWidth: 2800,
    arenaHeight: 2000,
    enemyPool: ['imp', 'bomber_fiend', 'flame_acolyte', 'obsidian_golem'],
    eliteId: 'elite_warlord',
    bossId: 'boss_balrog'
  },
  {
    id: 'frozen_ruins',
    name: '冰霜遗迹',
    subtitle: 'Frozen Ruins',
    difficulty: 3,
    difficultyLabel: '难度 ★★★☆ · 极寒绝境',
    totalWaves: 10,
    description: '暴风雪掩埋的宏伟白玉王城。在裂纹冰湖与积雪回廊间灵活游走，击碎极寒晶核冰封全场！',
    hazardName: '生态交互：极寒冰爆晶核 & 暴风阵',
    hazardDesc: '打爆冰晶核可释放大范围冰封减速冲击；踏入遗迹寒霜法阵会被冻伤减速。',
    hazardType: 'frost',
    palette: {
      bgHex: 0x08121f,
      tileA: '#172e47',
      tileB: '#0f2033',
      tileAccent: '#284f78',
      wallColor: '#050b13',
      fogColor: 'rgba(18, 52, 88, 0.42)',
      particleColor: 0xa6ecff,
      accentHex: '#63dcff',
      glowHex: 0x3ec8ff
    },
    arenaWidth: 2800,
    arenaHeight: 2000,
    enemyPool: ['frost_skeleton', 'ice_wraith', 'frost_lancer', 'frost_giant'],
    eliteId: 'elite_death_knight',
    bossId: 'boss_lich_king'
  },
  {
    id: 'void_sanctum',
    name: '虚空圣堂',
    subtitle: 'Void Sanctum',
    difficulty: 4,
    difficultyLabel: '难度 ★★★★ · 终焉神域',
    totalWaves: 10,
    description: '悬浮于深渊星海之上的禁忌圣殿，金色星轨环绕四周，星界审判官与虚空神皇将带来终极考验！',
    hazardName: '生态交互：虚空坍缩球 & 引力裂隙',
    hazardDesc: '击破紫金坍缩球可聚拢敌群并轰击；小心场地生成的虚空引力漩涡拉扯！',
    hazardType: 'void',
    palette: {
      bgHex: 0x0e081c,
      tileA: '#23163d',
      tileB: '#160d29',
      tileAccent: '#3e256b',
      wallColor: '#080412',
      fogColor: 'rgba(58, 22, 108, 0.44)',
      particleColor: 0xd98bff,
      accentHex: '#c77dff',
      glowHex: 0xa855f7
    },
    arenaWidth: 2800,
    arenaHeight: 2000,
    enemyPool: ['void_stalker', 'void_eye', 'astral_inquisitor', 'void_colossus'],
    eliteId: 'elite_void_archon',
    bossId: 'boss_void_emperor'
  }
];

export function getMapById(id: string): MapDef {
  return MAPS.find((m) => m.id === id) ?? MAPS[0];
}
