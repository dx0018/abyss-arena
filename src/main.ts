import Phaser from 'phaser';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import './style.css';
import {
  AbyssPactOption,
  DifficultyId,
  EnchantId,
  getDifficultyById,
  MetaSaveData,
  RunModeId,
  RunState,
  RunSummary,
  TIER_META,
  UpgradeCard
} from './types';
import { getHeroById } from './data/heroes';
import { getMapById } from './data/maps';
import { generateUpgradeCards } from './data/upgrades';
import {
  applyAbyssPact,
  applyUpgradeCard,
  autoMergeAllWeapons,
  buyShopOffer,
  computeEffectiveStats,
  createInitialRunState,
  enchantOwnedWeapon,
  generateAbyssPacts,
  generateShopOffers,
  getReviveCosts,
  mergeOwnedWeapon,
  openFreeChestReward,
  rerollShop,
  sellOwnedWeapon,
  toggleLockOffer
} from './game/RunStateManager';
import {
  evaluateRunQuestsAndSave,
  grantSoulShards,
  isHeroUnlocked,
  loadMetaSave,
  resetAllTalents,
  spendSoulShards,
  upgradeTalent,
  upgradeTalentFreeByAd
} from './game/MetaProgression';
import { ArenaScene } from './game/ArenaScene';
import { GameUI } from './ui/GameUI';
import { sound } from './game/SoundEngine';
import { getSettings, updateSettings } from './game/SettingsManager';
import { adManager } from './game/AdManager';
import { MONETIZATION_RULES } from './game/AdConfig';
import { getWeaponById } from './data/weapons';
import { getRelicById } from './data/relics';
import { META_TALENTS } from './data/talents';
import { getLang, getTierName, locDifficulty, locEnchantInstance, locHero, locMap, locRelic, locTalent, locWeapon, setLang, t, toggleLang } from './game/i18n';

function pickSafePhaserRenderer(w: number, h: number): number {
  try {
    const testCanvas = document.createElement('canvas');
    testCanvas.width = Math.max(64, Math.min(256, w));
    testCanvas.height = Math.max(64, Math.min(256, h));
    const gl = (testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (!gl) return Phaser.CANVAS;

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, testCanvas.width, testCanvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

    const rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_STENCIL, testCanvas.width, testCanvas.height);

    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, rb);

    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    gl.deleteRenderbuffer(rb);
    gl.deleteTexture(tex);
    gl.getExtension('WEBGL_lose_context')?.loseContext();

    return status === gl.FRAMEBUFFER_COMPLETE ? Phaser.WEBGL : Phaser.CANVAS;
  } catch {
    return Phaser.CANVAS;
  }
}

class GameApp {
  private game: Phaser.Game;
  private scene: ArenaScene;
  private ui: GameUI;
  private metaSave: MetaSaveData;

  private runState: RunState | null = null;
  private screenMode: 'home' | 'menu' | 'combat' | 'revive' | 'wavereport' | 'chest' | 'pact' | 'levelup' | 'shop' | 'gameover' = 'home';
  private waveReportPending = false;
  private lastChestReward: { relicId: string; bonusGold: number } | null = null;
  private currentPacts: AbyssPactOption[] = [];
  private lastRunSummary: RunSummary | null = null;
  private isPaused = false;
  private lastBackTapAt = 0;
  private currentUpgradeCards: UpgradeCard[] = [];
  private upgradeRerollCost = 5;

  constructor() {
    setLang(getLang());
    adManager.init();
    this.metaSave = loadMetaSave();
    this.scene = new ArenaScene();
    const uiRoot = document.getElementById('ui-root')!;

    this.ui = new GameUI(uiRoot, {
      onEnterLobby: () => this.openLobby(),
      onGoHome: () => this.returnToHome(),
      onStartRun: (heroId, mapId, diffId, runMode) =>
        this.startNewRun(heroId, mapId, diffId, runMode),
      onUpgradeTalent: (talentId) => this.handleUpgradeTalent(talentId),
      onAdUpgradeTalent: (talentId) => void this.handleAdUpgradeTalent(talentId),
      onAdGrantTalentShards: () => void this.handleAdGrantTalentShards(),
      onResetTalents: () => this.handleResetTalents(),
      onReviveWithGold: () => this.handleReviveWithGold(),
      onReviveWithShards: () => this.handleReviveWithShards(),
      onReviveWithAd: () => void this.handleReviveWithAd(),
      onGiveUpRevive: () => this.handleGiveUpRevive(),
      onDismissWaveReport: () => this.handleDismissWaveReport(),
      onSelectPact: (pact) => this.handleSelectPact(pact),
      onSkipPact: () => this.handleSkipPact(),
      onSelectUpgrade: (card) => this.handleSelectUpgrade(card),
      onRerollUpgrades: () => this.handleRerollUpgrades(),
      onCloseChest: () => this.proceedPostWaveFlow(),
      onBuyOffer: (uid) => this.handleBuyOffer(uid),
      onAdClaimOffer: (uid) => void this.handleAdClaimOffer(uid),
      onAdShopGold: () => void this.handleAdShopGold(),
      onToggleLockOffer: (uid) => this.handleToggleLock(uid),
      onRerollShop: () => this.handleRerollShop(),
      onAdRerollShop: () => void this.handleAdRerollShop(),
      onMergeWeapon: (uid) => this.handleMergeWeapon(uid),
      onAutoMergeAll: () => this.handleAutoMergeAll(),
      onEnchantWeapon: (uid, lockedId) => this.handleEnchantWeapon(uid, lockedId),
      onAdEnchantWeapon: (uid) => void this.handleAdEnchantWeapon(uid),
      onSellWeapon: (uid) => this.handleSellWeapon(uid),
      onStartNextWave: () => this.startNextWave(),
      onContinueEndless: () => this.handleContinueEndless(),
      onVirtualMove: (vx, vy) => this.scene.setVirtualMove(vx, vy),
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
        this.startNewRun(
          this.runState.heroId,
          this.runState.mapId,
          this.runState.difficultyId,
          this.runState.runMode
        );
      }
    });

    const bindScene = (sc: ArenaScene) => {
      sc.bindCallbacks({
        onTexturesReady: () => {
          this.screenMode = 'home';
          this.ui.renderHome(this.metaSave);
        },
        onHudUpdate: (snap) => {
          this.ui.updateCombatHud(snap, sound.muted);
        },
        onWaveCompleted: (victory) => {
          if (!this.runState) return;
          if (victory) {
            this.showEndScreen(true);
          } else {
            this.runState.shopRerollCost = 5 + Math.floor(this.runState.wave * 1.6);
            generateShopOffers(this.runState, true, this.metaSave);
            this.waveReportPending = Boolean(this.runState.lastWaveReport);
            this.proceedPostWaveFlow();
          }
        },
        onPlayerDefeated: () => {
          if (this.runState && this.runState.revivesUsed < MONETIZATION_RULES.MAX_REVIVES_PER_RUN) {
            this.screenMode = 'revive';
            this.ui.renderReviveModal(this.runState, this.metaSave);
          } else {
            this.showEndScreen(false);
          }
        },
        onPauseRequested: () => {
          this.handleTogglePause();
        }
      });
    };

    bindScene(this.scene);

    const containerEl = document.getElementById('game-container');
    const getRenderDpr = (): number => Math.min(Math.max(window.devicePixelRatio || 1, 1), 2);
    const initDpr = getRenderDpr();
    const initW = Math.max(320, containerEl?.clientWidth || window.innerWidth || 1280);
    const initH = Math.max(240, containerEl?.clientHeight || window.innerHeight || 720);
    const preferredRenderer = pickSafePhaserRenderer(initW, initH);
    const makeConfig = (rendererType: number, sc: ArenaScene): Phaser.Types.Core.GameConfig => ({
      type: rendererType,
      parent: 'game-container',
      width: Math.round(initW * initDpr),
      height: Math.round(initH * initDpr),
      backgroundColor: '#07090f',
      pixelArt: false,
      antialias: true,
      roundPixels: false,
      powerPreference: 'high-performance',
      disablePreFX: true,
      disablePostFX: true,
      fps: {
        target: 60,
        smoothStep: true
      },
      input: {
        gamepad: true
      },
      scale: {
        mode: Phaser.Scale.NONE,
        width: Math.round(initW * initDpr),
        height: Math.round(initH * initDpr)
      },
      scene: [sc]
    });

    try {
      this.game = new Phaser.Game(makeConfig(preferredRenderer, this.scene));
    } catch (err) {
      console.warn('[AbyssArena] Renderer init fallback to Canvas2D:', err);
      if (containerEl) containerEl.innerHTML = '';
      this.scene = new ArenaScene();
      bindScene(this.scene);
      this.game = new Phaser.Game(makeConfig(Phaser.CANVAS, this.scene));
    }

    this.installViewportAndOrientationSync();
    this.installNativeAppLifecycle();

    window.addEventListener('keydown', (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      if (
        this.screenMode === 'shop' ||
        this.screenMode === 'wavereport' ||
        this.screenMode === 'levelup' ||
        this.screenMode === 'pact' ||
        this.screenMode === 'chest'
      ) {
        ev.preventDefault();
        this.ui.toggleLeaveRunModal();
      }
    });
  }

  private installViewportAndOrientationSync(): void {
    let portraitDismissed = false;
    let resizeTimer: number | null = null;
    const isNativeCapacitor = Boolean(
      (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
    );

    const ensureGuardEl = (): HTMLElement => {
      let guard = document.getElementById('portrait-rotate-guard');
      if (!guard) {
        guard = document.createElement('div');
        guard.id = 'portrait-rotate-guard';
        guard.className = 'portrait-rotate-guard';
        document.getElementById('app')?.appendChild(guard);
      }
      return guard;
    };

    const tryLockLandscape = async (): Promise<void> => {
      try {
        const docEl = document.documentElement as HTMLElement & {
          webkitRequestFullscreen?: () => Promise<void>;
        };
        if (!document.fullscreenElement) {
          if (docEl.requestFullscreen) await docEl.requestFullscreen().catch(() => {});
          else if (docEl.webkitRequestFullscreen) await docEl.webkitRequestFullscreen().catch(() => {});
        }
        const ori = screen.orientation as ScreenOrientation & { lock?: (type: string) => Promise<void> };
        if (ori?.lock) {
          await ori.lock('landscape').catch(() => {});
        }
      } catch {
        // Ignore browser restriction errors (e.g. iOS Safari)
      }
    };

    const syncNow = () => {
      const container = document.getElementById('game-container');
      const vv = window.visualViewport;
      const w = Math.max(320, Math.round(container?.clientWidth || vv?.width || window.innerWidth || 1280));
      const h = Math.max(240, Math.round(container?.clientHeight || vv?.height || window.innerHeight || 720));

      const isTouch = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
      const isLandscape = w >= h;
      const isMobileLandscape = isLandscape && (h <= 560 || (isTouch && h <= 640));
      const isMobilePortrait = !isLandscape && w <= 760 && isTouch;

      document.body.classList.toggle('is-touch-device', isTouch);
      document.body.classList.toggle('is-mobile-landscape', isMobileLandscape);
      document.body.classList.toggle('is-mobile-portrait', isMobilePortrait);

      const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2);
      const targetW = Math.round(w * dpr);
      const targetH = Math.round(h * dpr);
      if (this.game?.canvas) {
        this.game.canvas.style.width = `${w}px`;
        this.game.canvas.style.height = `${h}px`;
        this.game.canvas.style.display = 'block';
      }
      if (this.game?.scale) {
        if (this.game.scale.width !== targetW || this.game.scale.height !== targetH) {
          this.game.scale.resize(targetW, targetH);
        }
        this.game.scale.refresh();
      }

      if (isLandscape) {
        portraitDismissed = false;
      }

      // Show a clean rotation helper on mobile web browsers held in portrait (Android APK forces landscape natively)
      const guard = ensureGuardEl();
      if (isMobilePortrait && !isNativeCapacitor && !portraitDismissed) {
        guard.innerHTML = `
          <div class="portrait-guard-card">
            <div class="portrait-phone-ico">📱↻</div>
            <div class="portrait-guard-title">${t('请横屏游玩《深渊裂隙》', 'Rotate to Landscape')}</div>
            <div class="portrait-guard-sub">${t('横屏模式下可获得完整视野与最佳摇杆技能手感', 'Landscape mode gives full arena visibility and ergonomic touch controls')}</div>
            <div class="portrait-guard-actions">
              <button class="btn btn-primary" id="btn-force-landscape">🔄 ${t('一键横屏全屏', 'Enter Landscape')}</button>
              <button class="btn btn-sm" id="btn-ignore-portrait">${t('仍以竖屏继续', 'Continue in Portrait')}</button>
            </div>
          </div>
        `;
        guard.classList.add('visible');
        guard.querySelector('#btn-force-landscape')?.addEventListener('click', () => {
          void tryLockLandscape().finally(() => scheduleSync());
        });
        guard.querySelector('#btn-ignore-portrait')?.addEventListener('click', () => {
          portraitDismissed = true;
          guard.classList.remove('visible');
        });
      } else {
        guard.classList.remove('visible');
      }
    };

    const scheduleSync = () => {
      syncNow();
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resizeTimer = null;
        syncNow();
      }, 160);
    };

    window.addEventListener('resize', scheduleSync);
    window.addEventListener('orientationchange', scheduleSync);
    document.addEventListener('fullscreenchange', scheduleSync);
    window.visualViewport?.addEventListener('resize', scheduleSync);

    // Opportunistically lock landscape on first tap in mobile browsers when fullscreen is active
    window.addEventListener(
      'pointerdown',
      () => {
        if (document.fullscreenElement) {
          const ori = screen.orientation as ScreenOrientation & { lock?: (type: string) => Promise<void> };
          void ori?.lock?.('landscape')?.catch(() => {});
        }
      },
      { passive: true }
    );

    scheduleSync();
  }

  private installNativeAppLifecycle(): void {
    const onBackground = () => {
      sound.setBackgroundMute(true);
      if (this.screenMode === 'combat' && !this.isPaused) {
        this.handleTogglePause();
      }
    };

    const onForeground = () => {
      sound.setBackgroundMute(false);
    };

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) onBackground();
      else onForeground();
    });

    if (!Capacitor.isNativePlatform()) return;

    void CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) onForeground();
      else onBackground();
    }).catch(() => {});

    void CapApp.addListener('backButton', () => {
      // 1. Close any open overlay / sub-modal (settings, leave-run, forge, talents, quests, codex)
      if (this.ui.closeTopOverlayOrSubModal(this.metaSave)) {
        return;
      }

      // 2. In active combat, toggle pause menu
      if (this.screenMode === 'combat') {
        this.handleTogglePause();
        return;
      }

      // 3. On inter-wave modals (shop / report / levelup / pact / chest), toggle leave-run confirm
      if (
        this.screenMode === 'shop' ||
        this.screenMode === 'wavereport' ||
        this.screenMode === 'levelup' ||
        this.screenMode === 'pact' ||
        this.screenMode === 'chest'
      ) {
        this.ui.toggleLeaveRunModal();
        return;
      }

      // 4. On revive modal, give up to go to run summary
      if (this.screenMode === 'revive') {
        this.handleGiveUpRevive();
        return;
      }

      // 5. On lobby or game over screen, return to Home
      if (this.screenMode === 'menu' || this.screenMode === 'gameover') {
        this.returnToHome();
        return;
      }

      // 6. On Home screen, double-tap Back within 2s to exit app cleanly
      const now = Date.now();
      if (now - this.lastBackTapAt < 2000) {
        void CapApp.exitApp();
      } else {
        this.lastBackTapAt = now;
        this.ui.showExitToast(t('再按一次返回键退出游戏', 'Press Back again to exit'));
      }
    }).catch(() => {});
  }

  private handleUpgradeTalent(talentId: string): void {
    if (upgradeTalent(this.metaSave, talentId)) {
      sound.merge();
      this.refreshCurrentMetaScreen(t('✨ 天赋强化成功！', '✨ Talent upgraded!'));
    }
  }

  private async handleAdUpgradeTalent(talentId: string): Promise<void> {
    if (adManager.getDailyTalentFreeUpgradeAdsLeft() <= 0) {
      this.refreshCurrentMetaScreen(t('今日免费广告升阶次数已用完', 'Daily free ad talent upgrades reached'));
      return;
    }
    const rawT = META_TALENTS.find((x) => x.id === talentId);
    const tName = rawT ? locTalent(rawT).name : talentId;
    const res = await adManager.showRewardedAd({
      placementName: 'talent_free_upgrade',
      title: t(`免费升级天赋 · ${tName}`, `Free Talent Upgrade · ${tName}`),
      rewardText: t(`直接提升「${tName}」+1 级（不消耗魂晶）`, `Upgrade "${tName}" +1 Rank (0 Shards)`)
    });
    if (!res.rewarded) {
      this.refreshCurrentMetaScreen(
        t('广告未完整观看，未能免费升级天赋。', 'Ad skipped early — talent upgrade not granted.')
      );
      return;
    }
    if (upgradeTalentFreeByAd(this.metaSave, talentId)) {
      adManager.consumeDailyTalentFreeUpgradeAd();
      sound.merge();
      this.refreshCurrentMetaScreen(
        t(`🎬 广告奖励已到账：「${tName}」免费提升 +1 级！`, `🎬 Ad Reward: "${tName}" upgraded +1 Rank for free!`)
      );
    }
  }

  private async handleAdGrantTalentShards(): Promise<void> {
    if (adManager.getDailyTalentShardAdsLeft() <= 0) {
      this.refreshCurrentMetaScreen(t('今日广告魂晶补给次数已用完', 'Daily ad Shard supply limit reached'));
      return;
    }
    const amt = MONETIZATION_RULES.DAILY_TALENT_AD_SHARDS_AMOUNT;
    const res = await adManager.showRewardedAd({
      placementName: 'talent_shard_supply',
      title: t('深渊魂晶补给广告', 'Soul Shard Supply Ad'),
      rewardText: t(`立即获得 +${amt} 💎 魂晶`, `Receive +${amt} 💎 Soul Shards`)
    });
    if (!res.rewarded) {
      this.refreshCurrentMetaScreen(
        t('广告提前关闭，未发放魂晶补给。', 'Ad dismissed early — Soul Shards not granted.')
      );
      return;
    }
    adManager.consumeDailyTalentShardAd();
    grantSoulShards(this.metaSave, amt);
    sound.pickupGold();
    this.refreshCurrentMetaScreen(
      t(`🎬 观影完成！已获得 +${amt} 💎 魂晶补给！`, `🎬 Ad Complete! Received +${amt} 💎 Soul Shards!`)
    );
  }

  private refreshCurrentMetaScreen(toastMsg = ''): void {
    this.ui.setTalentsToast(toastMsg);
    if (this.screenMode === 'home') this.ui.renderHome(this.metaSave);
    else this.ui.renderMenu(this.metaSave);
  }

  private handleResetTalents(): void {
    const refunded = resetAllTalents(this.metaSave);
    if (refunded > 0) {
      sound.pickupGold();
      this.refreshCurrentMetaScreen(t(`♻️ 已返还 ${refunded} 魂晶`, `♻️ Refunded ${refunded} Shards`));
    }
  }

  private handleReviveWithGold(): void {
    if (!this.runState || this.screenMode !== 'revive') return;
    const { goldCost } = getReviveCosts(this.runState.wave, this.runState.revivesUsed);
    if (this.runState.gold < goldCost) {
      this.ui.renderReviveModal(
        this.runState,
        this.metaSave,
        t('金币不足！可使用魂晶或免费观看广告复活。', 'Not enough Gold! Use Shards or watch an Ad to revive free.')
      );
      return;
    }
    this.runState.gold -= goldCost;
    this.runState.revivesUsed += 1;
    this.ui.dismissReviveModal();
    this.screenMode = 'combat';
    this.scene.revivePlayer();
  }

  private handleReviveWithShards(): void {
    if (!this.runState || this.screenMode !== 'revive') return;
    const { shardCost } = getReviveCosts(this.runState.wave, this.runState.revivesUsed);
    if (!spendSoulShards(this.metaSave, shardCost)) {
      this.ui.renderReviveModal(
        this.runState,
        this.metaSave,
        t('魂晶不足！点击下方观看广告即可免费满血复活。', 'Not enough Shards! Watch a Rewarded Ad below to revive free.')
      );
      return;
    }
    this.runState.revivesUsed += 1;
    this.ui.dismissReviveModal();
    this.screenMode = 'combat';
    this.scene.revivePlayer();
  }

  private async handleReviveWithAd(): Promise<void> {
    if (!this.runState || this.screenMode !== 'revive') return;
    const res = await adManager.showRewardedAd({
      placementName: 'battle_revive',
      title: t('深渊圣光 · 濒死复活', 'Abyss Revival · Second Chance'),
      rewardText: t('满血满蓝 + 3.5 秒无敌清屏，继续当前波次！', 'Full HP/MP + 3.5s Invulnerability Shockwave!')
    });
    if (!this.runState || this.screenMode !== 'revive') return;
    if (!res.rewarded) {
      this.ui.renderReviveModal(
        this.runState,
        this.metaSave,
        t('⚠️ 广告提前关闭，未触发复活。完整观看即可免费复活！', '⚠️ Ad skipped early — revive canceled. Watch fully to revive free!')
      );
      return;
    }
    this.runState.revivesUsed += 1;
    this.ui.dismissReviveModal();
    this.screenMode = 'combat';
    this.scene.revivePlayer();
  }

  private handleGiveUpRevive(): void {
    this.ui.dismissReviveModal();
    this.showEndScreen(false);
  }

  private openLobby(): void {
    this.isPaused = false;
    this.screenMode = 'menu';
    this.ui.renderMenu(this.metaSave);
  }

  private returnToHome(): void {
    this.isPaused = false;
    this.screenMode = 'home';
    this.scene.stopCombat();
    this.ui.renderHome(this.metaSave);
  }

  private startNewRun(
    heroId: string,
    mapId: string,
    difficultyId: DifficultyId,
    runMode: RunModeId
  ): void {
    const safeHeroId = isHeroUnlocked(this.metaSave, heroId) ? heroId : 'paladin';
    this.isPaused = false;
    this.lastRunSummary = null;
    this.waveReportPending = false;
    this.runState = createInitialRunState(
      safeHeroId,
      mapId,
      difficultyId,
      runMode,
      this.metaSave,
      sound.muted
    );
    this.launchCurrentWave();
  }

  private launchCurrentWave(): void {
    if (!this.runState) return;
    this.isPaused = false;
    this.screenMode = 'combat';
    this.ui.mountCombatHud(this.runState);
    const isBoss =
      this.runState.isEndless
        ? this.runState.wave % 10 === 0
        : this.runState.runMode === 'expedition_20'
        ? this.runState.wave === 10 || this.runState.wave >= 20
        : this.runState.wave >= this.runState.totalWaves;
    this.ui.triggerWaveTransition(isBoss);
    this.scene.startWave(this.runState);
  }

  private handleDismissWaveReport(): void {
    this.waveReportPending = false;
    this.proceedPostWaveFlow();
  }

  private handleSelectPact(pact: AbyssPactOption): void {
    if (!this.runState) return;
    sound.merge();
    applyAbyssPact(this.runState, pact);
    this.runState.pendingPactEvent = false;
    this.currentPacts = [];
    this.proceedPostWaveFlow();
  }

  private handleSkipPact(): void {
    if (!this.runState) return;
    this.runState.pendingPactEvent = false;
    this.currentPacts = [];
    this.proceedPostWaveFlow();
  }

  private proceedPostWaveFlow(): void {
    if (!this.runState) return;

    // 1. Brotato-style Wave Loot Ledger (Earned vs Lost!)
    if (this.waveReportPending && this.runState.lastWaveReport) {
      this.screenMode = 'wavereport';
      this.ui.renderWaveReport(this.runState, this.runState.lastWaveReport);
      return;
    }

    // 2. Elite Golden Chests
    if (this.runState.pendingChestBonuses > 0) {
      this.runState.pendingChestBonuses -= 1;
      const reward = openFreeChestReward(this.runState, this.metaSave);
      this.lastChestReward = reward;
      this.screenMode = 'chest';
      sound.merge();
      this.ui.renderChestReward(reward.relicId, reward.bonusGold, this.runState.pendingChestBonuses);
      return;
    }

    // 3. Every-5-Waves Abyss Black Market Pact Event
    if (this.runState.pendingPactEvent) {
      this.currentPacts = generateAbyssPacts(this.runState.wave);
      this.screenMode = 'pact';
      this.ui.renderPactModal(this.runState, this.currentPacts);
      return;
    }

    // 4. Level-Up Stat Cards (filtered for hero restrictions & disabled stats)
    if (this.runState.pendingLevelUps > 0) {
      const eff = computeEffectiveStats(this.runState);
      this.upgradeRerollCost = 5 + this.runState.wave;
      this.currentUpgradeCards = generateUpgradeCards(
        this.runState.wave,
        eff.luck,
        3,
        this.runState.heroId,
        this.runState.unarmedChallenge
      );
      this.screenMode = 'levelup';
      this.ui.renderLevelUp(this.runState, this.currentUpgradeCards, this.upgradeRerollCost);
      return;
    }

    // 5. Abyss Merchant Shop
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
    this.currentUpgradeCards = generateUpgradeCards(
      this.runState.wave,
      eff.luck,
      3,
      this.runState.heroId,
      this.runState.unarmedChallenge
    );
    sound.pickupGold();
    this.ui.renderLevelUp(this.runState, this.currentUpgradeCards, this.upgradeRerollCost);
  }

  private handleBuyOffer(uid: string): void {
    if (!this.runState) return;
    const res = buyShopOffer(this.runState, uid, false);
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

  private async handleAdClaimOffer(uid: string): Promise<void> {
    if (!this.runState) return;
    if (this.runState.shopAdClaimUsedWave === this.runState.wave) {
      this.ui.renderShop(this.runState, t('本波已使用过免费广告领取商品！', 'Free ad item claim already used this wave!'));
      return;
    }
    const offer = this.runState.shopOffers.find((o) => o.uid === uid && !o.purchased);
    if (!offer) return;
    const itemName =
      offer.kind === 'weapon'
        ? locWeapon(getWeaponById(offer.itemId)).name
        : offer.kind === 'relic'
        ? locRelic(getRelicById(offer.itemId)).name
        : t('猩红生命圣药', 'Crimson Potion');
    const res = await adManager.showRewardedAd({
      placementName: `shop_claim_${offer.kind}`,
      title: t(`商店赞助 · 免费领取 ${itemName}`, `Shop Sponsor · Free ${itemName}`),
      rewardText: t(`不花金币，直接获得【${itemName}】`, `Claim [${itemName}] for 0 Gold`)
    });
    if (!this.runState || this.screenMode !== 'shop') return;
    if (!res.rewarded) {
      this.ui.renderShop(
        this.runState,
        t('⚠️ 广告提前退出，未领取免费商品。', '⚠️ Ad skipped early — free item not claimed.')
      );
      return;
    }
    const buyRes = buyShopOffer(this.runState, uid, true);
    if (!buyRes.ok) {
      this.ui.renderShop(this.runState, buyRes.reason ?? t('无法领取', 'Cannot claim'));
      return;
    }
    this.runState.shopAdClaimUsedWave = this.runState.wave;
    if (buyRes.healed) {
      sound.levelUp();
      this.ui.renderShop(
        this.runState,
        t(`🎬 广告赞助成功！免费饮用圣药回复 +${buyRes.healed} HP！`, `🎬 Ad Sponsored! Free Potion (+${buyRes.healed} HP)!`)
      );
    } else if (buyRes.merged) {
      sound.merge();
      this.ui.renderShop(
        this.runState,
        t(`🎬 广告赞助成功！免费领取【${itemName}】并自动升阶合成！`, `🎬 Ad Sponsored! Claimed [${itemName}] & Auto-Merged!`)
      );
    } else {
      sound.buy();
      this.ui.renderShop(
        this.runState,
        t(`🎬 广告赞助成功！免费获得【${itemName}】！`, `🎬 Ad Sponsored! Free [${itemName}] acquired!`)
      );
    }
  }

  private async handleAdShopGold(): Promise<void> {
    if (!this.runState) return;
    if (this.runState.shopAdGoldUsedWave === this.runState.wave) return;
    const bonusGold =
      MONETIZATION_RULES.SHOP_AD_GOLD_BASE + this.runState.wave * MONETIZATION_RULES.SHOP_AD_GOLD_PER_WAVE;
    const res = await adManager.showRewardedAd({
      placementName: 'shop_gold_supply',
      title: t('深渊行商 · 战备金币赞助', 'Abyss Merchant · Gold Supply'),
      rewardText: t(`立即获得 +${bonusGold} 🪙 战备金币`, `Receive +${bonusGold} 🪙 Bonus Gold`)
    });
    if (!this.runState || this.screenMode !== 'shop') return;
    if (!res.rewarded) {
      this.ui.renderShop(
        this.runState,
        t('⚠️ 广告未完整观看，未发放赞助金币。', '⚠️ Ad skipped early — bonus gold not granted.')
      );
      return;
    }
    this.runState.shopAdGoldUsedWave = this.runState.wave;
    this.runState.gold += bonusGold;
    this.runState.totalGoldEarned += bonusGold;
    sound.pickupGold();
    this.ui.renderShop(
      this.runState,
      t(`🎬 战备赞助到账！获得 +${bonusGold} 🪙 金币！`, `🎬 Gold Supply received: +${bonusGold} 🪙!`)
    );
  }

  private handleToggleLock(uid: string): void {
    if (!this.runState) return;
    toggleLockOffer(this.runState, uid);
    this.ui.renderShop(this.runState);
  }

  private handleRerollShop(): void {
    if (!this.runState) return;
    if (rerollShop(this.runState, false, this.metaSave)) {
      sound.pickupGold();
      this.ui.renderShop(this.runState);
    }
  }

  private async handleAdRerollShop(): Promise<void> {
    if (!this.runState) return;
    if (this.runState.shopAdRerollUsedWave === this.runState.wave) return;
    const res = await adManager.showRewardedAd({
      placementName: 'shop_free_reroll',
      title: t('行商货架 · 免费刷新', 'Merchant Shop · Free Reroll'),
      rewardText: t('免费刷新商店货架（不消耗金币、不涨刷新费）', 'Free shop refresh (0 Gold, no cost increase)')
    });
    if (!this.runState || this.screenMode !== 'shop') return;
    if (!res.rewarded) {
      this.ui.renderShop(
        this.runState,
        t('⚠️ 广告提前关闭，未刷新货架。', '⚠️ Ad skipped early — shop not refreshed.')
      );
      return;
    }
    this.runState.shopAdRerollUsedWave = this.runState.wave;
    rerollShop(this.runState, true, this.metaSave);
    sound.pickupGold();
    this.ui.renderShop(this.runState, t('🎬 广告赞助：已免费刷新本波货架！', '🎬 Ad Sponsored: Shop refreshed for free!'));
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

  private handleEnchantWeapon(uid: string, lockedEnchantId?: EnchantId): void {
    if (!this.runState) return;
    const res = enchantOwnedWeapon(this.runState, uid, lockedEnchantId, false);
    if (!res.ok || !res.enchant) {
      this.ui.renderShop(this.runState, res.reason ?? t('金币不足，无法附魔', 'Not enough gold to enchant'));
      return;
    }
    const enc = locEnchantInstance(res.enchant);
    const tName = getTierName(res.enchant.tier, TIER_META[res.enchant.tier].name);
    sound.merge();
    this.ui.renderShop(
      this.runState,
      t(
        `🔨 锻造成功：【${tName} · ${enc.icon}${enc.name}】(${enc.desc})！`,
        `🔨 Forged: [${tName} · ${enc.icon}${enc.name}] (${enc.desc})!`
      )
    );
  }

  private async handleAdEnchantWeapon(uid: string): Promise<void> {
    if (!this.runState) return;
    if (this.runState.shopAdForgeUsedWave === this.runState.wave) return;
    const wpn = this.runState.weapons.find((w) => w.uid === uid);
    if (!wpn) return;
    const wName = locWeapon(getWeaponById(wpn.defId)).name;
    const res = await adManager.showRewardedAd({
      placementName: 'forge_free_enchant',
      title: t(`铁匠炉赞助 · 免费附魔 ${wName}`, `Blacksmith Sponsor · Free Enchant`),
      rewardText: t(`为【${wName}】免费进行一次随机品质附魔`, `Free random-tier enchant for [${wName}]`)
    });
    if (!this.runState || this.screenMode !== 'shop') return;
    if (!res.rewarded) {
      this.ui.renderShop(
        this.runState,
        t('⚠️ 广告提前退出，未进行免费附魔。', '⚠️ Ad skipped early — forge canceled.')
      );
      return;
    }
    const encRes = enchantOwnedWeapon(this.runState, uid, undefined, true);
    if (!encRes.ok || !encRes.enchant) {
      this.ui.renderShop(this.runState, encRes.reason ?? t('附魔失败', 'Forge failed'));
      return;
    }
    this.runState.shopAdForgeUsedWave = this.runState.wave;
    const enc = locEnchantInstance(encRes.enchant);
    const tName = getTierName(encRes.enchant.tier, TIER_META[encRes.enchant.tier].name);
    sound.merge();
    this.ui.renderShop(
      this.runState,
      t(
        `🎬 免费附魔成功：【${tName} · ${enc.icon}${enc.name}】(${enc.desc})！`,
        `🎬 Free Ad Forge: [${tName} · ${enc.icon}${enc.name}] (${enc.desc})!`
      )
    );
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

  private handleContinueEndless(): void {
    if (!this.runState) return;
    this.runState.isEndless = true;
    this.runState.totalWaves = 999;
    this.runState.shopRerollCost = 6 + Math.floor(this.runState.wave * 1.2);
    generateShopOffers(this.runState, true, this.metaSave);
    this.waveReportPending = false;
    sound.levelUp();
    this.proceedPostWaveFlow();
  }

  private handleToggleMute(): void {
    const nextMuted = !getSettings().muted;
    updateSettings({ muted: nextMuted });
    if (this.runState) this.runState.muted = nextMuted;
    const btn = document.querySelector('#hud-mute-btn');
    if (btn) btn.textContent = nextMuted ? '🔇' : '🔊';
    if (this.screenMode === 'home') {
      this.ui.renderHome(this.metaSave);
    }
  }

  private handleToggleLang(): void {
    toggleLang();
    if (this.screenMode === 'home') {
      this.ui.renderHome(this.metaSave);
    } else if (this.screenMode === 'menu') {
      this.ui.renderMenu(this.metaSave);
    } else if (this.screenMode === 'combat' && this.runState) {
      this.ui.mountCombatHud(this.runState);
      this.scene.refreshHudAfterLangChange();
    } else if (this.screenMode === 'revive' && this.runState) {
      this.ui.renderReviveModal(this.runState, this.metaSave);
    } else if (this.screenMode === 'wavereport' && this.runState && this.runState.lastWaveReport) {
      this.ui.renderWaveReport(this.runState, this.runState.lastWaveReport);
    } else if (this.screenMode === 'pact' && this.runState) {
      this.ui.renderPactModal(this.runState, this.currentPacts);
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
    } else if (this.screenMode === 'gameover' && this.runState && this.lastRunSummary) {
      const hero = locHero(getHeroById(this.runState.heroId));
      const map = locMap(getMapById(this.runState.mapId));
      const diff = locDifficulty(getDifficultyById(this.runState.difficultyId));
      this.ui.renderGameOver({
        ...this.lastRunSummary,
        heroName: hero.name,
        mapName: map.name,
        difficultyName: diff.name
      });
    }
  }

  private handleTogglePause(): void {
    if (!this.scene.canTogglePause() && !this.isPaused) return;
    this.isPaused = !this.isPaused;
    this.scene.setPaused(this.isPaused);
    this.ui.renderPauseOverlay(this.isPaused, this.runState);
  }

  private returnToMenu(): void {
    this.isPaused = false;
    this.screenMode = 'menu';
    this.scene.stopCombat();
    this.ui.renderMenu(this.metaSave);
  }

  private showEndScreen(victory: boolean): void {
    if (!this.runState) return;
    this.screenMode = 'gameover';
    const hero = locHero(getHeroById(this.runState.heroId));
    const map = locMap(getMapById(this.runState.mapId));
    const diff = locDifficulty(getDifficultyById(this.runState.difficultyId));
    const {
      totalShards,
      rewards,
      newlyUnlockedHeroIds,
      newlyUnlockedWeaponIds,
      newlyUnlockedRelicIds,
      newlyUnlockedBlessingIds
    } = evaluateRunQuestsAndSave(this.metaSave, this.runState, victory);

    const totalPicked = this.runState.totalGoldEarned + this.runState.totalXpCollected;
    const totalMissed = this.runState.totalGoldLost + this.runState.totalXpLost;
    const avgPickupRatePct =
      totalPicked + totalMissed > 0
        ? Math.min(100, Math.round((totalPicked / (totalPicked + totalMissed)) * 100))
        : 100;

    this.lastRunSummary = {
      victory,
      canContinueEndless: victory && !this.runState.isEndless,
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
      totalGoldLost: this.runState.totalGoldLost,
      avgPickupRatePct,
      soulShardsEarned: totalShards,
      completedRewards: rewards,
      newlyUnlockedHeroIds,
      newlyUnlockedWeaponIds,
      newlyUnlockedRelicIds,
      newlyUnlockedBlessingIds,
      damageBySource: { ...this.runState.damageBySource },
      maxCombo: this.runState.maxCombo,
      timeSeconds: this.runState.elapsedSeconds
    };

    this.ui.renderGameOver(this.lastRunSummary);
  }
}

function bootWhenViewportReady(attempt = 0): void {
  if ((window.innerWidth <= 0 || window.innerHeight <= 0) && attempt < 12) {
    setTimeout(() => bootWhenViewportReady(attempt + 1), 30);
    return;
  }
  new GameApp();
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', () => bootWhenViewportReady());
} else {
  bootWhenViewportReady();
}
