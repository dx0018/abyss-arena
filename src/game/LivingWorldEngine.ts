import Phaser from 'phaser';
import { MapDef } from '../types';
import { SpatialHash, SpatialPoint } from './SpatialHash';

export type LivingQualityTier = 'high' | 'medium' | 'low';

interface FoliageTuft {
  x: number;
  y: number;
  bendX: number;
  bendY: number;
  vx: number;
  vy: number;
  blades: number;
  height: number;
  phase: number;
  colorA: number;
  colorB: number;
  accentColor: number;
  hasAccent: boolean;
  rustleCd: number;
}

interface FootprintMark {
  active: boolean;
  x: number;
  y: number;
  angle: number;
  side: number;
  isDash: boolean;
  elapsed: number;
  duration: number;
}

export type GroundScarKind = 'ichor' | 'scorch' | 'frost' | 'toxic' | 'void';

interface GroundScar {
  active: boolean;
  kind: GroundScarKind;
  x: number;
  y: number;
  radius: number;
  color: number;
  seed: number;
  elapsed: number;
  duration: number;
}

interface DebrisChunk {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: number;
  bounces: number;
  elapsed: number;
  duration: number;
}

export interface PillarOcclusionTarget {
  x: number;
  y: number;
  radius: number;
  sprite: Phaser.GameObjects.Image;
}

interface BiomeFoliageStyle {
  colorA: number;
  colorB: number;
  accent: number;
  accentChance: number;
  footprintDark: number;
  footprintRim: number;
  footprintGlow?: number;
  dustColor: number;
  poolColors: [number, number, number];
  kind: 'grass' | 'ash' | 'reed' | 'ice' | 'briar' | 'crystal';
}

const BIOME_STYLES: Record<MapDef['hazardType'], BiomeFoliageStyle> = {
  spores: {
    colorA: 0x1e4d2e,
    colorB: 0x38854c,
    accent: 0x7eff96,
    accentChance: 0.34,
    footprintDark: 0x0b1710,
    footprintRim: 0x3a6144,
    dustColor: 0x62d97b,
    poolColors: [0x1c693a, 0x38bd68, 0x8cff9d],
    kind: 'grass'
  },
  lava: {
    colorA: 0x3b221e,
    colorB: 0x6e3124,
    accent: 0xff8c36,
    accentChance: 0.42,
    footprintDark: 0x170b0a,
    footprintRim: 0x663022,
    footprintGlow: 0xff7029,
    dustColor: 0xff9142,
    poolColors: [0x8c1e0c, 0xe84d1a, 0xffc64d],
    kind: 'ash'
  },
  sand: {
    colorA: 0x785b28,
    colorB: 0xb88f44,
    accent: 0xffe082,
    accentChance: 0.28,
    footprintDark: 0x382811,
    footprintRim: 0xc9a35b,
    dustColor: 0xf2ca74,
    poolColors: [0x8c631c, 0xd9a136, 0xffe48a],
    kind: 'reed'
  },
  frost: {
    colorA: 0x3a6f8f,
    colorB: 0x7ac8e6,
    accent: 0xdbf8ff,
    accentChance: 0.48,
    footprintDark: 0x1b3b54,
    footprintRim: 0xbfefff,
    dustColor: 0xcff5ff,
    poolColors: [0x1d5b82, 0x45b8e6, 0xb8f4ff],
    kind: 'ice'
  },
  blood: {
    colorA: 0x3d1322,
    colorB: 0x7d1e3b,
    accent: 0xff4d73,
    accentChance: 0.4,
    footprintDark: 0x1c070e,
    footprintRim: 0x80243d,
    dustColor: 0xff597a,
    poolColors: [0x5c0e22, 0xb81c43, 0xff6b8c],
    kind: 'briar'
  },
  void: {
    colorA: 0x321c5c,
    colorB: 0x6b3da8,
    accent: 0xd98bff,
    accentChance: 0.5,
    footprintDark: 0x140a29,
    footprintRim: 0x8c52d9,
    footprintGlow: 0xc77dff,
    dustColor: 0xd694ff,
    poolColors: [0x3d1975, 0x8b46d9, 0xe8b5ff],
    kind: 'crystal'
  }
};

const MAX_FOOTPRINTS = 96;
const MAX_SCARS = 64;
const MAX_DEBRIS = 110;

/**
 * Interactive Living World subsystem inspired by classic 2D pixel game-feel techniques:
 * - Interactive swaying tall grass & biome foliage driven by traveling wind waves + entity physics
 * - See-through pillar occlusion (smooth alpha fade + crisp hero silhouette overlay)
 * - Biome-matched footprints & dash skid trails (snow/sand/ash/rune tracks)
 * - Persistent fading ground combat scars (scorch/frost/toxic/ichor)
 * - Bouncy 2.5D pixel debris / shatter chunks with floor shadows on enemy hits & deaths
 * - Color-cycled animated sanctuary pools & centerpiece water/magma/astral ripples
 *
 * Strictly viewport-culled and zero-allocation per frame for locked 60 FPS on APK & Steam PC.
 */
export class LivingWorldEngine {
  private scene: Phaser.Scene | null = null;
  private groundDetailGfx: Phaser.GameObjects.Graphics | null = null;
  private foliageGfx: Phaser.GameObjects.Graphics | null = null;
  private debrisGfx: Phaser.GameObjects.Graphics | null = null;
  private heroSilhouette: Phaser.GameObjects.Image | null = null;

  private mapDef: MapDef | null = null;
  private style: BiomeFoliageStyle = BIOME_STYLES.spores;
  private foliageEnabled = true;
  private quality: LivingQualityTier = 'high';

  private tufts: FoliageTuft[] = [];
  private footprints: FootprintMark[] = [];
  private footprintCursor = 0;
  private scars: GroundScar[] = [];
  private scarCursor = 0;
  private debris: DebrisChunk[] = [];
  private debrisCursor = 0;

  private stepAccumDist = 0;
  private stepSide = 1;
  private lastHeroX = 0;
  private lastHeroY = 0;
  private silhouetteAlpha = 0;

  private readonly scratchNearby: SpatialPoint[] = [];

  constructor() {
    for (let i = 0; i < MAX_FOOTPRINTS; i++) {
      this.footprints.push({ active: false, x: 0, y: 0, angle: 0, side: 1, isDash: false, elapsed: 0, duration: 4.5 });
    }
    for (let i = 0; i < MAX_SCARS; i++) {
      this.scars.push({ active: false, kind: 'ichor', x: 0, y: 0, radius: 18, color: 0x000000, seed: 0, elapsed: 0, duration: 12 });
    }
    for (let i = 0; i < MAX_DEBRIS; i++) {
      this.debris.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 4, color: 0xffffff, bounces: 0, elapsed: 0, duration: 0.7 });
    }
  }

  public bindScene(scene: Phaser.Scene): void {
    this.destroy();
    this.scene = scene;
    this.groundDetailGfx = scene.add.graphics().setDepth(5.4);
    this.foliageGfx = scene.add.graphics().setDepth(7.6);
    this.debrisGfx = scene.add.graphics().setDepth(39.6);
  }

  public setConfig(foliageEnabled: boolean, quality: LivingQualityTier): void {
    this.foliageEnabled = foliageEnabled;
    this.quality = quality;
    if (!foliageEnabled) {
      this.foliageGfx?.clear();
    }
  }

  public configureMap(
    map: MapDef,
    pillars: ReadonlyArray<{ x: number; y: number; radius: number }>,
    heroSpriteKey: string,
    heroAccentHex: number,
    heroX: number,
    heroY: number
  ): void {
    this.mapDef = map;
    this.style = BIOME_STYLES[map.hazardType] ?? BIOME_STYLES.spores;
    this.clearTransient();
    this.lastHeroX = heroX;
    this.lastHeroY = heroY;
    this.stepAccumDist = 0;
    this.silhouetteAlpha = 0;

    // Create crisp see-through hero silhouette sprite (hidden unless occluded behind a pillar!)
    this.heroSilhouette?.destroy();
    if (this.scene) {
      this.heroSilhouette = this.scene.add
        .image(heroX, heroY, `${heroSpriteKey}_0`)
        .setDepth(39.4)
        .setVisible(false)
        .setAlpha(0)
        .setTintFill(heroAccentHex);
    }

    // Generate organic clusters of interactive foliage across the arena
    this.tufts.length = 0;
    const w = map.arenaWidth;
    const h = map.arenaHeight;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const pad = 110;
    const targetClusters = 32;

    // Deterministic-ish organic cluster seeding (4-5 tufts per cluster = ~130 tufts, only ~25 on screen!)
    for (let c = 0; c < targetClusters; c++) {
      let baseX = pad + Math.random() * (w - pad * 2);
      let baseY = pad + Math.random() * (h - pad * 2);
      // Keep arena spawn center clear
      if (Math.hypot(baseX - cx, baseY - cy) < 165) {
        baseX += baseX >= cx ? 190 : -190;
      }

      const countInCluster = 3 + ((c * 7) % 3);
      for (let k = 0; k < countInCluster; k++) {
        const tx = Phaser.Math.Clamp(baseX + (Math.random() - 0.5) * 115, pad, w - pad);
        const ty = Phaser.Math.Clamp(baseY + (Math.random() - 0.5) * 86, pad, h - pad);

        let blocked = false;
        for (let p = 0; p < pillars.length; p++) {
          const pil = pillars[p];
          const dx = tx - pil.x;
          const dy = ty - pil.y;
          if (dx * dx + dy * dy < (pil.radius + 26) * (pil.radius + 26)) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;

        this.tufts.push({
          x: Math.round(tx),
          y: Math.round(ty),
          bendX: 0,
          bendY: 0,
          vx: 0,
          vy: 0,
          blades: 3 + Math.floor(Math.random() * 3),
          height: 11 + Math.random() * 8,
          phase: Math.random() * Math.PI * 2,
          colorA: this.style.colorA,
          colorB: this.style.colorB,
          accentColor: this.style.accent,
          hasAccent: Math.random() < this.style.accentChance,
          rustleCd: 0
        });
      }
    }
  }

  public clearTransient(): void {
    for (let i = 0; i < MAX_FOOTPRINTS; i++) this.footprints[i].active = false;
    for (let i = 0; i < MAX_SCARS; i++) this.scars[i].active = false;
    for (let i = 0; i < MAX_DEBRIS; i++) this.debris[i].active = false;
    this.groundDetailGfx?.clear();
    this.foliageGfx?.clear();
    this.debrisGfx?.clear();
  }

  /**
   * Stamps a persistent fading combat scar on the arena floor (scorch, frost, toxic, ichor).
   */
  public addGroundScar(x: number, y: number, radius: number, kind: GroundScarKind, color: number, duration = 12): void {
    const slot = this.scars[this.scarCursor];
    this.scarCursor = (this.scarCursor + 1) % MAX_SCARS;
    slot.active = true;
    slot.kind = kind;
    slot.x = Math.round(x);
    slot.y = Math.round(y + 10);
    slot.radius = Math.max(10, Math.min(72, radius));
    slot.color = color;
    slot.seed = Math.random() * 100;
    slot.elapsed = 0;
    slot.duration = this.quality === 'low' ? duration * 0.6 : duration;
  }

  /**
   * Spawns directional bouncy 2.5D pixel debris chunks (enemy shatter, heavy crit chips, crystal shards, dust).
   */
  public spawnDebrisBurst(
    x: number,
    y: number,
    color: number,
    count: number,
    opts?: {
      dirAngle?: number;
      spread?: number;
      speedMin?: number;
      speedMax?: number;
      vzMin?: number;
      vzMax?: number;
      sizeMin?: number;
      sizeMax?: number;
      duration?: number;
    }
  ): void {
    const scaledCount = this.quality === 'low' ? Math.max(1, Math.round(count * 0.45)) : this.quality === 'medium' ? Math.max(1, Math.round(count * 0.72)) : count;
    const spread = opts?.spread ?? Math.PI * 2;
    const dirAngle = opts?.dirAngle ?? 0;
    const sMin = opts?.speedMin ?? 55;
    const sMax = opts?.speedMax ?? 185;
    const vzMin = opts?.vzMin ?? 110;
    const vzMax = opts?.vzMax ?? 230;
    const szMin = opts?.sizeMin ?? 3;
    const szMax = opts?.sizeMax ?? 6;
    const dur = opts?.duration ?? 0.68;

    for (let i = 0; i < scaledCount; i++) {
      const slot = this.debris[this.debrisCursor];
      this.debrisCursor = (this.debrisCursor + 1) % MAX_DEBRIS;
      const a = spread >= Math.PI * 1.95 ? Math.random() * Math.PI * 2 : dirAngle + (Math.random() - 0.5) * spread;
      const spd = sMin + Math.random() * (sMax - sMin);
      slot.active = true;
      slot.x = x + (Math.random() - 0.5) * 10;
      slot.y = y + (Math.random() - 0.5) * 8;
      slot.z = 4 + Math.random() * 10;
      slot.vx = Math.cos(a) * spd;
      slot.vy = Math.sin(a) * spd * 0.72;
      slot.vz = vzMin + Math.random() * (vzMax - vzMin);
      slot.size = Math.round(szMin + Math.random() * (szMax - szMin));
      slot.color = color;
      slot.bounces = 0;
      slot.elapsed = 0;
      slot.duration = dur * (0.8 + Math.random() * 0.35);
    }
  }

  /**
   * Pushes radial shockwave wind impulse through nearby interactive foliage!
   */
  public applyShockwaveImpulse(x: number, y: number, radius: number, strength = 1.0): void {
    if (!this.foliageEnabled) return;
    const rSq = radius * radius;
    for (let i = 0; i < this.tufts.length; i++) {
      const t = this.tufts[i];
      const dx = t.x - x;
      if (dx > radius || dx < -radius) continue;
      const dy = t.y - y;
      if (dy > radius || dy < -radius) continue;
      const dSq = dx * dx + dy * dy;
      if (dSq > rSq || dSq < 1) continue;
      const d = Math.sqrt(dSq);
      const falloff = (1 - d / radius) * strength * 190;
      t.vx += (dx / d) * falloff;
      t.vy += (dy / d) * falloff * 0.65;
    }
  }

  /**
   * Spawns biome-matched dash dust / snow / leaf kickup & skid tracks when the player dodges!
   */
  public spawnDashDust(x: number, y: number, dirX: number, dirY: number): void {
    const backAngle = Math.atan2(-dirY, -dirX);
    this.spawnDebrisBurst(x, y + 18, this.style.dustColor, 7, {
      dirAngle: backAngle,
      spread: 1.15,
      speedMin: 45,
      speedMax: 135,
      vzMin: 65,
      vzMax: 145,
      sizeMin: 3,
      sizeMax: 5,
      duration: 0.45
    });
    // Stamp skid track
    this.stampFootprint(x, y + 26, Math.atan2(dirY, dirX), true);
  }

  private stampFootprint(x: number, y: number, angle: number, isDash: boolean): void {
    const slot = this.footprints[this.footprintCursor];
    this.footprintCursor = (this.footprintCursor + 1) % MAX_FOOTPRINTS;
    const perpX = -Math.sin(angle) * 5 * this.stepSide;
    const perpY = Math.cos(angle) * 3.5 * this.stepSide;
    this.stepSide = -this.stepSide;
    slot.active = true;
    slot.x = Math.round(x + perpX);
    slot.y = Math.round(y + perpY);
    slot.angle = angle;
    slot.side = this.stepSide;
    slot.isDash = isDash;
    slot.elapsed = 0;
    slot.duration = this.mapDef?.hazardType === 'frost' || this.mapDef?.hazardType === 'sand' ? 6.5 : 3.8;
  }

  /**
   * Updates See-Through pillar occlusion (fade + crisp hero silhouette) so characters
   * walking behind trees/columns remain 100% readable at all times!
   */
  public updatePillarOcclusion(
    dt: number,
    pillars: ReadonlyArray<PillarOcclusionTarget>,
    heroSprite: Phaser.GameObjects.Image | undefined,
    heroX: number,
    heroY: number,
    bossOrChestPoints: ReadonlyArray<{ x: number; y: number }>,
    bossOrChestCount: number
  ): void {
    let heroOccluded = false;
    const lerp = Math.min(1, dt * 12);

    for (let i = 0; i < pillars.length; i++) {
      const pil = pillars[i];
      let targetAlpha = 1;

      // Hero behind canopy/column?
      if (heroY < pil.y - 2 && heroY > pil.y - 172 && Math.abs(heroX - pil.x) < 76) {
        targetAlpha = 0.36;
        heroOccluded = true;
      } else {
        // Also softly reveal bosses or golden chests tucked behind pillars
        for (let k = 0; k < bossOrChestCount; k++) {
          const pt = bossOrChestPoints[k];
          if (pt.y < pil.y - 2 && pt.y > pil.y - 160 && Math.abs(pt.x - pil.x) < 70) {
            targetAlpha = 0.56;
            break;
          }
        }
      }

      const cur = pil.sprite.alpha;
      if (Math.abs(cur - targetAlpha) > 0.01) {
        pil.sprite.setAlpha(cur + (targetAlpha - cur) * lerp);
      } else if (cur !== targetAlpha) {
        pil.sprite.setAlpha(targetAlpha);
      }
    }

    // Sync crisp see-through hero silhouette ghost!
    const sil = this.heroSilhouette;
    if (sil && heroSprite && heroSprite.active) {
      const goal = heroOccluded ? 0.56 : 0;
      this.silhouetteAlpha += (goal - this.silhouetteAlpha) * Math.min(1, dt * 15);
      if (this.silhouetteAlpha > 0.03) {
        if (sil.texture.key !== heroSprite.texture.key) {
          sil.setTexture(heroSprite.texture.key);
        }
        sil
          .setVisible(true)
          .setPosition(heroSprite.x, heroSprite.y)
          .setScale(heroSprite.scaleX, heroSprite.scaleY)
          .setRotation(heroSprite.rotation)
          .setFlipX(heroSprite.flipX)
          .setAlpha(this.silhouetteAlpha);
      } else if (sil.visible) {
        sil.setVisible(false);
      }
    }
  }

  /**
   * Main per-frame update & batched viewport-culled draw of footprints, ground scars,
   * animated sanctuary pools, swaying interactive foliage, and 2.5D bouncy pixel debris.
   */
  public updateAndDraw(
    dt: number,
    nowSec: number,
    camView: Phaser.Geom.Rectangle,
    heroX: number,
    heroY: number,
    heroDashing: boolean,
    enemyHash: SpatialHash<SpatialPoint>
  ): void {
    // 1. Track player stride distance for biome footprints (Snow cover / Sand / Ash / Moss)
    const moveDx = heroX - this.lastHeroX;
    const moveDy = heroY - this.lastHeroY;
    const moved = Math.hypot(moveDx, moveDy);
    this.lastHeroX = heroX;
    this.lastHeroY = heroY;

    if (moved > 0.2) {
      this.stepAccumDist += moved;
      const stepSpacing = heroDashing ? 16 : 27;
      if (this.stepAccumDist >= stepSpacing) {
        this.stepAccumDist = 0;
        const ang = Math.atan2(moveDy, moveDx);
        this.stampFootprint(heroX, heroY + 26, ang, heroDashing);
        if (
          this.quality !== 'low' &&
          (this.mapDef?.hazardType === 'frost' || this.mapDef?.hazardType === 'sand' || this.mapDef?.hazardType === 'lava') &&
          Math.random() < 0.36
        ) {
          this.spawnDebrisBurst(heroX, heroY + 24, this.style.dustColor, 1, {
            dirAngle: ang + Math.PI,
            spread: 1.1,
            speedMin: 22,
            speedMax: 52,
            vzMin: 40,
            vzMax: 75,
            sizeMin: 2,
            sizeMax: 3,
            duration: 0.34
          });
        }
      }
    }

    const minX = camView.x - 80;
    const maxX = camView.right + 80;
    const minY = camView.y - 80;
    const maxY = camView.bottom + 80;

    // 2. Ground Detail Pass: Animated Sanctuary Pools + Combat Scars + Footprints (single Graphics!)
    const gd = this.groundDetailGfx;
    if (gd) {
      gd.clear();
      this.drawAnimatedSanctuaryPools(gd, nowSec, minX, maxX, minY, maxY);

      // Combat scars
      for (let i = 0; i < MAX_SCARS; i++) {
        const sc = this.scars[i];
        if (!sc.active) continue;
        sc.elapsed += dt;
        if (sc.elapsed >= sc.duration) {
          sc.active = false;
          continue;
        }
        if (sc.x < minX || sc.x > maxX || sc.y < minY || sc.y > maxY) continue;
        const rem = 1 - sc.elapsed / sc.duration;
        const fade = rem < 0.25 ? rem / 0.25 : 1;
        const rw = sc.radius * 2;
        const rh = rw * 0.62;

        if (sc.kind === 'scorch') {
          gd.fillStyle(0x090608, 0.38 * fade);
          gd.fillEllipse(sc.x, sc.y, rw, rh);
          gd.fillStyle(sc.color, 0.18 * fade * rem);
          gd.fillEllipse(sc.x, sc.y, rw * 0.56, rh * 0.56);
        } else if (sc.kind === 'frost') {
          gd.fillStyle(0x88eeff, 0.22 * fade);
          gd.fillEllipse(sc.x, sc.y, rw, rh);
          gd.fillStyle(0xe8fbff, 0.26 * fade);
          gd.fillRect(sc.x - 4, sc.y - 2, 8, 4);
        } else {
          gd.fillStyle(sc.color, 0.24 * fade);
          gd.fillEllipse(sc.x, sc.y, rw, rh);
          // Pixel splatter droplets around scar
          const ox = Math.round(Math.cos(sc.seed) * sc.radius * 0.85);
          const oy = Math.round(Math.sin(sc.seed) * sc.radius * 0.48);
          gd.fillRect(sc.x + ox, sc.y + oy, 4, 3);
          gd.fillRect(sc.x - ox * 0.7, sc.y - oy * 0.8, 3, 3);
        }
      }

      // Footprints & snow/sand tracks
      const fpDark = this.style.footprintDark;
      const fpRim = this.style.footprintRim;
      const fpGlow = this.style.footprintGlow;
      for (let i = 0; i < MAX_FOOTPRINTS; i++) {
        const fp = this.footprints[i];
        if (!fp.active) continue;
        fp.elapsed += dt;
        if (fp.elapsed >= fp.duration) {
          fp.active = false;
          continue;
        }
        if (fp.x < minX || fp.x > maxX || fp.y < minY || fp.y > maxY) continue;
        const rem = 1 - fp.elapsed / fp.duration;
        const alpha = Math.min(1, rem * 1.45);
        const w = fp.isDash ? 9 : 6;
        const h = fp.isDash ? 4 : 4;

        gd.fillStyle(fpRim, 0.28 * alpha);
        gd.fillRect(fp.x - (w >> 1) - 1, fp.y - (h >> 1) + 1, w + 2, h);
        gd.fillStyle(fpDark, 0.46 * alpha);
        gd.fillRect(fp.x - (w >> 1), fp.y - (h >> 1), w, h);
        if (fpGlow !== undefined && rem > 0.45) {
          gd.fillStyle(fpGlow, 0.36 * ((rem - 0.45) / 0.55));
          gd.fillRect(fp.x - 2, fp.y - 1, 4, 2);
        }
      }
    }

    // 3. Interactive Swaying Foliage & Tall Grass (Traveling wind wave + entity spring physics!)
    const fg = this.foliageGfx;
    if (fg) {
      fg.clear();
      if (this.foliageEnabled) {
        const skipStep = this.quality === 'low' ? 2 : 1;
        const springK = 28;
        const damping = Math.pow(0.08, dt);

        for (let i = 0; i < this.tufts.length; i += skipStep) {
          const t = this.tufts[i];
          if (t.x < minX || t.x > maxX || t.y < minY || t.y > maxY) continue;

          if (t.rustleCd > 0) t.rustleCd -= dt;

          // Hero physical parting
          const hdx = t.x - heroX;
          const hdy = t.y - (heroY + 20);
          const hdSq = hdx * hdx + hdy * hdy;
          if (hdSq < 46 * 46 && hdSq > 0.5) {
            const hd = Math.sqrt(hdSq);
            const push = (1 - hd / 46) * (heroDashing ? 260 : 125) * dt * 14;
            t.vx += (hdx / hd) * push;
            t.vy += (hdy / hd) * push * 0.5;
            if (t.rustleCd <= 0 && moved > 1.2 && this.quality !== 'low') {
              t.rustleCd = 0.42;
              this.spawnDebrisBurst(t.x, t.y - 4, t.hasAccent ? t.accentColor : t.colorB, 2, {
                dirAngle: Math.atan2(hdy, hdx),
                spread: 1.4,
                speedMin: 28,
                speedMax: 75,
                vzMin: 48,
                vzMax: 95,
                sizeMin: 2,
                sizeMax: 3,
                duration: 0.38
              });
            }
          }

          // Nearby enemies bend tall grass as they swarm through (fast O(1) spatial hash check!)
          if (this.quality !== 'low') {
            const near = enemyHash.queryRadius(t.x, t.y, 38, this.scratchNearby);
            const checkCap = Math.min(3, near.length);
            for (let k = 0; k < checkCap; k++) {
              const e = near[k];
              const edx = t.x - e.x;
              const edy = t.y - (e.y + 12);
              const edSq = edx * edx + edy * edy;
              if (edSq < 34 * 34 && edSq > 0.5) {
                const ed = Math.sqrt(edSq);
                const push = (1 - ed / 34) * 90 * dt * 12;
                t.vx += (edx / ed) * push;
                t.vy += (edy / ed) * push * 0.5;
              }
            }
          }

          // Spring-damper integration
          t.vx += -t.bendX * springK * dt;
          t.vy += -t.bendY * springK * dt;
          t.vx *= damping;
          t.vy *= damping;
          t.bendX = Phaser.Math.Clamp(t.bendX + t.vx * dt, -14, 14);
          t.bendY = Phaser.Math.Clamp(t.bendY + t.vy * dt, -6, 6);

          // Traveling wind wave across the arena!
          const windWave =
            Math.sin(nowSec * 2.25 + t.x * 0.0046 + t.y * 0.0024 + t.phase) * 3.8 +
            Math.sin(nowSec * 4.1 + t.x * 0.011) * 1.1;
          const tipOffsetX = Math.round(windWave + t.bendX);
          const tipOffsetY = Math.round(t.bendY * 0.45);

          // Subtle ground contact shadow beneath tuft
          fg.fillStyle(0x03050a, 0.3);
          fg.fillRect(t.x - 9, t.y - 1, 18, 4);

          if (this.style.kind === 'crystal') {
            // Void Sanctum: levitating faceted pixel shards that tilt with wave/entities
            const floatY = Math.round(Math.sin(nowSec * 2.8 + t.phase) * 3);
            fg.fillStyle(t.colorA, 0.85);
            fg.fillRect(t.x - 4 + (tipOffsetX >> 1), t.y - 10 + floatY, 8, 9);
            fg.fillStyle(t.colorB, 0.92);
            fg.fillRect(t.x - 2 + tipOffsetX, t.y - 14 + floatY, 5, 8);
            if (t.hasAccent) {
              fg.fillStyle(t.accentColor, 0.85);
              fg.fillRect(t.x - 1 + tipOffsetX, t.y - 16 + floatY, 3, 3);
            }
          } else {
            // Stepped pixel-art blades (3-5 organic stalks)
            const blades = this.quality === 'low' ? Math.min(3, t.blades) : t.blades;
            for (let b = 0; b < blades; b++) {
              const frac = blades > 1 ? b / (blades - 1) - 0.5 : 0;
              const bx = Math.round(t.x + frac * 13);
              const by = t.y + (b & 1 ? 1 : -1);
              const bh = Math.round(t.height * (0.76 + (b % 3) * 0.14));
              const lean = Math.round(tipOffsetX * (0.75 + (b % 2) * 0.35) + frac * 5);

              // Base segment (darker)
              fg.fillStyle(t.colorA, 0.88);
              fg.fillRect(bx - 1, by - (bh >> 1), 3, bh >> 1);
              // Upper bending pixel tip (brighter)
              fg.fillStyle(t.colorB, 0.92);
              fg.fillRect(bx - 1 + (lean >> 1), by - bh + tipOffsetY, 3, (bh >> 1) + 2);
              // Crisp pixel tip highlight / spore / ember / petal / frost glint
              if (t.hasAccent && b === (blades >> 1)) {
                fg.fillStyle(t.accentColor, 0.92);
                fg.fillRect(bx - 1 + lean, by - bh - 2 + tipOffsetY, 3, 3);
              }
            }
          }
        }
      }
    }

    // 4. Bouncy 2.5D Pixel Debris Chunks (zero-alloc single Graphics pass!)
    const dg = this.debrisGfx;
    if (dg) {
      dg.clear();
      const grav = 680;
      for (let i = 0; i < MAX_DEBRIS; i++) {
        const c = this.debris[i];
        if (!c.active) continue;
        c.elapsed += dt;
        if (c.elapsed >= c.duration) {
          c.active = false;
          continue;
        }

        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vz -= grav * dt;
        c.z += c.vz * dt;

        if (c.z <= 0) {
          c.z = 0;
          if (Math.abs(c.vz) > 45 && c.bounces < 2) {
            c.vz = -c.vz * 0.42;
            c.vx *= 0.62;
            c.vy *= 0.62;
            c.bounces++;
          } else {
            c.vz = 0;
            c.vx *= 0.82;
            c.vy *= 0.82;
          }
        }

        if (c.x < minX || c.x > maxX || c.y < minY || c.y > maxY) continue;
        const rem = 1 - c.elapsed / c.duration;
        const alpha = rem < 0.35 ? rem / 0.35 : 1;
        const rx = Math.round(c.x);
        const ry = Math.round(c.y);
        const sz = c.size;

        // Ground shadow beneath bouncing pixel chunk!
        if (c.z > 1) {
          dg.fillStyle(0x03040a, 0.38 * alpha);
          dg.fillRect(rx - (sz >> 1), ry, sz, Math.max(2, sz >> 1));
        }
        // Crisp pixel chunk body + subtle bright top highlight
        const drawY = Math.round(ry - c.z);
        dg.fillStyle(c.color, 0.95 * alpha);
        dg.fillRect(rx - (sz >> 1), drawY - (sz >> 1), sz, sz);
        if (sz >= 4) {
          dg.fillStyle(0xffffff, 0.45 * alpha);
          dg.fillRect(rx - (sz >> 1), drawY - (sz >> 1), Math.max(2, sz - 2), 1);
        }
      }
    }
  }

  /**
   * Color-cycled animated pixel caustics / lava shimmer / frost glints inside the 4 sanctuary
   * pools and centerpiece mosaic (Technique: Layered Water + Color Cycling).
   */
  private drawAnimatedSanctuaryPools(
    g: Phaser.GameObjects.Graphics,
    nowSec: number,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number
  ): void {
    if (!this.mapDef) return;
    const cx = this.mapDef.arenaWidth * 0.5;
    const cy = this.mapDef.arenaHeight * 0.5;
    const [colDeep, colMid, colHi] = this.style.poolColors;
    const cycleIdx = Math.floor(nowSec * 3.5) % 3;

    // 4 outer sanctuary pools
    const pools: Array<[number, number, number]> = [
      [cx, cy, 180],
      [cx - 760, cy - 520, 108],
      [cx + 760, cy - 520, 108],
      [cx - 760, cy + 520, 108],
      [cx + 760, cy + 520, 108]
    ];

    for (let i = 0; i < pools.length; i++) {
      const [px, py, r] = pools[i];
      if (px + r < minX || px - r > maxX || py + r < minY || py - r > maxY) continue;

      // Traveling expanding pixel-stepped energy/water ripple ring
      const phase = (nowSec * 0.42 + i * 0.37) % 1;
      const ringR = r * (0.28 + phase * 0.72);
      const ringAlpha = Math.sin(phase * Math.PI) * 0.24;
      const colA = cycleIdx === 0 ? colHi : cycleIdx === 1 ? colMid : colDeep;
      g.lineStyle(2, colA, ringAlpha);
      g.strokeEllipse(px, py, ringR * 2, ringR * 1.24);

      // 6 crisp shimmering pixel caustic glints cycling palette colors
      const glintCount = this.quality === 'low' ? 3 : 6;
      for (let k = 0; k < glintCount; k++) {
        const a = (k / glintCount) * Math.PI * 2 + nowSec * 0.22 * (i % 2 === 0 ? 1 : -1);
        const dist = r * (0.32 + ((k * 29 + i * 13) % 50) * 0.011);
        const gx = Math.round((px + Math.cos(a) * dist) * 0.25) * 4;
        const gy = Math.round((py + Math.sin(a) * dist * 0.62) * 0.25) * 4;
        const shimmer = 0.5 + 0.5 * Math.sin(nowSec * 4.2 + k * 1.9 + i);
        if (shimmer < 0.35) continue;
        const c = (k + cycleIdx) % 3 === 0 ? colHi : colMid;
        g.fillStyle(c, (shimmer - 0.3) * 0.46);
        g.fillRect(gx - 3, gy - 1, 6, 3);
      }
    }
  }

  public destroy(): void {
    this.groundDetailGfx?.destroy();
    this.groundDetailGfx = null;
    this.foliageGfx?.destroy();
    this.foliageGfx = null;
    this.debrisGfx?.destroy();
    this.debrisGfx = null;
    this.heroSilhouette?.destroy();
    this.heroSilhouette = null;
    this.tufts.length = 0;
    this.scene = null;
  }
}
