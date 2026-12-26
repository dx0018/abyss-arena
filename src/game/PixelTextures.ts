import Phaser from 'phaser';
import { WEAPON_DRAWERS } from './WeaponArt';
import { registerMapArtTextures } from './MapArt';

export { generateMapGroundTexture, drawGrandArenaArchitecture } from './MapArt';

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

function drawGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 0.42): void {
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
  lw = 2.2,
  stroke = '#120f1f'
): void {
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

function rimHighlight(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color = 'rgba(255,255,255,0.38)'
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function vGrad(
  ctx: CanvasRenderingContext2D,
  y1: number,
  y2: number,
  top: string,
  mid: string,
  bot: string
): CanvasGradient {
  const g = ctx.createLinearGradient(0, y1, 0, y2);
  g.addColorStop(0, top);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, bot);
  return g;
}

function drawBootedLegs(
  ctx: CanvasRenderingContext2D,
  cx: number,
  hipY: number,
  stride: number,
  legCol: string,
  bootCol: string,
  trimCol: string
): void {
  for (const [dir, off] of [[-1, stride], [1, -stride]]) {
    const lx = cx + dir * 10;
    const ly = hipY + off * 0.85;
    // Upper thigh
    ctx.beginPath();
    ctx.moveTo(lx - 5.5, hipY - 2);
    ctx.lineTo(lx + 5.5, hipY - 2);
    ctx.lineTo(lx + 4.5, ly + 10);
    ctx.lineTo(lx - 4.5, ly + 10);
    ctx.closePath();
    ink(ctx, legCol, 2);
    // Sculpted greave / boot
    ctx.beginPath();
    ctx.moveTo(lx - 5.2, ly + 7);
    ctx.lineTo(lx + 5.2, ly + 7);
    ctx.lineTo(lx + 6.5, ly + 19);
    ctx.quadraticCurveTo(lx, ly + 22, lx - 6.5, ly + 19);
    ctx.closePath();
    ink(ctx, bootCol, 2.2);
    ctx.fillStyle = trimCol;
    ctx.fillRect(lx - 4, ly + 8, 8, 2.5);
  }
}

function drawFlowingCape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  botY: number,
  spread: number,
  sway: number,
  topCol: string,
  botCol: string,
  trimCol?: string
): void {
  ctx.beginPath();
  ctx.moveTo(cx - spread * 0.48, topY);
  ctx.quadraticCurveTo(cx - spread - sway * 0.5, (topY + botY) * 0.55, cx - spread * 0.85 + sway, botY);
  ctx.quadraticCurveTo(cx + sway * 0.4, botY + 8, cx + spread * 0.85 + sway, botY);
  ctx.quadraticCurveTo(cx + spread + sway * 0.5, (topY + botY) * 0.55, cx + spread * 0.48, topY);
  ctx.closePath();
  ink(ctx, vGrad(ctx, topY, botY, topCol, topCol, botCol), 2.3);
  if (trimCol) {
    ctx.strokeStyle = trimCol;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - spread * 0.78 + sway, botY - 3);
    ctx.quadraticCurveTo(cx + sway * 0.4, botY + 4, cx + spread * 0.78 + sway, botY - 3);
    ctx.stroke();
  }
}

// =========================================================================
// 1. HIGH-RES 112x112 2.5D SCULPTED HEROES (8 DISTINCT DARK-FANTASY CLASSES)
// =========================================================================
function drawHeroPaladin(ctx: CanvasRenderingContext2D, phase: number): void {
  const cx = 56;
  const stride = Math.sin(phase) * 6;
  const bob = Math.abs(Math.sin(phase)) * -2.6;
  const sway = Math.cos(phase) * 5;

  drawGlow(ctx, cx, 58, 44, '#ffd452', 0.28);
  drawFlowingCape(ctx, cx, 46 + bob, 94, 30, sway, '#2962cc', '#0e2354', '#ffd54a');
  drawBootedLegs(ctx, cx, 75 + bob * 0.3, stride, '#566882', '#9fb4cf', '#ffd54a');

  // Heroic V-Taper Silver-Plate Cuirass
  ctx.beginPath();
  ctx.moveTo(cx - 19, 46 + bob);
  ctx.lineTo(cx + 19, 46 + bob);
  ctx.lineTo(cx + 14, 77 + bob);
  ctx.lineTo(cx - 14, 77 + bob);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 46, 78, '#ffffff', '#b5c8e0', '#4f627d'), 2.5);

  // Royal Blue Sun-Tabard + Gold Belt
  ctx.beginPath();
  ctx.moveTo(cx - 8, 49 + bob);
  ctx.lineTo(cx + 8, 49 + bob);
  ctx.lineTo(cx + 10, 86 + bob);
  ctx.lineTo(cx, 93 + bob);
  ctx.lineTo(cx - 10, 86 + bob);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 49, 93, '#2d68d6', '#1b4394', '#10275c'), 2);
  ctx.fillStyle = '#ffe066';
  ctx.fillRect(cx - 2, 54 + bob, 4, 21);
  ctx.fillRect(cx - 7, 60 + bob, 14, 3.5);

  // Right Armored Gauntlet + Left Embossed Lionheart Shield
  ctx.beginPath();
  ctx.roundRect(cx + 17, 50 + bob - stride * 0.4, 11, 20, 5);
  ink(ctx, vGrad(ctx, 50, 70, '#dce8f7', '#8da3bf', '#495b73'), 2.2);

  ctx.save();
  ctx.translate(cx - 23, 64 + bob + stride * 0.35);
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(14, -12);
  ctx.quadraticCurveTo(13, 11, 0, 21);
  ctx.quadraticCurveTo(-13, 11, -14, -12);
  ctx.closePath();
  ink(ctx, vGrad(ctx, -18, 21, '#3b7df5', '#1d4ba8', '#0f275c'), 2.6, '#ffd54a');
  ctx.fillStyle = '#ffe066';
  ctx.fillRect(-2, -10, 4, 19);
  ctx.fillRect(-8, -3, 16, 4);
  rimHighlight(ctx, -4, -9, 4, 2);
  ctx.restore();

  // Layered Golden Winged Pauldrons
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + dir * 20, 49 + bob, 11, 8, dir * 0.3, 0, Math.PI * 2);
    ink(ctx, vGrad(ctx, 41, 57, '#fff7c2', '#f2bd38', '#8a5810'), 2.3);
    rimHighlight(ctx, cx + dir * 18, 46 + bob, 4, 2);
  }

  // Sweeping Crimson Crest Plume
  ctx.beginPath();
  ctx.moveTo(cx - 4, 18 + bob);
  ctx.quadraticCurveTo(cx + 4, 2 + bob, cx + 22 + sway * 0.6, 13 + bob);
  ctx.quadraticCurveTo(cx + 10, 23 + bob, cx + 2, 22 + bob);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 4, 22, '#ff5978', '#d91e43', '#7a0c23'), 2.2);

  // Valkyrie Golden Helmet Wings
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + dir * 15, 31 + bob);
    ctx.lineTo(cx + dir * 30, 14 + bob);
    ctx.lineTo(cx + dir * 24, 25 + bob);
    ctx.lineTo(cx + dir * 28, 28 + bob);
    ctx.lineTo(cx + dir * 15, 36 + bob);
    ctx.closePath();
    ink(ctx, vGrad(ctx, 14, 36, '#fff5b8', '#f5be3b', '#996515'), 2);
  }

  // Sculpted Domed Templar Greathelm
  ctx.beginPath();
  ctx.moveTo(cx - 16, 36 + bob);
  ctx.quadraticCurveTo(cx - 17, 15 + bob, cx, 15 + bob);
  ctx.quadraticCurveTo(cx + 17, 15 + bob, cx + 16, 36 + bob);
  ctx.quadraticCurveTo(cx, 49 + bob, cx - 16, 36 + bob);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 15, 48, '#ffffff', '#c4d4e8', '#5c6f8a'), 2.5);
  rimHighlight(ctx, cx - 6, 23 + bob, 5, 3);

  // Gold Faceplate Cross & Luminous T-Visor
  ctx.fillStyle = '#f2bc38';
  ctx.fillRect(cx - 2, 16 + bob, 4, 29);
  ctx.beginPath();
  ctx.roundRect(cx - 12, 28 + bob, 24, 6.5, 3);
  ctx.fillStyle = '#0d101c';
  ctx.fill();
  ctx.fillStyle = '#fff394';
  ctx.shadowColor = '#ffd44d';
  ctx.shadowBlur = 10;
  ctx.fillRect(cx - 9, 30 + bob, 6.5, 2.8);
  ctx.fillRect(cx + 2.5, 30 + bob, 6.5, 2.8);
  ctx.shadowBlur = 0;
}

function drawHeroArchmage(ctx: CanvasRenderingContext2D, phase: number): void {
  const cx = 56;
  const hover = Math.sin(phase) * 3.8;
  const sway = Math.cos(phase) * 4.5;

  drawGlow(ctx, cx, 58, 46, '#c06bff', 0.34);

  // Orbiting Floating Arcane Crystals
  for (const [ox, oy] of [[-30, 38 - hover], [30, 40 + hover]]) {
    ctx.beginPath();
    ctx.moveTo(cx + ox, oy - 10);
    ctx.lineTo(cx + ox + 6.5, oy);
    ctx.lineTo(cx + ox, oy + 10);
    ctx.lineTo(cx + ox - 6.5, oy);
    ctx.closePath();
    ink(ctx, vGrad(ctx, oy - 10, oy + 10, '#ffffff', '#75f5ff', '#1e78d6'), 1.8);
  }

  // Flowing Starry Astral Gown (bell silhouette, no rectangle!)
  ctx.beginPath();
  ctx.moveTo(cx - 16, 48 + hover);
  ctx.quadraticCurveTo(cx - 28 + sway, 76, cx - 24 + sway, 98 + hover * 0.4);
  ctx.lineTo(cx - 9, 92 + hover);
  ctx.lineTo(cx, 101 + hover);
  ctx.lineTo(cx + 9, 92 + hover);
  ctx.lineTo(cx + 24 + sway, 98 + hover * 0.4);
  ctx.quadraticCurveTo(cx + 28 + sway, 76, cx + 16, 48 + hover);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 48, 100, '#a35cff', '#4f1e96', '#1b0938'), 2.5);

  // Gold embroidered arcane stole
  ctx.beginPath();
  ctx.moveTo(cx - 7, 50 + hover);
  ctx.lineTo(cx - 10, 92 + hover);
  ctx.lineTo(cx + 10, 92 + hover);
  ctx.lineTo(cx + 7, 50 + hover);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 50, 92, '#ffe073', '#d99a26', '#7d4d0e'), 1.8);

  // Flowing Silver-Lavender Hair Locks
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + dir * 13, 36 + hover);
    ctx.quadraticCurveTo(cx + dir * 24, 52 + hover, cx + dir * 17, 66 + hover);
    ctx.lineTo(cx + dir * 10, 50 + hover);
    ctx.closePath();
    ink(ctx, vGrad(ctx, 36, 66, '#f3ebff', '#c9b3f5', '#7e62bd'), 1.9);
  }

  // Casting Hands with Glowing Spell Flame
  ctx.beginPath();
  ctx.arc(cx - 21, 64 + hover, 6.5, 0, Math.PI * 2);
  ink(ctx, '#6828bd', 2);
  drawGlow(ctx, cx + 24, 60 - hover * 0.5, 14, '#73f7ff', 0.75);
  ctx.beginPath();
  ctx.arc(cx + 23, 61 - hover * 0.5, 6.5, 0, Math.PI * 2);
  ink(ctx, '#a8fbff', 1.8);

  // Shadowed Face & Luminous Cyan Eyes
  ctx.beginPath();
  ctx.arc(cx, 38 + hover, 13.5, 0, Math.PI * 2);
  ink(ctx, '#180d2e', 2.2);
  ctx.fillStyle = '#75f8ff';
  ctx.shadowColor = '#4de8ff';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.ellipse(cx - 5.2, 39 + hover, 3.6, 2.4, -0.18, 0, Math.PI * 2);
  ctx.ellipse(cx + 5.2, 39 + hover, 3.6, 2.4, 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Grand Sweeping Curved Archmage Witch Hat
  ctx.beginPath();
  ctx.ellipse(cx, 30 + hover, 34, 8.5, -0.06, 0, Math.PI * 2);
  ink(ctx, vGrad(ctx, 22, 38, '#7c36d4', '#41187a', '#210a42'), 2.4);

  ctx.beginPath();
  ctx.moveTo(cx - 20, 29 + hover);
  ctx.quadraticCurveTo(cx - 10, 6 + hover, cx + 19, 4 + hover);
  ctx.quadraticCurveTo(cx + 9, 15 + hover, cx + 21, 29 + hover);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 4, 30, '#d18eff', '#6f2ec4', '#331261'), 2.5);
  rimHighlight(ctx, cx - 5, 16 + hover, 6, 2.5);

  ctx.fillStyle = '#ffd54a';
  ctx.fillRect(cx - 15, 24 + hover, 30, 4.5);
  ctx.beginPath();
  ctx.arc(cx, 26 + hover, 4.8, 0, Math.PI * 2);
  ink(ctx, '#73f7ff', 1.7);
}

function drawHeroRanger(ctx: CanvasRenderingContext2D, phase: number): void {
  const cx = 56;
  const stride = Math.sin(phase) * 6.5;
  const bob = Math.abs(Math.sin(phase)) * -2.8;
  const sway = Math.cos(phase) * 6;

  drawGlow(ctx, cx, 58, 42, '#4be892', 0.28);

  // Quiver full of emerald-fletched arrows
  ctx.save();
  ctx.translate(cx + 18, 42 + bob);
  ctx.rotate(0.42);
  ctx.beginPath();
  ctx.roundRect(-6, -11, 12, 28, 4);
  ink(ctx, '#7d4b27', 2.2);
  ctx.fillStyle = '#80ffba';
  ctx.fillRect(-5, -18, 3, 9);
  ctx.fillRect(1, -20, 3, 10);
  ctx.restore();

  drawFlowingCape(ctx, cx, 46 + bob, 92, 28, sway, '#2bc46e', '#0d4524', '#ffd54a');
  drawBootedLegs(ctx, cx, 74 + bob * 0.3, stride, '#244f35', '#6b4225', '#a66d3f');

  // Tapered Woodland Brigandine Tunic
  ctx.beginPath();
  ctx.moveTo(cx - 17, 46 + bob);
  ctx.lineTo(cx + 17, 46 + bob);
  ctx.lineTo(cx + 13, 76 + bob);
  ctx.lineTo(cx - 13, 76 + bob);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 46, 76, '#36995d', '#1f633a', '#10361f'), 2.4);

  // Diagonal Leather Bandolier & Gold Buckle
  ctx.strokeStyle = '#804c27';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(cx - 15, 48 + bob);
  ctx.lineTo(cx + 14, 71 + bob);
  ctx.stroke();
  ctx.fillStyle = '#5c361a';
  ctx.fillRect(cx - 14, 68 + bob, 28, 5.5);
  ctx.fillStyle = '#ffd54a';
  ctx.fillRect(cx - 4, 67 + bob, 8, 7.5);

  // Leather Bracer Arms
  for (const [dir, off] of [[-1, stride], [1, -stride]]) {
    ctx.beginPath();
    ctx.roundRect(cx + dir * 21 - 5, 50 + bob + off * 0.4, 10, 19, 4);
    ink(ctx, '#784a28', 2.1);
  }

  // Swept Golden Feather + Pointed Forest Hood
  ctx.beginPath();
  ctx.moveTo(cx + 12, 22 + bob);
  ctx.quadraticCurveTo(cx + 30, 8 + bob, cx + 33, 21 + bob);
  ctx.quadraticCurveTo(cx + 22, 28 + bob, cx + 11, 29 + bob);
  ink(ctx, vGrad(ctx, 10, 29, '#fff5a8', '#f5bf38', '#996412'), 1.9);

  ctx.beginPath();
  ctx.moveTo(cx - 21, 41 + bob);
  ctx.quadraticCurveTo(cx - 20, 14 + bob, cx, 11 + bob);
  ctx.quadraticCurveTo(cx + 20, 14 + bob, cx + 21, 41 + bob);
  ctx.quadraticCurveTo(cx, 51 + bob, cx - 21, 41 + bob);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 11, 48, '#4be892', '#1f8a4e', '#0f4526'), 2.5);
  rimHighlight(ctx, cx - 6, 20 + bob, 5, 2.5);

  // Shadowed Face & Glowing Emerald Eyes
  ctx.beginPath();
  ctx.arc(cx, 35 + bob, 12.5, 0, Math.PI * 2);
  ctx.fillStyle = '#112117';
  ctx.fill();
  ctx.fillStyle = '#85ffbe';
  ctx.shadowColor = '#4be892';
  ctx.shadowBlur = 10;
  ctx.fillRect(cx - 8.5, 32 + bob, 6, 3);
  ctx.fillRect(cx + 2.5, 32 + bob, 6, 3);
  ctx.shadowBlur = 0;

  // Golden Leaf Clasp
  ctx.beginPath();
  ctx.arc(cx, 48 + bob, 4.8, 0, Math.PI * 2);
  ink(ctx, '#ffd44d', 1.8);
}

function drawHeroAssassin(ctx: CanvasRenderingContext2D, phase: number): void {
  const cx = 56;
  const stride = Math.sin(phase) * 7;
  const bob = Math.abs(Math.sin(phase)) * -2.6;
  const scarf = Math.cos(phase) * 7;

  drawGlow(ctx, cx, 58, 44, '#ff3d6e', 0.32);

  // Twin Flowing Crimson Scarf Ribbons
  ctx.beginPath();
  ctx.moveTo(cx + 6, 46 + bob);
  ctx.quadraticCurveTo(cx + 34, 36 + scarf, cx + 44, 52 + scarf);
  ctx.quadraticCurveTo(cx + 28, 60 + scarf, cx + 8, 52 + bob);
  ctx.moveTo(cx + 4, 50 + bob);
  ctx.quadraticCurveTo(cx + 30, 58 - scarf * 0.6, cx + 40, 72 - scarf * 0.6);
  ctx.quadraticCurveTo(cx + 20, 70, cx + 6, 56 + bob);
  ink(ctx, vGrad(ctx, 36, 72, '#ff5982', '#d91a4a', '#730a26'), 2.1);

  drawBootedLegs(ctx, cx, 74 + bob * 0.3, stride, '#221c33', '#151221', '#ff3868');

  // Sleek Split-Tail Shinobi Coat
  ctx.beginPath();
  ctx.moveTo(cx - 17, 46 + bob);
  ctx.lineTo(cx - 24, 82 + bob);
  ctx.lineTo(cx - 6, 75 + bob);
  ctx.lineTo(cx, 86 + bob);
  ctx.lineTo(cx + 6, 75 + bob);
  ctx.lineTo(cx + 24, 82 + bob);
  ctx.lineTo(cx + 17, 46 + bob);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 46, 86, '#4c3f6b', '#221b33', '#100c1a'), 2.4);

  // Crimson Cross-Straps & Obi
  ctx.strokeStyle = '#ff3d6e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 13, 49 + bob);
  ctx.lineTo(cx + 13, 66 + bob);
  ctx.moveTo(cx + 13, 49 + bob);
  ctx.lineTo(cx - 13, 66 + bob);
  ctx.stroke();
  ctx.fillStyle = '#e01e4f';
  ctx.fillRect(cx - 15, 65 + bob, 30, 5.5);

  // Spiky Dark-Silver Hair
  ctx.beginPath();
  ctx.moveTo(cx - 20, 38 + bob);
  ctx.lineTo(cx - 26, 20 + bob);
  ctx.lineTo(cx - 15, 22 + bob);
  ctx.lineTo(cx - 12, 10 + bob);
  ctx.lineTo(cx - 3, 19 + bob);
  ctx.lineTo(cx + 5, 9 + bob);
  ctx.lineTo(cx + 13, 21 + bob);
  ctx.lineTo(cx + 24, 18 + bob);
  ctx.lineTo(cx + 20, 38 + bob);
  ctx.quadraticCurveTo(cx, 48 + bob, cx - 20, 38 + bob);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 9, 46, '#4c4266', '#261f38', '#141021'), 2.4);

  // Sculpted Scarlet Oni Mask + White Fangs
  ctx.beginPath();
  ctx.moveTo(cx - 15, 34 + bob);
  ctx.lineTo(cx + 15, 34 + bob);
  ctx.lineTo(cx + 12, 46 + bob);
  ctx.lineTo(cx, 50 + bob);
  ctx.lineTo(cx - 12, 46 + bob);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 34, 50, '#ff4d79', '#c91846', '#750b28'), 2.1);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx - 9, 45 + bob);
  ctx.lineTo(cx - 6, 39 + bob);
  ctx.lineTo(cx - 3, 45 + bob);
  ctx.moveTo(cx + 3, 45 + bob);
  ctx.lineTo(cx + 6, 39 + bob);
  ctx.lineTo(cx + 9, 45 + bob);
  ctx.fill();

  // Slanted Glowing Scarlet Eyes
  ctx.fillStyle = '#ff668c';
  ctx.shadowColor = '#ff1e56';
  ctx.shadowBlur = 11;
  ctx.beginPath();
  ctx.moveTo(cx - 12, 28 + bob);
  ctx.lineTo(cx - 2, 32 + bob);
  ctx.lineTo(cx - 11, 33.5 + bob);
  ctx.closePath();
  ctx.moveTo(cx + 12, 28 + bob);
  ctx.lineTo(cx + 2, 32 + bob);
  ctx.lineTo(cx + 11, 33.5 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
}

// === V5 NEW HERO 5: NECROMANCER (112x112) ===
function drawHeroNecromancer(ctx: CanvasRenderingContext2D, phase: number): void {
  const cx = 56;
  const hover = Math.sin(phase) * 3.5;
  const sway = Math.cos(phase) * 5;

  drawGlow(ctx, cx, 58, 46, '#5effa1', 0.3);

  // Orbiting spectral soul wisps
  for (const [ox, oy] of [[-29, 46 - hover], [29, 44 + hover]]) {
    drawGlow(ctx, cx + ox, oy, 13, '#5effa1', 0.65);
    ctx.beginPath();
    ctx.arc(cx + ox, oy, 5.5, 0, Math.PI * 2);
    ink(ctx, '#c7ffe0', 1.6, '#134d2c');
  }

  // Tattered Spectral Shroud Robe
  ctx.beginPath();
  ctx.moveTo(cx - 17, 48 + hover);
  ctx.lineTo(cx - 26 + sway, 98);
  ctx.lineTo(cx - 12 + sway * 0.5, 90);
  ctx.lineTo(cx + sway * 0.4, 102);
  ctx.lineTo(cx + 12 + sway * 0.5, 90);
  ctx.lineTo(cx + 26 + sway, 98);
  ctx.lineTo(cx + 17, 48 + hover);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 48, 102, '#284038', '#152420', '#0a1210'), 2.5);

  // Carved Bone Ribcage Armor on Chest
  ctx.fillStyle = '#e8e0d0';
  for (const ry of [54, 61, 68]) {
    ctx.beginPath();
    ctx.roundRect(cx - 10, ry + hover, 20, 3.6, 2);
    ctx.fill();
  }
  ctx.fillStyle = '#5effa1';
  ctx.beginPath();
  ctx.arc(cx, 62 + hover, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Spiked Bone Shoulder Pauldrons
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + dir * 14, 48 + hover);
    ctx.lineTo(cx + dir * 29, 39 + hover);
    ctx.lineTo(cx + dir * 23, 56 + hover);
    ctx.closePath();
    ink(ctx, '#dfd5c3', 2.1);
  }

  // Horned Lich Hood & Glowing Emerald Skull Eyes
  ctx.beginPath();
  ctx.moveTo(cx - 20, 44 + hover);
  ctx.quadraticCurveTo(cx, 8 + hover, cx + 20, 44 + hover);
  ctx.quadraticCurveTo(cx, 52 + hover, cx - 20, 44 + hover);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 10, 50, '#2e4d42', '#162621', '#0c1412'), 2.5);

  // Curved Bone Horns
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + dir * 13, 25 + hover);
    ctx.quadraticCurveTo(cx + dir * 26, 12 + hover, cx + dir * 20, 4 + hover);
    ctx.quadraticCurveTo(cx + dir * 16, 14 + hover, cx + dir * 9, 21 + hover);
    ctx.closePath();
    ink(ctx, '#ede6d6', 2);
  }

  ctx.beginPath();
  ctx.arc(cx, 35 + hover, 11.5, 0, Math.PI * 2);
  ctx.fillStyle = '#09120e';
  ctx.fill();
  ctx.fillStyle = '#6bffad';
  ctx.shadowColor = '#3dff8b';
  ctx.shadowBlur = 11;
  ctx.beginPath();
  ctx.arc(cx - 5, 35 + hover, 3.2, 0, Math.PI * 2);
  ctx.arc(cx + 5, 35 + hover, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

// === V5 NEW HERO 6: BERSERKER (112x112) ===
function drawHeroBerserker(ctx: CanvasRenderingContext2D, phase: number): void {
  const cx = 56;
  const stride = Math.sin(phase) * 6.5;
  const bob = Math.abs(Math.sin(phase)) * -3;
  const sway = Math.cos(phase) * 5;

  drawGlow(ctx, cx, 58, 46, '#ff4d2e', 0.3);
  drawFlowingCape(ctx, cx, 46 + bob, 92, 30, sway, '#8f1c1c', '#3d0a0a');
  drawBootedLegs(ctx, cx, 75 + bob * 0.3, stride, '#4a2e20', '#2b1e1b', '#ff6242');

  // Broad Muscular War-Torso + Fur Mantle
  ctx.beginPath();
  ctx.moveTo(cx - 22, 46 + bob);
  ctx.lineTo(cx + 22, 46 + bob);
  ctx.lineTo(cx + 16, 78 + bob);
  ctx.lineTo(cx - 16, 78 + bob);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 46, 78, '#d99a73', '#a66846', '#693d26'), 2.5);

  // Crimson warpaint & crossed iron battle harness
  ctx.strokeStyle = '#ff3824';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(cx - 13, 52 + bob);
  ctx.lineTo(cx - 6, 62 + bob);
  ctx.moveTo(cx + 13, 52 + bob);
  ctx.lineTo(cx + 6, 62 + bob);
  ctx.stroke();

  ctx.strokeStyle = '#382a2e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx - 18, 48 + bob);
  ctx.lineTo(cx + 15, 74 + bob);
  ctx.stroke();
  ctx.fillStyle = '#3d241c';
  ctx.fillRect(cx - 16, 70 + bob, 32, 7);
  ctx.fillStyle = '#ffd047';
  ctx.beginPath();
  ctx.arc(cx, 73.5 + bob, 5, 0, Math.PI * 2);
  ctx.fill();

  // Spiked Iron War-Pauldrons + Fur Collar
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + dir * 22, 49 + bob, 12, 9, dir * 0.25, 0, Math.PI * 2);
    ink(ctx, vGrad(ctx, 40, 58, '#8592a6', '#454e5e', '#222730'), 2.3);
    ctx.beginPath();
    ctx.moveTo(cx + dir * 24, 42 + bob);
    ctx.lineTo(cx + dir * 32, 34 + bob);
    ctx.lineTo(cx + dir * 29, 48 + bob);
    ctx.closePath();
    ink(ctx, '#e2e8f0', 1.8);
  }

  // Giant Curved Viking Iron Horns + Helm
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + dir * 15, 27 + bob);
    ctx.quadraticCurveTo(cx + dir * 34, 16 + bob, cx + dir * 28, 4 + bob);
    ctx.quadraticCurveTo(cx + dir * 22, 16 + bob, cx + dir * 12, 21 + bob);
    ctx.closePath();
    ink(ctx, '#f2eadc', 2.2);
  }

  ctx.beginPath();
  ctx.arc(cx, 32 + bob, 15, 0, Math.PI * 2);
  ink(ctx, '#b87651', 2.3);
  ctx.beginPath();
  ctx.arc(cx, 28 + bob, 15.8, Math.PI, 0);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 12, 30, '#8d9bb0', '#485263', '#232833'), 2.5);

  // Fiery Raging Eyes & Beard
  ctx.fillStyle = '#ffef66';
  ctx.shadowColor = '#ff451f';
  ctx.shadowBlur = 10;
  ctx.fillRect(cx - 9, 30 + bob, 6, 3);
  ctx.fillRect(cx + 3, 30 + bob, 6, 3);
  ctx.shadowBlur = 0;

  ctx.beginPath();
  ctx.moveTo(cx - 11, 38 + bob);
  ctx.lineTo(cx, 50 + bob);
  ctx.lineTo(cx + 11, 38 + bob);
  ctx.closePath();
  ink(ctx, '#5c2818', 2);
}

// === V5 NEW HERO 7: ARTIFICER (112x112) ===
function drawHeroArtificer(ctx: CanvasRenderingContext2D, phase: number): void {
  const cx = 56;
  const stride = Math.sin(phase) * 5.5;
  const bob = Math.abs(Math.sin(phase)) * -2.2;

  drawGlow(ctx, cx, 58, 44, '#58d8ff', 0.3);

  // Glowing Arcane Steam-Power Backpack behind shoulders
  ctx.beginPath();
  ctx.roundRect(cx - 26, 34 + bob, 52, 34, 8);
  ink(ctx, '#334155', 2.4);
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + dir * 21, 38 + bob, 6.5, 0, Math.PI * 2);
    ink(ctx, '#6bf0ff', 1.8);
  }

  drawBootedLegs(ctx, cx, 76 + bob * 0.3, stride, '#334155', '#6b4226', '#f2b83b');

  // Riveted Cobalt & Brass Exo-Coat
  ctx.beginPath();
  ctx.moveTo(cx - 19, 46 + bob);
  ctx.lineTo(cx + 19, 46 + bob);
  ctx.lineTo(cx + 16, 78 + bob);
  ctx.lineTo(cx - 16, 78 + bob);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 46, 78, '#3b82f6', '#1d4ed8', '#172554'), 2.5);

  // Glowing Cyan Reactor Core on Chest + Brass Trim
  ctx.fillStyle = '#f2be42';
  ctx.fillRect(cx - 16, 68 + bob, 32, 5.5);
  ctx.beginPath();
  ctx.arc(cx, 58 + bob, 7.5, 0, Math.PI * 2);
  ink(ctx, '#80f5ff', 2.2, '#f2be42');

  // Armored Engineer Head + Brass Goggles
  ctx.beginPath();
  ctx.arc(cx, 33 + bob, 15, 0, Math.PI * 2);
  ink(ctx, '#e0ac89', 2.3);
  ctx.beginPath();
  ctx.arc(cx, 28 + bob, 16, Math.PI, 0);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 12, 30, '#f5c756', '#b87c1e', '#69420b'), 2.4);

  // Twin Luminous Cyan Steampunk Goggle Lenses
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + dir * 7.5, 31 + bob, 6.5, 0, Math.PI * 2);
    ink(ctx, '#66f2ff', 2.6, '#d99b26');
    rimHighlight(ctx, cx + dir * 7.5 - 2, 29 + bob, 2.2, 1.5, 'rgba(255,255,255,0.8)');
  }

  // Braided Copper Engineer Beard
  ctx.beginPath();
  ctx.moveTo(cx - 12, 39 + bob);
  ctx.quadraticCurveTo(cx, 54 + bob, cx + 12, 39 + bob);
  ctx.closePath();
  ink(ctx, '#b85a26', 2);
}

// === V5 NEW HERO 8: SERAPH (112x112) ===
function drawHeroSeraph(ctx: CanvasRenderingContext2D, phase: number): void {
  const cx = 56;
  const hover = Math.sin(phase) * 3.8;
  const wingFlap = Math.cos(phase) * 10;

  drawGlow(ctx, cx, 54, 48, '#ffe570', 0.38);

  // Sweeping 4-Feathered Radiant Angelic Wings!
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + dir * 12, 50 + hover);
    ctx.quadraticCurveTo(cx + dir * 48, 16 + wingFlap, cx + dir * 50, 52 + wingFlap * 0.5);
    ctx.quadraticCurveTo(cx + dir * 36, 56 + wingFlap * 0.3, cx + dir * 42, 74 + wingFlap * 0.3);
    ctx.quadraticCurveTo(cx + dir * 24, 68, cx + dir * 12, 64 + hover);
    ctx.closePath();
    ink(ctx, vGrad(ctx, 20, 74, '#ffffff', '#fff2b3', '#e0a82e'), 2.3, '#805712');
  }

  // Flowing Pearlescent & Gold Seraphic Gown
  ctx.beginPath();
  ctx.moveTo(cx - 15, 48 + hover);
  ctx.quadraticCurveTo(cx - 24, 78, cx - 20, 96 + hover * 0.4);
  ctx.quadraticCurveTo(cx, 102 + hover * 0.4, cx + 20, 96 + hover * 0.4);
  ctx.quadraticCurveTo(cx + 24, 78, cx + 15, 48 + hover);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 48, 100, '#ffffff', '#e6eef8', '#9eb4d1'), 2.4);

  // Golden Celestial Chestplate & Sash
  ctx.beginPath();
  ctx.moveTo(cx - 12, 50 + hover);
  ctx.lineTo(cx + 12, 50 + hover);
  ctx.lineTo(cx + 7, 88 + hover);
  ctx.lineTo(cx, 95 + hover);
  ctx.lineTo(cx - 7, 88 + hover);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 50, 95, '#fff5b8', '#f5c23b', '#9e6811'), 2);

  // Radiant Floating Golden Halo
  ctx.strokeStyle = '#ffe566';
  ctx.shadowColor = '#ffd038';
  ctx.shadowBlur = 10;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(cx, 12 + hover, 16, 4.8, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Flowing Golden Hair & Valkyrie Crown
  ctx.beginPath();
  ctx.arc(cx, 33 + hover, 15, 0, Math.PI * 2);
  ink(ctx, vGrad(ctx, 18, 48, '#fff2a6', '#f2bd3d', '#9e6614'), 2.3);
  ctx.beginPath();
  ctx.arc(cx, 36 + hover, 11.5, 0, Math.PI * 2);
  ink(ctx, '#fce4d6', 1.8);

  // Luminous Golden Angelic Eyes
  ctx.fillStyle = '#ffcf38';
  ctx.shadowColor = '#ffd54a';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.ellipse(cx - 4.5, 36 + hover, 2.8, 2.2, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 4.5, 36 + hover, 2.8, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

// =========================================================================
// 2. ALLIED SUMMONS & CONSTRUCTS (64x64, 4-frame)
// =========================================================================
function drawSummonSkeleton(ctx: CanvasRenderingContext2D, phase: number): void {
  const bob = Math.sin(phase) * -3;
  drawGlow(ctx, 32, 34, 24, '#5effa1', 0.48);
  ctx.beginPath();
  ctx.moveTo(22, 30 + bob);
  ctx.lineTo(18, 54);
  ctx.lineTo(32, 48);
  ctx.lineTo(46, 54);
  ctx.lineTo(42, 30 + bob);
  ctx.closePath();
  ink(ctx, '#1c4d35', 2);
  ctx.beginPath();
  ctx.arc(32, 23 + bob, 11, 0, Math.PI * 2);
  ink(ctx, '#eef5e8', 2.2);
  ctx.fillStyle = '#5eff9e';
  ctx.shadowColor = '#42f584';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(28, 23 + bob, 2.8, 0, Math.PI * 2);
  ctx.arc(36, 23 + bob, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawSummonTurret(ctx: CanvasRenderingContext2D, phase: number): void {
  const pulse = Math.sin(phase) * 2;
  drawGlow(ctx, 32, 34, 26, '#5ce8ff', 0.45);
  // Tripod legs
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(32, 38);
  ctx.lineTo(14, 54);
  ctx.moveTo(32, 38);
  ctx.lineTo(50, 54);
  ctx.moveTo(32, 38);
  ctx.lineTo(32, 56);
  ctx.stroke();
  // Brass armored turret dome & twin glowing cyan cannon barrels
  ctx.beginPath();
  ctx.arc(32, 32, 14, 0, Math.PI * 2);
  ink(ctx, vGrad(ctx, 18, 46, '#ffd566', '#b87d1e', '#593909'), 2.3);
  ctx.beginPath();
  ctx.roundRect(36, 25, 20, 6, 2);
  ctx.roundRect(36, 33, 20, 6, 2);
  ink(ctx, '#94a3b8', 2);
  ctx.beginPath();
  ctx.arc(32, 32, 5.5 + pulse * 0.3, 0, Math.PI * 2);
  ink(ctx, '#7af5ff', 1.6);
}

function drawSummonTotem(ctx: CanvasRenderingContext2D, phase: number): void {
  const hover = Math.sin(phase) * 3.5;
  drawGlow(ctx, 32, 32 + hover, 26, '#63f5d0', 0.55);
  ctx.beginPath();
  ctx.moveTo(32, 8 + hover);
  ctx.lineTo(44, 24 + hover);
  ctx.lineTo(40, 52 + hover);
  ctx.lineTo(24, 52 + hover);
  ctx.lineTo(20, 24 + hover);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 8, 52, '#5c8299', '#2b4354', '#132029'), 2.3);
  ctx.beginPath();
  ctx.moveTo(32, 18 + hover);
  ctx.lineTo(38, 30 + hover);
  ctx.lineTo(32, 42 + hover);
  ctx.lineTo(26, 30 + hover);
  ctx.closePath();
  ink(ctx, '#8affef', 1.8);
}

// =========================================================================
// 3. UPGRADED 88x88~128x128 MONSTERS & ELITES + 4 COMPLETELY UNIQUE 160x160 BOSSES!
// =========================================================================
function drawMonsterSlime(ctx: CanvasRenderingContext2D, phase: number, main: string, light: string, dark: string): void {
  const squashX = 1 + Math.sin(phase) * 0.1;
  const squashY = 1 - Math.sin(phase) * 0.1;
  ctx.save();
  ctx.translate(44, 68);
  ctx.scale(squashX, squashY);
  drawGlow(ctx, 0, -22, 34, main, 0.35);

  ctx.beginPath();
  ctx.moveTo(-28, 0);
  ctx.bezierCurveTo(-34, -44, -14, -46, 0, -46);
  ctx.bezierCurveTo(14, -46, 34, -44, 28, 0);
  ctx.quadraticCurveTo(0, 8, -28, 0);
  ctx.closePath();
  const g = ctx.createRadialGradient(-9, -30, 3, 0, -20, 34);
  g.addColorStop(0, light);
  g.addColorStop(0.55, main);
  g.addColorStop(1, dark);
  ink(ctx, g, 2.5, '#0b2612');
  rimHighlight(ctx, -11, -33, 7, 4, 'rgba(255,255,255,0.48)');

  // Floating trapped skull inside translucent slime!
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = '#e8ffe8';
  ctx.beginPath();
  ctx.arc(10, -28, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Jagged glowing maw & eyes
  ctx.fillStyle = '#091f0f';
  ctx.beginPath();
  ctx.moveTo(-14, -13);
  ctx.lineTo(-6, -17);
  ctx.lineTo(0, -11);
  ctx.lineTo(6, -17);
  ctx.lineTo(14, -13);
  ctx.lineTo(9, -6);
  ctx.lineTo(-9, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff566';
  ctx.shadowColor = '#ffe033';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.ellipse(-11, -25, 4.4, 3, 0.25, 0, Math.PI * 2);
  ctx.ellipse(9, -25, 4.4, 3, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawArmedGoblin(
  ctx: CanvasRenderingContext2D,
  phase: number,
  skin: string,
  skinDark: string,
  armor: string,
  eye: string,
  mode: 'cleaver' | 'wings' | 'loot'
): void {
  const cx = 44;
  const stride = Math.sin(phase) * 6;
  const bob = Math.abs(Math.sin(phase)) * -2.5;
  const swing = Math.cos(phase) * 0.3;

  if (mode === 'wings') {
    const wingY = Math.sin(phase) * 11;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 10, 42 + bob);
      ctx.quadraticCurveTo(cx + dir * 36, 18 + wingY, cx + dir * 34, 46 + wingY * 0.5);
      ctx.lineTo(cx + dir * 14, 52 + bob);
      ctx.closePath();
      ink(ctx, vGrad(ctx, 20, 52, '#a31c24', '#631018', '#33060a'), 2.2);
    }
  }
  if (mode === 'loot') {
    drawGlow(ctx, cx, 44, 38, '#ffd54a', 0.55);
    ctx.beginPath();
    ctx.arc(cx + 16, 44 + bob, 18, 0, Math.PI * 2);
    ink(ctx, vGrad(ctx, 26, 62, '#d99326', '#8f5610', '#4f2c06'), 2.5);
    ctx.fillStyle = '#fff085';
    ctx.beginPath();
    ctx.arc(cx + 14, 28 + bob, 5, 0, Math.PI * 2);
    ctx.arc(cx + 23, 32 + bob, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBootedLegs(ctx, cx, 61 + bob * 0.3, stride, skinDark, '#3b2619', '#a67638');

  ctx.beginPath();
  ctx.moveTo(cx - 14, 40 + bob);
  ctx.lineTo(cx + 14, 40 + bob);
  ctx.lineTo(cx + 11, 64 + bob);
  ctx.lineTo(cx - 11, 64 + bob);
  ctx.closePath();
  ink(ctx, armor, 2.3);

  // Pointed ears or curved demon horns
  for (const dir of [-1, 1]) {
    if (mode === 'wings') {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 10, 24 + bob);
      ctx.lineTo(cx + dir * 23, 8 + bob);
      ctx.lineTo(cx + dir * 5, 19 + bob);
      ink(ctx, '#290d10', 2);
    } else {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 12, 28 + bob);
      ctx.lineTo(cx + dir * 29, 20 + bob);
      ctx.lineTo(cx + dir * 13, 36 + bob);
      ink(ctx, skin, 2.1);
    }
  }

  ctx.beginPath();
  ctx.arc(cx, 30 + bob, 14.5, 0, Math.PI * 2);
  ink(ctx, vGrad(ctx, 16, 44, skin, skin, skinDark), 2.4);
  rimHighlight(ctx, cx - 4, 22 + bob, 4, 2);

  ctx.fillStyle = eye;
  ctx.shadowColor = eye;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(cx - 10, 26 + bob);
  ctx.lineTo(cx - 2, 29.5 + bob);
  ctx.lineTo(cx - 9, 31 + bob);
  ctx.moveTo(cx + 10, 26 + bob);
  ctx.lineTo(cx + 2, 29.5 + bob);
  ctx.lineTo(cx + 9, 31 + bob);
  ctx.fill();
  ctx.shadowBlur = 0;

  if (mode === 'loot') {
    ctx.beginPath();
    ctx.moveTo(cx - 12, 17 + bob);
    ctx.lineTo(cx - 6, 7 + bob);
    ctx.lineTo(cx, 14 + bob);
    ctx.lineTo(cx + 6, 7 + bob);
    ctx.lineTo(cx + 12, 17 + bob);
    ctx.closePath();
    ink(ctx, '#ffd44d', 2);
  }
  if (mode === 'cleaver') {
    ctx.save();
    ctx.translate(cx + 18, 49 + bob);
    ctx.rotate(swing);
    ctx.beginPath();
    ctx.moveTo(4, -15);
    ctx.lineTo(23, -10);
    ctx.lineTo(20, 7);
    ctx.lineTo(4, 3);
    ctx.closePath();
    ink(ctx, vGrad(ctx, -15, 7, '#ffffff', '#c5d4e6', '#5c6c82'), 2.1);
    ctx.restore();
  }
}

function drawArmedRangedMonster(
  ctx: CanvasRenderingContext2D,
  phase: number,
  cloakTop: string,
  cloakBot: string,
  glowCol: string,
  weaponType: 'bow' | 'fire_staff' | 'ice_halberd'
): void {
  const cx = 44;
  const stride = Math.sin(phase) * 4.5;
  const bob = Math.abs(Math.sin(phase)) * -2;

  drawGlow(ctx, cx, 46, 32, glowCol, 0.28);
  drawBootedLegs(ctx, cx, 63 + bob * 0.3, stride, '#1f1b2e', '#120f1c', glowCol);

  ctx.beginPath();
  ctx.moveTo(cx - 15, 38 + bob);
  ctx.lineTo(cx - 23, 72 + bob);
  ctx.lineTo(cx - 9, 68 + bob);
  ctx.lineTo(cx, 75 + bob);
  ctx.lineTo(cx + 9, 68 + bob);
  ctx.lineTo(cx + 23, 72 + bob);
  ctx.lineTo(cx + 15, 38 + bob);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 38, 75, cloakTop, cloakBot, '#0e0b17'), 2.4);

  ctx.beginPath();
  ctx.moveTo(cx - 17, 38 + bob);
  ctx.quadraticCurveTo(cx, 7 + bob, cx + 17, 38 + bob);
  ctx.quadraticCurveTo(cx, 46 + bob, cx - 17, 38 + bob);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 8, 45, cloakTop, cloakBot, '#140f21'), 2.4);

  ctx.beginPath();
  ctx.arc(cx, 31 + bob, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#0a0712';
  ctx.fill();
  ctx.fillStyle = glowCol;
  ctx.shadowColor = glowCol;
  ctx.shadowBlur = 9;
  ctx.fillRect(cx - 6.5, 29 + bob, 4.8, 2.8);
  ctx.fillRect(cx + 1.8, 29 + bob, 4.8, 2.8);
  ctx.shadowBlur = 0;

  if (weaponType === 'bow') {
    ctx.strokeStyle = '#d48cff';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(cx + 17, 48 + bob, 16, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.strokeStyle = '#f8e6ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + 12, 48 + bob);
    ctx.lineTo(cx + 34, 48 + bob);
    ctx.stroke();
  } else if (weaponType === 'fire_staff') {
    ctx.beginPath();
    ctx.roundRect(cx + 21, 24 + bob, 4.5, 46, 2);
    ink(ctx, '#6e321a', 1.8);
    ctx.beginPath();
    ctx.arc(cx + 23, 21 + bob, 8, 0, Math.PI * 2);
    ink(ctx, '#ffb838', 2);
  } else {
    ctx.beginPath();
    ctx.roundRect(cx + 21, 16 + bob, 4.5, 56, 2);
    ink(ctx, '#4d7399', 1.8);
    ctx.beginPath();
    ctx.moveTo(cx + 23, 9 + bob);
    ctx.lineTo(cx + 35, 24 + bob);
    ctx.lineTo(cx + 23, 34 + bob);
    ctx.closePath();
    ink(ctx, '#b8faff', 2);
  }
}

function drawBomberKegMonster(ctx: CanvasRenderingContext2D, phase: number): void {
  const cx = 44;
  const stride = Math.sin(phase) * 7;
  const bob = Math.abs(Math.sin(phase)) * -3;
  drawGlow(ctx, cx, 32, 34, '#ff7724', 0.52);
  drawBootedLegs(ctx, cx, 62 + bob * 0.3, stride, '#4a1816', '#260b0a', '#ff7724');
  ctx.beginPath();
  ctx.roundRect(cx - 14, 44 + bob, 28, 22, 8);
  ink(ctx, '#8c241b', 2.3);
  ctx.beginPath();
  ctx.arc(cx, 44 + bob, 12, 0, Math.PI * 2);
  ink(ctx, '#db3d27', 2.2);
  ctx.fillStyle = '#fff266';
  ctx.fillRect(cx - 7, 42 + bob, 5, 3);
  ctx.fillRect(cx + 2, 42 + bob, 5, 3);
  ctx.beginPath();
  ctx.roundRect(cx - 22, 11 + bob, 44, 27, 9);
  ink(ctx, vGrad(ctx, 11, 38, '#ff9933', '#8c3116', '#3d1308'), 2.6);
  ctx.fillStyle = '#262b38';
  ctx.fillRect(cx - 15, 11 + bob, 5, 27);
  ctx.fillRect(cx + 10, 11 + bob, 5, 27);
  ctx.beginPath();
  ctx.arc(cx, 24.5 + bob, 6.8, 0, Math.PI * 2);
  ctx.fillStyle = '#fff570';
  ctx.shadowColor = '#ff6a00';
  ctx.shadowBlur = 12;
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawSkeletonWarrior(ctx: CanvasRenderingContext2D, phase: number): void {
  const cx = 44;
  const stride = Math.sin(phase) * 6;
  const bob = Math.abs(Math.sin(phase)) * -2.2;
  drawGlow(ctx, cx, 46, 30, '#5cd8ff', 0.28);
  drawBootedLegs(ctx, cx, 61 + bob * 0.3, stride, '#d4e8f7', '#294361', '#7ef2ff');
  ctx.beginPath();
  ctx.roundRect(cx - 13, 40 + bob, 26, 23, 6);
  ink(ctx, '#1e324a', 2.3);
  ctx.fillStyle = '#edf6ff';
  for (const ry of [44, 50, 56]) ctx.fillRect(cx - 9, ry + bob, 18, 2.8);
  // Buckler & frost scimitar
  ctx.beginPath();
  ctx.arc(cx - 19, 53 + bob, 11.5, 0, Math.PI * 2);
  ink(ctx, vGrad(ctx, 41, 64, '#5e88b5', '#2c4869', '#152438'), 2.2);
  ctx.beginPath();
  ctx.moveTo(cx + 16, 52 + bob);
  ctx.quadraticCurveTo(cx + 33, 40 + bob, cx + 31, 21 + bob);
  ctx.quadraticCurveTo(cx + 22, 36 + bob, cx + 14, 48 + bob);
  ctx.closePath();
  ink(ctx, '#c7f8ff', 2.1);
  // Horned Skull Helm
  ctx.beginPath();
  ctx.arc(cx, 28 + bob, 13, 0, Math.PI * 2);
  ink(ctx, '#eef6ff', 2.4);
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + dir * 13, 23 + bob);
    ctx.lineTo(cx + dir * 25, 11 + bob);
    ctx.lineTo(cx + dir * 10, 17 + bob);
    ink(ctx, '#9eb4cc', 2);
  }
  ctx.beginPath();
  ctx.arc(cx, 23 + bob, 13.8, Math.PI, 0);
  ctx.closePath();
  ink(ctx, '#3d5878', 2.2);
  ctx.fillStyle = '#0c1826';
  ctx.beginPath();
  ctx.arc(cx - 5, 29 + bob, 3.8, 0, Math.PI * 2);
  ctx.arc(cx + 5, 29 + bob, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6cf2ff';
  ctx.fillRect(cx - 6.2, 28 + bob, 2.5, 2.5);
  ctx.fillRect(cx + 3.7, 28 + bob, 2.5, 2.5);
}

function drawSpectralWraith(ctx: CanvasRenderingContext2D, phase: number): void {
  const cx = 44;
  const floatY = Math.sin(phase) * 4.5;
  const tailX = Math.cos(phase) * 6;
  drawGlow(ctx, cx, 44, 34, '#54d2ff', 0.4);
  ctx.beginPath();
  ctx.moveTo(cx - 15, 29 + floatY);
  ctx.quadraticCurveTo(cx - 28, 56 + floatY, cx - 20 + tailX, 78);
  ctx.lineTo(cx - 8 + tailX * 0.5, 67);
  ctx.lineTo(cx + 2 + tailX, 81);
  ctx.lineTo(cx + 12 + tailX * 0.4, 66);
  ctx.lineTo(cx + 24 + tailX, 76);
  ctx.quadraticCurveTo(cx + 24, 54 + floatY, cx + 15, 29 + floatY);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 22, 80, '#4bc2ff', '#1c5999', 'rgba(14,40,78,0.22)'), 2.2);
  ctx.beginPath();
  ctx.moveTo(cx - 16, 33 + floatY);
  ctx.quadraticCurveTo(cx, 7 + floatY, cx + 16, 33 + floatY);
  ctx.closePath();
  ink(ctx, '#2875c4', 2.3);
  ctx.fillStyle = '#081324';
  ctx.beginPath();
  ctx.arc(cx, 28 + floatY, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b0fbff';
  ctx.shadowColor = '#5ce8ff';
  ctx.shadowBlur = 10;
  ctx.fillRect(cx - 6, 26.5 + floatY, 4.5, 2.8);
  ctx.fillRect(cx + 1.8, 26.5 + floatY, 4.5, 2.8);
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.moveTo(cx + 17, 58 + floatY);
  ctx.lineTo(cx + 22, 18 + floatY);
  ctx.quadraticCurveTo(cx + 39, 20 + floatY, cx + 33, 34 + floatY);
  ctx.quadraticCurveTo(cx + 27, 26 + floatY, cx + 22, 26 + floatY);
  ink(ctx, '#d4fbff', 2);
}

function drawColossusTank(
  ctx: CanvasRenderingContext2D,
  phase: number,
  theme: 'treant' | 'golem' | 'giant' | 'void'
): void {
  const cx = 52;
  const stride = Math.sin(phase) * 5.5;
  const bob = Math.abs(Math.sin(phase)) * -2.5;
  const topCol =
    theme === 'treant' ? '#7a5233' : theme === 'golem' ? '#4a3d54' : theme === 'void' ? '#3d2166' : '#5386b8';
  const botCol =
    theme === 'treant' ? '#332013' : theme === 'golem' ? '#1c1521' : theme === 'void' ? '#170a2b' : '#203c59';
  const coreCol =
    theme === 'treant' ? '#5eff86' : theme === 'golem' ? '#ff6424' : theme === 'void' ? '#e07aff' : '#8ef5ff';
  const shoulderCol =
    theme === 'treant' ? '#318f45' : theme === 'golem' ? '#5e4c6b' : theme === 'void' ? '#ffd54a' : '#c7eeff';

  drawGlow(ctx, cx, 54, 42, coreCol, 0.34);
  drawBootedLegs(ctx, cx, 71 + bob * 0.3, stride, botCol, topCol, coreCol);

  ctx.beginPath();
  ctx.moveTo(cx - 28, 30 + bob);
  ctx.lineTo(cx + 28, 30 + bob);
  ctx.lineTo(cx + 22, 74 + bob);
  ctx.lineTo(cx - 22, 74 + bob);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 30, 74, topCol, topCol, botCol), 2.8);

  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + dir * 28, 38 + bob, 13, 0, Math.PI * 2);
    ink(ctx, shoulderCol, 2.4);
    ctx.beginPath();
    ctx.roundRect(cx + dir * 34 - 8, 50 + bob + dir * stride * 0.6, 16, 22, 6);
    ink(ctx, topCol, 2.4);
  }

  ctx.beginPath();
  ctx.moveTo(cx, 40 + bob);
  ctx.lineTo(cx + 12, 53 + bob);
  ctx.lineTo(cx, 66 + bob);
  ctx.lineTo(cx - 12, 53 + bob);
  ctx.closePath();
  ctx.fillStyle = coreCol;
  ctx.shadowColor = coreCol;
  ctx.shadowBlur = 12;
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.beginPath();
  ctx.roundRect(cx - 16, 14 + bob, 32, 22, 8);
  ink(ctx, topCol, 2.6);
  ctx.fillStyle = coreCol;
  ctx.fillRect(cx - 10, 22 + bob, 6.5, 3.8);
  ctx.fillRect(cx + 3.5, 22 + bob, 6.5, 3.8);
}

// === 4 DISTINCT 128x128 ELITES ===
function drawEliteWarlord(
  ctx: CanvasRenderingContext2D,
  phase: number,
  theme: 'forest' | 'lava' | 'frost' | 'void'
): void {
  const cx = 64;
  const bob = Math.sin(phase) * -3.2;
  const wing = Math.cos(phase) * 9;
  const stride = Math.sin(phase) * 6;
  const primary =
    theme === 'forest' ? '#2c4f34' : theme === 'lava' ? '#591919' : theme === 'void' ? '#331859' : '#224066';
  const dark =
    theme === 'forest' ? '#132417' : theme === 'lava' ? '#260909' : theme === 'void' ? '#150826' : '#0f1d30';
  const accent =
    theme === 'forest' ? '#5eff96' : theme === 'lava' ? '#ff6224' : theme === 'void' ? '#e580ff' : '#63ecff';
  const crown = theme === 'frost' ? '#d4fbff' : '#ffd54a';

  drawGlow(ctx, cx, 64, 56, accent, 0.42);
  drawFlowingCape(ctx, cx, 46 + bob, 112, 42, wing * 0.6, primary, dark, accent);
  drawBootedLegs(ctx, cx, 88 + bob * 0.3, stride, dark, primary, crown);

  // Heavy V-Plate Dread Cuirass
  ctx.beginPath();
  ctx.moveTo(cx - 28, 46 + bob);
  ctx.lineTo(cx + 28, 46 + bob);
  ctx.lineTo(cx + 21, 92 + bob);
  ctx.lineTo(cx - 21, 92 + bob);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 46, 92, primary, dark, '#0c0a14'), 2.8);

  // Spiked Pauldrons & Runic Core
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + dir * 20, 46 + bob);
    ctx.lineTo(cx + dir * 44, 34 + bob);
    ctx.lineTo(cx + dir * 36, 58 + bob);
    ctx.closePath();
    ink(ctx, crown, 2.4);
  }
  ctx.beginPath();
  ctx.moveTo(cx, 54 + bob);
  ctx.lineTo(cx + 12, 68 + bob);
  ctx.lineTo(cx, 82 + bob);
  ctx.lineTo(cx - 12, 68 + bob);
  ctx.closePath();
  ctx.fillStyle = accent;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 14;
  ctx.fill();
  ctx.shadowBlur = 0;

  // Signature Great-Weapon
  ctx.save();
  ctx.translate(cx + 34, 66 + bob);
  ctx.rotate(-0.35 + Math.sin(phase) * 0.16);
  ctx.beginPath();
  ctx.moveTo(-5, 18);
  ctx.lineTo(-6, -34);
  ctx.lineTo(0, -48);
  ctx.lineTo(6, -34);
  ctx.lineTo(5, 18);
  ctx.closePath();
  ink(ctx, accent, 2.2);
  ctx.fillStyle = crown;
  ctx.fillRect(-11, 12, 22, 5);
  ctx.restore();

  // Horned Sovereign Helm
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + dir * 16, 30 + bob);
    ctx.quadraticCurveTo(cx + dir * 42, 12 + bob, cx + dir * 32, 4 + bob);
    ctx.quadraticCurveTo(cx + dir * 22, 16 + bob, cx + dir * 10, 24 + bob);
    ink(ctx, crown, 2.4);
  }
  ctx.beginPath();
  ctx.roundRect(cx - 18, 22 + bob, 36, 28, 10);
  ink(ctx, primary, 2.6);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = accent;
  ctx.shadowBlur = 12;
  ctx.fillRect(cx - 12, 33 + bob, 8, 4);
  ctx.fillRect(cx + 4, 33 + bob, 8, 4);
  ctx.shadowBlur = 0;
}

// === 4 COMPLETELY UNIQUE 160x160 SCULPTED BOSSES (ZERO RESKINS!) ===
// BOSS 1: Blighted Stag Lord (Antlered Wendigo Tree-God with Hanging Soul Lanterns!)
function drawBossForestStag(ctx: CanvasRenderingContext2D, phase: number): void {
  const cx = 80;
  const bob = Math.sin(phase) * -4;
  const sway = Math.cos(phase) * 6;
  drawGlow(ctx, cx, 84, 72, '#4dff8e', 0.45);

  // Sprawling Gnarled Root-Tentacle Base
  ctx.beginPath();
  ctx.moveTo(cx - 32, 86 + bob);
  ctx.quadraticCurveTo(cx - 56, 128, cx - 44 + sway, 148);
  ctx.lineTo(cx - 18, 134);
  ctx.lineTo(cx, 150);
  ctx.lineTo(cx + 18, 134);
  ctx.lineTo(cx + 44 + sway, 148);
  ctx.quadraticCurveTo(cx + 56, 128, cx + 32, 86 + bob);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 84, 150, '#593b24', '#2e1d11', '#140c07'), 3);

  // Towering Mossy Bark Torso + Exposed Emerald Heart Core
  ctx.beginPath();
  ctx.moveTo(cx - 36, 56 + bob);
  ctx.lineTo(cx + 36, 56 + bob);
  ctx.lineTo(cx + 28, 114 + bob);
  ctx.lineTo(cx - 28, 114 + bob);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 56, 114, '#6b472c', '#3d2717', '#1f130b'), 3);

  ctx.beginPath();
  ctx.ellipse(cx, 84 + bob, 14, 18, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#5eff96';
  ctx.shadowColor = '#3dff82';
  ctx.shadowBlur = 18;
  ctx.fill();
  ctx.shadowBlur = 0;

  // Massive Branching Ancient Stag Antlers + Hanging Ghostly Soul Lanterns!
  for (const dir of [-1, 1]) {
    ctx.strokeStyle = '#1f130b';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(cx + dir * 16, 40 + bob);
    ctx.quadraticCurveTo(cx + dir * 48, 28 + bob, cx + dir * 64, 8 + bob);
    ctx.moveTo(cx + dir * 36, 30 + bob);
    ctx.lineTo(cx + dir * 40, 10 + bob);
    ctx.moveTo(cx + dir * 50, 22 + bob);
    ctx.lineTo(cx + dir * 68, 28 + bob);
    ctx.stroke();

    ctx.strokeStyle = '#dfd4be';
    ctx.lineWidth = 6.5;
    ctx.stroke();

    // Hanging glowing soul lantern swinging from antler tip
    const lx = cx + dir * 56 + sway * 0.5;
    const ly = 44 + bob;
    ctx.strokeStyle = '#36a85d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx + dir * 54, 24 + bob);
    ctx.lineTo(lx, ly);
    ctx.stroke();
    drawGlow(ctx, lx, ly + 4, 16, '#80ffab', 0.8);
    ctx.beginPath();
    ctx.arc(lx, ly + 4, 6.5, 0, Math.PI * 2);
    ink(ctx, '#d4ffe2', 1.8, '#17592d');
  }

  // Elongated Bone Wendigo Stag Skull
  ctx.beginPath();
  ctx.moveTo(cx - 20, 32 + bob);
  ctx.quadraticCurveTo(cx, 20 + bob, cx + 20, 32 + bob);
  ctx.lineTo(cx + 12, 64 + bob);
  ctx.lineTo(cx, 72 + bob);
  ctx.lineTo(cx - 12, 64 + bob);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 22, 72, '#ffffff', '#e3d8c5', '#9e8f7a'), 2.8);

  // Hollow Glowing Toxic Eyes
  ctx.fillStyle = '#6bff9e';
  ctx.shadowColor = '#3dff82';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.ellipse(cx - 8, 44 + bob, 4.8, 3.2, 0.3, 0, Math.PI * 2);
  ctx.ellipse(cx + 8, 44 + bob, 4.8, 3.2, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

// BOSS 2: Balrog Overlord Kazlo (Volcanic Winged Horned Demon Colossus!)
function drawBossBalrog(ctx: CanvasRenderingContext2D, phase: number): void {
  const cx = 80;
  const bob = Math.sin(phase) * -4;
  const flap = Math.cos(phase) * 14;
  drawGlow(ctx, cx, 80, 74, '#ff4d1f', 0.52);

  // Huge Flaming Bat Demon Wings
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + dir * 20, 62 + bob);
    ctx.quadraticCurveTo(cx + dir * 74, 12 + flap, cx + dir * 72, 76 + flap * 0.5);
    ctx.lineTo(cx + dir * 52, 86 + flap * 0.3);
    ctx.lineTo(cx + dir * 42, 74);
    ctx.lineTo(cx + dir * 24, 92 + bob);
    ctx.closePath();
    ink(ctx, vGrad(ctx, 16, 94, '#ff8024', '#a81c14', '#3d0808'), 2.8);
  }

  drawBootedLegs(ctx, cx, 114 + bob * 0.25, Math.sin(phase) * 6, '#2b1214', '#1a0a0c', '#ff6224');

  // Colossal Cracked Obsidian & Molten Lava Chest
  ctx.beginPath();
  ctx.moveTo(cx - 38, 52 + bob);
  ctx.lineTo(cx + 38, 52 + bob);
  ctx.lineTo(cx + 28, 118 + bob);
  ctx.lineTo(cx - 28, 118 + bob);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 52, 118, '#4a1b1d', '#240c0f', '#120507'), 3);

  // Blazing Volcanic Cracks & Furnace Core
  ctx.strokeStyle = '#ff7b24';
  ctx.shadowColor = '#ff4d00';
  ctx.shadowBlur = 16;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(cx - 22, 64 + bob);
  ctx.lineTo(cx, 82 + bob);
  ctx.lineTo(cx + 22, 64 + bob);
  ctx.moveTo(cx, 82 + bob);
  ctx.lineTo(cx, 108 + bob);
  ctx.stroke();
  ctx.fillStyle = '#fff066';
  ctx.beginPath();
  ctx.arc(cx, 82 + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Giant Swept Obsidian Ram-Horns + Flaming Mane
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + dir * 16, 36 + bob);
    ctx.bezierCurveTo(cx + dir * 56, 8 + bob, cx + dir * 64, 48 + bob, cx + dir * 44, 52 + bob);
    ctx.bezierCurveTo(cx + dir * 46, 38 + bob, cx + dir * 34, 24 + bob, cx + dir * 12, 28 + bob);
    ctx.closePath();
    ink(ctx, vGrad(ctx, 14, 52, '#59424a', '#24181c', '#120a0d'), 2.6);
  }

  // Fierce Demon Head & Fiery Crown
  ctx.beginPath();
  ctx.roundRect(cx - 20, 26 + bob, 40, 32, 11);
  ink(ctx, vGrad(ctx, 26, 58, '#8c1d18', '#420d0e', '#1f0507'), 2.8);
  ctx.fillStyle = '#fff570';
  ctx.shadowColor = '#ff6a00';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(cx - 14, 38 + bob);
  ctx.lineTo(cx - 3, 43 + bob);
  ctx.lineTo(cx - 12, 46 + bob);
  ctx.moveTo(cx + 14, 38 + bob);
  ctx.lineTo(cx + 3, 43 + bob);
  ctx.lineTo(cx + 12, 46 + bob);
  ctx.fill();
  ctx.shadowBlur = 0;
}

// BOSS 3: Eternal Lich King (Floating Glacier Sovereign with Hovering Frost Shards!)
function drawBossLichKing(ctx: CanvasRenderingContext2D, phase: number): void {
  const cx = 80;
  const hover = Math.sin(phase) * 5.5;
  const sway = Math.cos(phase) * 6;
  drawGlow(ctx, cx, 78, 72, '#59e8ff', 0.46);

  // 4 Levitating Orbiting Glacial Obelisk Shards behind the Lich King!
  for (let i = 0; i < 4; i++) {
    const a = -Math.PI * 0.85 + (i / 3) * Math.PI * 0.7;
    const sx = cx + Math.cos(a) * 58;
    const sy = 62 + Math.sin(a) * 34 + Math.sin(phase + i) * 5;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 16);
    ctx.lineTo(sx + 8, sy);
    ctx.lineTo(sx, sy + 16);
    ctx.lineTo(sx - 8, sy);
    ctx.closePath();
    ink(ctx, vGrad(ctx, sy - 16, sy + 16, '#ffffff', '#75ecff', '#1c63ab'), 2);
  }

  // Tattered Sovereign Frost Mantle & Robes
  ctx.beginPath();
  ctx.moveTo(cx - 26, 56 + hover);
  ctx.quadraticCurveTo(cx - 48 + sway, 106, cx - 38 + sway, 146);
  ctx.lineTo(cx - 14, 134);
  ctx.lineTo(cx, 150);
  ctx.lineTo(cx + 14, 134);
  ctx.lineTo(cx + 38 + sway, 146);
  ctx.quadraticCurveTo(cx + 48 + sway, 106, cx + 26, 56 + hover);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 56, 150, '#2a5d94', '#132d4f', '#071224'), 2.8);

  // Frostplate Pauldrons + Glowing Phylactery Chest
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + dir * 18, 56 + hover);
    ctx.lineTo(cx + dir * 48, 42 + hover);
    ctx.lineTo(cx + dir * 36, 70 + hover);
    ctx.closePath();
    ink(ctx, vGrad(ctx, 42, 70, '#c7f7ff', '#4b91cc', '#1c3e66'), 2.4);
  }
  ctx.beginPath();
  ctx.arc(cx, 78 + hover, 11, 0, Math.PI * 2);
  ink(ctx, '#99f8ff', 2.4, '#1a4f82');

  // Towering Jagged Ice-Crown + Skull Visage
  ctx.beginPath();
  ctx.moveTo(cx - 20, 34 + hover);
  ctx.lineTo(cx - 24, 12 + hover);
  ctx.lineTo(cx - 10, 24 + hover);
  ctx.lineTo(cx, 4 + hover);
  ctx.lineTo(cx + 10, 24 + hover);
  ctx.lineTo(cx + 24, 12 + hover);
  ctx.lineTo(cx + 20, 34 + hover);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 4, 34, '#e3fbff', '#63d8ff', '#1c528c'), 2.4);

  ctx.beginPath();
  ctx.arc(cx, 42 + hover, 16, 0, Math.PI * 2);
  ink(ctx, '#091526', 2.5);
  ctx.fillStyle = '#99faff';
  ctx.shadowColor = '#4de8ff';
  ctx.shadowBlur = 15;
  ctx.fillRect(cx - 10, 39 + hover, 6.5, 4);
  ctx.fillRect(cx + 3.5, 39 + hover, 6.5, 4);
  ctx.shadowBlur = 0;
}

// BOSS 4: Void Emperor (Transcendent Cosmic Eye-Deity with Spinning Golden Astrolabe!)
function drawBossVoidEmperor(ctx: CanvasRenderingContext2D, phase: number): void {
  const cx = 80;
  const hover = Math.sin(phase) * 5;
  drawGlow(ctx, cx, 78, 76, '#d975ff', 0.54);

  // Spinning Dual Golden Celestial Astrolabe Rings behind the Emperor!
  ctx.save();
  ctx.translate(cx, 66 + hover);
  ctx.rotate(phase * 0.25);
  ctx.strokeStyle = '#ffe066';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#e599ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 66, 22, 0.5, 0, Math.PI * 2);
  ctx.ellipse(0, 0, 66, 22, -0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 6 Fractured Amethyst Crystal Wings
  for (const dir of [-1, 1]) {
    for (const [wy, wl] of [[50, 66], [70, 58], [90, 48]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 20, wy + hover);
      ctx.lineTo(cx + dir * wl, wy - 10 + hover);
      ctx.lineTo(cx + dir * (wl - 14), wy + 12 + hover);
      ctx.closePath();
      ink(ctx, vGrad(ctx, wy - 10, wy + 12, '#f5d0ff', '#a855f7', '#3b0764'), 2.1);
    }
  }

  // Tapered Cosmic Obsidian Robe
  ctx.beginPath();
  ctx.moveTo(cx - 24, 62 + hover);
  ctx.lineTo(cx + 24, 62 + hover);
  ctx.lineTo(cx + 12, 138 + hover * 0.4);
  ctx.lineTo(cx, 150 + hover * 0.4);
  ctx.lineTo(cx - 12, 138 + hover * 0.4);
  ctx.closePath();
  ink(ctx, vGrad(ctx, 62, 150, '#4c1d95', '#230b4d', '#0b031a'), 2.8);

  // Golden Astral Chest Emblem
  ctx.strokeStyle = '#ffd54a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx, 72 + hover);
  ctx.lineTo(cx + 14, 94 + hover);
  ctx.lineTo(cx, 116 + hover);
  ctx.lineTo(cx - 14, 94 + hover);
  ctx.closePath();
  ctx.stroke();

  // Radiant Cosmic Cyclopean Eye-Crown Head!
  ctx.beginPath();
  ctx.arc(cx, 44 + hover, 21, 0, Math.PI * 2);
  ink(ctx, vGrad(ctx, 23, 65, '#3b1578', '#180736', '#0a0317'), 2.8, '#ffd54a');

  ctx.beginPath();
  ctx.ellipse(cx, 44 + hover, 15, 10, 0, 0, Math.PI * 2);
  ink(ctx, '#fff5ff', 1.8);
  ctx.beginPath();
  ctx.ellipse(cx, 44 + hover, 4.8, 9, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#c026d3';
  ctx.shadowColor = '#e879f9';
  ctx.shadowBlur = 12;
  ctx.fill();
  ctx.shadowBlur = 0;
}

// =========================================================================
// 4. RELICS & PICKUPS
// =========================================================================
function drawRelicBadge(ctx: CanvasRenderingContext2D, primary: string, gem: string, shape: 'orb' | 'shield' | 'crown' | 'ring'): void {
  drawGlow(ctx, 24, 24, 21, gem, 0.4);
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
    ctx.strokeStyle = '#110e1c';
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
  // 1. All 8 High-Res 112x112 4-Frame Sculpted Heroes
  registerAnimatedEntity(scene, 'hero_paladin', 112, 112, (ctx, p) => drawHeroPaladin(ctx, p));
  registerAnimatedEntity(scene, 'hero_archmage', 112, 112, (ctx, p) => drawHeroArchmage(ctx, p));
  registerAnimatedEntity(scene, 'hero_ranger', 112, 112, (ctx, p) => drawHeroRanger(ctx, p));
  registerAnimatedEntity(scene, 'hero_assassin', 112, 112, (ctx, p) => drawHeroAssassin(ctx, p));
  registerAnimatedEntity(scene, 'hero_necromancer', 112, 112, (ctx, p) => drawHeroNecromancer(ctx, p));
  registerAnimatedEntity(scene, 'hero_berserker', 112, 112, (ctx, p) => drawHeroBerserker(ctx, p));
  registerAnimatedEntity(scene, 'hero_artificer', 112, 112, (ctx, p) => drawHeroArtificer(ctx, p));
  registerAnimatedEntity(scene, 'hero_seraph', 112, 112, (ctx, p) => drawHeroSeraph(ctx, p));

  // 2. Allied Summons & Constructs (64x64)
  registerAnimatedEntity(scene, 'summon_skeleton', 64, 64, (ctx, p) => drawSummonSkeleton(ctx, p));
  registerAnimatedEntity(scene, 'summon_turret', 64, 64, (ctx, p) => drawSummonTurret(ctx, p));
  registerAnimatedEntity(scene, 'summon_totem', 64, 64, (ctx, p) => drawSummonTotem(ctx, p));

  // 3. All 30 HD Detailed Weapons (64x64)
  for (const [key, drawer] of Object.entries(WEAPON_DRAWERS)) {
    registerStaticSprite(scene, key, 64, 64, (ctx) => drawer(ctx));
  }

  // 4. Upgraded 88x88~160x160 Monsters, Elites & 4 UNIQUE Bosses
  registerAnimatedEntity(scene, 'enemy_treasure_goblin', 88, 88, (ctx, p) =>
    drawArmedGoblin(ctx, p, '#99eb59', '#498223', '#8c5a18', '#fff275', 'loot')
  );

  // Map 1: Whispering Woods
  registerAnimatedEntity(scene, 'enemy_slime', 88, 88, (ctx, p) =>
    drawMonsterSlime(ctx, p, '#36c959', '#b8ffb5', '#10451e')
  );
  registerAnimatedEntity(scene, 'enemy_goblin', 88, 88, (ctx, p) =>
    drawArmedGoblin(ctx, p, '#7ed442', '#3c701b', '#5e3f2c', '#ff3b3b', 'cleaver')
  );
  registerAnimatedEntity(scene, 'enemy_archer', 88, 88, (ctx, p) =>
    drawArmedRangedMonster(ctx, p, '#7a49b8', '#331a54', '#eb78ff', 'bow')
  );
  registerAnimatedEntity(scene, 'enemy_treant', 104, 104, (ctx, p) => drawColossusTank(ctx, p, 'treant'));
  registerAnimatedEntity(scene, 'elite_treant', 128, 128, (ctx, p) => drawEliteWarlord(ctx, p, 'forest'));
  registerAnimatedEntity(scene, 'boss_forest', 160, 160, (ctx, p) => drawBossForestStag(ctx, p));

  // Map 2: Molten Catacombs
  registerAnimatedEntity(scene, 'enemy_imp', 88, 88, (ctx, p) =>
    drawArmedGoblin(ctx, p, '#eb4234', '#7d1714', '#4a1717', '#ffe852', 'wings')
  );
  registerAnimatedEntity(scene, 'enemy_bomber', 88, 88, (ctx, p) => drawBomberKegMonster(ctx, p));
  registerAnimatedEntity(scene, 'enemy_flame_mage', 88, 88, (ctx, p) =>
    drawArmedRangedMonster(ctx, p, '#b82c21', '#5c1210', '#ffc247', 'fire_staff')
  );
  registerAnimatedEntity(scene, 'enemy_golem', 104, 104, (ctx, p) => drawColossusTank(ctx, p, 'golem'));
  registerAnimatedEntity(scene, 'elite_warlord', 128, 128, (ctx, p) => drawEliteWarlord(ctx, p, 'lava'));
  registerAnimatedEntity(scene, 'boss_balrog', 160, 160, (ctx, p) => drawBossBalrog(ctx, p));

  // Map 3: Frozen Ruins
  registerAnimatedEntity(scene, 'enemy_skeleton', 88, 88, (ctx, p) => drawSkeletonWarrior(ctx, p));
  registerAnimatedEntity(scene, 'enemy_wraith', 88, 88, (ctx, p) => drawSpectralWraith(ctx, p));
  registerAnimatedEntity(scene, 'enemy_frost_lancer', 88, 88, (ctx, p) =>
    drawArmedRangedMonster(ctx, p, '#387dc4', '#183a61', '#85f5ff', 'ice_halberd')
  );
  registerAnimatedEntity(scene, 'enemy_frost_giant', 104, 104, (ctx, p) => drawColossusTank(ctx, p, 'giant'));
  registerAnimatedEntity(scene, 'elite_death_knight', 128, 128, (ctx, p) => drawEliteWarlord(ctx, p, 'frost'));
  registerAnimatedEntity(scene, 'boss_lich', 160, 160, (ctx, p) => drawBossLichKing(ctx, p));

  // Map 4: Void Sanctum
  registerAnimatedEntity(scene, 'enemy_void_stalker', 88, 88, (ctx, p) => {
    const cx = 44;
    const floatY = Math.sin(p) * 4;
    drawGlow(ctx, cx, 44, 34, '#c77dff', 0.42);
    ctx.beginPath();
    ctx.moveTo(cx - 16, 30 + floatY);
    ctx.lineTo(cx - 25, 74 + floatY);
    ctx.lineTo(cx - 8, 65);
    ctx.lineTo(cx, 78);
    ctx.lineTo(cx + 8, 65);
    ctx.lineTo(cx + 25, 74 + floatY);
    ctx.lineTo(cx + 16, 30 + floatY);
    ctx.closePath();
    ink(ctx, vGrad(ctx, 30, 78, '#5e28a8', '#29104d', '#110621'), 2.3);
    ctx.beginPath();
    ctx.moveTo(cx - 16, 32 + floatY);
    ctx.quadraticCurveTo(cx, 5 + floatY, cx + 16, 32 + floatY);
    ctx.closePath();
    ink(ctx, '#6c2ec2', 2.3);
    ctx.fillStyle = '#ffd54a';
    ctx.fillRect(cx - 9, 15 + floatY, 3.5, 8);
    ctx.fillRect(cx + 5.5, 15 + floatY, 3.5, 8);
    ctx.fillStyle = '#f5a3ff';
    ctx.fillRect(cx - 7, 26 + floatY, 5, 3);
    ctx.fillRect(cx + 2, 26 + floatY, 5, 3);
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 24, 52 + floatY);
      ctx.lineTo(cx + dir * 38, 29 + floatY);
      ctx.lineTo(cx + dir * 18, 43 + floatY);
      ink(ctx, '#eda3ff', 1.8);
    }
  });

  registerAnimatedEntity(scene, 'enemy_void_eye', 88, 88, (ctx, p) => {
    const cx = 44;
    const hover = Math.sin(p) * 5;
    const wing = Math.cos(p) * 9;
    drawGlow(ctx, cx, 44 + hover, 36, '#e066ff', 0.45);
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 18, 44 + hover);
      ctx.quadraticCurveTo(cx + dir * 39, 20 + wing, cx + dir * 35, 52 + wing * 0.5);
      ctx.lineTo(cx + dir * 16, 52 + hover);
      ink(ctx, '#521e8a', 2.2);
    }
    ctx.strokeStyle = '#ffd54a';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(cx, 44 + hover, 23, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, 44 + hover, 17, 0, Math.PI * 2);
    ink(ctx, '#2b0f4c', 2.5);
    ctx.beginPath();
    ctx.ellipse(cx, 44 + hover, 12.5, 9, 0, 0, Math.PI * 2);
    ink(ctx, '#f8e6ff', 1.7);
    ctx.beginPath();
    ctx.ellipse(cx, 44 + hover, 4, 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#c026d3';
    ctx.fill();
  });

  registerAnimatedEntity(scene, 'enemy_void_bomber', 88, 88, (ctx, p) => {
    const cx = 44;
    const stride = Math.sin(p) * 7;
    const bob = Math.abs(Math.sin(p)) * -3;
    drawGlow(ctx, cx, 29, 34, '#df66ff', 0.54);
    drawBootedLegs(ctx, cx, 62 + bob * 0.3, stride, '#2a1247', '#150826', '#df66ff');
    ctx.beginPath();
    ctx.roundRect(cx - 14, 43 + bob, 28, 22, 7);
    ink(ctx, '#532294', 2.3);
    ctx.beginPath();
    ctx.arc(cx, 25 + bob, 16, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(cx - 4, 21 + bob, 2, cx, 25 + bob, 16);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, '#e580ff');
    g.addColorStop(1, '#5a189a');
    ink(ctx, g, 2.5);
    ctx.strokeStyle = '#ffd54a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(cx, 25 + bob, 22, 7.5, 0.35, 0, Math.PI * 2);
    ctx.stroke();
  });

  registerAnimatedEntity(scene, 'enemy_void_colossus', 104, 104, (ctx, p) => drawColossusTank(ctx, p, 'void'));
  registerAnimatedEntity(scene, 'elite_void_archon', 128, 128, (ctx, p) => drawEliteWarlord(ctx, p, 'void'));
  registerAnimatedEntity(scene, 'boss_void', 160, 160, (ctx, p) => drawBossVoidEmperor(ctx, p));

  // 5. Pickups
  registerStaticSprite(scene, 'pickup_xp', 26, 26, (ctx) => {
    drawGlow(ctx, 13, 13, 12, '#4ce8ff', 0.52);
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
    drawGlow(ctx, 12, 12, 11, '#ffd44d', 0.55);
    ctx.beginPath();
    ctx.arc(12, 12, 8.2, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(9, 9, 1, 12, 12, 8.2);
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

  registerStaticSprite(scene, 'pickup_chest', 48, 48, (ctx) => {
    drawGlow(ctx, 24, 24, 23, '#ffd54a', 0.65);
    ctx.beginPath();
    ctx.roundRect(7, 14, 34, 24, 5);
    ink(ctx, vGrad(ctx, 14, 38, '#ad6226', '#783f15', '#472208'), 2.4);
    ctx.fillStyle = '#ffd54a';
    ctx.fillRect(7, 14, 34, 5.5);
    ctx.fillRect(7, 24, 34, 4.5);
    ctx.beginPath();
    ctx.roundRect(19, 21, 10, 10, 2.5);
    ink(ctx, '#fff3a6', 1.6);
  });

  // 6. Relics (48x48)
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

  // 7. 2.5D Sculpted Biome Architecture, Seals, Alchemist, Barrels & Geodes
  registerMapArtTextures(scene);
}
