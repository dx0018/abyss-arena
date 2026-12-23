import Phaser from 'phaser';
import './style.css';
import { DifficultyId, getDifficultyById, MetaSaveData, RunState, UpgradeCard } from './types';
import { getHeroById } from './data/heroes';
import { getMapById } from './data/maps';
import { generateUpgradeCards } from './data/upgrades';
import {
  applyUpgradeCard,
  autoMergeAllWeapons,
  buyShopOffer,
  computeEffectiveStats,
  createInitialRunState,
  generateShopOffers,
  mergeOwnedWeapon,
  openFreeChestReward,
  rerollShop,
  sellOwnedWeapon,
  toggleLockOffer
} from './game/RunStateManager';
import { loadMetaSave, recordRunResult, upgradeTalent } from './game/MetaProgression';
import { ArenaScene } from './game/ArenaScene';
import { GameUI } from './ui/GameUI';
import { sound } from './game/SoundEngine';
import { getLang, locDifficulty, locHero, locMap, setLang, t, toggleLang } from './game/i18n';

class GameApp {
  private game: Phaser.Game;
  private scene: ArenaScene;
  private ui: GameUI;
  private metaSave: MetaSaveData;

  private runState: RunState | null = null;
  private screenMode: 'menu' | 'combat' | 'chest' | 'levelup' | 'shop' | 'gameover' = 'menu';
  private lastChestReward: { relicId: string; bonusGold: number } | null = null;
  private lastVictory = false;
  private isPaused = false;
  private currentUpgradeCards: UpgradeCard[] = [];
  private upgradeRerollCost = 5;

  constructor() {
    setLang(getLang());
    this.metaSave = loadMetaSave();
    this.scene = new ArenaScene();
    const uiRoot = document.getElementById('ui-root')!;

    this.ui = new GameUI(uiRoot, {
      onStartRun: (heroId, mapId, diffId) => this.startNewRun(heroId, mapId, diffId),
      onUpgradeTalent: (talentId) => this.handleUpgradeTalent(talentId),
      onSelectUpgrade: (card) => this.handleSelectUpgrade(card),
      onRerollUpgrades: () => this.handleRerollUpgrades(),
      onCloseChest: () => this.proceedPostWaveFlow(),
      onBuyOffer: (uid) => this.handleBuyOffer(uid),
      onToggleLockOffer: (uid) => this.handleToggleLock(uid),
      onRerollShop: () => this.handleRerollShop(),
      onMergeWeapon: (uid) => this.handleMergeWeapon(uid),
      onAutoMergeAll: () => this.handleAutoMergeAll(),
      onSellWeapon: (uid) => this.handleSellWeapon(uid),
      onStartNextWave: () => this.startNextWave(),
      onTriggerDodge: () => this.scene.triggerDodgeFromUI(),
      onTriggerSkill: () => this.scene.triggerSkillFromUI(),
      onTriggerUlt: () => this.scene.triggerUltFromUI(),
      onToggleAimMode: () => this.scene.toggleAimMode(),
      onToggleMute: () => this.handleToggleMute(),
      onToggleLang: () => this.handleToggleLang(),
      onTogglePause: () => this.handleTogglePause(),
      onQuitToMenu: () => this.returnToMenu(),
      onRestartRun: () => {
        if (!this.runState) return;
        this.startNewRun(this.runState.heroId, this.runState.mapId, this.runState.difficultyId);
      }
    });

    this.scene.bindCallbacks({
      onTexturesReady: () => {
        this.screenMode = 'menu';
        this.ui.renderMenu(this.metaSave);
      },
      onHudUpdate: (snap) => {
        this.ui.updateCombatHud(snap, sound.muted);
      },
      onWaveCompleted: (victory) => {
        if (!this.runState) return;
        if (victory) {
          this.showEndScreen(true);
        } else {
          this.runState.shopRerollCost = 6 + Math.floor(this.runState.wave * 1.2);
          generateShopOffers(this.runState, true);
          this.proceedPostWaveFlow();
        }
      },
      onPlayerDefeated: () => {
        this.showEndScreen(false);
      },
      onPauseRequested: () => {
        this.handleTogglePause();
      }
    });

    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'game-container',
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: '#07090f',
      pixelArt: false,
      antialias: true,
      roundPixels: false,
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH
      },
      scene: [this.scene]
    });
  }

  private handleUpgradeTalent(talentId: string): void {
    if (upgradeTalent(this.metaSave, talentId)) {
      sound.merge();
      this.ui.renderMenu(this.metaSave);
    }
  }

  private startNewRun(heroId: string, mapId: string, difficultyId: DifficultyId): void {
    this.isPaused = false;
    this.runState = createInitialRunState(heroId, mapId, difficultyId, this.metaSave, sound.muted);
    this.launchCurrentWave();
  }

  private launchCurrentWave(): void {
    if (!this.runState) return;
    this.isPaused = false;
    this.screenMode = 'combat';
    this.ui.mountCombatHud(this.runState);
    this.scene.startWave(this.runState);
  }

  private proceedPostWaveFlow(): void {
    if (!this.runState) return;

    if (this.runState.pendingChestBonuses > 0) {
      this.runState.pendingChestBonuses -= 1;
      const reward = openFreeChestReward(this.runState);
      this.lastChestReward = reward;
      this.screenMode = 'chest';
      sound.merge();
      this.ui.renderChestReward(reward.relicId, reward.bonusGold, this.runState.pendingChestBonuses);
      return;
    }

    if (this.runState.pendingLevelUps > 0) {
      const eff = computeEffectiveStats(this.runState);
      this.upgradeRerollCost = 5 + this.runState.wave;
      this.currentUpgradeCards = generateUpgradeCards(this.runState.wave, eff.luck, 3);
      this.screenMode = 'levelup';
      this.ui.renderLevelUp(this.runState, this.currentUpgradeCards, this.upgradeRerollCost);
      return;
    }

    this.screenMode = 'shop';
    this.ui.renderShop(this.runState);
  }

  private handleSelectUpgrade(card: UpgradeCard): void {
    if (!this.runState) return;
    sound.buy();
    applyUpgradeCard(this.runState, card);
    this.runState.pendingLevelUps = Math.max(0, this.runState.pendingLevelUps - 1);
    this.proceedPostWaveFlow();
  }

  private handleRerollUpgrades(): void {
    if (!this.runState) return;
    if (this.runState.gold < this.upgradeRerollCost) return;
    this.runState.gold -= this.upgradeRerollCost;
    this.upgradeRerollCost += 3;
    const eff = computeEffectiveStats(this.runState);
    this.currentUpgradeCards = generateUpgradeCards(this.runState.wave, eff.luck, 3);
    sound.pickupGold();
    this.ui.renderLevelUp(this.runState, this.currentUpgradeCards, this.upgradeRerollCost);
  }

  private handleBuyOffer(uid: string): void {
    if (!this.runState) return;
    const res = buyShopOffer(this.runState, uid);
    if (!res.ok) {
      this.ui.renderShop(this.runState, res.reason ?? t('无法购买', 'Cannot purchase'));
      return;
    }
    if (res.healed) {
      sound.levelUp();
      this.ui.renderShop(
        this.runState,
        t(`❤️ 已饮用猩红生命圣药，回复 +${res.healed} 生命！`, `❤️ Drank Crimson Potion (+${res.healed} HP)!`)
      );
    } else if (res.merged) {
      sound.merge();
      this.ui.renderShop(
        this.runState,
        t('✨ 已自动与同名同阶武器合成升阶！', '✨ Auto-merged with matching weapon!')
      );
    } else {
      sound.buy();
      this.ui.renderShop(this.runState);
    }
  }

  private handleToggleLock(uid: string): void {
    if (!this.runState) return;
    toggleLockOffer(this.runState, uid);
    this.ui.renderShop(this.runState);
  }

  private handleRerollShop(): void {
    if (!this.runState) return;
    if (rerollShop(this.runState)) {
      sound.pickupGold();
      this.ui.renderShop(this.runState);
    }
  }

  private handleMergeWeapon(uid: string): void {
    if (!this.runState) return;
    if (mergeOwnedWeapon(this.runState, uid)) {
      sound.merge();
      this.ui.renderShop(this.runState, t('⚡ 武器合成升阶成功！', '⚡ Weapon merged & upgraded!'));
    }
  }

  private handleAutoMergeAll(): void {
    if (!this.runState) return;
    const count = autoMergeAllWeapons(this.runState);
    if (count > 0) {
      sound.merge();
      this.ui.renderShop(
        this.runState,
        t(`⚡ 已一键自动完成 ${count} 次武器升阶合成！`, `⚡ Merged ${count} weapon(s)!`)
      );
    }
  }

  private handleSellWeapon(uid: string): void {
    if (!this.runState) return;
    const res = sellOwnedWeapon(this.runState, uid);
    if (res.ok) {
      sound.pickupGold();
      this.ui.renderShop(
        this.runState,
        t(`已出售武器，回收 +${res.value} 金币`, `Sold weapon for +${res.value} Gold`)
      );
    }
  }

  private startNextWave(): void {
    if (!this.runState) return;
    this.runState.wave += 1;
    this.launchCurrentWave();
  }

  private handleToggleMute(): void {
    sound.muted = !sound.muted;
    if (this.runState) this.runState.muted = sound.muted;
    const btn = document.querySelector('#hud-mute-btn');
    if (btn) btn.textContent = sound.muted ? '🔇' : '🔊';
  }

  private handleToggleLang(): void {
    toggleLang();
    if (this.screenMode === 'menu') {
      this.ui.renderMenu(this.metaSave);
    } else if (this.screenMode === 'combat' && this.runState) {
      this.ui.mountCombatHud(this.runState);
      this.scene.refreshHudAfterLangChange();
    } else if (this.screenMode === 'shop' && this.runState) {
      this.ui.renderShop(this.runState);
    } else if (this.screenMode === 'levelup' && this.runState) {
      this.ui.renderLevelUp(this.runState, this.currentUpgradeCards, this.upgradeRerollCost);
    } else if (this.screenMode === 'chest' && this.runState && this.lastChestReward) {
      this.ui.renderChestReward(
        this.lastChestReward.relicId,
        this.lastChestReward.bonusGold,
        this.runState.pendingChestBonuses
      );
    } else if (this.screenMode === 'gameover' && this.runState) {
      const hero = locHero(getHeroById(this.runState.heroId));
      const map = locMap(getMapById(this.runState.mapId));
      const diff = locDifficulty(getDifficultyById(this.runState.difficultyId));
      const baseEarned =
        this.runState.wave * 10 +
        Math.floor(this.runState.kills * 0.25) +
        this.runState.elitesKilled * 16 +
        (this.lastVictory ? 70 : 0);
      this.ui.renderGameOver({
        victory: this.lastVictory,
        heroName: hero.name,
        mapName: map.name,
        difficultyName: diff.name,
        waveReached: this.runState.wave,
        totalWaves: this.runState.totalWaves,
        level: this.runState.level,
        kills: this.runState.kills,
        elitesKilled: this.runState.elitesKilled,
        damageDealt: this.runState.damageDealt,
        goldEarned: this.runState.totalGoldEarned,
        soulShardsEarned: Math.round(baseEarned * diff.soulRewardMult),
        maxCombo: this.runState.maxCombo,
        timeSeconds: this.runState.elapsedSeconds
      });
    }
  }

  private handleTogglePause(): void {
    if (!this.scene.canTogglePause() && !this.isPaused) return;
    this.isPaused = !this.isPaused;
    this.scene.setPaused(this.isPaused);
    this.ui.renderPauseOverlay(this.isPaused);
  }

  private returnToMenu(): void {
    this.isPaused = false;
    this.screenMode = 'menu';
    this.scene.stopCombat();
    this.ui.renderMenu(this.metaSave);
  }

  private showEndScreen(victory: boolean): void {
    if (!this.runState) return;
    this.lastVictory = victory;
    this.screenMode = 'gameover';
    const hero = locHero(getHeroById(this.runState.heroId));
    const map = locMap(getMapById(this.runState.mapId));
    const diff = locDifficulty(getDifficultyById(this.runState.difficultyId));
    const soulShardsEarned = recordRunResult(
      this.metaSave,
      this.runState.mapId,
      this.runState.difficultyId,
      this.runState.wave,
      this.runState.kills,
      this.runState.elitesKilled,
      victory
    );
    this.ui.renderGameOver({
      victory,
      heroName: hero.name,
      mapName: map.name,
      difficultyName: diff.name,
      waveReached: this.runState.wave,
      totalWaves: this.runState.totalWaves,
      level: this.runState.level,
      kills: this.runState.kills,
      elitesKilled: this.runState.elitesKilled,
      damageDealt: this.runState.damageDealt,
      goldEarned: this.runState.totalGoldEarned,
      soulShardsEarned,
      maxCombo: this.runState.maxCombo,
      timeSeconds: this.runState.elapsedSeconds
    });
  }
}

new GameApp();
