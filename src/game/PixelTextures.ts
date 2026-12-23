import Phaser from 'phaser';
import { MapDef } from '../types';
import { WEAPON_DRAWERS } from './WeaponArt';

const iconDataUrls: Record<string, string> = {};

export function getSpriteDataUrl(key: string): string {
  return iconDataUrls[key] ?? '';
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return [c, ctx];
}

function registerStaticSprite(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): void {
  const [canvas, ctx] = makeCanvas(w, h);
  draw(ctx, w, h);
  iconDataUrls[key] = canvas.toDataURL('image/png');
  if (scene.textures.exists(key)) scene.textures.remove(key);
  scene.textures.addCanvas(key, canvas);
}

/**
 * Registers a 4-frame animated character/monster (`key`, `key_0`, `key_1`, `key_2`, `key_3`)
 * so entities have lively walking legs, swinging arms/weapons, flapping wings, and billowing capes!
 */
function registerAnimatedEntity(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  drawFrame: (ctx: CanvasRenderingContext2D, phase: number, frameIdx: number) => void
): void {
  for (let f = 0; f < 4; f++) {
    const phase = (f / 4) * Math.PI * 2;
    const [canvas, ctx] = makeCanvas(w, h);
    drawFrame(ctx, phase, f);
    const frameKey = `${key}_${f}`;
    if (scene.textures.exists(frameKey)) scene.textures.remove(frameKey);
    scene.textures.addCanvas(frameKey, canvas);
    if (f === 0) {
      iconDataUrls[key] = canvas.toDataURL('image/png');
      if (scene.textures.exists(key)) scene.textures.remove(key);
      const [baseCanvas, baseCtx] = makeCanvas(w, h);
      baseCtx.drawImage(canvas, 0, 0);
      scene.textures.addCanvas(key, baseCanvas);
    }
  }
}

function drawGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 0.45): void {
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function ink(
  ctx: CanvasRenderingContext2D,
  fill: string | CanvasGradient,
  lineWidth = 2.5,
  stroke = '#090b12'
): void {
  ctx.fillStyle = fill;
  ctx.fill();
  if (lineWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

// =========================================================
// 1. ARTICULATED 4-FRAME HERO MODELS (80x80 Chibi Dark Fantasy)
// =========================================================
function drawHeroPaladin(ctx: CanvasRenderingContext2D, phase: number): void {
  const stride = Math.sin(phase) * 5;
  const bob = Math.abs(Math.sin(phase)) * -2;
  const capeSway = Math.cos(phase) * 4;

  drawGlow(ctx, 40, 42, 34, '#ffd452', 0.24);

  // Royal Crimson & Sapphire Flowing Cape
  ctx.beginPath();
  ctx.moveTo(24, 34 + bob);
  ctx.quadraticCurveTo(13 + capeSway, 54, 17 + capeSway, 69);
  ctx.quadraticCurveTo(40, 73, 63 + capeSway, 69);
  ctx.quadraticCurveTo(66 + capeSway, 54, 56, 34 + bob);
  ctx.closePath();
  const capeG = ctx.createLinearGradient(0, 34, 0, 70);
  capeG.addColorStop(0, '#2a5ec2');
  capeG.addColorStop(1, '#12285e');
  ink(ctx, capeG);

  // Animated Armored Sabatons / Legs
  ctx.beginPath();
  ctx.roundRect(26, 56 + stride * 0.7, 10, 15, 4);
  ink(ctx, '#687994');
  ctx.beginPath();
  ctx.roundRect(44, 56 - stride * 0.7, 10, 15, 4);
  ink(ctx, '#687994');
  // Golden knee plates
  ctx.fillStyle = '#ffd54a';
  ctx.fillRect(28, 58 + stride * 0.7, 6, 3);
  ctx.fillRect(46, 58 - stride * 0.7, 6, 3);

  // Torso Plate Cuirass + Tabard
  ctx.beginPath();
  ctx.roundRect(24, 34 + bob, 32, 26, 8);
  const armorG = ctx.createLinearGradient(24, 34, 56, 60);
  armorG.addColorStop(0, '#ffffff');
  armorG.addColorStop(0.5, '#b2c4db');
  armorG.addColorStop(1, '#55657d');
  ink(ctx, armorG);

  // Royal Tabard & Sun Cross
  ctx.beginPath();
  ctx.moveTo(33, 36 + bob);
  ctx.lineTo(31, 63 + bob);
  ctx.lineTo(40, 67 + bob);
  ctx.lineTo(49, 63 + bob);
  ctx.lineTo(47, 36 + bob);
  ctx.closePath();
  ink(ctx, '#1e4ea8', 1.8);
  ctx.fillStyle = '#ffd54a';
  ctx.fillRect(38.5, 39 + bob, 3, 17);
  ctx.fillRect(33, 44 + bob, 14, 3);

  // Right Arm Gauntlet + Left Arm Crusader Kite Shield!
  ctx.beginPath();
  ctx.roundRect(53, 37 + bob - stride * 0.4, 10, 16, 4);
  ink(ctx, '#b8c9de', 2.2);

  // Ornate Lionheart Kite Shield on left arm
  ctx.save();
  ctx.translate(21, 47 + bob + stride * 0.35);
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(11, -9);
  ctx.quadraticCurveTo(10, 8, 0, 16);
  ctx.quadraticCurveTo(-10, 8, -11, -9);
  ctx.closePath();
  const shG = ctx.createLinearGradient(-10, -12, 10, 15);
  shG.addColorStop(0, '#ffe484');
  shG.addColorStop(0.5, '#285cc4');
  shG.addColorStop(1, '#142f6e');
  ink(ctx, shG, 2.4);
  ctx.strokeStyle = '#ffd54a';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = '#ffd54a';
  ctx.fillRect(-1.5, -7, 3, 14);
  ctx.fillRect(-6, -2, 12, 3);
  ctx.restore();

  // Golden Winged Pauldrons
  for (const sx of [23, 57]) {
    ctx.beginPath();
    ctx.ellipse(sx, 37 + bob, 9, 7, sx < 40 ? -0.3 : 0.3, 0, Math.PI * 2);
    const pG = ctx.createRadialGradient(sx - 2, 35 + bob, 1, sx, 37 + bob, 9);
    pG.addColorStop(0, '#fff5bd');
    pG.addColorStop(0.55, '#edb532');
    pG.addColorStop(1, '#855812');
    ink(ctx, pG, 2.2);
  }

  // Crimson Helmet Plume
  ctx.beginPath();
  ctx.moveTo(36, 12 + bob);
  ctx.quadraticCurveTo(40, 1 + bob, 52 + capeSway * 0.5, 8 + bob);
  ctx.quadraticCurveTo(46, 15 + bob, 42, 14 + bob);
  ctx.closePath();
  ink(ctx, '#e62e4d', 2);

  // Winged Valkyrie-Crusader Greathelm
  ctx.beginPath();
  ctx.moveTo(23, 22 + bob);
  ctx.lineTo(14, 10 + bob);
  ctx.lineTo(25, 16 + bob);
  ctx.moveTo(57, 22 + bob);
  ctx.lineTo(66, 10 + bob);
  ctx.lineTo(55, 16 + bob);
  ink(ctx, '#ffd44d', 2.1);

  ctx.beginPath();
  ctx.roundRect(25, 11 + bob, 30, 25, 10);
  const hG = ctx.createLinearGradient(25, 11, 55, 36);
  hG.addColorStop(0, '#ffffff');
  hG.addColorStop(0.55, '#c4d4e8');
  hG.addColorStop(1, '#647691');
  ink(ctx, hG, 2.5);

  // Gold faceplate cross & glowing T-visor
  ctx.fillStyle = '#f2bc38';
  ctx.fillRect(38.5, 12 + bob, 3, 23);
  ctx.beginPath();
  ctx.roundRect(29, 21 + bob, 22, 5.5, 2.5);
  ctx.fillStyle = '#0c101a';
  ctx.fill();
  ctx.fillStyle = '#fff08a';
  ctx.shadowColor = '#ffd44d';
  ctx.shadowBlur = 8;
  ctx.fillRect(31.5, 22.5 + bob, 6, 2.5);
  ctx.fillRect(42.5, 22.5 + bob, 6, 2.5);
  ctx.shadowBlur = 0;
}

function drawHeroArchmage(ctx: CanvasRenderingContext2D, phase: number): void {
  const hover = Math.sin(phase) * 3;
  const sway = Math.cos(phase) * 3.5;

  drawGlow(ctx, 40, 44, 34, '#c06bff', 0.3);

  // Floating Arcane Crystals behind shoulders
  for (const [cx, cy] of [[18, 28 - hover], [62, 28 + hover]]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 7);
    ctx.lineTo(cx + 5, cy);
    ctx.lineTo(cx, cy + 7);
    ctx.lineTo(cx - 5, cy);
    ctx.closePath();
    ink(ctx, '#73f2ff', 1.8);
  }

  // Flowing Starry Astral Mantle & Skirt
  ctx.beginPath();
  ctx.moveTo(26, 35 + hover);
  ctx.quadraticCurveTo(14 + sway, 55, 18 + sway, 70);
  ctx.lineTo(32, 66 + hover);
  ctx.lineTo(40, 72 + hover);
  ctx.lineTo(48, 66 + hover);
  ctx.lineTo(62 + sway, 70);
  ctx.quadraticCurveTo(66 + sway, 55, 54, 35 + hover);
  ctx.closePath();
  const robeG = ctx.createLinearGradient(18, 35, 62, 70);
  robeG.addColorStop(0, '#9d52f5');
  robeG.addColorStop(0.55, '#4f1e91');
  robeG.addColorStop(1, '#1e0b3b');
  ink(ctx, robeG, 2.5);

  // Gold embroidered arcane tabard
  ctx.beginPath();
  ctx.moveTo(35, 37 + hover);
  ctx.lineTo(33, 66 + hover);
  ctx.lineTo(47, 66 + hover);
  ctx.lineTo(45, 37 + hover);
  ctx.closePath();
  ink(ctx, '#f2c144', 1.8);

  // Flowing silver-lavender hair locks
  ctx.beginPath();
  ctx.moveTo(25, 24 + hover);
  ctx.quadraticCurveTo(18, 36 + hover, 22, 46 + hover);
  ctx.lineTo(29, 36 + hover);
  ctx.moveTo(55, 24 + hover);
  ctx.quadraticCurveTo(62, 36 + hover, 58, 46 + hover);
  ctx.lineTo(51, 36 + hover);
  ink(ctx, '#e2d4ff', 2);

  // Casting Hands with glowing spell flame
  ctx.beginPath();
  ctx.arc(21, 46 + hover, 5, 0, Math.PI * 2);
  ink(ctx, '#5c24a8', 2);
  ctx.beginPath();
  ctx.arc(59, 44 - hover * 0.5, 5.5, 0, Math.PI * 2);
  ink(ctx, '#7af5ff', 1.8);

  // High Collar
  ctx.beginPath();
  ctx.ellipse(40, 36 + hover, 16, 6, 0, 0, Math.PI * 2);
  ink(ctx, '#6f2ec4', 2.2);

  // Shadowed Face + Luminous Cyan Eyes
  ctx.beginPath();
  ctx.arc(40, 27 + hover, 11, 0, Math.PI * 2);
  ink(ctx, '#180e2b', 2.2);

  ctx.fillStyle = '#75f8ff';
  ctx.shadowColor = '#4de8ff';
  ctx.shadowBlur = 9;
  ctx.beginPath();
  ctx.ellipse(35.5, 28 + hover, 2.8, 2, -0.15, 0, Math.PI * 2);
  ctx.ellipse(44.5, 28 + hover, 2.8, 2, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Grand Curved Witch / Archmage Hat
  ctx.beginPath();
  ctx.ellipse(40, 21 + hover, 26, 6.5, -0.05, 0, Math.PI * 2);
  ink(ctx, '#4b1e8a', 2.4);

  ctx.beginPath();
  ctx.moveTo(23, 20 + hover);
  ctx.quadraticCurveTo(30, 3 + hover, 52, 2 + hover);
  ctx.quadraticCurveTo(46, 10 + hover, 57, 20 + hover);
  ctx.closePath();
  const hatG = ctx.createLinearGradient(23, 2, 55, 21);
  hatG.addColorStop(0, '#c47dff');
  hatG.addColorStop(1, '#43197d');
  ink(ctx, hatG, 2.4);

  // Golden Hat Buckle & Gem
  ctx.fillStyle = '#ffd54a';
  ctx.fillRect(27, 16 + hover, 26, 3.5);
  ctx.beginPath();
  ctx.arc(40, 17.8 + hover, 3.6, 0, Math.PI * 2);
  ink(ctx, '#73f7ff', 1.6);
}

function drawHeroRanger(ctx: CanvasRenderingContext2D, phase: number): void {
  const stride = Math.sin(phase) * 5.5;
  const bob = Math.abs(Math.sin(phase)) * -2.2;
  const cape = Math.cos(phase) * 4.5;

  drawGlow(ctx, 40, 42, 32, '#4be892', 0.24);

  // Quiver full of feathered arrows on back
  ctx.save();
  ctx.translate(55, 27 + bob);
  ctx.rotate(0.42);
  ctx.beginPath();
  ctx.roundRect(-5, -8, 10, 22, 3);
  ink(ctx, '#784726', 2);
  ctx.fillStyle = '#7dffb3';
  ctx.fillRect(-4, -14, 2.5, 7);
  ctx.fillRect(1, -15, 2.5, 8);
  ctx.restore();

  // Flowing Woodland Cloak
  ctx.beginPath();
  ctx.moveTo(25, 34 + bob);
  ctx.quadraticCurveTo(13 + cape, 53, 18 + cape, 68);
  ctx.lineTo(60 + cape, 66);
  ctx.quadraticCurveTo(63 + cape, 50, 54, 34 + bob);
  ctx.closePath();
  const cG = ctx.createLinearGradient(0, 34, 0, 68);
  cG.addColorStop(0, '#2bb868');
  cG.addColorStop(1, '#0f4526');
  ink(ctx, cG, 2.3);

  // Agile Leather Boots (Running Cycle)
  ctx.beginPath();
  ctx.roundRect(27, 55 + stride * 0.8, 9, 15, 4);
  ink(ctx, '#4f321e');
  ctx.beginPath();
  ctx.roundRect(44, 55 - stride * 0.8, 9, 15, 4);
  ink(ctx, '#4f321e');

  // Brigandine Leather Tunic + Belt
  ctx.beginPath();
  ctx.roundRect(25, 34 + bob, 30, 24, 7);
  ink(ctx, '#236e42', 2.4);
  ctx.strokeStyle = '#7a4b27';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(27, 36 + bob);
  ctx.lineTo(52, 54 + bob);
  ctx.stroke();
  ctx.fillStyle = '#5c381c';
  ctx.fillRect(25, 51 + bob, 30, 4.5);
  ctx.fillStyle = '#ffd54a';
  ctx.fillRect(37, 50 + bob, 6, 6);

  // Bracered Arms
  ctx.beginPath();
  ctx.roundRect(17, 37 + bob + stride * 0.45, 9, 15, 4);
  ink(ctx, '#6e4425', 2);
  ctx.beginPath();
  ctx.roundRect(54, 37 + bob - stride * 0.45, 9, 15, 4);
  ink(ctx, '#6e4425', 2);

  // Pointed Forest Hood + Gold Feather
  ctx.beginPath();
  ctx.moveTo(51, 14 + bob);
  ctx.quadraticCurveTo(64, 3 + bob, 65, 13 + bob);
  ctx.quadraticCurveTo(58, 19 + bob, 50, 20 + bob);
  ink(ctx, '#ffd54a', 1.8);

  ctx.beginPath();
  ctx.moveTo(22, 29 + bob);
  ctx.quadraticCurveTo(22, 8 + bob, 40, 7 + bob);
  ctx.quadraticCurveTo(58, 8 + bob, 58, 29 + bob);
  ctx.quadraticCurveTo(40, 38 + bob, 22, 29 + bob);
  ctx.closePath();
  const hG = ctx.createLinearGradient(22, 7, 58, 34);
  hG.addColorStop(0, '#44db85');
  hG.addColorStop(1, '#14522e');
  ink(ctx, hG, 2.5);

  // Shadowed Face & Emerald Bandana Mask
  ctx.beginPath();
  ctx.arc(40, 24 + bob, 10.5, 0, Math.PI * 2);
  ctx.fillStyle = '#132118';
  ctx.fill();
  ctx.fillStyle = '#80ffba';
  ctx.shadowColor = '#4be892';
  ctx.shadowBlur = 8;
  ctx.fillRect(33, 21.5 + bob, 5, 2.6);
  ctx.fillRect(42, 21.5 + bob, 5, 2.6);
  ctx.shadowBlur = 0;

  // Leaf Clasp
  ctx.beginPath();
  ctx.arc(40, 34 + bob, 4, 0, Math.PI * 2);
  ink(ctx, '#ffd44d', 1.8);
}

function drawHeroAssassin(ctx: CanvasRenderingContext2D, phase: number): void {
  const stride = Math.sin(phase) * 6;
  const bob = Math.abs(Math.sin(phase)) * -2.2;
  const scarf = Math.cos(phase) * 6;

  drawGlow(ctx, 40, 42, 34, '#ff3d6e', 0.28);

  // Twin Flowing Crimson Scarf Ribbons
  ctx.beginPath();
  ctx.moveTo(46, 33 + bob);
  ctx.quadraticCurveTo(66, 26 + scarf, 74, 37 + scarf);
  ctx.quadraticCurveTo(62, 43 + scarf, 48, 38 + bob);
  ctx.moveTo(45, 36 + bob);
  ctx.quadraticCurveTo(64, 42 - scarf * 0.6, 70, 52 - scarf * 0.6);
  ctx.quadraticCurveTo(56, 51, 46, 41 + bob);
  ink(ctx, '#eb2150', 2);

  // Shinobi Legs
  ctx.beginPath();
  ctx.roundRect(26, 55 + stride * 0.85, 9, 15, 4);
  ink(ctx, '#1b1826');
  ctx.beginPath();
  ctx.roundRect(45, 55 - stride * 0.85, 9, 15, 4);
  ink(ctx, '#1b1826');

  // Sleek Obsidian Shinobi Coat with Crimson Trim
  ctx.beginPath();
  ctx.moveTo(25, 34 + bob);
  ctx.lineTo(19, 60 + bob);
  ctx.lineTo(35, 55 + bob);
  ctx.lineTo(40, 63 + bob);
  ctx.lineTo(45, 55 + bob);
  ctx.lineTo(61, 60 + bob);
  ctx.lineTo(55, 34 + bob);
  ctx.closePath();
  const coatG = ctx.createLinearGradient(20, 34, 60, 62);
  coatG.addColorStop(0, '#3e3554');
  coatG.addColorStop(1, '#14111f');
  ink(ctx, coatG, 2.4);

  // Crossed chest harnesses & crimson obi sash
  ctx.strokeStyle = '#ff3868';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(28, 36 + bob);
  ctx.lineTo(52, 50 + bob);
  ctx.moveTo(52, 36 + bob);
  ctx.lineTo(28, 50 + bob);
  ctx.stroke();
  ctx.fillStyle = '#e01e4f';
  ctx.fillRect(25, 49 + bob, 30, 4.5);

  // Bladed Forearm Gauntlets
  for (const [ax, dir] of [[17, 1], [54, -1]]) {
    ctx.beginPath();
    ctx.roundRect(ax, 37 + bob + stride * 0.45 * dir, 9, 15, 4);
    ink(ctx, '#282238', 2);
  }

  // Spiky Dark-Silver Hair + Horned Oni Shadow Cowl
  ctx.beginPath();
  ctx.moveTo(23, 27 + bob);
  ctx.lineTo(19, 14 + bob);
  ctx.lineTo(27, 16 + bob);
  ctx.lineTo(29, 7 + bob);
  ctx.lineTo(37, 13 + bob);
  ctx.lineTo(43, 6 + bob);
  ctx.lineTo(49, 14 + bob);
  ctx.lineTo(58, 12 + bob);
  ctx.lineTo(57, 27 + bob);
  ctx.quadraticCurveTo(40, 35 + bob, 23, 27 + bob);
  ctx.closePath();
  ink(ctx, '#272038', 2.4);

  // Crimson Oni Half-Mask
  ctx.beginPath();
  ctx.roundRect(27, 24 + bob, 26, 9, 4);
  ink(ctx, '#d41c4a', 2);
  // White Oni fangs on mask
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(32, 31 + bob);
  ctx.lineTo(34, 27 + bob);
  ctx.lineTo(36, 31 + bob);
  ctx.moveTo(44, 31 + bob);
  ctx.lineTo(46, 27 + bob);
  ctx.lineTo(48, 31 + bob);
  ctx.fill();

  // Slanted Glowing Scarlet Eyes
  ctx.fillStyle = '#ff527d';
  ctx.shadowColor = '#ff1e56';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(30, 20 + bob);
  ctx.lineTo(38, 22.5 + bob);
  ctx.lineTo(31, 24 + bob);
  ctx.closePath();
  ctx.moveTo(50, 20 + bob);
  ctx.lineTo(42, 22.5 + bob);
  ctx.lineTo(49, 24 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
}

// =========================================================
// 2. ARTICULATED 4-FRAME MONSTERS, ELITES & BOSSES
// =========================================================
function drawMonsterSlime(ctx: CanvasRenderingContext2D, phase: number, main: string, light: string, dark: string): void {
  const squashX = 1 + Math.sin(phase) * 0.09;
  const squashY = 1 - Math.sin(phase) * 0.09;
  ctx.save();
  ctx.translate(36, 54);
  ctx.scale(squashX, squashY);

  drawGlow(ctx, 0, -18, 26, main, 0.3);
  ctx.beginPath();
  ctx.moveTo(-22, 0);
  ctx.quadraticCurveTo(-25, -34, 0, -36);
  ctx.quadraticCurveTo(25, -34, 22, 0);
  ctx.quadraticCurveTo(0, 6, -22, 0);
  ctx.closePath();
  const g = ctx.createRadialGradient(-6, -24, 2, 0, -16, 26);
  g.addColorStop(0, light);
  g.addColorStop(0.55, main);
  g.addColorStop(1, dark);
  ink(ctx, g, 2.5);

  // Trapped floating mini-skull inside translucent ooze!
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = '#e8ffe8';
  ctx.beginPath();
  ctx.arc(7, -23, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Fierce jagged slime maw & glowing eyes
  ctx.fillStyle = '#0c2112';
  ctx.beginPath();
  ctx.moveTo(-11, -10);
  ctx.lineTo(-5, -13);
  ctx.lineTo(0, -9);
  ctx.lineTo(5, -13);
  ctx.lineTo(11, -10);
  ctx.lineTo(7, -5);
  ctx.lineTo(-7, -5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fff566';
  ctx.shadowColor = '#ffe033';
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.ellipse(-9, -20, 3.4, 2.4, 0.25, 0, Math.PI * 2);
  ctx.ellipse(7, -20, 3.4, 2.4, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawArmedGoblin(
  ctx: CanvasRenderingContext2D,
  phase: number,
  skin: string,
  armor: string,
  eye: string,
  mode: 'cleaver' | 'wings' | 'loot'
): void {
  const stride = Math.sin(phase) * 5;
  const bob = Math.abs(Math.sin(phase)) * -2;
  const swing = Math.cos(phase) * 0.28;

  if (mode === 'wings') {
    // Flapping Demon Bat Wings!
    const wingY = Math.sin(phase) * 9;
    ctx.beginPath();
    ctx.moveTo(28, 34 + bob);
    ctx.quadraticCurveTo(6, 16 + wingY, 8, 38 + wingY * 0.5);
    ctx.lineTo(25, 42 + bob);
    ctx.moveTo(44, 34 + bob);
    ctx.quadraticCurveTo(66, 16 + wingY, 64, 38 + wingY * 0.5);
    ctx.lineTo(47, 42 + bob);
    ink(ctx, '#6e141c', 2.2);
  }

  if (mode === 'loot') {
    drawGlow(ctx, 36, 36, 30, '#ffd54a', 0.5);
    // Giant overflowing Treasure Sack on back!
    ctx.beginPath();
    ctx.arc(49, 36 + bob, 14, 0, Math.PI * 2);
    ink(ctx, '#b8761c', 2.4);
    ctx.fillStyle = '#ffe566';
    ctx.beginPath();
    ctx.arc(47, 24 + bob, 4, 0, Math.PI * 2);
    ctx.arc(54, 27 + bob, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Legs
  ctx.beginPath();
  ctx.roundRect(26, 49 + stride * 0.7, 7.5, 13, 3);
  ink(ctx, '#332419', 2);
  ctx.beginPath();
  ctx.roundRect(39, 49 - stride * 0.7, 7.5, 13, 3);
  ink(ctx, '#332419', 2);

  // Brigand Armor Torso
  ctx.beginPath();
  ctx.roundRect(24, 33 + bob, 24, 19, 6);
  ink(ctx, armor, 2.3);
  ctx.fillStyle = '#b8863b';
  ctx.fillRect(24, 45 + bob, 24, 3.5);

  // Pointed Ears or Demon Horns
  if (mode === 'wings') {
    ctx.beginPath();
    ctx.moveTo(26, 20 + bob);
    ctx.lineTo(17, 7 + bob);
    ctx.lineTo(31, 16 + bob);
    ctx.moveTo(46, 20 + bob);
    ctx.lineTo(55, 7 + bob);
    ctx.lineTo(41, 16 + bob);
    ink(ctx, '#290d10', 2.1);
  } else {
    ctx.beginPath();
    ctx.moveTo(24, 23 + bob);
    ctx.lineTo(11, 17 + bob);
    ctx.lineTo(23, 29 + bob);
    ctx.moveTo(48, 23 + bob);
    ctx.lineTo(61, 17 + bob);
    ctx.lineTo(49, 29 + bob);
    ink(ctx, skin, 2.1);
  }

  // Fierce Goblin/Imp Head
  ctx.beginPath();
  ctx.arc(36, 24 + bob, 12, 0, Math.PI * 2);
  ink(ctx, skin, 2.4);

  // Glowing Eyes & Fangs
  ctx.fillStyle = eye;
  ctx.shadowColor = eye;
  ctx.shadowBlur = 7;
  ctx.beginPath();
  ctx.moveTo(28, 21 + bob);
  ctx.lineTo(34, 23.5 + bob);
  ctx.lineTo(29, 25 + bob);
  ctx.moveTo(44, 21 + bob);
  ctx.lineTo(38, 23.5 + bob);
  ctx.lineTo(43, 25 + bob);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(31, 30 + bob);
  ctx.lineTo(33, 27 + bob);
  ctx.lineTo(35, 30 + bob);
  ctx.moveTo(37, 30 + bob);
  ctx.lineTo(39, 27 + bob);
  ctx.lineTo(41, 30 + bob);
  ctx.fill();

  if (mode === 'loot') {
    ctx.beginPath();
    ctx.moveTo(26, 14 + bob);
    ctx.lineTo(31, 6 + bob);
    ctx.lineTo(36, 12 + bob);
    ctx.lineTo(41, 6 + bob);
    ctx.lineTo(46, 14 + bob);
    ctx.closePath();
    ink(ctx, '#ffd44d', 2);
  }

  // Swinging Wicked Butcher Cleaver!
  if (mode === 'cleaver') {
    ctx.save();
    ctx.translate(50, 40 + bob);
    ctx.rotate(swing);
    ctx.beginPath();
    ctx.roundRect(-2, -3, 8, 4, 1.5);
    ink(ctx, '#5c381e', 1.6);
    ctx.beginPath();
    ctx.moveTo(5, -12);
    ctx.lineTo(19, -8);
    ctx.lineTo(17, 5);
    ctx.lineTo(5, 2);
    ctx.closePath();
    ink(ctx, '#d5e0ed', 2);
    ctx.restore();
  }
}

function drawArmedRangedMonster(
  ctx: CanvasRenderingContext2D,
  phase: number,
  cloak: string,
  hood: string,
  glowCol: string,
  weaponType: 'bow' | 'fire_staff' | 'ice_halberd'
): void {
  const stride = Math.sin(phase) * 4;
  const bob = Math.abs(Math.sin(phase)) * -1.8;

  drawGlow(ctx, 36, 38, 26, glowCol, 0.25);

  // Legs
  ctx.beginPath();
  ctx.roundRect(27, 52 + stride * 0.6, 7, 12, 3);
  ink(ctx, '#1b1826', 1.8);
  ctx.beginPath();
  ctx.roundRect(38, 52 - stride * 0.6, 7, 12, 3);
  ink(ctx, '#1b1826', 1.8);

  // Tattered Warlock / Ranger Vestments
  ctx.beginPath();
  ctx.moveTo(24, 31 + bob);
  ctx.lineTo(17, 57 + bob);
  ctx.lineTo(28, 54 + bob);
  ctx.lineTo(36, 59 + bob);
  ctx.lineTo(44, 54 + bob);
  ctx.lineTo(55, 57 + bob);
  ctx.lineTo(48, 31 + bob);
  ctx.closePath();
  ink(ctx, cloak, 2.3);

  // Pointed Hood / Visored Helm
  ctx.beginPath();
  ctx.moveTo(22, 31 + bob);
  ctx.quadraticCurveTo(36, 5 + bob, 50, 31 + bob);
  ctx.quadraticCurveTo(36, 37 + bob, 22, 31 + bob);
  ctx.closePath();
  ink(ctx, hood, 2.4);

  ctx.beginPath();
  ctx.arc(36, 25 + bob, 8.5, 0, Math.PI * 2);
  ctx.fillStyle = '#0c0914';
  ctx.fill();

  ctx.fillStyle = glowCol;
  ctx.shadowColor = glowCol;
  ctx.shadowBlur = 8;
  ctx.fillRect(30.5, 23.5 + bob, 4, 2.4);
  ctx.fillRect(37.5, 23.5 + bob, 4, 2.4);
  ctx.shadowBlur = 0;

  // Held Weapon!
  if (weaponType === 'bow') {
    ctx.strokeStyle = '#c47dff';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(50, 40 + bob, 13, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.strokeStyle = '#f3d9ff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(46, 40 + bob);
    ctx.lineTo(63, 40 + bob);
    ctx.stroke();
  } else if (weaponType === 'fire_staff') {
    ctx.beginPath();
    ctx.roundRect(53, 20 + bob, 4, 38, 2);
    ink(ctx, '#5e2c18', 1.8);
    ctx.beginPath();
    ctx.arc(55, 18 + bob, 6.5, 0, Math.PI * 2);
    ink(ctx, '#ff9d2e', 1.8);
  } else {
    // Ice Halberd
    ctx.beginPath();
    ctx.roundRect(53, 14 + bob, 4, 46, 2);
    ink(ctx, '#47688a', 1.8);
    ctx.beginPath();
    ctx.moveTo(55, 8 + bob);
    ctx.lineTo(65, 20 + bob);
    ctx.lineTo(55, 28 + bob);
    ctx.closePath();
    ink(ctx, '#99f6ff', 1.8);
  }
}

function drawBomberKegMonster(ctx: CanvasRenderingContext2D, phase: number): void {
  const stride = Math.sin(phase) * 6;
  const bob = Math.abs(Math.sin(phase)) * -2.5;

  drawGlow(ctx, 36, 26, 28, '#ff7724', 0.48);

  // Frantic running legs & hunchback body
  ctx.beginPath();
  ctx.roundRect(25, 51 + stride * 0.8, 8, 12, 3);
  ink(ctx, '#381515', 2);
  ctx.beginPath();
  ctx.roundRect(39, 51 - stride * 0.8, 8, 12, 3);
  ink(ctx, '#381515', 2);

  ctx.beginPath();
  ctx.roundRect(24, 36 + bob, 24, 18, 6);
  ink(ctx, '#7a221b', 2.2);

  // Manic horned face peering under barrel
  ctx.beginPath();
  ctx.arc(36, 36 + bob, 10, 0, Math.PI * 2);
  ink(ctx, '#cf3a27', 2.2);
  ctx.fillStyle = '#fff266';
  ctx.fillRect(30, 34 + bob, 4, 2.5);
  ctx.fillRect(38, 34 + bob, 4, 2.5);

  // Giant Iron-Banded Glowing Magma Powder Barrel held overhead!
  ctx.beginPath();
  ctx.roundRect(18, 9 + bob, 36, 22, 7);
  const kegG = ctx.createLinearGradient(18, 9, 54, 31);
  kegG.addColorStop(0, '#ff8f2e');
  kegG.addColorStop(0.5, '#7a2e18');
  kegG.addColorStop(1, '#3d140b');
  ink(ctx, kegG, 2.5);

  // Iron bands & glowing hazard rune + sparking fuse
  ctx.fillStyle = '#2b303c';
  ctx.fillRect(23, 9 + bob, 4, 22);
  ctx.fillRect(45, 9 + bob, 4, 22);
  ctx.beginPath();
  ctx.arc(36, 20 + bob, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#fff066';
  ctx.shadowColor = '#ff6a00';
  ctx.shadowBlur = 10;
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawSkeletonWarrior(ctx: CanvasRenderingContext2D, phase: number): void {
  const stride = Math.sin(phase) * 5;
  const bob = Math.abs(Math.sin(phase)) * -2;

  drawGlow(ctx, 36, 38, 26, '#5cd8ff', 0.25);

  // Bone legs
  ctx.beginPath();
  ctx.roundRect(27, 50 + stride * 0.7, 6, 13, 2);
  ink(ctx, '#d4e8f7', 1.8);
  ctx.beginPath();
  ctx.roundRect(39, 50 - stride * 0.7, 6, 13, 2);
  ink(ctx, '#d4e8f7', 1.8);

  // Ribcage & Tattered Frost Armor
  ctx.beginPath();
  ctx.roundRect(25, 33 + bob, 22, 19, 5);
  ink(ctx, '#1e324a', 2.2);
  ctx.fillStyle = '#e6f3ff';
  ctx.fillRect(28, 36 + bob, 16, 2.4);
  ctx.fillRect(29, 41 + bob, 14, 2.4);
  ctx.fillRect(30, 46 + bob, 12, 2.4);

  // Round Iron Buckler Shield (left) + Frost Scimitar (right)
  ctx.beginPath();
  ctx.arc(20, 43 + bob, 9.5, 0, Math.PI * 2);
  ink(ctx, '#3b5878', 2.2);
  ctx.beginPath();
  ctx.arc(20, 43 + bob, 3.5, 0, Math.PI * 2);
  ink(ctx, '#99e8ff', 1.5);

  ctx.beginPath();
  ctx.moveTo(49, 43 + bob);
  ctx.quadraticCurveTo(63, 33 + bob, 61, 18 + bob);
  ctx.quadraticCurveTo(54, 30 + bob, 47, 39 + bob);
  ctx.closePath();
  ink(ctx, '#bff6ff', 2);

  // Skull + Horned Viking Iron Helm
  ctx.beginPath();
  ctx.arc(36, 23 + bob, 11, 0, Math.PI * 2);
  ink(ctx, '#edf6ff', 2.4);

  ctx.beginPath();
  ctx.moveTo(25, 19 + bob);
  ctx.lineTo(15, 10 + bob);
  ctx.lineTo(28, 14 + bob);
  ctx.moveTo(47, 19 + bob);
  ctx.lineTo(57, 10 + bob);
  ctx.lineTo(44, 14 + bob);
  ink(ctx, '#9eb4cc', 2);

  ctx.beginPath();
  ctx.arc(36, 19 + bob, 11.5, Math.PI, 0);
  ctx.closePath();
  ink(ctx, '#3d5470', 2.2);

  ctx.fillStyle = '#0c1826';
  ctx.beginPath();
  ctx.arc(31.5, 24 + bob, 3.2, 0, Math.PI * 2);
  ctx.arc(40.5, 24 + bob, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6cf2ff';
  ctx.fillRect(30.5, 23 + bob, 2.2, 2.2);
  ctx.fillRect(39.5, 23 + bob, 2.2, 2.2);
}

function drawSpectralWraith(ctx: CanvasRenderingContext2D, phase: number): void {
  const floatY = Math.sin(phase) * 4;
  const tailX = Math.cos(phase) * 5;

  drawGlow(ctx, 36, 36, 28, '#54d2ff', 0.36);

  // Tattered Floating Ghost Cloak
  ctx.beginPath();
  ctx.moveTo(24, 24 + floatY);
  ctx.quadraticCurveTo(14, 46 + floatY, 20 + tailX, 64);
  ctx.lineTo(30 + tailX * 0.5, 55);
  ctx.lineTo(38 + tailX, 66);
  ctx.lineTo(46 + tailX * 0.4, 54);
  ctx.lineTo(56 + tailX, 62);
  ctx.quadraticCurveTo(56, 44 + floatY, 48, 24 + floatY);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 16, 0, 66);
  g.addColorStop(0, '#3bb4f5');
  g.addColorStop(0.6, '#184b82');
  g.addColorStop(1, 'rgba(16, 42, 82, 0.25)');
  ink(ctx, g, 2.2);

  // Reaper Hood & Glowing Skull Gaze
  ctx.beginPath();
  ctx.moveTo(23, 27 + floatY);
  ctx.quadraticCurveTo(36, 6 + floatY, 49, 27 + floatY);
  ctx.closePath();
  ink(ctx, '#256bb0', 2.3);

  ctx.beginPath();
  ctx.arc(36, 23 + floatY, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = '#081324';
  ctx.fill();
  ctx.fillStyle = '#a8f9ff';
  ctx.shadowColor = '#5ce8ff';
  ctx.shadowBlur = 9;
  ctx.fillRect(31, 22 + floatY, 3.8, 2.4);
  ctx.fillRect(37.5, 22 + floatY, 3.8, 2.4);
  ctx.shadowBlur = 0;

  // Spectral Ice Scythe
  ctx.beginPath();
  ctx.moveTo(50, 48 + floatY);
  ctx.lineTo(54, 15 + floatY);
  ctx.quadraticCurveTo(68, 17 + floatY, 63, 28 + floatY);
  ctx.quadraticCurveTo(58, 22 + floatY, 54, 22 + floatY);
  ink(ctx, '#ccfaff', 1.8);
}

function drawColossusTank(
  ctx: CanvasRenderingContext2D,
  phase: number,
  theme: 'treant' | 'golem' | 'giant' | 'void'
): void {
  const stride = Math.sin(phase) * 4.5;
  const bob = Math.abs(Math.sin(phase)) * -2;

  const bodyCol =
    theme === 'treant' ? '#593b24' : theme === 'golem' ? '#2c2533' : theme === 'void' ? '#24153d' : '#35608a';
  const coreCol =
    theme === 'treant' ? '#5eff86' : theme === 'golem' ? '#ff6424' : theme === 'void' ? '#e07aff' : '#8ef5ff';
  const shoulderCol =
    theme === 'treant' ? '#2e7d3b' : theme === 'golem' ? '#4a3d54' : theme === 'void' ? '#ffd54a' : '#b8e8ff';

  drawGlow(ctx, 42, 44, 34, coreCol, 0.28);

  // Heavy Stomping Pillar Legs
  ctx.beginPath();
  ctx.roundRect(24, 58 + stride * 0.7, 13, 16, 4);
  ink(ctx, bodyCol, 2.5);
  ctx.beginPath();
  ctx.roundRect(47, 58 - stride * 0.7, 13, 16, 4);
  ink(ctx, bodyCol, 2.5);

  // Hulking Torso
  ctx.beginPath();
  ctx.roundRect(18, 24 + bob, 48, 38, 11);
  ink(ctx, bodyCol, 2.8);

  // Massive Pauldrons / Moss Crown / Ice Spikes
  ctx.beginPath();
  ctx.arc(18, 31 + bob, 11, 0, Math.PI * 2);
  ctx.arc(66, 31 + bob, 11, 0, Math.PI * 2);
  ink(ctx, shoulderCol, 2.4);

  if (theme === 'treant') {
    // Antler Branches
    ctx.strokeStyle = '#4a2f1b';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(30, 18 + bob);
    ctx.lineTo(20, 5 + bob);
    ctx.moveTo(54, 18 + bob);
    ctx.lineTo(64, 5 + bob);
    ctx.stroke();
  } else if (theme === 'giant') {
    // Curved Mammoth Horns
    ctx.beginPath();
    ctx.moveTo(28, 18 + bob);
    ctx.quadraticCurveTo(14, 10 + bob, 18, 4 + bob);
    ctx.lineTo(31, 14 + bob);
    ctx.moveTo(56, 18 + bob);
    ctx.quadraticCurveTo(70, 10 + bob, 66, 4 + bob);
    ctx.lineTo(53, 14 + bob);
    ink(ctx, '#e8f4ff', 2);
  }

  // Heavy Smash Fists
  ctx.beginPath();
  ctx.roundRect(7, 40 + bob + stride * 0.6, 13, 17, 5);
  ink(ctx, bodyCol, 2.4);
  ctx.beginPath();
  ctx.roundRect(64, 40 + bob - stride * 0.6, 13, 17, 5);
  ink(ctx, bodyCol, 2.4);

  // Glowing Furnace / Rune Core in Chest
  ctx.beginPath();
  ctx.moveTo(42, 34 + bob);
  ctx.lineTo(50, 44 + bob);
  ctx.lineTo(42, 54 + bob);
  ctx.lineTo(34, 44 + bob);
  ctx.closePath();
  ctx.fillStyle = coreCol;
  ctx.shadowColor = coreCol;
  ctx.shadowBlur = 10;
  ctx.fill();
  ctx.shadowBlur = 0;

  // Armored Head
  ctx.beginPath();
  ctx.roundRect(29, 12 + bob, 26, 18, 6);
  ink(ctx, bodyCol, 2.6);
  ctx.fillStyle = coreCol;
  ctx.fillRect(34, 19 + bob, 5.5, 3.2);
  ctx.fillRect(44.5, 19 + bob, 5.5, 3.2);
}

function drawWarlordEliteOrBoss(
  ctx: CanvasRenderingContext2D,
  phase: number,
  size: number,
  theme: 'forest' | 'lava' | 'frost' | 'void',
  isBoss: boolean
): void {
  const cx = size / 2;
  const bob = Math.sin(phase) * -3;
  const wing = Math.cos(phase) * 8;
  const stride = Math.sin(phase) * 5;

  const primary =
    theme === 'forest' ? '#243d29' : theme === 'lava' ? '#421212' : theme === 'void' ? '#23113d' : '#182c47';
  const accent =
    theme === 'forest' ? '#4dff8e' : theme === 'lava' ? '#ff5521' : theme === 'void' ? '#df7aff' : '#59e8ff';
  const crown =
    theme === 'forest' ? '#ffd54a' : theme === 'lava' ? '#ffc43b' : theme === 'void' ? '#ffe066' : '#b8f7ff';

  drawGlow(ctx, cx, cx, size * 0.46, accent, isBoss ? 0.46 : 0.34);

  // Massive Animated Wings / Tattered Sovereign Mantle!
  ctx.beginPath();
  ctx.moveTo(cx - 14, size * 0.38 + bob);
  ctx.quadraticCurveTo(4, size * 0.14 + wing, 7, size * 0.56 + wing * 0.4);
  ctx.quadraticCurveTo(cx - 22, size * 0.52, cx - 16, size * 0.68);
  ctx.moveTo(cx + 14, size * 0.38 + bob);
  ctx.quadraticCurveTo(size - 4, size * 0.14 + wing, size - 7, size * 0.56 + wing * 0.4);
  ctx.quadraticCurveTo(cx + 22, size * 0.52, cx + 16, size * 0.68);
  ink(
    ctx,
    theme === 'lava' ? '#7a1714' : theme === 'frost' ? '#1e4b7a' : theme === 'void' ? '#4f1d8c' : '#1e4d2e',
    2.6
  );

  // Armored Greaves
  ctx.beginPath();
  ctx.roundRect(cx - 19, size * 0.72 + stride * 0.6, 12, 18, 4);
  ink(ctx, primary, 2.5);
  ctx.beginPath();
  ctx.roundRect(cx + 7, size * 0.72 - stride * 0.6, 12, 18, 4);
  ink(ctx, primary, 2.5);

  // Sovereign Dread Plate Torso
  ctx.beginPath();
  ctx.moveTo(cx - 24, size * 0.36 + bob);
  ctx.lineTo(cx - 19, size * 0.75 + bob);
  ctx.lineTo(cx + 19, size * 0.75 + bob);
  ctx.lineTo(cx + 24, size * 0.36 + bob);
  ctx.closePath();
  ink(ctx, primary, 3);

  // Spiked Pauldrons
  for (const dir of [-1, 1]) {
    const sx = cx + dir * 25;
    ctx.beginPath();
    ctx.moveTo(sx - dir * 8, size * 0.38 + bob);
    ctx.lineTo(sx + dir * 11, size * 0.27 + bob);
    ctx.lineTo(sx + dir * 8, size * 0.45 + bob);
    ctx.closePath();
    ink(ctx, crown, 2.4);
  }

  // Blazing Soul Core
  ctx.beginPath();
  ctx.moveTo(cx, size * 0.43 + bob);
  ctx.lineTo(cx + 10, size * 0.55 + bob);
  ctx.lineTo(cx, size * 0.67 + bob);
  ctx.lineTo(cx - 10, size * 0.55 + bob);
  ctx.closePath();
  ctx.fillStyle = accent;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 14;
  ctx.fill();
  ctx.shadowBlur = 0;

  // Giant Signature Runeblade / Great-Weapon in Right Hand!
  ctx.save();
  ctx.translate(cx + 28, size * 0.52 + bob);
  ctx.rotate(-0.35 + Math.sin(phase) * 0.14);
  ctx.beginPath();
  ctx.moveTo(-4, 14);
  ctx.lineTo(-5, -28);
  ctx.lineTo(0, -38);
  ctx.lineTo(5, -28);
  ctx.lineTo(4, 14);
  ctx.closePath();
  ink(ctx, accent, 2.2);
  ctx.fillStyle = crown;
  ctx.fillRect(-9, 10, 18, 4);
  ctx.restore();

  // Grand Antlers / Balrog Horns / Lich Crown
  ctx.beginPath();
  ctx.moveTo(cx - 14, size * 0.24 + bob);
  ctx.quadraticCurveTo(cx - 38, size * 0.09 + bob, cx - 28, 4 + bob);
  ctx.quadraticCurveTo(cx - 18, size * 0.13 + bob, cx - 8, size * 0.19 + bob);
  ctx.moveTo(cx + 14, size * 0.24 + bob);
  ctx.quadraticCurveTo(cx + 38, size * 0.09 + bob, cx + 28, 4 + bob);
  ctx.quadraticCurveTo(cx + 18, size * 0.13 + bob, cx + 8, size * 0.19 + bob);
  ink(ctx, crown, 2.5);

  // Helm / Skull Visage
  ctx.beginPath();
  ctx.roundRect(cx - 16, size * 0.17 + bob, 32, 24, 8);
  ink(ctx, primary, 2.8);

  if (isBoss) {
    ctx.beginPath();
    ctx.moveTo(cx - 11, size * 0.17 + bob);
    ctx.lineTo(cx - 6, size * 0.06 + bob);
    ctx.lineTo(cx, size * 0.14 + bob);
    ctx.lineTo(cx + 6, size * 0.06 + bob);
    ctx.lineTo(cx + 11, size * 0.17 + bob);
    ctx.closePath();
    ink(ctx, '#ffd54a', 2);
  }

  // Blazing Sovereign Eyes
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = accent;
  ctx.shadowBlur = 11;
  ctx.beginPath();
  ctx.moveTo(cx - 11, size * 0.26 + bob);
  ctx.lineTo(cx - 3, size * 0.29 + bob);
  ctx.lineTo(cx - 10, size * 0.31 + bob);
  ctx.moveTo(cx + 11, size * 0.26 + bob);
  ctx.lineTo(cx + 3, size * 0.29 + bob);
  ctx.lineTo(cx + 10, size * 0.31 + bob);
  ctx.fill();
  ctx.shadowBlur = 0;
}

// =========================================================
// 3. RELICS, PICKUPS & ENVIRONMENT PROPS
// =========================================================
function drawRelicBadge(ctx: CanvasRenderingContext2D, primary: string, gem: string, shape: 'orb' | 'shield' | 'crown' | 'ring'): void {
  drawGlow(ctx, 24, 24, 20, gem, 0.38);
  if (shape === 'shield') {
    ctx.beginPath();
    ctx.moveTo(24, 6);
    ctx.lineTo(40, 12);
    ctx.quadraticCurveTo(39, 32, 24, 42);
    ctx.quadraticCurveTo(9, 32, 8, 12);
    ctx.closePath();
    ink(ctx, primary, 2.4);
    ctx.beginPath();
    ctx.arc(24, 23, 6.5, 0, Math.PI * 2);
    ink(ctx, gem, 1.6);
  } else if (shape === 'crown') {
    ctx.beginPath();
    ctx.moveTo(8, 36);
    ctx.lineTo(6, 15);
    ctx.lineTo(17, 23);
    ctx.lineTo(24, 9);
    ctx.lineTo(31, 23);
    ctx.lineTo(42, 15);
    ctx.lineTo(40, 36);
    ctx.closePath();
    ink(ctx, primary, 2.4);
    ctx.fillStyle = gem;
    ctx.beginPath();
    ctx.arc(24, 29, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (shape === 'ring') {
    ctx.strokeStyle = '#090b12';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(24, 27, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = primary;
    ctx.lineWidth = 5.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(24, 6);
    ctx.lineTo(31, 14);
    ctx.lineTo(24, 21);
    ctx.lineTo(17, 14);
    ctx.closePath();
    ink(ctx, gem, 1.8);
  } else {
    ctx.beginPath();
    ctx.moveTo(24, 5);
    ctx.lineTo(39, 17);
    ctx.lineTo(33, 40);
    ctx.lineTo(15, 40);
    ctx.lineTo(9, 17);
    ctx.closePath();
    const g = ctx.createRadialGradient(20, 17, 2, 24, 24, 20);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, gem);
    g.addColorStop(1, primary);
    ink(ctx, g, 2.4);
  }
}

export function generateAllPixelTextures(scene: Phaser.Scene): void {
  // 1. 4-Frame Articulated Heroes (80x80)
  registerAnimatedEntity(scene, 'hero_paladin', 80, 80, (ctx, p) => drawHeroPaladin(ctx, p));
  registerAnimatedEntity(scene, 'hero_archmage', 80, 80, (ctx, p) => drawHeroArchmage(ctx, p));
  registerAnimatedEntity(scene, 'hero_ranger', 80, 80, (ctx, p) => drawHeroRanger(ctx, p));
  registerAnimatedEntity(scene, 'hero_assassin', 80, 80, (ctx, p) => drawHeroAssassin(ctx, p));

  // 2. All 22 HD Detailed Weapons (64x64)
  for (const [key, drawer] of Object.entries(WEAPON_DRAWERS)) {
    registerStaticSprite(scene, key, 64, 64, (ctx) => drawer(ctx));
  }

  // 3. 4-Frame Articulated Enemies, Elites & Bosses
  registerAnimatedEntity(scene, 'enemy_treasure_goblin', 72, 72, (ctx, p) =>
    drawArmedGoblin(ctx, p, '#8ee052', '#8c5a18', '#fff275', 'loot')
  );

  // Map 1: Whispering Woods
  registerAnimatedEntity(scene, 'enemy_slime', 72, 72, (ctx, p) =>
    drawMonsterSlime(ctx, p, '#36c959', '#a6ffa4', '#124a21')
  );
  registerAnimatedEntity(scene, 'enemy_goblin', 72, 72, (ctx, p) =>
    drawArmedGoblin(ctx, p, '#75c73b', '#593d2b', '#ff3b3b', 'cleaver')
  );
  registerAnimatedEntity(scene, 'enemy_archer', 72, 72, (ctx, p) =>
    drawArmedRangedMonster(ctx, p, '#381e5e', '#6b3fa0', '#eb78ff', 'bow')
  );
  registerAnimatedEntity(scene, 'enemy_treant', 84, 84, (ctx, p) =>
    drawColossusTank(ctx, p, 'treant')
  );
  registerAnimatedEntity(scene, 'elite_treant', 96, 96, (ctx, p) =>
    drawWarlordEliteOrBoss(ctx, p, 96, 'forest', false)
  );
  registerAnimatedEntity(scene, 'boss_forest', 114, 114, (ctx, p) =>
    drawWarlordEliteOrBoss(ctx, p, 114, 'forest', true)
  );

  // Map 2: Molten Catacombs
  registerAnimatedEntity(scene, 'enemy_imp', 72, 72, (ctx, p) =>
    drawArmedGoblin(ctx, p, '#d93829', '#4a1717', '#ffe852', 'wings')
  );
  registerAnimatedEntity(scene, 'enemy_bomber', 72, 72, (ctx, p) =>
    drawBomberKegMonster(ctx, p)
  );
  registerAnimatedEntity(scene, 'enemy_flame_mage', 72, 72, (ctx, p) =>
    drawArmedRangedMonster(ctx, p, '#6e1714', '#a8271e', '#ffc247', 'fire_staff')
  );
  registerAnimatedEntity(scene, 'enemy_golem', 84, 84, (ctx, p) =>
    drawColossusTank(ctx, p, 'golem')
  );
  registerAnimatedEntity(scene, 'elite_warlord', 96, 96, (ctx, p) =>
    drawWarlordEliteOrBoss(ctx, p, 96, 'lava', false)
  );
  registerAnimatedEntity(scene, 'boss_balrog', 114, 114, (ctx, p) =>
    drawWarlordEliteOrBoss(ctx, p, 114, 'lava', true)
  );

  // Map 3: Frozen Ruins
  registerAnimatedEntity(scene, 'enemy_skeleton', 72, 72, (ctx, p) =>
    drawSkeletonWarrior(ctx, p)
  );
  registerAnimatedEntity(scene, 'enemy_wraith', 72, 72, (ctx, p) =>
    drawSpectralWraith(ctx, p)
  );
  registerAnimatedEntity(scene, 'enemy_frost_lancer', 72, 72, (ctx, p) =>
    drawArmedRangedMonster(ctx, p, '#1b4069', '#2f6aa8', '#85f5ff', 'ice_halberd')
  );
  registerAnimatedEntity(scene, 'enemy_frost_giant', 84, 84, (ctx, p) =>
    drawColossusTank(ctx, p, 'giant')
  );
  registerAnimatedEntity(scene, 'elite_death_knight', 96, 96, (ctx, p) =>
    drawWarlordEliteOrBoss(ctx, p, 96, 'frost', false)
  );
  registerAnimatedEntity(scene, 'boss_lich', 114, 114, (ctx, p) =>
    drawWarlordEliteOrBoss(ctx, p, 114, 'frost', true)
  );

  // Map 4: Void Sanctum
  registerAnimatedEntity(scene, 'enemy_void_stalker', 72, 72, (ctx, p) => {
    const floatY = Math.sin(p) * 3.5;
    drawGlow(ctx, 36, 36, 28, '#c77dff', 0.38);
    // Astral cloak + twin void blades
    ctx.beginPath();
    ctx.moveTo(23, 25 + floatY);
    ctx.lineTo(15, 60 + floatY);
    ctx.lineTo(30, 53);
    ctx.lineTo(36, 64);
    ctx.lineTo(42, 53);
    ctx.lineTo(57, 60 + floatY);
    ctx.lineTo(49, 25 + floatY);
    ctx.closePath();
    ink(ctx, '#311559', 2.3);
    ctx.beginPath();
    ctx.moveTo(23, 26 + floatY);
    ctx.quadraticCurveTo(36, 4 + floatY, 49, 26 + floatY);
    ctx.closePath();
    ink(ctx, '#5a269e', 2.3);
    // Golden crown horns + glowing violet eyes
    ctx.fillStyle = '#ffd54a';
    ctx.fillRect(28, 13 + floatY, 3, 7);
    ctx.fillRect(41, 13 + floatY, 3, 7);
    ctx.fillStyle = '#f5a3ff';
    ctx.fillRect(30, 22 + floatY, 4.5, 2.5);
    ctx.fillRect(37.5, 22 + floatY, 4.5, 2.5);
    // Twin glowing void energy blades
    ctx.beginPath();
    ctx.moveTo(14, 42 + floatY);
    ctx.lineTo(4, 24 + floatY);
    ctx.lineTo(19, 35 + floatY);
    ctx.moveTo(58, 42 + floatY);
    ctx.lineTo(68, 24 + floatY);
    ctx.lineTo(53, 35 + floatY);
    ink(ctx, '#e899ff', 1.8);
  });

  registerAnimatedEntity(scene, 'enemy_void_eye', 72, 72, (ctx, p) => {
    const hover = Math.sin(p) * 4;
    const wing = Math.cos(p) * 7;
    drawGlow(ctx, 36, 36 + hover, 30, '#e066ff', 0.42);
    // Bat-like cosmic wings
    ctx.beginPath();
    ctx.moveTo(20, 36 + hover);
    ctx.quadraticCurveTo(4, 18 + wing, 7, 42 + wing * 0.5);
    ctx.lineTo(22, 42 + hover);
    ctx.moveTo(52, 36 + hover);
    ctx.quadraticCurveTo(68, 18 + wing, 65, 42 + wing * 0.5);
    ctx.lineTo(50, 42 + hover);
    ink(ctx, '#481b78', 2.2);
    // Golden Halo Ring
    ctx.strokeStyle = '#ffd54a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(36, 36 + hover, 19, 0, Math.PI * 2);
    ctx.stroke();
    // Eldritch Eyeball
    ctx.beginPath();
    ctx.arc(36, 36 + hover, 14, 0, Math.PI * 2);
    ink(ctx, '#2b0f4c', 2.4);
    ctx.beginPath();
    ctx.ellipse(36, 36 + hover, 10, 7.5, 0, 0, Math.PI * 2);
    ink(ctx, '#f8e6ff', 1.6);
    ctx.beginPath();
    ctx.ellipse(36, 36 + hover, 3.2, 6.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#b5179e';
    ctx.fill();
  });

  registerAnimatedEntity(scene, 'enemy_void_bomber', 72, 72, (ctx, p) => {
    const stride = Math.sin(p) * 6;
    const bob = Math.abs(Math.sin(p)) * -2.5;
    drawGlow(ctx, 36, 24, 28, '#df66ff', 0.5);
    ctx.beginPath();
    ctx.roundRect(26, 51 + stride * 0.8, 7.5, 12, 3);
    ctx.roundRect(38.5, 51 - stride * 0.8, 7.5, 12, 3);
    ink(ctx, '#1e0e33', 2);
    ctx.beginPath();
    ctx.roundRect(24, 35 + bob, 24, 18, 6);
    ink(ctx, '#461d7c', 2.2);
    // Unstable Star-Core Bomb held overhead
    ctx.beginPath();
    ctx.arc(36, 20 + bob, 13, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(33, 17 + bob, 2, 36, 20 + bob, 13);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, '#e580ff');
    g.addColorStop(1, '#5a189a');
    ink(ctx, g, 2.4);
    ctx.strokeStyle = '#ffd54a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(36, 20 + bob, 17, 6, 0.35, 0, Math.PI * 2);
    ctx.stroke();
  });

  registerAnimatedEntity(scene, 'enemy_void_colossus', 84, 84, (ctx, p) =>
    drawColossusTank(ctx, p, 'void')
  );
  registerAnimatedEntity(scene, 'elite_void_archon', 96, 96, (ctx, p) =>
    drawWarlordEliteOrBoss(ctx, p, 96, 'void', false)
  );
  registerAnimatedEntity(scene, 'boss_void', 114, 114, (ctx, p) =>
    drawWarlordEliteOrBoss(ctx, p, 114, 'void', true)
  );

  // 4. Pickups & Potion
  registerStaticSprite(scene, 'pickup_xp', 26, 26, (ctx) => {
    drawGlow(ctx, 13, 13, 12, '#4ce8ff', 0.5);
    ctx.beginPath();
    ctx.moveTo(13, 3);
    ctx.lineTo(21, 13);
    ctx.lineTo(13, 23);
    ctx.lineTo(5, 13);
    ctx.closePath();
    const g = ctx.createRadialGradient(11, 10, 1, 13, 13, 10);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, '#59e8ff');
    g.addColorStop(1, '#1180d6');
    ink(ctx, g, 1.8);
  });

  registerStaticSprite(scene, 'pickup_mana', 26, 26, (ctx) => {
    drawGlow(ctx, 13, 13, 12, '#5c7cff', 0.65);
    ctx.beginPath();
    ctx.moveTo(13, 3);
    ctx.quadraticCurveTo(22, 13, 20, 18);
    ctx.arc(13, 17, 7, 0.15, Math.PI - 0.15);
    ctx.quadraticCurveTo(4, 13, 13, 3);
    ctx.closePath();
    const g = ctx.createRadialGradient(11, 13, 1, 13, 15, 9);
    g.addColorStop(0, '#e3f4ff');
    g.addColorStop(0.45, '#599dff');
    g.addColorStop(1, '#2644cf');
    ink(ctx, g, 1.8);
  });

  registerStaticSprite(scene, 'pickup_gold', 24, 24, (ctx) => {
    drawGlow(ctx, 12, 12, 11, '#ffd44d', 0.5);
    ctx.beginPath();
    ctx.arc(12, 12, 8, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(9, 9, 1, 12, 12, 8);
    g.addColorStop(0, '#fff9c4');
    g.addColorStop(0.55, '#ffd43b');
    g.addColorStop(1, '#b8700e');
    ink(ctx, g, 1.8);
    ctx.fillStyle = '#fff5b8';
    ctx.fillRect(10.8, 8, 2.4, 8);
  });

  registerStaticSprite(scene, 'pickup_heart', 32, 32, (ctx) => {
    drawGlow(ctx, 16, 16, 14, '#ff4568', 0.55);
    ctx.beginPath();
    ctx.moveTo(16, 27);
    ctx.bezierCurveTo(4, 19, 4, 8, 11, 8);
    ctx.bezierCurveTo(14, 8, 16, 11, 16, 12);
    ctx.bezierCurveTo(16, 11, 18, 8, 21, 8);
    ctx.bezierCurveTo(28, 8, 28, 19, 16, 27);
    ctx.closePath();
    ink(ctx, '#ff3b5c', 2);
  });

  registerStaticSprite(scene, 'pickup_chest', 44, 44, (ctx) => {
    drawGlow(ctx, 22, 22, 21, '#ffd54a', 0.6);
    ctx.beginPath();
    ctx.roundRect(7, 13, 30, 22, 4);
    ink(ctx, '#8a4f21', 2.4);
    ctx.fillStyle = '#ffd54a';
    ctx.fillRect(7, 13, 30, 5);
    ctx.fillRect(7, 22, 30, 4);
    ctx.beginPath();
    ctx.roundRect(18, 20, 8, 9, 2);
    ink(ctx, '#fff099', 1.6);
  });

  // 5. Relics (48x48)
  const relicSpecs: Array<[string, string, string, 'orb' | 'shield' | 'crown' | 'ring']> = [
    ['relic_shield', '#567da8', '#b8e0ff', 'shield'],
    ['relic_whetstone', '#4c5468', '#ff577f', 'orb'],
    ['relic_boots', '#2a854b', '#8cffb3', 'shield'],
    ['relic_mana', '#1f49b8', '#66d9ff', 'orb'],
    ['relic_crystal', '#5c26a8', '#d68cff', 'orb'],
    ['relic_lens', '#2c7858', '#ffe475', 'ring'],
    ['relic_clover', '#1f7a38', '#9eff6b', 'orb'],
    ['relic_chalice', '#c9881c', '#ff3658', 'crown'],
    ['relic_gloves', '#2868b8', '#75e4ff', 'shield'],
    ['relic_codex', '#43258c', '#63e8ff', 'shield'],
    ['relic_armor', '#707b8c', '#ff8038', 'shield'],
    ['relic_ring', '#e8b339', '#fff075', 'ring'],
    ['relic_frost', '#2466a8', '#99f6ff', 'orb'],
    ['relic_cloak', '#3a2263', '#ff4778', 'shield'],
    ['relic_core', '#9e2119', '#ff9f38', 'orb'],
    ['relic_pendant', '#d9a42b', '#5ce2ff', 'ring'],
    ['relic_slayer', '#8f1930', '#ffcf4d', 'crown'],
    ['relic_reaper', '#481b78', '#d280ff', 'ring'],
    ['relic_crown', '#f2bd3a', '#ff4575', 'crown'],
    ['relic_phoenix', '#d94816', '#ffe359', 'crown']
  ];
  for (const [key, p, gem, shape] of relicSpecs) {
    registerStaticSprite(scene, key, 48, 48, (ctx) => drawRelicBadge(ctx, p, gem, shape));
  }

  // 6. Solid Tactical Cover Pillars (80x92) & Interactive Destructibles (58x58)
  registerStaticSprite(scene, 'pillar_spores', 80, 92, (ctx) => {
    drawGlow(ctx, 40, 48, 36, '#4dff8e', 0.25);
    // Stone plinth base
    ctx.beginPath();
    ctx.roundRect(14, 64, 52, 18, 6);
    ink(ctx, '#22332a', 2.6);
    // Tapered Runestone Monolith
    ctx.beginPath();
    ctx.moveTo(20, 68);
    ctx.lineTo(25, 20);
    ctx.lineTo(40, 8);
    ctx.lineTo(55, 20);
    ctx.lineTo(60, 68);
    ctx.closePath();
    const g = ctx.createLinearGradient(20, 8, 60, 68);
    g.addColorStop(0, '#446352');
    g.addColorStop(0.55, '#293d33');
    g.addColorStop(1, '#18241e');
    ink(ctx, g, 2.8);
    // Moss cap & glowing Druid Rune
    ctx.beginPath();
    ctx.moveTo(24, 24);
    ctx.quadraticCurveTo(40, 12, 56, 26);
    ctx.quadraticCurveTo(44, 34, 24, 24);
    ink(ctx, '#2f9e56', 1.8);
    ctx.strokeStyle = '#7affad';
    ctx.shadowColor = '#4dff8e';
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(40, 26);
    ctx.lineTo(40, 56);
    ctx.moveTo(31, 36);
    ctx.lineTo(40, 29);
    ctx.lineTo(49, 36);
    ctx.moveTo(33, 47);
    ctx.lineTo(47, 47);
    ctx.stroke();
    ctx.shadowBlur = 0;
  });

  registerStaticSprite(scene, 'pillar_lava', 80, 92, (ctx) => {
    drawGlow(ctx, 40, 44, 38, '#ff6224', 0.34);
    ctx.beginPath();
    ctx.roundRect(14, 64, 52, 18, 5);
    ink(ctx, '#24181c', 2.6);
    ctx.beginPath();
    ctx.roundRect(21, 16, 38, 52, 6);
    const g = ctx.createLinearGradient(21, 16, 59, 68);
    g.addColorStop(0, '#4a353b');
    g.addColorStop(1, '#1f1417');
    ink(ctx, g, 2.8);
    // Glowing molten furnace grate & top brazier flame
    ctx.beginPath();
    ctx.roundRect(28, 34, 24, 22, 4);
    ink(ctx, '#ff6a24', 2);
    ctx.fillStyle = '#24181c';
    ctx.fillRect(34, 34, 3, 22);
    ctx.fillRect(43, 34, 3, 22);
    ctx.beginPath();
    ctx.moveTo(26, 18);
    ctx.quadraticCurveTo(30, 4, 40, 3);
    ctx.quadraticCurveTo(50, 4, 54, 18);
    ctx.closePath();
    ink(ctx, '#ff9f2e', 2);
  });

  registerStaticSprite(scene, 'pillar_frost', 80, 92, (ctx) => {
    drawGlow(ctx, 40, 46, 36, '#5ce2ff', 0.32);
    ctx.beginPath();
    ctx.roundRect(14, 64, 52, 18, 6);
    ink(ctx, '#243d59', 2.6);
    ctx.beginPath();
    ctx.roundRect(22, 18, 36, 50, 5);
    const g = ctx.createLinearGradient(22, 18, 58, 68);
    g.addColorStop(0, '#6a96c2');
    g.addColorStop(0.5, '#3b628a');
    g.addColorStop(1, '#1f3752');
    ink(ctx, g, 2.8);
    // Snow crown + embedded sapphire glacier shard
    ctx.beginPath();
    ctx.roundRect(18, 13, 44, 11, 5);
    ink(ctx, '#e3f7ff', 2);
    ctx.beginPath();
    ctx.moveTo(40, 27);
    ctx.lineTo(48, 43);
    ctx.lineTo(40, 58);
    ctx.lineTo(32, 43);
    ctx.closePath();
    ink(ctx, '#8cf4ff', 2);
  });

  registerStaticSprite(scene, 'pillar_void', 80, 92, (ctx) => {
    drawGlow(ctx, 40, 42, 38, '#c77dff', 0.38);
    ctx.beginPath();
    ctx.roundRect(15, 64, 50, 18, 6);
    ink(ctx, '#1c1030', 2.6);
    ctx.beginPath();
    ctx.moveTo(22, 66);
    ctx.lineTo(26, 26);
    ctx.lineTo(54, 26);
    ctx.lineTo(58, 66);
    ctx.closePath();
    ink(ctx, '#2d1a4d', 2.6);
    // Gold filigree & floating void crystal above pedestal
    ctx.strokeStyle = '#ffd54a';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(28, 32, 24, 28);
    ctx.beginPath();
    ctx.moveTo(40, 4);
    ctx.lineTo(50, 15);
    ctx.lineTo(40, 25);
    ctx.lineTo(30, 15);
    ctx.closePath();
    ink(ctx, '#e599ff', 2.2);
  });

  // Destructible Explosive Biome Barrels / Pods / Cores (58x58)
  registerStaticSprite(scene, 'barrel_spores', 58, 58, (ctx) => {
    drawGlow(ctx, 29, 30, 26, '#7dff59', 0.48);
    ctx.beginPath();
    ctx.ellipse(29, 33, 18, 16, 0, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(24, 26, 2, 29, 32, 18);
    g.addColorStop(0, '#d8ff75');
    g.addColorStop(0.55, '#4ad649');
    g.addColorStop(1, '#1a5224');
    ink(ctx, g, 2.5);
    // Glowing toxic pustules
    for (const [px, py, pr] of [[22, 27, 4.5], [35, 29, 4], [29, 38, 3.5]]) {
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ink(ctx, '#eaff8c', 1.6);
    }
  });

  registerStaticSprite(scene, 'barrel_lava', 58, 58, (ctx) => {
    drawGlow(ctx, 29, 30, 27, '#ff6a24', 0.52);
    ctx.beginPath();
    ctx.roundRect(13, 12, 32, 36, 8);
    const g = ctx.createLinearGradient(13, 12, 45, 48);
    g.addColorStop(0, '#b8431e');
    g.addColorStop(0.5, '#6e2311');
    g.addColorStop(1, '#361007');
    ink(ctx, g, 2.5);
    ctx.fillStyle = '#2c3240';
    ctx.fillRect(13, 18, 32, 4.5);
    ctx.fillRect(13, 37, 32, 4.5);
    // Glowing explosive hazard emblem
    ctx.beginPath();
    ctx.arc(29, 30, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe859';
    ctx.shadowColor = '#ff5e00';
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.shadowBlur = 0;
  });

  registerStaticSprite(scene, 'barrel_frost', 58, 58, (ctx) => {
    drawGlow(ctx, 29, 29, 26, '#59e8ff', 0.52);
    ctx.beginPath();
    ctx.moveTo(29, 6);
    ctx.lineTo(46, 22);
    ctx.lineTo(41, 48);
    ctx.lineTo(17, 48);
    ctx.lineTo(12, 22);
    ctx.closePath();
    const g = ctx.createRadialGradient(25, 20, 2, 29, 29, 22);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#73ecff');
    g.addColorStop(1, '#1c6bb0');
    ink(ctx, g, 2.4);
  });

  registerStaticSprite(scene, 'barrel_void', 58, 58, (ctx) => {
    drawGlow(ctx, 29, 29, 27, '#d975ff', 0.55);
    ctx.strokeStyle = '#ffd54a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(29, 29, 22, 9, 0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(29, 29, 13, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(25, 24, 2, 29, 29, 13);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#df7aff');
    g.addColorStop(1, '#3c096c');
    ink(ctx, g, 2.4);
  });

  // Destructible Mana & Gold Geode Cluster (56x56)
  registerStaticSprite(scene, 'interact_loot_crystal', 56, 56, (ctx) => {
    drawGlow(ctx, 28, 30, 25, '#ffd54a', 0.48);
    // Rock base
    ctx.beginPath();
    ctx.ellipse(28, 43, 18, 8, 0, 0, Math.PI * 2);
    ink(ctx, '#292e3d', 2.2);
    // Sapphire + Gold twin crystals
    for (const [x1, y1, x2, w, colA, colB] of [
      [18, 17, 21, 7, '#a6ecff', '#2563eb'],
      [38, 15, 35, 7, '#fff3a1', '#d98a16'],
      [28, 8, 28, 9, '#fff9c4', '#f59e0b']
    ] as Array<[number, number, number, number, string, string]>) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2 + w, 34);
      ctx.lineTo(x2, 44);
      ctx.lineTo(x2 - w, 34);
      ctx.closePath();
      const g = ctx.createLinearGradient(x1, y1, x2, 44);
      g.addColorStop(0, colA);
      g.addColorStop(1, colB);
      ink(ctx, g, 2);
    }
  });

  // Ambient smaller biome detail props (52x52)
  registerStaticSprite(scene, 'prop_forest_mushrooms', 52, 52, (ctx) => {
    drawGlow(ctx, 26, 28, 20, '#6bff8a', 0.22);
    for (const [mx, my, r] of [[20, 32, 8], [34, 36, 6.5], [27, 24, 10]]) {
      ctx.fillStyle = '#8aa88e';
      ctx.fillRect(mx - 2, my, 4, 9);
      ctx.beginPath();
      ctx.arc(mx, my, r, Math.PI, 0);
      ctx.closePath();
      ink(ctx, '#38c76d', 1.8);
    }
  });
}

// =========================================================
// 4. SEAMLESS 512x512 PAINTERLY BIOME TERRAIN (ZERO BRICK GRID!)
// =========================================================
export function generateMapGroundTexture(scene: Phaser.Scene, map: MapDef): string {
  const texKey = `ground_v4_${map.id}`;
  if (scene.textures.exists(texKey)) return texKey;

  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);

  // Deterministic PRNG so ground art looks artisanal & consistent
  let seed = map.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 31, 1337);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // Helper to draw seamlessly wrapped across 512x512 tile boundaries!
  const drawWrapped = (fn: (ox: number, oy: number) => void) => {
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        fn(ox, oy);
      }
    }
  };

  ctx.fillStyle = map.palette.tileB;
  ctx.fillRect(0, 0, size, size);

  // Layer 1: Soft Painterly Biome Terrain Patches (Organic soil / ash / snow / nebula)
  for (let i = 0; i < 26; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rx = 55 + rand() * 85;
    const ry = 42 + rand() * 68;
    const rot = rand() * Math.PI;
    const col = i % 2 === 0 ? map.palette.tileA : map.palette.tileAccent;
    const alpha = 0.22 + rand() * 0.22;

    drawWrapped((ox, oy) => {
      ctx.save();
      ctx.translate(cx + ox, cy + oy);
      ctx.rotate(rot);
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, Math.max(rx, ry));
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  // Layer 2: Scattered Ancient Ruin Cobblestones & Natural Pebbles (Organic clusters, never a grid!)
  for (let i = 0; i < 34; i++) {
    const sx = rand() * size;
    const sy = rand() * size;
    const sw = 18 + rand() * 26;
    const sh = 13 + rand() * 19;
    const rot = (rand() - 0.5) * 1.2;
    drawWrapped((ox, oy) => {
      ctx.save();
      ctx.translate(sx + ox, sy + oy);
      ctx.rotate(rot);
      ctx.globalAlpha = 0.24 + (i % 3) * 0.08;
      ctx.fillStyle = i % 3 === 0 ? map.palette.tileAccent : map.palette.tileA;
      ctx.beginPath();
      ctx.roundRect(-sw / 2, -sh / 2, sw, sh, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    });
  }

  // Layer 3: Biome-Specific Signature Surface Details!
  if (map.hazardType === 'spores') {
    // Winding dark tree roots, lush moss tufts & glowing fairy-spore specks
    for (let i = 0; i < 16; i++) {
      const rx = rand() * size;
      const ry = rand() * size;
      const a = rand() * Math.PI * 2;
      const len = 38 + rand() * 50;
      drawWrapped((ox, oy) => {
        ctx.strokeStyle = 'rgba(12, 26, 18, 0.52)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(rx + ox, ry + oy);
        ctx.quadraticCurveTo(
          rx + ox + Math.cos(a + 0.4) * len * 0.5,
          ry + oy + Math.sin(a + 0.4) * len * 0.5,
          rx + ox + Math.cos(a) * len,
          ry + oy + Math.sin(a) * len
        );
        ctx.stroke();
      });
    }
    for (let i = 0; i < 42; i++) {
      const gx = rand() * size;
      const gy = rand() * size;
      ctx.fillStyle = i % 5 === 0 ? 'rgba(126, 255, 150, 0.42)' : 'rgba(54, 158, 86, 0.34)';
      ctx.beginPath();
      ctx.arc(gx, gy, i % 5 === 0 ? 2.2 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (map.hazardType === 'lava') {
    // Glowing volcanic magma fissures & ember cracks!
    for (let i = 0; i < 15; i++) {
      const lx = rand() * size;
      const ly = rand() * size;
      const a = rand() * Math.PI * 2;
      const s1 = 28 + rand() * 34;
      const s2 = 24 + rand() * 30;
      drawWrapped((ox, oy) => {
        const x0 = lx + ox;
        const y0 = ly + oy;
        const x1 = x0 + Math.cos(a) * s1;
        const y1 = y0 + Math.sin(a) * s1;
        const x2 = x1 + Math.cos(a + 0.65) * s2;
        const y2 = y1 + Math.sin(a + 0.65) * s2;
        ctx.strokeStyle = 'rgba(255, 84, 24, 0.24)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 166, 54, 0.58)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      });
    }
  } else if (map.hazardType === 'frost') {
    // Cracked glacier ice veins & soft snowdrift highlights!
    for (let i = 0; i < 16; i++) {
      const ix = rand() * size;
      const iy = rand() * size;
      const a = rand() * Math.PI * 2;
      const len = 42 + rand() * 54;
      drawWrapped((ox, oy) => {
        ctx.strokeStyle = 'rgba(148, 234, 255, 0.28)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ix + ox, iy + oy);
        ctx.lineTo(ix + ox + Math.cos(a) * len * 0.55, iy + oy + Math.sin(a) * len * 0.55);
        ctx.lineTo(ix + ox + Math.cos(a - 0.5) * len, iy + oy + Math.sin(a - 0.5) * len);
        ctx.stroke();
      });
    }
    for (let i = 0; i < 32; i++) {
      ctx.fillStyle = 'rgba(210, 245, 255, 0.25)';
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, 1.8 + rand() * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Void Sanctum: Golden astral constellation lines & shimmering starlight specks!
    for (let i = 0; i < 12; i++) {
      const vx = rand() * size;
      const vy = rand() * size;
      const r = 28 + rand() * 38;
      drawWrapped((ox, oy) => {
        ctx.strokeStyle = 'rgba(215, 148, 255, 0.16)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(vx + ox, vy + oy, r, 0, Math.PI * 1.35);
        ctx.stroke();
      });
    }
    for (let i = 0; i < 45; i++) {
      ctx.fillStyle = i % 4 === 0 ? 'rgba(255, 218, 98, 0.45)' : 'rgba(216, 138, 255, 0.35)';
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, i % 4 === 0 ? 2 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  scene.textures.addCanvas(texKey, canvas);
  return texKey;
}
