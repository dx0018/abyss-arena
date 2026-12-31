export interface HeroEnText {
  name: string;
  title: string;
  description: string;
  pros: string[];
  cons: string[];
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

export interface EnchantEnText {
  name: string;
  descTemplate: string;
}

export interface QuestEnText {
  name: string;
  desc: string;
}

export interface PactEnText {
  title: string;
  benefitText: string;
  costText: string;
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

export const ENCHANTS_EN: Record<string, EnchantEnText> = {
  sharp: { name: 'Sharp', descTemplate: 'Weapon DMG +{v}%' },
  swift: { name: 'Swift', descTemplate: 'Weapon Atk Spd +{v}%' },
  wide: { name: 'Wide', descTemplate: 'Range & AoE +{v}%' },
  vampiric: { name: 'Vampiric', descTemplate: 'Lifesteal +{v}%' },
  lethal: { name: 'Lethal', descTemplate: 'Weapon Crit +{v}%' },
  executioner: { name: 'Executioner', descTemplate: 'Boss/Elite/Low-HP DMG +{v}%' },
  arcane: { name: 'Arcane', descTemplate: 'Restore +{v} MP on hit' }
};

export const HEROES_EN: Record<string, HeroEnText> = {
  paladin: {
    name: 'Paladin · Aldric',
    title: 'Bastion of Dawn',
    description: 'A templar knight in golden winged plate who excels at melee parries and holy blade aura.',
    pros: ['Max HP +24 · Armor +5 · Melee +4', 'Taking damage triggers radiant knockback thorns'],
    cons: ['Ranged Weapons Banned (Melee & Holy Magic only)', 'Move Speed -18 · Atk Spd -10% · Dodge -4%'],
    passiveName: 'Sacred Thorns',
    passiveDesc: 'Taking damage unleashes a radiant shockwave that knocks back foes and reflects Armor-scaled damage.',
    skillName: 'Holy Judgment',
    skillDesc: 'Unleash a golden blast that stuns nearby enemies for 1.15s and restores 10% Max HP.',
    ultName: 'Swords of Heaven',
    ultDesc: 'Summon 6 orbiting holy greatswords for 4.8s, slashing close foes and reducing damage taken by 30%!'
  },
  archmage: {
    name: 'Archmage · Vera',
    title: 'Ember Weaver',
    description: 'A high-mana elemental witch who decimates swarms with meteors and triple supernovas.',
    pros: ['Max MP +22 · MP Regen +1.0/s · Magic +7', 'Range +22% · Cooldown Reduction +10%'],
    cons: ['Melee Weapons Banned (Elemental Spellcaster)', 'Max HP -18 · Armor -3'],
    passiveName: 'Arcane Surge',
    passiveDesc: 'Born with deep mana reserves, wide spell reach, fast regeneration, and rapid cooldowns.',
    skillName: 'Meteor Burst',
    skillDesc: 'Target the toughest enemy packs with 3 delayed arcane meteors that leave burning ground.',
    ultName: 'Triple Supernova',
    ultDesc: 'Trigger a frost nova, a 12-bounce chain lightning storm, and a blazing fire nova!'
  },
  ranger: {
    name: 'Ranger · Kaelan',
    title: 'Gale Hunter',
    description: 'An agile woodland demon-hunter who kites elites with high speed and homing arrow volleys.',
    pros: ['Speed +26 · Atk Spd +18% · Ranged +6', 'Crit +10% · Pickup Range +35'],
    cons: ['Max HP -14 · Armor -2', 'Magic DMG -4 (low margin for error)'],
    passiveName: 'Wind Arrow',
    passiveDesc: 'Excels at high-speed kiting, rapid fire, and sweeping arena gold from afar.',
    skillName: 'Gale Step',
    skillDesc: 'Dash invincibly in your move direction, dropping 3 explosive trap arrows along the path.',
    ultName: 'Starfall Volley',
    ultDesc: 'Fire 26 piercing homing emerald arrows over 2.8s to sweep the entire arena!'
  },
  assassin: {
    name: 'Assassin · Nyx',
    title: 'Crimson Nightblade',
    description: 'A high-risk shinobi with zero natural HP regen, trading armor for lethal crits and lifesteal.',
    pros: ['Crit +16% · Crit DMG +45% · Dodge +15%', 'Lifesteal +8% · Crits restore extra MP'],
    cons: ['Max HP -24 · Armor -4', 'Natural HP Regen locked to 0'],
    passiveName: 'Shadow Harvest',
    passiveDesc: 'Critical strikes restore extra MP; relies entirely on Dodge and Lifesteal to stay alive.',
    skillName: 'Thousand Blades',
    skillDesc: '1.25s invincible shadow sprint with boosted speed, hurling 16 piercing venom blades around you.',
    ultName: 'Blood Moon Domain',
    ultDesc: 'Unleash a 5.0s crimson field: +38% Crit, +50% Atk Spd, 2x Lifesteal & pulsing slashes!'
  },
  necromancer: {
    name: 'Necromancer · Morgath',
    title: 'Lord of Bones',
    description: 'A grim death-weaver with weak personal weapons who floods the field with volatile wraiths.',
    pros: ['26% chance on kill to raise homing wraiths', 'Max MP +18 · Magic +6 · CDR +8%'],
    cons: ['Weapon Damage -15% · Max HP -16', 'Armor -2 (relies on minions & corpse blasts)'],
    passiveName: 'Soul Harvest',
    passiveDesc: '26% chance on kill to raise a homing volatile skeleton wraith that explodes on contact.',
    skillName: 'Corpse Detonation',
    skillDesc: 'Detonate all active minions and necrotic energy around you in massive soul blasts (+12 MP)!',
    ultName: 'Legion of the Damned',
    ultDesc: 'Summon 7 elite soulfire skeleton warriors that hunt down enemies and explode on impact!'
  },
  berserker: {
    name: 'Berserker · Grom',
    title: 'Bloodfury Titan',
    description: 'A fearless warlord with zero HP regen whose speed and damage skyrocket at low HP.',
    pros: ['Max HP +32 · Melee +10 · Lifesteal +9%', '+0.9% Atk Spd & +0.85% DMG per 1% missing HP'],
    cons: ['Melee Weapons ONLY (Ranged & Magic Banned)', 'Armor -3 · Natural HP Regen locked to 0'],
    passiveName: 'Bloodrage Surge',
    passiveDesc: 'Gain +0.9% Attack Speed and +0.85% Damage for every 1% of missing HP!',
    skillName: 'Crimson Leap Slam',
    skillDesc: 'Vault forward and smash the ground in a bloody shockwave, knocking back foes and draining HP.',
    ultName: 'Undying Fury',
    ultDesc: 'Become unkillable (HP cannot drop below 1) for 5.0s with 2x Lifesteal and massive speed boost!'
  },
  artificer: {
    name: 'Artificer · Toby',
    title: 'Rune Gunsmith',
    description: 'A dwarven master engineer who builds turret kill-zones but suffers slow movement and 0 lifesteal.',
    pros: ['Turrets inherit 100% Ranged & DMG bonuses', 'Armor +5 · Pickup +35 · Luck +12'],
    cons: ['Melee Weapons Banned · Lifesteal locked to 0', 'Move Speed -16 · Attack Speed -12%'],
    passiveName: 'Arcane Engineering',
    passiveDesc: 'Deployed arcane turrets inherit all Ranged and Damage bonuses to fortify the battlefield.',
    skillName: 'Deploy Rune Turret',
    skillDesc: 'Place an auto-targeting rapid-fire arcane turret lasting 16s (up to 3 active at once).',
    ultName: 'Overdrive Matrix',
    ultDesc: 'Overcharge all turrets for 5.2s of rapid beam fire and instantly drop 2 heavy cannons!'
  },
  seraph: {
    name: 'Seraph · Seraphina',
    title: 'Radiant Wings',
    description: 'A celestial bastion whose overhealing crystallizes into a thick shield, at the cost of slower offense.',
    pros: ['HP Regen +2.5/s · Armor +3', 'Overhealing converts into up to 45% HP Holy Shield'],
    cons: ['Damage -12% · Crit Chance -6%', 'Move Speed -10 (defense-focused scaling)'],
    passiveName: 'Aegis of Light',
    passiveDesc: 'High continuous HP regeneration; overhealing crystallizes into an absorbing Holy Shield.',
    skillName: 'Sanctuary Halo',
    skillDesc: 'Deploy a 4.2s sacred zone at your feet that continuously restores HP/Shield and burns demons!',
    ultName: 'Heavenly Judgment',
    ultDesc: 'Instantly fill your Holy Shield and call down 12 homing pillars of divine light across the arena!'
  },
  gambler: {
    name: 'Merchant Lord · Midas',
    title: 'Golden Law',
    description: 'A greedy abyssal tycoon who starts fragile and weak, then snowballs via huge gold drops and Luck.',
    pros: ['Gold Drops +38% · Start +30🪙 · Luck +28', 'Pickup +55 · +4% DMG per 50 Gold held (max +40%)'],
    cons: ['Base Damage -22% · Max HP -14', 'Armor -2 (weak early waves until rich)'],
    passiveName: 'Golden Law',
    passiveDesc: '+38% Gold from kills; every 50 Gold held grants +4% Damage (up to +40%)!',
    skillName: 'Coin Barrage',
    skillDesc: 'Hurl 14 piercing golden coins around you and magnetically pull every coin & XP gem on the map!',
    ultName: 'Midas Touch',
    ultDesc: 'For 4.5s gain +45% Atk Spd & +25% Speed; every kill drops DOUBLE Gold and healing orbs!'
  },
  chronomancer: {
    name: 'Chronomancer · Chronos',
    title: 'Weaver of Time',
    description: 'An astral time-mage with fragile health who freezes enemy bullets, slows hordes, and resets weapons.',
    pros: ['CDR +18% · Max MP +24 · MP Regen +1.2/s', 'Casting skills resets all weapon CDs & restores 8% MP'],
    cons: ['Max HP -20 · Damage -14%', 'Armor -3 (glass control specialist)'],
    passiveName: 'Temporal Shift',
    passiveDesc: 'Casting your Skill or Ult immediately resets all weapon cooldowns and restores 8% Max MP!',
    skillName: 'Time Stasis',
    skillDesc: 'Release a wide cyan stasis wave that damages foes and slows them by 75% (Boss 45%) for 3.2s!',
    ultName: 'Eternal Time Rift',
    ultDesc: 'Erase all enemy projectiles and slow every foe across the arena for 4.2s while gaining +65% Atk Spd!'
  },
  bloodmancer: {
    name: 'Bloodmancer · Carmilla',
    title: 'Scarlet Countess',
    description: 'A crimson countess who pays health to fuel low-mana blood magic and lethal lifesteal counter-blades.',
    pros: ['Lifesteal +16% · Max HP +28 · Damage +20%', 'Low-MP skills · Lifesteal fires piercing Blood Blades'],
    cons: ['Skills/Ult sacrifice 8% / 14% Current HP', 'Armor -4 · Natural HP Regen locked to 0'],
    passiveName: 'Crimson Pact',
    passiveDesc: 'Low-mana blood casting; every Lifesteal proc launches a piercing Blood Blade at the nearest foe!',
    skillName: 'Boiling Blood',
    skillDesc: 'Sacrifice 8% HP to erupt a crimson tide that inflicts bleed and heals +3 HP per enemy hit!',
    ultName: 'Scarlet Feast',
    ultDesc: 'Sacrifice 14% HP for a 4.5s blood-siphon aura draining life from all nearby foes every second!'
  },
  colossus: {
    name: 'Colossus · Titan',
    title: 'Three-Blade Juggernaut',
    description: 'A towering juggernaut restricted to 3 melee weapon slots, pouring monstrous damage & reach into each strike.',
    pros: ['Damage +75% · Atk Spd +35% · Range +30%', 'Max HP +35 · Armor +6 (colossal weapon scaling)'],
    cons: ['Melee Weapons ONLY · Capped at 3 Weapon Slots', 'Move Speed -18 · Dodge locked to 0'],
    passiveName: 'Titan Armaments',
    passiveDesc: 'Limited to 3 melee weapon slots, empowering every single weapon with gigantic damage, speed, and reach!',
    skillName: 'Titan Quake',
    skillDesc: 'Stomp the earth to unleash 3 expanding golden seismic shockwaves that crush and stun foes!',
    ultName: 'Colossal Avatar',
    ultDesc: '4.8s Unstoppable Avatar: slow-immune, 50% damage reduction, and every attack fires golden shockwaves!'
  },
  juggernaut: {
    name: 'Infernal Bull · Baal',
    title: 'Weaponless Juggernaut',
    description: 'Brotato Bull-inspired juggernaut who CANNOT equip weapons — exploding in molten shockwaves on hit and dodge!',
    pros: ['Max HP +55 · Armor +8 · HP Regen +3.5/s · Speed +16', 'Taking damage or Dodging unleashes huge molten blasts!'],
    cons: ['🚫 CANNOT Equip Weapons (0 slots · Relics-only Shop)', 'Cannot trigger weapon synergies or enchants'],
    passiveName: 'Explosive Hide',
    passiveDesc: 'Every hit taken or Dodge Roll triggers a massive HP- & Armor-scaled infernal explosion around you!',
    skillName: 'Bull Charge',
    skillDesc: 'Invincibly charge forward knocking foes aside and detonating a giant magma quake (4.2s CD)!',
    ultName: 'Molten Furnace',
    ultDesc: '4.5s Living Volcano: 2x Armor, +30% Speed, erupting chained molten shockwaves every second!'
  },
  arcanist: {
    name: 'Arcanist · Solen',
    title: 'Weaponless Spell-Lord',
    description: 'A pure spellcasting sage banned from weapons — commanding 65% CDR, auto-lightning, and rapid skill barrages.',
    pros: ['CDR +35% (65% cap) · Max MP +45 · MP Regen +3.2/s', 'Auto-calls chain lightning every 1.3s + ultra-fast skill CDs!'],
    cons: ['🚫 CANNOT Equip Weapons (0 slots · Relics-only Shop)', 'Max HP -22 · Armor -4 (pure glass-cannon caster)'],
    passiveName: 'Forbidden Arts',
    passiveDesc: 'Automatically strikes foes with chain lightning every 1.3s; every cast triggers an arcane nova!',
    skillName: 'Arcane Salvo',
    skillDesc: 'Rapidly launch 7 piercing homing arcane bolts that explode on impact (3.2s base CD)!',
    ultName: 'Starfall Cataclysm',
    ultDesc: 'Rain 18 homing astral meteors across the arena over 4.5s while cutting Skill CD in half!'
  },
  plaguedoctor: {
    name: 'Plague Doctor · Paracel',
    title: 'Blight Alchemist',
    description: 'A zero-crit venom alchemist banned from melee — spreading cascading poison explosions on every kill.',
    pros: ['All hits apply Poison · Poisoned kills spread Plague Clouds', 'Magic +8 · Range +25% · HP Regen +1.4/s'],
    cons: ['🚫 Melee Weapons Banned · Crit Chance locked to 0', 'Max HP -12 · Armor -2'],
    passiveName: 'Plague Contagion',
    passiveDesc: 'Every hit poisons foes; dying poisoned enemies erupt into toxic clouds infecting nearby hordes!',
    skillName: 'Venom Flasks',
    skillDesc: 'Hurl 4 toxic flasks that shatter into lingering 4.5s corrosive acid pools slowing & melting foes!',
    ultName: 'Black Death',
    ultDesc: 'Infect every enemy on the map with lethal plague and instantly detonate all active poison stacks!'
  },
  gunslinger: {
    name: 'Gunslinger · Van Helsing',
    title: 'Silver-Bullet Reaper',
    description: 'Pure Ranged sharpshooter — standing still briefly activates Hawkeye Stance for blistering fire rate & crits!',
    pros: ['Ranged +10 · Atk Spd +30% · Range +25% · +2 Pierce', 'Stand still 0.45s for Hawkeye (+35% Atk Spd, +25% Crit)!'],
    cons: ['🚫 Ranged Weapons ONLY (Melee & Magic Banned)', 'Max HP -18 · Armor -3'],
    passiveName: 'Hawkeye Stance',
    passiveDesc: 'All ranged projectiles gain +2 Pierce; standing still 0.45s activates +35% Atk Spd & +25% Crit!',
    skillName: 'Tactical Roll',
    skillDesc: 'Invincibly roll while fanning 9 silver bullets at foes and instantly resetting all weapon CDs!',
    ultName: 'High Noon',
    ultDesc: 'Over 4.2s rapidly snipe the 14 toughest enemies with guaranteed-crit piercing silver rounds!'
  },
  mirage: {
    name: 'Mirage Blademaster · Zero',
    title: 'Mirror Illusionist',
    description: 'Twin-blade mystic who leaves autonomous sword-clones behind whenever dodging or casting skills!',
    pros: ['Every Dodge leaves an attacking Mirage Clone for 6.5s', 'Melee +8 · Dodge +15% · Speed +20 · Crit +10%'],
    cons: ['🚫 Ranged Weapons Banned (Melee & Magic only)', 'Max HP -15 · Armor -4 (agile glass phantom)'],
    passiveName: 'Phantom Afterimage',
    passiveDesc: 'Every Dodge Roll spawns a 6.5s spectral Mirage Clone that slashes foes and fires blade waves!',
    skillName: 'Mirror Flash',
    skillDesc: 'Blink-dash forward, reset Dodge CD, and summon 2 Mirage Clones flanking nearby enemies!',
    ultName: 'Myriad Blade Array',
    ultDesc: 'Summon 4 awakened Mirage Clones around you while unleashing 16 piercing dimensional sword waves!'
  },
  shaman: {
    name: 'Storm Shaman · Raesa',
    title: 'Totem Prophet',
    description: 'Tribal thunder-seer who commands storm totems and pulses healing lightning waves on every cast!',
    pros: ['Starts with Storm Totem · Casts pulse healing shockwaves', 'Magic +10 · MP Regen +1.6/s · Range +22% · HP +16'],
    cons: ['🚫 Melee Weapons Banned · Max 4 Weapon Slots', 'Move Speed -15 · Dodge -4%'],
    passiveName: 'Spirit Resonance',
    passiveDesc: 'Totem strikes slow foes; casting any Skill or Ult heals 7% Max HP and zaps nearby enemies!',
    skillName: 'Twin Storm Pillars',
    skillDesc: 'Summon 2 rapid-pulsing Storm Totem pillars for 14s that blast hordes with emerald thunder!',
    ultName: 'Wrath of the Ancients',
    ultDesc: 'Overcharge all totems, drop 2 divine totems, heal & shield yourself, and strike 10 foes with golden thunder!'
  },
  handless: {
    name: 'Armless Mystic · Cangxuan',
    title: 'Formless Chi Sage',
    description: 'A floating martial monk with no arms or weapons — purging hordes through radiating Chi waves & vacuum dodges!',
    pros: ['Auto-unleashes Chi shockwaves every 1.15s (scales HP/Armor/Speed)', 'Dodge Roll triggers Vacuum Pulse & +14 MP · Dodge +18% · 55% CDR Cap'],
    cons: ['🚫 CANNOT Equip Weapons (0 Slots · Pure Chi & Relics)', 'Base Crit Chance -6%'],
    passiveName: 'Mind’s Eye Chi',
    passiveDesc: 'Pulses golden Chi waves every 1.15s; every Dodge Roll triggers a vacuum blast and restores +14 MP!',
    skillName: 'Soul-Quake Palm',
    skillDesc: 'Erases nearby enemy bullets within 240px and unleashes 3 expanding golden Chi waves stunning foes 1.2s!',
    ultName: 'Formless Lotus Array',
    ultDesc: '4.8s Zen Avatar: +35% Dodge, heals 5% HP/s, and pulses giant lotus Chi blades across 245px!'
  },
  pacifist: {
    name: 'Song of Peace · Celes',
    title: 'Seraphic Harpist',
    description: 'A serene harpist who deals minimal weapon damage but earns huge Peace Bounties for every monster left alive!',
    pros: ['Wave-end Peace Bounty: +1.5g & +3 XP per surviving foe (cap +65g/+130XP)', 'Auto-repel aura · HP +32 · Armor +6 · Regen +3/s · +180% DMG vs Bosses'],
    cons: ['Weapon Damage -60% · Crit locked to 0% (pure survival & kiting)', 'Hard to kill mobs early — survive the wave timer to profit!'],
    passiveName: 'Hymn of Peace',
    passiveDesc: 'Pulses serene knockback rings every 1.8s; surviving foes grant Peace Bounties; deals +180% self-defense DMG to Bosses!',
    skillName: 'Repelling Nocturne',
    skillDesc: 'Plays a 290px harp wave pushing foes back, erasing bullets, slowing 65%, and healing 14% HP + 15% Shield!',
    ultName: 'Symphony of Stillness',
    ultDesc: '5.0s Sanctuary: slow-immune, +40% Speed, pulsing bullet-erasing peace waves that repel mobs and blast Bosses!'
  },
  slime_king: {
    name: 'Abyssal Slime · Gluum',
    title: 'Royal Ooze Monarch',
    description: 'A crowned abyssal slime king that splits into bouncy corrosive Mini-Slimes whenever hit or picking up loot!',
    pros: ['Taking hits or every 6 loot pickups splits a bouncing Mini Battle Slime (max 8)', 'Max HP +42 · Armor +3 · HP Regen +1.8/s · High HP scales slime blasts'],
    cons: ['🚫 Ranged Weapons Banned (Melee & Magic Ooze only)', 'Move Speed -14 · Dodge -4%'],
    passiveName: 'Mitosis Feast',
    passiveDesc: 'Taking damage or picking up 6 drops splits a bouncing toxic Mini-Slime; Max HP amplifies all slime abilities!',
    skillName: 'Mega Bounce Slam',
    skillDesc: 'Invincibly leap-slams twice, leaving corrosive slowing acid pools and splitting 3 Mini Battle Slimes!',
    ultName: 'Royal Mitosis Tide',
    ultDesc: 'Heals 25% HP, erupts a 300px corrosive wave, and spawns 8 hyper-bouncy Mini Battle Slimes!'
  },
  cyber_ninja: {
    name: 'Cyber Unit-0 · Zero-X',
    title: 'Overclocked Neon Ghost',
    description: 'A futuristic augmented shinobi deploying an orbital laser drone and calling satellite ion cannons on crits!',
    pros: ['Starts with 1 permanent Orbital Laser Drone · Every 8 Crits fires Ion Cannon', 'Atk Spd +24% · Crit +12% · Crit DMG +30% · Speed +18 · CDR +14%'],
    cons: ['Natural HP Regen locked to 0', 'Max HP -16 · Armor -3 · 2.5s Overheat (pauses MP regen) after Ult'],
    passiveName: 'Neural Overclock',
    passiveDesc: 'Starts every wave with a permanent Laser Drone; every 8 Critical Hits triggers an Orbital Ion Cannon strike!',
    skillName: 'Cyber Blink-Slash',
    skillDesc: 'Neon high-speed blink slicing every foe in path for guaranteed crits + 1.8s EMP stun & deploys 1 Drone!',
    ultName: 'Orbital Satellite Matrix',
    ultDesc: '5.0s Overclock: +55% Atk Spd, deploys 3 Laser Drones, and blasts 10 enemies with orbital plasma beams!'
  },
  reaper: {
    name: 'Void Reaper · Corvus',
    title: 'Soulbound Executioner',
    description: 'A death-pact phantom whose life slowly drains while executing weakened foes and stacking permanent kill power!',
    pros: ['Executes non-Bosses below 28% HP (Bosses below 12% HP!)', '+1% permanent DMG per 10 kills (max +60%) · Lifesteal +10% · Crit DMG +40%'],
    cons: ['Max HP -26 · Armor -4 (fragile reaper pact)', 'Soul Drain: loses 1 HP every 4s in combat (min 1 HP)'],
    passiveName: 'Death Knell',
    passiveDesc: 'Executes foes under 28% HP (Bosses <12%) and permanently gains +1% Damage per 10 kills (up to +60%)!',
    skillName: 'Nether Scythe Waltz',
    skillDesc: 'Unleashes a 245px violet soul-scythe storm pulling enemies inward and chaining low-HP executions!',
    ultName: 'Domain of Death',
    ultDesc: '4.5s Death Domain: marks all foes (+35% DMG taken), instantly executes mobs <36% HP, and heals 10% HP!'
  },
  golem_alchemist: {
    name: 'Singularity Golem · Apex',
    title: 'Seven-Core Construct',
    description: 'An ancient arcane construct boasting the ONLY 7-weapon arsenal in the game plus turbo gold-magnetism!',
    pros: ['👑 ONLY hero with 7 Weapon Slots for massive multi-synergies', 'Pickup +130 · +1 MP per coin · Auto Singularity Blast every 15 coins · Armor +7'],
    cons: ['Move Speed -22 · Damage -20% · Atk Spd -15%', 'Sluggish early — relies on 7-weapon scaling & magnetic bursts'],
    passiveName: 'Septagram Gravity Core',
    passiveDesc: 'Wields 7 weapons simultaneously; turbo pickup pull; every coin restores +1 MP and charges radial star blasts!',
    skillName: 'Singularity Pulse',
    skillDesc: 'Pulls nearby enemies inward, magnetizes ALL pickups across the arena, and detonates a sapphire star burst!',
    ultName: 'Seven-Star Overdrive',
    ultDesc: '5.0s Overdrive: all 7 weapons fire +80% faster with +35% Range while pulsing gravity shockwaves every second!'
  }
};

export const MAPS_EN: Record<string, MapEnText> = {
  whispering_woods: {
    name: 'Whispering Woods',
    difficultyLabel: 'Difficulty ★☆☆☆ · Starter',
    description: 'Vast corrupted ancient forest (2800×2000). Use runestones as cover and detonate spore pods!',
    hazardName: 'Interact: Spore Pods & Poison Clouds',
    hazardDesc: 'Hit purple spore pods for massive poison blasts; avoid spreading green toxic rings.'
  },
  molten_catacombs: {
    name: 'Molten Catacombs',
    difficultyLabel: 'Difficulty ★★☆☆ · Trial',
    description: 'Sprawling obsidian forge (2800×2000) flowing with magma. Shatter kegs for fiery chain blasts!',
    hazardName: 'Interact: Powder Kegs & Lava Vents',
    hazardDesc: 'Shoot kegs to blast demons back; dodge red warning circles before lava erupts.'
  },
  frozen_ruins: {
    name: 'Frozen Ruins',
    difficultyLabel: 'Difficulty ★★★☆ · Hard',
    description: 'Ice-sealed ancient citadel (2800×2000). Break frost cores to freeze hordes and ride wind runes!',
    hazardName: 'Interact: Frost Cores & Blizzards',
    hazardDesc: 'Shatter ice cores for area freeze bursts; frost sigils slow and chill anything inside.'
  },
  sunken_dunes: {
    name: 'Sunken Dunes',
    difficultyLabel: 'Difficulty ★★☆☆ · Sun Tomb',
    description: 'Pharaoh sun-temple ruins (2800×2000). Shatter solar scarab urns and focus down healing mummy priests!',
    hazardName: 'Interact: Scarab Urns & Quicksand',
    hazardDesc: 'Detonate golden scarab urns for solar shockwaves; quicksand vortices pull and slow walkers.'
  },
  blood_cathedral: {
    name: 'Blood Cathedral',
    difficultyLabel: 'Difficulty ★★★☆ · Gothic',
    description: 'Blood-moon gothic cathedral (2800×2000). Blast blood-chalice casks and duel blinking nightfiends!',
    hazardName: 'Interact: Blood Casks & Ritual Sigils',
    hazardDesc: 'Smash crimson casks for explosive blood blasts & bonus heal orbs; dodge crimson altar eruptions.'
  },
  void_sanctum: {
    name: 'Void Sanctum',
    difficultyLabel: 'Difficulty ★★★★ · Endgame',
    description: 'Forbidden astral temple (2800×2000) above the abyss. Brave bullet storms and gravity rifts!',
    hazardName: 'Interact: Void Orbs & Gravity Rifts',
    hazardDesc: 'Pop void orbs to implode enemies inward; beware pulling gravity vortices on the floor.'
  }
};

export const DIFFICULTIES_EN: Record<string, DifficultyEnText> = {
  normal: {
    name: 'Standard',
    badge: 'Base Quests',
    desc: 'Enemy HP & ATK 100%. Identical stage-escalating swarm counts & spawn speed across all difficulties!'
  },
  nightmare: {
    name: 'Nightmare',
    badge: 'Quest Shards ↑',
    desc: 'Enemy HP +38%, ATK +28% (same stage-escalating spawn count & speed). Unlocks high-value Nightmare quests!'
  },
  hell: {
    name: 'Hellfire',
    badge: 'Top Shards ↑↑',
    desc: 'Enemy HP +78%, ATK +55% (same brutal stage-escalating swarm cadence). Clear W10 to unlock Solar Scepter & Hellfire Core!'
  },
  unarmed: {
    name: '🚫 Unarmed',
    badge: '0-Weapon Trial',
    desc: 'No weapons allowed (Relics-only), +20% CDR & +1.2 MP/s Chi Aura; Enemy HP -8%, ATK -5% (same swarm cadence).'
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
  holy_greatsword: {
    name: 'Radiant Greatsword',
    description: 'Massive golden cleave that also launches a piercing radiant shockwave!',
    tags: ['Melee', 'Heavy', 'Holy Wave']
  },
  blood_claws: {
    name: 'Bloodmoon Claws',
    description: 'Blistering twin-hit rending claws inflicting stacking bleed & poison!',
    tags: ['Melee', 'Blade', 'Double Hit']
  },
  aegis_shield: {
    name: 'Spiked Aegis Shield',
    description: 'Heavy shield bash stunning foes for 0.5s; adds 240% of your Armor as bonus DMG!',
    tags: ['Melee', 'Heavy', 'Armor Bash']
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
  arcane_gatling: {
    name: 'Arcane Gatling Gun',
    description: 'Ultra-rapid rotary pulse cannon for relentless suppression and crit/lifesteal procs!',
    tags: ['Ranged', 'Construct', 'Rapid Fire']
  },
  acid_cannon: {
    name: 'Alchemical Acid Cannon',
    description: 'Launches corrosive shells leaving 3s bubbling acid pools that melt hordes!',
    tags: ['Ranged', 'Heavy', 'Acid Pool']
  },
  starfall_sniper: {
    name: 'Starfall Sniper Rifle',
    description: 'Extreme-range precision railgun (+35% Crit) targeting elites & bosses first!',
    tags: ['Ranged', 'Arcane', 'Snipe']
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
  },
  bone_staff: {
    name: 'Soulcaller Bone Staff',
    description: 'Fires soulfire bolts and periodically summons homing kamikaze skeleton wraiths!',
    tags: ['Magic', 'Summon', 'Skeletons']
  },
  storm_totem: {
    name: 'Storm Rune Totem',
    description: 'Deploys an automatic pulse totem on the arena that blasts lightning novas every 1.1s!',
    tags: ['Magic', 'Summon', 'Totem']
  },
  astral_blade: {
    name: 'Astral Judgment Blade',
    description: 'Expedition Exotic! Wide starlight crescent that calls 2 falling Astral Pillars (3 at T4) onto hit foes!',
    tags: ['Melee', 'Exotic', 'Star Pillars']
  },
  plasma_twins: {
    name: 'Twin Plasma Pistols',
    description: 'Expedition Exotic! Rapid cyan-magenta piercing plasma pair (3 at T4) that ricochets between foes!',
    tags: ['Ranged', 'Exotic', 'Plasma Arc']
  },
  crimson_harp: {
    name: 'Bloodmoon Crimson Harp',
    description: 'Nightmare Exotic! Pulses 360° crimson shockwaves that damage, slow, and drain enemy life!',
    tags: ['Magic', 'Exotic', '360° Wave']
  },
  solar_scepter: {
    name: 'Solar Apocalypse Scepter',
    description: 'Hellfire Exotic! Drops blazing miniature suns onto top enemies, leaving scorching solar flares!',
    tags: ['Magic', 'Exotic', 'Solar Flare']
  },
  void_prism: {
    name: 'Void Echo Chakram',
    description: 'Unarmed Exotic! Giant spinning void saw-boomerang that explodes in a lightning nova at turnaround!',
    tags: ['Melee', 'Exotic', 'Void Boom']
  },
  rift_cannon: {
    name: 'Dimensional Rift Cannon',
    description: 'Ultimate Exotic! Fires a colossal screen-cleaving void laser beam that stuns & vaporizes lines!',
    tags: ['Ranged', 'Ultimate', 'Rift Beam']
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
  },
  summon: {
    name: 'Summon & Construct',
    bonusLabels: [
      'CDR +10% · Magic +7 · Pickup +35',
      'CDR +22% · DMG +20% · Atk Spd +20%'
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
    description: 'Light and swift, making enemy telegraphs and loot grabs effortless.'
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
    description: 'Cursed golden band that grants steady wave-end interest.',
    specialDesc: 'Grants +10% interest on held gold each wave (+25 cap per ring, max +50 stacked).'
  },
  scavenger_bag: {
    name: 'Scavenger Satchel',
    description: 'Enchanted hunter pouch that salvages lost gold at wave end!',
    specialDesc: 'Banks 55% of uncollected wave-end gold into next wave bonus bounties!'
  },
  overclock_core: {
    name: 'Overclock Core',
    description: 'High-voltage core tailored for summoners and turret engineers.',
    specialDesc: 'All turrets, totems, and summoned wraiths deal +40% bonus DMG and fire faster!'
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
  },
  expedition_astrolabe: {
    name: 'Expedition Astrolabe',
    description: 'Celestial navigation relic forged from 20-Wave Expedition mastery.',
    specialDesc: 'Every 10s calls 3 tracking astral meteors down onto nearby foes!'
  },
  hourglass_reset: {
    name: 'Bloodglass Hourglass',
    description: 'Reaping foes turns back time for relentless skill combos.',
    specialDesc: 'Every 12 kills immediately shaves 1.2s off active Skill & Ult cooldowns!'
  },
  hellfire_core: {
    name: 'Hellfire Ring Core',
    description: 'Molten relic tempered in Hellfire that scorches everything around you.',
    specialDesc: 'Every 3.2s automatically erupts a 175px Ring of Fire burning & pushing foes!'
  },
  chi_band: {
    name: 'Formless Chi Band',
    description: 'Mystic monk band turning every dodge into an explosive heal counter.',
    specialDesc: 'Every Dodge Roll blasts a 175px golden Chi wave and restores 6% Max HP!'
  },
  storm_dodge_charm: {
    name: 'Storm Dodge Talisman',
    description: 'Thunder amulet earned by conquering 3 distinct Abyss arenas.',
    specialDesc: 'Every Dodge Roll strikes 3 nearby foes with tracking chain lightning!'
  },
  omni_chalice: {
    name: 'Omni Sovereign Chalice',
    description: 'Supreme artifact of the Six-Realm Conqueror granting unmatched shop control.',
    specialDesc: 'Your first Shop reroll every wave is completely FREE (0 Gold, no price bump)!'
  }
};

export const TALENTS_EN: Record<string, TalentEnText> = {
  t_vitality: { name: 'Abyssal Vitality', desc: 'Permanently increases starting Max HP by +12 per rank.' },
  t_mana: { name: 'Arcane Well', desc: 'Permanently increases Max MP by +8 per rank.' },
  t_mpregen: { name: 'Starlight Focus', desc: 'Permanently increases MP Regen by +0.45/s per rank.' },
  t_might: { name: 'Will to Slay', desc: 'Permanently increases total Damage by +6% per rank.' },
  t_haste: { name: 'Swift Instinct', desc: 'Permanently increases Attack Speed by +6% per rank.' },
  t_armor: { name: 'Obsidian Skin', desc: 'Permanently increases Armor by +2 per rank.' },
  t_crit: { name: 'Lethal Insight', desc: 'Permanently increases Crit Chance by +3% per rank.' },
  t_magnet: { name: 'Magnetic Pull', desc: 'Permanently increases Pickup Range by +16 per rank to cut loot loss.' },
  t_luck: { name: 'Scales of Fate', desc: 'Permanently increases Luck by +5 per rank for better late-wave tiers.' },
  t_wealth: { name: 'Guild Heritage', desc: 'Start every run with +10 extra Gold per rank.' }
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
  moveSpeed: { label: 'Gale Stride', desc: 'Boost movement speed to dodge telegraphs & grab loot' },
  rangePct: { label: 'Wide Reach', desc: 'Expand weapon range, cleave arcs, and AoE blast radius' },
  pickupRange: { label: 'Magnetic Vacuum', desc: 'Expand Gold & XP pickup radius to cut wave-end loot loss' },
  meleeDamage: { label: 'Melee Mastery', desc: 'Directly add flat damage to all melee weapons' },
  rangedDamage: { label: 'Marksman Mastery', desc: 'Directly add flat damage to all ranged weapons' },
  magicDamage: { label: 'Sorcery Mastery', desc: 'Directly add flat damage to all magic weapons' },
  dodge: { label: 'Phantom Dodge', desc: 'Increase chance to completely evade attacks (max 60%)' },
  cooldownReduction: { label: 'Energy Surge', desc: 'Shorten [Space] Skill, Dodge & [Q] Ultimate cooldowns' },
  luck: { label: 'Fate Favor', desc: 'Improve high-tier shop/upgrade odds and pickup range' }
};

export const ENEMIES_EN: Record<string, EnemyEnText> = {
  treasure_goblin: { name: 'Golden Treasure Goblin', title: 'Limited Event · Drops tons of Gold & MP!' },
  boss_soul_totem: { name: 'Soul-Siphon Totem', title: 'Boss Ward · Destroy quickly to stop Boss healing!' },
  slime: { name: 'Corrupted Slime' },
  goblin: { name: 'Goblin Cleaver' },
  shadow_archer: { name: 'Shadow Archer' },
  treant_brute: { name: 'Ancient Treant Guard' },
  elite_treant: { name: 'Elder Blight Treant', title: 'Forest Elite · Thorn Warden' },
  miniboss_forest_fox: { name: 'Nine-Tails Emerald Fox', title: 'Wave 5 Mini-Boss · Mirror Clones & Blink Strike' },
  boss_forest_lord: { name: 'Blighted Stag Lord', title: 'Major Boss · Soul Totems · Spiral & Meteor Storm' },
  imp: { name: 'Magma Imp' },
  bomber_fiend: { name: 'Powder Keg Fiend' },
  flame_acolyte: { name: 'Inferno Acolyte' },
  obsidian_golem: { name: 'Obsidian Forge Golem' },
  elite_warlord: { name: 'Inferno Warlord', title: 'Molten Elite · Soulburner' },
  miniboss_magma_twins: { name: 'Twin-Core Magma Brute', title: 'Wave 5 Mini-Boss · Meteor Storm & Gravity Vortex' },
  boss_balrog: { name: 'Balrog Overlord · Kazlo', title: 'Major Boss · Meteor Rain · Spiral Hell & Gravity Vortex' },
  sand_scarab: { name: 'Golden Splitter Scarab', title: 'Splitter · Splits into 2 fast hatchlings on death' },
  dune_raider: { name: 'Sandstorm Dual-Raider' },
  mummy_priest: { name: 'Solar Mummy Priest', title: 'Healer · Pulses emerald light to heal nearby monsters' },
  anubis_guard: { name: 'Anubis Cleaver Guard' },
  elite_anubis_champion: { name: 'Anubis Adjudicator', title: 'Desert Elite · Golden Reaper' },
  miniboss_pharaoh: { name: 'Mirage Pharaoh · Amun-Ra', title: 'Wave 5 Mini-Boss · Golden Clones & Soul Totems' },
  boss_sun_emperor: { name: 'Sun-Devourer · Set', title: 'Major Boss · Mirror Clones · Soul Totems & Solar Meteors' },
  frost_skeleton: { name: 'Frostbone Swordsman' },
  ice_wraith: { name: 'Glacial Wraith' },
  frost_lancer: { name: 'Ice Halberdier' },
  frost_giant: { name: 'Jotun Frost Giant' },
  elite_death_knight: { name: 'Frost Death Knight', title: 'Glacial Elite · Riftblade' },
  miniboss_frost_siren: { name: 'Mirror-Frost Siren', title: 'Wave 5 Mini-Boss · Ice Clones & Spiral Barrage' },
  boss_lich_king: { name: 'Eternal Lich King', title: 'Major Boss · Ice Clones · Soul Totems & Frost Spiral' },
  blood_bat: { name: 'Crimson Blink-Bat', title: 'Blinker · Shadow-teleports to flank prey' },
  blood_cultist: { name: 'Blood-Curse Cultist' },
  crimson_cleric: { name: 'Scarlet Cathedral Bishop', title: 'Healer · Mends nearby demons with blood mist' },
  gargoyle_knight: { name: 'Gothic Gargoyle Knight' },
  elite_gargoyle_lord: { name: 'Cathedral Gargoyle Lord', title: 'Blood Elite · Ironwing Sentinel' },
  miniboss_vampire_duke: { name: 'Crimson Duke · Dracula', title: 'Wave 5 Mini-Boss · Blood Clones & Blink Rapier' },
  boss_crimson_queen: { name: 'Blood-Moon Empress · Carmilla', title: 'Major Boss · Clones · Blink Ambush · Totems & Spiral' },
  void_stalker: { name: 'Void Stalker' },
  void_eye: { name: 'Rift Beholder' },
  astral_inquisitor: { name: 'Astral Zealot' },
  void_colossus: { name: 'Darkstar Colossus' },
  elite_void_archon: { name: 'Void Archon', title: 'Astral Elite · Rift Ripper' },
  miniboss_void_phantom: { name: 'Dimensional Void Phantom', title: 'Wave 5 Mini-Boss · Void Clones, Blink & Black Hole' },
  boss_void_emperor: { name: 'Void Emperor', title: 'Major Boss · Clones · Black Hole · Blink & Spiral Hell' }
};

export const QUESTS_EN: Record<string, QuestEnText> = {
  ms_w5_normal: { name: 'Standard · Survive Wave 5', desc: 'Complete Wave 5 on Standard difficulty or higher.' },
  ms_w5_nightmare: { name: 'Nightmare · Survive Wave 5', desc: 'Complete Wave 5 on Nightmare difficulty or higher.' },
  ms_w5_hell: { name: 'Hellfire · Survive Wave 5', desc: 'Complete Wave 5 on Hellfire difficulty.' },
  ms_w10_normal: { name: 'Standard · Conquer Wave 10', desc: 'Complete Wave 10 on Standard difficulty or higher.' },
  ms_w10_nightmare: { name: 'Nightmare · Conquer Wave 10', desc: 'Complete Wave 10 on Nightmare difficulty or higher.' },
  ms_w10_hell: { name: 'Hellfire · Conquer Wave 10', desc: 'Complete Wave 10 on Hellfire difficulty.' },
  ms_w15_normal: { name: 'Standard · Survive Wave 15', desc: 'Complete Wave 15 (20-Wave or Endless) on Standard+.' },
  ms_w15_nightmare: { name: 'Nightmare · Survive Wave 15', desc: 'Complete Wave 15 on Nightmare difficulty or higher.' },
  ms_w15_hell: { name: 'Hellfire · Survive Wave 15', desc: 'Complete Wave 15 on Hellfire difficulty.' },
  ms_w20_normal: { name: 'Standard · Expedition Wave 20', desc: 'Complete Wave 20 on Standard difficulty or higher.' },
  ms_w20_nightmare: { name: 'Nightmare · Expedition Wave 20', desc: 'Complete Wave 20 on Nightmare difficulty or higher.' },
  ms_w20_hell: { name: 'Hellfire · Expedition Wave 20', desc: 'Complete Wave 20 on Hellfire difficulty.' },
  ms_w5_unarmed: { name: 'Unarmed · Survive Wave 5', desc: 'Complete Wave 5 on Unarmed Difficulty (0 Weapons).' },
  ms_w10_unarmed: { name: 'Unarmed · Conquer Wave 10', desc: 'Clear Wave 10 on Unarmed Difficulty (Unlocks Armless Mystic & Exotic Gear!).' },

  ach_unarmed_clear: { name: 'Bare-Handed Mastery', desc: 'Clear Wave 10 on Unarmed Difficulty or with a 0-weapon hero (Unlocks Void Prism & Chi Band).' },
  ach_slime_titan: { name: 'Royal Ooze Feast', desc: 'Reach ≥ 190 Max HP in a single run and clear Wave 10.' },
  ach_golem_expedition: { name: 'Expedition Conqueror', desc: 'Complete a 20-Wave Expedition on any arena (Unlocks Singularity Golem, Astral Blade & Astrolabe!).' },
  ach_perfect_pickup: { name: 'Clean Harvester', desc: 'Finish 3 waves total with ≥ 95% loot pickup efficiency.' },
  ach_first_t4: { name: 'Legendary Forgemaster', desc: 'Merge and forge 2 Tier-4 Legendary weapons total in the Shop.' },
  ach_combo_60: { name: 'Centurion Reaper', desc: 'Reach a 100x Kill Combo in a single run.' },
  ach_combo_120: { name: 'Abyssal God of War', desc: 'Reach a 200x Kill Combo in a single run.' },
  ach_barrels_20: { name: 'Demolition Virtuoso', desc: 'Detonate 45 arena elemental barrels / pods / cores across runs.' },
  ach_seals_5: { name: 'Seal Breaker', desc: 'Complete 10 Cursed Seal arena challenges across runs.' },
  ach_endless_25: { name: 'Endless Walker', desc: 'Survive and clear Wave 25 in Endless Mode.' },

  ach_secret_pacifist: { name: 'Hymn of Non-Violence', desc: 'Survive 5+ waves with < 35% enemy kill rate (80+ spawned) and 0 revives.' },
  ach_secret_cyber: { name: 'Cyber Ascension · Unit-0', desc: 'Forge ≥ 3 weapon enchants, reach ≥ +75% Atk Spd, and clear Wave 10.' },
  ach_secret_reaper: { name: 'Deal with Death', desc: 'Accept ≥ 2 Abyssal Pacts in a single run and clear Wave 10.' },
  ach_secret_untouched: { name: 'Untouched Phantom', desc: 'Complete any non-boss wave (Wave 3+) without taking a single point of damage.' },
  ach_secret_hoarder: { name: 'Dragon’s Hoard', desc: 'Hold ≥ 400 Gold simultaneously during a run.' },
  ach_secret_bare_survival: { name: 'Edge of Extinction', desc: 'Defeat a Wave 10+ Major Boss while below 15% HP.' },
  ach_secret_hell_expedition: { name: 'Hellfire Sovereign', desc: 'Complete a full 20-Wave Expedition on Hellfire difficulty.' },
  ach_hero_paladin: { name: 'Templar Glory', desc: 'Clear Wave 10 playing as Paladin.' },
  ach_hero_archmage: { name: 'Arcane Sovereign', desc: 'Clear Wave 10 playing as Archmage.' },
  ach_hero_ranger: { name: 'Legend of the Gale', desc: 'Clear Wave 10 playing as Ranger.' },
  ach_hero_assassin: { name: 'Bloodmoon Phantom', desc: 'Clear Wave 10 playing as Assassin.' },
  ach_hero_necromancer: { name: 'Lich Overlord', desc: 'Clear Wave 10 playing as Necromancer.' },
  ach_hero_berserker: { name: 'Immortal Warlord', desc: 'Clear Wave 10 playing as Berserker.' },
  ach_hero_artificer: { name: 'Master Gunsmith', desc: 'Clear Wave 10 playing as Artificer.' },
  ach_hero_seraph: { name: 'Celestial Arbiter', desc: 'Clear Wave 10 playing as Seraph.' },
  ach_hero_gambler: { name: 'Abyssal Tycoon', desc: 'Clear Wave 10 playing as Merchant Lord.' },
  ach_hero_chronomancer: { name: 'Master of Time', desc: 'Clear Wave 10 playing as Chronomancer.' },
  ach_hero_bloodmancer: { name: 'Scarlet Empress', desc: 'Clear Wave 10 playing as Bloodmancer.' },
  ach_hero_colossus: { name: 'Three-Blade Titan', desc: 'Clear Wave 10 playing as Colossus.' },
  ach_hero_juggernaut: { name: 'Unarmed Juggernaut', desc: 'Clear Wave 10 playing as Infernal Bull.' },
  ach_hero_arcanist: { name: 'Forbidden Archmage', desc: 'Clear Wave 10 playing as Forbidden Arcanist.' },
  ach_hero_plaguedoctor: { name: 'Plague Apostle', desc: 'Clear Wave 10 playing as Plague Doctor.' },
  ach_hero_gunslinger: { name: 'High Noon Reaper', desc: 'Clear Wave 10 playing as Gunslinger.' },
  ach_hero_mirage: { name: 'Myriad Blademaster', desc: 'Clear Wave 10 playing as Mirage Blademaster.' },
  ach_hero_shaman: { name: 'Ancient Stormcaller', desc: 'Clear Wave 10 playing as Storm Shaman.' },
  ach_hero_handless: { name: 'Formless Grandmaster', desc: 'Clear Wave 10 playing as Armless Mystic.' },
  ach_hero_pacifist: { name: 'Herald of Peace', desc: 'Clear Wave 10 playing as Song of Peace.' },
  ach_hero_slime_king: { name: 'Royal Slime Sovereign', desc: 'Clear Wave 10 playing as Abyssal Slime.' },
  ach_hero_cyber_ninja: { name: 'Protocol Zero Legend', desc: 'Clear Wave 10 playing as Cyber Unit-0.' },
  ach_hero_reaper: { name: 'Grand Soul Reaper', desc: 'Clear Wave 10 playing as Void Reaper.' },
  ach_hero_golem_alchemist: { name: 'Seven-Star Singularity', desc: 'Clear Wave 10 playing as Singularity Golem.' },

  bty_kills_180: { name: 'Monster Cull Bounty', desc: 'Slay 450 enemies across runs.' },
  bty_kills_400: { name: 'Great Purge Bounty', desc: 'Slay 900 enemies across runs.' },
  bty_elites_3: { name: 'Elite Hunter Bounty', desc: 'Defeat 7 Elite or Boss enemies across runs.' },
  bty_shrines_3: { name: 'Shrine Pilgrim Bounty', desc: 'Charge and activate 6 Abyssal Shrines across runs.' },
  bty_barrels_6: { name: 'Blast Specialist Bounty', desc: 'Detonate 14 arena explosive barrels / pods / cores.' },
  bty_goblins_2: { name: 'Goblin Tracker Bounty', desc: 'Slay 4 Golden Treasure Goblins across runs.' },
  bty_seals_1: { name: 'Cursed Seal Bounty', desc: 'Trigger and survive 3 Cursed Seal challenges.' }
};

export const PACTS_EN: Record<string, (wave: number) => PactEnText> = {
  pact_blood_might: () => ({
    title: 'Crimson Might Pact',
    benefitText: 'Permanent Damage +24%, Crit Chance +10%',
    costText: 'Sacrifice 18% of your Max HP'
  }),
  pact_greed_haste: (wave) => ({
    title: 'Black Market Windfall',
    benefitText: `Gain +${50 + wave * 7} Gold & 1 free Rare/Epic Relic`,
    costText: 'Future enemies gain +12% Move Speed & +10% DMG'
  }),
  pact_arcane_overdrive: () => ({
    title: 'Void Overdrive Pact',
    benefitText: 'Permanent Atk Spd +22%, Luck +18, Pickup Range +45',
    costText: 'Armor -4, future enemies deal +8% DMG'
  })
};
