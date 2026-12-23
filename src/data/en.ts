export interface HeroEnText {
  name: string;
  title: string;
  description: string;
  passiveName: string;
  passiveDesc: string;
  skillName: string;
  skillDesc: string;
  ultName: string;
  ultDesc: string;
}

export interface MapEnText {
  name: string;
  difficultyLabel: string;
  description: string;
  hazardName: string;
  hazardDesc: string;
}

export interface DifficultyEnText {
  name: string;
  badge: string;
  desc: string;
}

export interface WeaponEnText {
  name: string;
  description: string;
  tags: string[];
}

export interface RelicEnText {
  name: string;
  description: string;
  specialDesc?: string;
}

export interface SynergyEnText {
  name: string;
  bonusLabels: string[];
}

export interface TalentEnText {
  name: string;
  desc: string;
}

export interface UpgradeEnText {
  label: string;
  desc: string;
  unit?: string;
}

export interface EnemyEnText {
  name: string;
  title?: string;
}

export const TIER_EN_NAMES: Record<1 | 2 | 3 | 4, string> = {
  1: 'Common',
  2: 'Rare',
  3: 'Epic',
  4: 'Legendary'
};

export const STAT_EN_LABELS: Record<string, { name: string; suffix: string }> = {
  maxHp: { name: 'Max HP', suffix: '' },
  hpRegen: { name: 'HP Regen', suffix: '/s' },
  maxMp: { name: 'Max MP', suffix: '' },
  mpRegen: { name: 'MP Regen', suffix: '/s' },
  armor: { name: 'Armor', suffix: '' },
  damagePct: { name: 'Damage', suffix: '%' },
  meleeDamage: { name: 'Melee DMG', suffix: '' },
  rangedDamage: { name: 'Ranged DMG', suffix: '' },
  magicDamage: { name: 'Magic DMG', suffix: '' },
  attackSpeedPct: { name: 'Attack Speed', suffix: '%' },
  critChance: { name: 'Crit Chance', suffix: '%' },
  critDamage: { name: 'Crit DMG', suffix: '%' },
  moveSpeed: { name: 'Move Speed', suffix: '' },
  lifesteal: { name: 'Lifesteal', suffix: '%' },
  rangePct: { name: 'Range', suffix: '%' },
  pickupRange: { name: 'Pickup Range', suffix: '' },
  dodge: { name: 'Dodge', suffix: '%' },
  cooldownReduction: { name: 'Cooldown Red.', suffix: '%' },
  luck: { name: 'Luck', suffix: '' }
};

export const HEROES_EN: Record<string, HeroEnText> = {
  paladin: {
    name: 'Paladin · Aldric',
    title: 'Bastion of Dawn',
    description: 'A templared knight in golden winged plate who excels at melee parries and holy blade aura.',
    passiveName: 'Sacred Thorns',
    passiveDesc: 'HP +24, Armor +5, Melee +4; taking damage unleashes a radiant shockwave that knocks back foes.',
    skillName: 'Holy Judgment',
    skillDesc: 'Unleash a golden blast that stuns nearby enemies for 1.1s and restores 10% Max HP.',
    ultName: 'Swords of Heaven',
    ultDesc: 'Summon 6 orbiting holy greatswords for 4.8s, slashing close foes and reducing damage taken by 30%!'
  },
  archmage: {
    name: 'Archmage · Vera',
    title: 'Ember Weaver',
    description: 'A high-mana elemental witch who decimates swarms with meteors and triple supernovas.',
    passiveName: 'Arcane Surge',
    passiveDesc: 'MP +35, MP Regen +2.2/s, Magic +6, Range +20%, Max HP -14.',
    skillName: 'Meteor Burst',
    skillDesc: 'Target the toughest enemy packs with 3 delayed arcane meteors that leave burning ground.',
    ultName: 'Triple Supernova',
    ultDesc: 'Trigger a frost nova, a 12-bounce chain lightning storm, and a blazing fire nova!'
  },
  ranger: {
    name: 'Ranger · Kaelan',
    title: 'Gale Hunter',
    description: 'An agile woodland demon-hunter who kites elites with high speed and homing arrow volleys.',
    passiveName: 'Wind Arrow',
    passiveDesc: 'Speed +28, Atk Spd +18%, Ranged +5, Crit +9%, Pickup Range +30.',
    skillName: 'Gale Step',
    skillDesc: 'Dash invincibly in your move direction, dropping 3 explosive trap arrows along the path.',
    ultName: 'Starfall Volley',
    ultDesc: 'Fire 26 piercing homing emerald arrows over 2.8s to sweep the entire arena!'
  },
  assassin: {
    name: 'Assassin · Nyx',
    title: 'Crimson Nightblade',
    description: 'A high-risk shinobi with deadly crits, dodge, lifesteal, and Blood Moon harvests.',
    passiveName: 'Shadow Harvest',
    passiveDesc: 'Crit +15%, Crit DMG +42%, Dodge +14%, Lifesteal +8%, Crits restore MP, Max HP -18.',
    skillName: 'Thousand Blades',
    skillDesc: '1.2s invincible shadow sprint with boosted speed, hurling 16 piercing venom blades around you.',
    ultName: 'Blood Moon Domain',
    ultDesc: 'Unleash a 5s crimson field: +38% Crit, +50% Atk Spd, 2x Lifesteal & pulsing slashes!'
  }
};

export const MAPS_EN: Record<string, MapEnText> = {
  whispering_woods: {
    name: 'Whispering Woods',
    difficultyLabel: 'Difficulty ★☆☆☆ · Starter',
    description: 'Corrupted ancient forest veiled in glowing moss. Use runestones as cover and detonate spore pods!',
    hazardName: 'Interact: Spore Pods & Poison Clouds',
    hazardDesc: 'Hit purple spore pods for massive poison blasts; avoid spreading green toxic rings.'
  },
  molten_catacombs: {
    name: 'Molten Catacombs',
    difficultyLabel: 'Difficulty ★★☆☆ · Trial',
    description: 'Obsidian underground forge flowing with magma. Shatter powder kegs for blazing chain blasts!',
    hazardName: 'Interact: Powder Kegs & Lava Vents',
    hazardDesc: 'Shoot kegs to blast demons back; dodge red warning circles before lava erupts.'
  },
  frozen_ruins: {
    name: 'Frozen Ruins',
    difficultyLabel: 'Difficulty ★★★☆ · Hard',
    description: 'Ice-sealed ancient citadel. Break frost cores to freeze hordes and ride wind runes to kite!',
    hazardName: 'Interact: Frost Cores & Blizzards',
    hazardDesc: 'Shatter ice cores for area freeze bursts; frost sigils slow and chill anything inside.'
  },
  void_sanctum: {
    name: 'Void Sanctum',
    difficultyLabel: 'Difficulty ★★★★ · Endgame',
    description: 'Forbidden astral temple suspended over the abyss. Brave bullet storms and gravity rifts!',
    hazardName: 'Interact: Void Orbs & Gravity Rifts',
    hazardDesc: 'Pop void orbs to implode enemies inward; beware pulling gravity vortices on the floor.'
  }
};

export const DIFFICULTIES_EN: Record<string, DifficultyEnText> = {
  normal: {
    name: 'Standard',
    badge: 'Balanced',
    desc: 'Tight wave pacing, enraged elites & bosses at 50% HP, 35% missing HP healed between waves.'
  },
  nightmare: {
    name: 'Nightmare',
    badge: 'Shards +45%',
    desc: 'Enemy HP +35%, DMG +25%, faster speed and denser swarms. Build synergies to survive!'
  },
  hell: {
    name: 'Hellfire',
    badge: 'Shards +90%',
    desc: 'Enemy HP +75%, DMG +45%, relentless hordes! Only tier-4 merges and sharp dodges win.'
  }
};

export const WEAPONS_EN: Record<string, WeaponEnText> = {
  broadsword: {
    name: 'Templar Broadsword',
    description: 'Wide golden cleaving arc with reliable damage and strong knockback.',
    tags: ['Melee', 'Blade', 'Cleave']
  },
  shadow_daggers: {
    name: 'Shadow Fangs',
    description: 'Rapid thrusts with +24% Crit Chance, triggering lifesteal and mana-on-crit fast.',
    tags: ['Melee', 'Blade', 'Shadow']
  },
  blood_axe: {
    name: 'Bloodrage Axe',
    description: '360° crimson whirlwind slash that clears enemies surrounding you.',
    tags: ['Melee', 'Heavy', 'Whirlwind']
  },
  dragon_lance: {
    name: 'Dragonbone Lance',
    description: 'Long frost-blue piercing thrust that skewers entire lines from safe range.',
    tags: ['Melee', 'Arcane', 'Pierce']
  },
  reaper_scythe: {
    name: 'Reaper Scythe',
    description: 'Huge crescent slash dealing +40% bonus execute damage to enemies below 35% HP!',
    tags: ['Melee', 'Shadow', 'Execute']
  },
  star_hammer: {
    name: 'Starbreaker Hammer',
    description: 'Heavy slam creating a shockwave that stuns enemies for 0.65s!',
    tags: ['Melee', 'Heavy', 'Stun']
  },
  thunder_katana: {
    name: 'Thunder Katana',
    description: 'Swift iaijutsu slash that also launches a piercing lightning sword wave!',
    tags: ['Melee', 'Blade', 'Wave']
  },
  thorn_flail: {
    name: 'Thorn Flail',
    description: 'Hurls a spiked iron ball mid-range, adding 180% of your Armor as bonus damage!',
    tags: ['Melee', 'Heavy', 'Armor Scale']
  },
  hunter_bow: {
    name: 'Soulhunter Bow',
    description: 'High-speed emerald arrows piercing 2 foes to snipe ranged threats and elites.',
    tags: ['Ranged', 'Pierce', 'High Crit']
  },
  repeater_crossbow: {
    name: 'Repeater Crossbow',
    description: 'Fires a 3-bolt fan volley (5 at Legendary) for heavy mid-range suppression.',
    tags: ['Ranged', 'Volley']
  },
  venom_knives: {
    name: 'Venom Knives',
    description: 'Rapid-fire piercing daggers inflicting 3s of stacking poison damage over time.',
    tags: ['Ranged', 'Shadow', 'Poison']
  },
  dwarven_blunderbuss: {
    name: 'Dwarven Blunderbuss',
    description: 'Blasts 6 scorching pellets with huge close-range burst and knockback!',
    tags: ['Ranged', 'Heavy', 'Shotgun']
  },
  gale_boomerang: {
    name: 'Gale Boomerang',
    description: 'Spinning blade flies out and returns to you, piercing infinitely both ways!',
    tags: ['Ranged', 'Blade', 'Return']
  },
  phantom_shuriken: {
    name: 'Phantom Shuriken',
    description: 'Ricochets between nearby enemies 3 to 6 times at blinding speed!',
    tags: ['Ranged', 'Shadow', 'Bounce']
  },
  siege_ballista: {
    name: 'Siege Ballista',
    description: 'Slow-reloading massive bolt that pierces infinitely through every foe in line!',
    tags: ['Ranged', 'Heavy', 'Inf Pierce']
  },
  flame_staff: {
    name: 'Flame Staff',
    description: 'Launches explosive fireballs that detonate in a wide blazing ring.',
    tags: ['Magic', 'Arcane', 'AoE Blast']
  },
  thunder_scepter: {
    name: 'Thunder Scepter',
    description: 'Instant high-voltage chain lightning jumping across 4 to 7 targets.',
    tags: ['Magic', 'Arcane', 'Chain']
  },
  frost_tome: {
    name: 'Frost Tome',
    description: 'Hurls ice orbs that explode and slow hit enemies by 48%. Core crowd control.',
    tags: ['Magic', 'Arcane', 'Frost Slow']
  },
  void_orb: {
    name: 'Void Blackhole',
    description: 'Slow gravity singularity that pulls enemies together and crushes them!',
    tags: ['Magic', 'Shadow', 'Gravity']
  },
  soul_wand: {
    name: 'Soul Wand',
    description: 'Fires homing violet soul bolts that restore +1.5 MP on every hit!',
    tags: ['Magic', 'Shadow', 'Homing MP']
  },
  radiant_chakram: {
    name: 'Radiant Chakram',
    description: 'Summons golden spinning chakrams orbiting your outer ring for 2.6s!',
    tags: ['Magic', 'Arcane', 'Orbit']
  },
  dragon_thurible: {
    name: 'Dragon Breath Censer',
    description: 'Breathes continuous cones of dragonfire that melt nearby monster waves!',
    tags: ['Magic', 'Heavy', 'Fire Cone']
  }
};

export const SYNERGIES_EN: Record<string, SynergyEnText> = {
  melee: {
    name: 'Berserk Melee',
    bonusLabels: [
      'HP +16 · Armor +3',
      'HP +36 · Armor +7 · Range +15%',
      'HP +68 · Armor +13 · Melee +14'
    ]
  },
  ranged: {
    name: 'Swift Ranged',
    bonusLabels: [
      'Atk Spd +12% · Crit +5%',
      'Atk Spd +25% · Crit +12% · Ranged +7',
      'Atk Spd +45% · Crit +22% · Speed +28'
    ]
  },
  magic: {
    name: 'Elemental Magic',
    bonusLabels: [
      'MP +25 · Regen +1.8/s',
      'MP +55 · Regen +4.2/s · Magic +9',
      'MP +95 · Regen +8/s · CDR +18%'
    ]
  },
  blade: {
    name: 'Blood Blade',
    bonusLabels: [
      'Lifesteal +5% · Crit DMG +20%',
      'Lifesteal +12% · Crit DMG +48% · Crit +8%'
    ]
  },
  arcane: {
    name: 'Arcane Resonance',
    bonusLabels: [
      'DMG +10% · CDR +8%',
      'DMG +22% · CDR +16% · Range +18%'
    ]
  },
  shadow: {
    name: 'Shadow Guile',
    bonusLabels: [
      'Dodge +8% · Crit +7%',
      'Dodge +18% · Crit DMG +45% · Speed +24'
    ]
  },
  heavy: {
    name: 'Heavy Vanguard',
    bonusLabels: [
      'DMG +12% · Armor +4',
      'DMG +28% · HP +45 · Range +20%'
    ]
  }
};

export const RELICS_EN: Record<string, RelicEnText> = {
  iron_buckler: {
    name: 'Iron Buckler',
    description: 'Reliable iron shield that steadily boosts your survival baseline.'
  },
  whetstone: {
    name: 'Shadow Whetstone',
    description: 'Enchanted honing stone boosting both melee power and crit rate.'
  },
  feather_boots: {
    name: 'Gale Boots',
    description: 'Light and swift, making enemy telegraphs effortless to sidestep.'
  },
  sapphire_drop: {
    name: 'Sapphire Mana Drop',
    description: 'Luminous azure gem raising max mana and passive regeneration.'
  },
  arcane_crystal: {
    name: 'Arcane Crystal',
    description: 'Infused with elemental energy to amplify spell damage and range.'
  },
  eagle_lens: {
    name: 'Eagle Scope',
    description: 'Sharpens ranged precision, damage, and target acquisition distance.'
  },
  lucky_clover: {
    name: 'Abyssal Clover',
    description: 'Raises Luck for higher-tier shop rolls and wider loot pickup.'
  },
  blood_chalice: {
    name: 'Crimson Chalice',
    description: 'Increases lifesteal chance on hit at a slight armor cost.'
  },
  storm_gloves: {
    name: 'Tempest Gloves',
    description: 'Speeds up swings, shots, and spell casts across all weapons.'
  },
  berserker_pact: {
    name: 'Berserker Pact (Cursed)',
    description: 'Trade defense and health for overwhelming raw damage output!'
  },
  archmage_codex: {
    name: 'Archmage Codex',
    description: 'Ancient grimoire of endless mana flow.',
    specialDesc: 'Casting a Skill or Ultimate refunds 18% MP and unleashes an arcane shockwave!'
  },
  spiked_plate: {
    name: 'Spiked Plate',
    description: 'Heavy barbed armor trading slight speed for ruthless retaliation.',
    specialDesc: 'Reflects 260% of Armor as AoE damage when hit.'
  },
  greed_ring: {
    name: 'Ring of Greed',
    description: 'Cursed golden band that snowballs your wave economy.',
    specialDesc: 'Grants +15% interest on held gold each wave (up to +40).'
  },
  frost_heart: {
    name: 'Permafrost Heart',
    description: 'Glacial core providing vitality, cooldown reduction, and chill defense.',
    specialDesc: 'Triggers a frost nova when hit, slowing nearby foes for 2.5s.'
  },
  assassin_cloak: {
    name: 'Nightshade Cloak',
    description: 'Pushes critical strikes and evasion to lethal heights.'
  },
  glass_cannon_eye: {
    name: 'Abyssal Eye (Cursed)',
    description: 'Forbidden destructive gaze: huge damage boost, lower Max HP!'
  },
  volatile_core: {
    name: 'Volatile Core',
    description: 'Turns every kill into a potential chain-detonation slaughter.',
    specialDesc: '38% chance on kill to trigger a corpse explosion dealing AoE fire damage.'
  },
  storm_pendant: {
    name: 'Storm Pendant',
    description: 'Critical hits call down chaining arcs of thunder.',
    specialDesc: '38% chance on crit to fire a 3-bounce arc lightning bolt.'
  },
  giant_slayer: {
    name: 'Godslayer Mark',
    description: 'Ancient hunter badge forged to fell elites and bosses.',
    specialDesc: 'Deals +45% bonus total damage against Elites and Bosses.'
  },
  reaper_scythe_charm: {
    name: 'Reaper Charm',
    description: 'Weakened enemies have nowhere left to run.',
    specialDesc: 'Instantly executes non-Boss enemies below 20% HP!'
  },
  abyss_crown: {
    name: 'Crown of the Abyss',
    description: 'Emblem of the abyssal sovereign granting overwhelming all-around stats.'
  },
  phoenix_feather: {
    name: 'Phoenix Feather',
    description: 'Ember of rebirth combining massive regen, lifesteal, CDR, and speed.'
  }
};

export const TALENTS_EN: Record<string, TalentEnText> = {
  t_vitality: { name: 'Abyssal Vitality', desc: 'Permanently increases starting Max HP by +12 per rank.' },
  t_mana: { name: 'Arcane Well', desc: 'Permanently increases Max MP by +15 per rank.' },
  t_mpregen: { name: 'Starlight Focus', desc: 'Permanently increases MP Regen by +1.2/s per rank.' },
  t_might: { name: 'Will to Slay', desc: 'Permanently increases total Damage by +6% per rank.' },
  t_haste: { name: 'Swift Instinct', desc: 'Permanently increases Attack Speed by +6% per rank.' },
  t_armor: { name: 'Obsidian Skin', desc: 'Permanently increases Armor by +2 per rank.' },
  t_crit: { name: 'Lethal Insight', desc: 'Permanently increases Crit Chance by +3% per rank.' },
  t_wealth: { name: 'Guild Heritage', desc: 'Start every run with +12 extra Gold per rank.' }
};

export const UPGRADES_EN: Record<string, UpgradeEnText> = {
  maxHp: { label: 'Titan Physique', desc: 'Increase Max HP and heal by the same amount' },
  maxMp: { label: 'Mana Spring', desc: 'Boost Max MP to support frequent skill & ult casts' },
  mpRegen: { label: 'Arcane Flow', desc: 'Increase passive MP regeneration per second', unit: '/s' },
  damagePct: { label: 'Destructive Might', desc: 'Increase total damage of all weapons and skills' },
  attackSpeedPct: { label: 'Frenzy Tempo', desc: 'Accelerate attack and cast speed of all weapons' },
  critChance: { label: 'Lethal Instinct', desc: 'Increase critical hit and mana-on-crit chance' },
  critDamage: { label: 'Execution Mult', desc: 'Increase critical strike damage multiplier' },
  armor: { label: 'Iron Bastion', desc: 'Increase Armor for percentage damage reduction' },
  hpRegen: { label: 'Vital Revival', desc: 'Automatically regenerate HP every second', unit: '/s' },
  lifesteal: { label: 'Bloodlust', desc: 'Chance to steal HP when hitting enemies' },
  moveSpeed: { label: 'Gale Stride', desc: 'Boost movement speed to outmaneuver telegraphs' },
  rangePct: { label: 'Wide Reach', desc: 'Expand weapon range, cleave arcs, and AoE blast radius' },
  meleeDamage: { label: 'Melee Mastery', desc: 'Directly add flat damage to all melee weapons' },
  rangedDamage: { label: 'Marksman Mastery', desc: 'Directly add flat damage to all ranged weapons' },
  magicDamage: { label: 'Sorcery Mastery', desc: 'Directly add flat damage to all magic weapons' },
  dodge: { label: 'Phantom Dodge', desc: 'Increase chance to completely evade attacks (max 60%)' },
  cooldownReduction: { label: 'Energy Surge', desc: 'Shorten [Space] Skill and [Q] Ultimate cooldowns' },
  luck: { label: 'Fate Favor', desc: 'Improve high-tier shop/upgrade odds and pickup range' }
};

export const ENEMIES_EN: Record<string, EnemyEnText> = {
  treasure_goblin: { name: 'Golden Treasure Goblin', title: 'Limited Event · Drops tons of Gold & MP!' },
  slime: { name: 'Corrupted Slime' },
  goblin: { name: 'Goblin Cleaver' },
  shadow_archer: { name: 'Shadow Archer' },
  treant_brute: { name: 'Ancient Treant Guard' },
  elite_treant: { name: 'Elder Blight Treant', title: 'Forest Elite · Thorn Warden' },
  boss_forest_lord: { name: 'Blighted Stag Lord', title: 'Final Boss · Forest Calamity' },
  imp: { name: 'Magma Imp' },
  bomber_fiend: { name: 'Powder Keg Fiend' },
  flame_acolyte: { name: 'Inferno Acolyte' },
  obsidian_golem: { name: 'Obsidian Forge Golem' },
  elite_warlord: { name: 'Inferno Warlord', title: 'Molten Elite · Soulburner' },
  boss_balrog: { name: 'Balrog Overlord · Kazlo', title: 'Final Boss · Inferno Tyrant' },
  frost_skeleton: { name: 'Frostbone Swordsman' },
  ice_wraith: { name: 'Glacial Wraith' },
  frost_lancer: { name: 'Ice Halberdier' },
  frost_giant: { name: 'Jotun Frost Giant' },
  elite_death_knight: { name: 'Frost Death Knight', title: 'Glacial Elite · Riftblade' },
  boss_lich_king: { name: 'Eternal Lich King', title: 'Final Boss · Cold Sovereign' },
  void_stalker: { name: 'Void Stalker' },
  void_eye: { name: 'Rift Beholder' },
  astral_inquisitor: { name: 'Astral Zealot' },
  void_colossus: { name: 'Darkstar Colossus' },
  elite_void_archon: { name: 'Void Archon', title: 'Astral Elite · Rift Ripper' },
  boss_void_emperor: { name: 'Void Emperor', title: 'Final Boss · World Devourer' }
};
