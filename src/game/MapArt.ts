import Phaser from 'phaser';
import { MapDef } from '../types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return [c, ctx];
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
  lw = 2.4,
  stroke = '#110f1c'
): void {
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

function reg(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): void {
  const [canvas, ctx] = makeCanvas(w, h);
  draw(ctx);
  if (scene.textures.exists(key)) scene.textures.remove(key);
  scene.textures.addCanvas(key, canvas);
}

/**
 * Registers tall 2.5D sculpted biome architecture (124x148), interactive barrels/geodes,
 * Cursed Seals, and Wandering Alchemist props!
 */
export function registerMapArtTextures(scene: Phaser.Scene): void {
  // === MAP 1: WHISPERING WOODS (Ancient Canopy Tree + Mossy Druid Runestone Arch) ===
  reg(scene, 'pillar_spores_a', 124, 148, (ctx) => {
    drawGlow(ctx, 62, 74, 52, '#4dff8e', 0.24);
    // Sprawling moss roots
    ctx.beginPath();
    ctx.moveTo(22, 130);
    ctx.quadraticCurveTo(38, 114, 44, 92);
    ctx.lineTo(80, 92);
    ctx.quadraticCurveTo(86, 114, 102, 130);
    ctx.quadraticCurveTo(80, 126, 72, 136);
    ctx.quadraticCurveTo(62, 122, 52, 136);
    ctx.quadraticCurveTo(44, 126, 22, 130);
    ctx.closePath();
    const trunkG = ctx.createLinearGradient(36, 70, 88, 136);
    trunkG.addColorStop(0, '#5e402b');
    trunkG.addColorStop(0.55, '#3b2619');
    trunkG.addColorStop(1, '#21140d');
    ink(ctx, trunkG, 2.5, '#130c09');

    // Tall gnarled tree trunk
    ctx.beginPath();
    ctx.moveTo(42, 116);
    ctx.quadraticCurveTo(47, 88, 44, 62);
    ctx.lineTo(80, 62);
    ctx.quadraticCurveTo(77, 88, 82, 116);
    ctx.closePath();
    ink(ctx, trunkG, 2.4, '#130c09');

    // Glowing Dryad rune carved in bark
    ctx.strokeStyle = '#7dffad';
    ctx.shadowColor = '#42f584';
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(62, 82);
    ctx.lineTo(62, 112);
    ctx.moveTo(55, 92);
    ctx.lineTo(62, 85);
    ctx.lineTo(69, 92);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Multi-layered lush 2.5D tree canopy (back dark -> mid emerald -> top sunlit moss!)
    const lobes: Array<[number, number, number, string, string]> = [
      [36, 56, 28, '#1a4d2f', '#0d2b1a'],
      [88, 56, 28, '#1a4d2f', '#0d2b1a'],
      [62, 42, 36, '#287043', '#123822'],
      [44, 38, 22, '#3a9458', '#1b4f2e'],
      [78, 40, 22, '#32824d', '#164227'],
      [62, 26, 23, '#55b870', '#236339']
    ];
    for (const [cx, cy, r, c1, c2] of lobes) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      const lg = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, 2, cx, cy, r);
      lg.addColorStop(0, c1);
      lg.addColorStop(1, c2);
      ink(ctx, lg, 2.2, '#0c2115');
    }
    // Glowing canopy fireflies
    ctx.fillStyle = '#d4ff8f';
    for (const [fx, fy] of [[42, 34], [74, 28], [58, 48], [86, 52]]) {
      ctx.beginPath();
      ctx.arc(fx, fy, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  reg(scene, 'pillar_spores_b', 112, 140, (ctx) => {
    drawGlow(ctx, 56, 70, 46, '#5eff96', 0.28);
    // Stepped ancient stone plinth
    ctx.beginPath();
    ctx.roundRect(18, 108, 76, 22, 6);
    ink(ctx, '#26382f', 2.6, '#0e1713');
    ctx.beginPath();
    ctx.roundRect(26, 98, 60, 14, 4);
    ink(ctx, '#354f42', 2.2, '#0e1713');

    // Sculpted mossy monolith obelisk with beveled faces
    ctx.beginPath();
    ctx.moveTo(32, 102);
    ctx.lineTo(38, 26);
    ctx.lineTo(56, 10);
    ctx.lineTo(74, 26);
    ctx.lineTo(80, 102);
    ctx.closePath();
    const g = ctx.createLinearGradient(32, 10, 80, 102);
    g.addColorStop(0, '#628573');
    g.addColorStop(0.5, '#385245');
    g.addColorStop(1, '#1d2b24');
    ink(ctx, g, 2.6, '#0e1713');

    // Right dark bevel face for true 3D depth
    ctx.beginPath();
    ctx.moveTo(56, 10);
    ctx.lineTo(74, 26);
    ctx.lineTo(80, 102);
    ctx.lineTo(58, 102);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fill();

    // Hanging moss drapes & glowing druid sigil
    ctx.beginPath();
    ctx.moveTo(36, 36);
    ctx.quadraticCurveTo(56, 20, 75, 38);
    ctx.quadraticCurveTo(60, 48, 36, 36);
    ink(ctx, '#36a85d', 1.8, '#133820');

    ctx.strokeStyle = '#85ffae';
    ctx.shadowColor = '#4dff8e';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(56, 66, 10, 0, Math.PI * 2);
    ctx.moveTo(56, 48);
    ctx.lineTo(56, 88);
    ctx.stroke();
    ctx.shadowBlur = 0;
  });

  // === MAP 2: MOLTEN CATACOMBS (Obsidian Brazier Spire + Magma Forge Pillar) ===
  reg(scene, 'pillar_lava_a', 116, 144, (ctx) => {
    drawGlow(ctx, 58, 42, 52, '#ff6824', 0.45);
    // Heavy octagonal basalt base
    ctx.beginPath();
    ctx.roundRect(18, 110, 80, 24, 6);
    ink(ctx, '#26181c', 2.6, '#12080a');
    // Tapered gothic obsidian furnace column
    ctx.beginPath();
    ctx.moveTo(28, 114);
    ctx.lineTo(34, 48);
    ctx.lineTo(82, 48);
    ctx.lineTo(88, 114);
    ctx.closePath();
    const g = ctx.createLinearGradient(28, 48, 88, 114);
    g.addColorStop(0, '#594048');
    g.addColorStop(0.55, '#332026');
    g.addColorStop(1, '#1a0e12');
    ink(ctx, g, 2.6, '#12080a');

    // Molten glowing grate window
    ctx.beginPath();
    ctx.roundRect(43, 68, 30, 34, 5);
    const lg = ctx.createLinearGradient(43, 68, 43, 102);
    lg.addColorStop(0, '#fff275');
    lg.addColorStop(0.5, '#ff7724');
    lg.addColorStop(1, '#bd1e14');
    ink(ctx, lg, 2);
    ctx.fillStyle = '#241418';
    ctx.fillRect(51, 68, 4, 34);
    ctx.fillRect(61, 68, 4, 34);

    // Ornate horned iron brazier bowl
    ctx.beginPath();
    ctx.moveTo(20, 42);
    ctx.lineTo(96, 42);
    ctx.lineTo(82, 58);
    ctx.lineTo(34, 58);
    ctx.closePath();
    ink(ctx, '#382a30', 2.5, '#12080a');

    // Sculpted layered roaring flame
    ctx.beginPath();
    ctx.moveTo(30, 42);
    ctx.quadraticCurveTo(32, 16, 48, 22);
    ctx.quadraticCurveTo(54, 4, 60, 10);
    ctx.quadraticCurveTo(68, 2, 74, 22);
    ctx.quadraticCurveTo(86, 16, 86, 42);
    ctx.closePath();
    const fg = ctx.createLinearGradient(58, 6, 58, 42);
    fg.addColorStop(0, '#fff9bd');
    fg.addColorStop(0.45, '#ff9d2e');
    fg.addColorStop(1, '#e62617');
    ink(ctx, fg, 2, '#6e140c');
  });

  reg(scene, 'pillar_lava_b', 112, 140, (ctx) => {
    drawGlow(ctx, 56, 80, 44, '#ff4d24', 0.34);
    ctx.beginPath();
    ctx.roundRect(18, 108, 76, 22, 6);
    ink(ctx, '#291a1e', 2.6, '#12080a');
    // Cracked jagged basalt obelisk with bright magma seams
    ctx.beginPath();
    ctx.moveTo(28, 112);
    ctx.lineTo(24, 46);
    ctx.lineTo(42, 18);
    ctx.lineTo(66, 14);
    ctx.lineTo(86, 38);
    ctx.lineTo(84, 112);
    ctx.closePath();
    const g = ctx.createLinearGradient(24, 14, 86, 112);
    g.addColorStop(0, '#523840');
    g.addColorStop(0.55, '#2b1b21');
    g.addColorStop(1, '#170d11');
    ink(ctx, g, 2.6, '#12080a');

    // Glowing magma veins
    ctx.strokeStyle = '#ff7b24';
    ctx.shadowColor = '#ff5214';
    ctx.shadowBlur = 10;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(54, 24);
    ctx.lineTo(46, 54);
    ctx.lineTo(64, 78);
    ctx.lineTo(52, 106);
    ctx.moveTo(46, 54);
    ctx.lineTo(34, 68);
    ctx.stroke();
    ctx.strokeStyle = '#fff08a';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.shadowBlur = 0;
  });

  // === MAP 3: FROZEN RUINS (Fluted Snow-Draped Marble Column + Glacial Crystal Spire) ===
  reg(scene, 'pillar_frost_a', 114, 142, (ctx) => {
    drawGlow(ctx, 57, 74, 48, '#5ce2ff', 0.32);
    // Frosted marble plinth
    ctx.beginPath();
    ctx.roundRect(18, 108, 78, 22, 5);
    ink(ctx, '#264161', 2.5, '#0c1826');
    // Fluted Greek-Gothic ice marble shaft
    ctx.beginPath();
    ctx.roundRect(30, 32, 54, 80, 5);
    const g = ctx.createLinearGradient(30, 32, 84, 112);
    g.addColorStop(0, '#99c4eb');
    g.addColorStop(0.5, '#4d78a6');
    g.addColorStop(1, '#223e5e');
    ink(ctx, g, 2.6, '#0c1826');
    // Column flutes
    ctx.strokeStyle = 'rgba(12, 24, 38, 0.35)';
    ctx.lineWidth = 2.4;
    for (const fx of [42, 57, 72]) {
      ctx.beginPath();
      ctx.moveTo(fx, 40);
      ctx.lineTo(fx, 106);
      ctx.stroke();
    }
    // Embedded sapphire rune gem
    ctx.beginPath();
    ctx.moveTo(57, 52);
    ctx.lineTo(67, 70);
    ctx.lineTo(57, 88);
    ctx.lineTo(47, 70);
    ctx.closePath();
    ink(ctx, '#99f6ff', 2, '#164675');
    // Sculpted snowdrifts & hanging icicles on capital
    ctx.beginPath();
    ctx.roundRect(22, 20, 70, 16, 7);
    const sg = ctx.createLinearGradient(22, 20, 22, 36);
    sg.addColorStop(0, '#ffffff');
    sg.addColorStop(1, '#b8e8ff');
    ink(ctx, sg, 2.2, '#20456b');
    for (const [ix, len] of [[32, 16], [48, 12], [66, 18], [80, 13]]) {
      ctx.beginPath();
      ctx.moveTo(ix - 4, 35);
      ctx.lineTo(ix, 35 + len);
      ctx.lineTo(ix + 4, 35);
      ctx.closePath();
      ink(ctx, '#c7f7ff', 1.4, '#2b6194');
    }
  });

  reg(scene, 'pillar_frost_b', 116, 144, (ctx) => {
    drawGlow(ctx, 58, 72, 50, '#63ebff', 0.4);
    ctx.beginPath();
    ctx.ellipse(58, 118, 40, 15, 0, 0, Math.PI * 2);
    ink(ctx, '#1e3857', 2.4, '#0c1826');
    // Towering faceted glacier crystal cluster
    const shards: Array<[number, number, number, number, number]> = [
      [34, 46, 40, 116, 14],
      [82, 48, 76, 116, 14],
      [58, 12, 58, 120, 21]
    ];
    for (const [tx, ty, bx, by, w] of shards) {
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(bx + w, by - 22);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx - w, by - 22);
      ctx.closePath();
      const cg = ctx.createLinearGradient(tx - w, ty, bx + w, by);
      cg.addColorStop(0, '#ffffff');
      cg.addColorStop(0.45, '#70e8ff');
      cg.addColorStop(1, '#1c63ab');
      ink(ctx, cg, 2.3, '#0e2c4f');
      // Bright facet highlight
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx - w * 0.85, by - 22);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fill();
    }
  });

  // === MAP 4: VOID SANCTUM (Gilded Astral Obelisk + Levitating Nebula Shrine) ===
  reg(scene, 'pillar_void_a', 116, 146, (ctx) => {
    drawGlow(ctx, 58, 44, 52, '#d475ff', 0.44);
    ctx.beginPath();
    ctx.roundRect(20, 110, 76, 22, 6);
    ink(ctx, '#1b0f30', 2.5, '#0b0514');
    // Stepped obsidian astral altar base
    ctx.beginPath();
    ctx.moveTo(30, 112);
    ctx.lineTo(36, 56);
    ctx.lineTo(80, 56);
    ctx.lineTo(86, 112);
    ctx.closePath();
    const g = ctx.createLinearGradient(30, 56, 86, 112);
    g.addColorStop(0, '#442673');
    g.addColorStop(1, '#1b0d33');
    ink(ctx, g, 2.5, '#0b0514');
    // Gold geometric inlay
    ctx.strokeStyle = '#ffd54a';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(42, 66, 32, 38);
    ctx.beginPath();
    ctx.moveTo(58, 66);
    ctx.lineTo(74, 85);
    ctx.lineTo(58, 104);
    ctx.lineTo(42, 85);
    ctx.closePath();
    ctx.stroke();

    // Golden astrolabe ring + levitating amethyst octahedron above pedestal
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(58, 32, 28, 10, -0.25, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(58, 6);
    ctx.lineTo(74, 30);
    ctx.lineTo(58, 52);
    ctx.lineTo(42, 30);
    ctx.closePath();
    const og = ctx.createLinearGradient(42, 6, 74, 52);
    og.addColorStop(0, '#ffffff');
    og.addColorStop(0.45, '#e899ff');
    og.addColorStop(1, '#6a1cb8');
    ink(ctx, og, 2.2, '#240845');
  });

  reg(scene, 'pillar_void_b', 114, 144, (ctx) => {
    drawGlow(ctx, 57, 60, 48, '#a855f7', 0.42);
    ctx.beginPath();
    ctx.roundRect(22, 110, 70, 20, 6);
    ink(ctx, '#1c0f33', 2.5, '#0b0514');
    // Twin curved obsidian horns cradling a miniature cosmic void orb!
    ctx.beginPath();
    ctx.moveTo(32, 112);
    ctx.quadraticCurveTo(22, 66, 36, 26);
    ctx.lineTo(44, 34);
    ctx.quadraticCurveTo(36, 66, 46, 112);
    ctx.moveTo(82, 112);
    ctx.quadraticCurveTo(92, 66, 78, 26);
    ctx.lineTo(70, 34);
    ctx.quadraticCurveTo(78, 66, 68, 112);
    ink(ctx, '#381e63', 2.4, '#0b0514');
    // Swirling void sphere
    ctx.beginPath();
    ctx.arc(57, 56, 17, 0, Math.PI * 2);
    const ng = ctx.createRadialGradient(52, 50, 2, 57, 56, 17);
    ng.addColorStop(0, '#fff0ff');
    ng.addColorStop(0.45, '#c77dff');
    ng.addColorStop(1, '#24054a');
    ink(ctx, ng, 2, '#ffd54a');
  });

  // === INTERACTIVE CURSED SEAL MONOLITH (88x108) ===
  reg(scene, 'prop_cursed_seal', 88, 108, (ctx) => {
    drawGlow(ctx, 44, 54, 42, '#ff2e55', 0.5);
    ctx.beginPath();
    ctx.roundRect(18, 82, 52, 16, 5);
    ink(ctx, '#26141e', 2.4);
    ctx.beginPath();
    ctx.moveTo(28, 84);
    ctx.lineTo(32, 22);
    ctx.lineTo(44, 8);
    ctx.lineTo(56, 22);
    ctx.lineTo(60, 84);
    ctx.closePath();
    const g = ctx.createLinearGradient(28, 8, 60, 84);
    g.addColorStop(0, '#4f1e30');
    g.addColorStop(1, '#1a0a12');
    ink(ctx, g, 2.5);
    // Glowing scarlet skull/chain seal
    ctx.strokeStyle = '#ff4d6d';
    ctx.shadowColor = '#ff1e4d';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(44, 48, 11, 0, Math.PI * 2);
    ctx.moveTo(35, 39);
    ctx.lineTo(53, 57);
    ctx.moveTo(53, 39);
    ctx.lineTo(35, 57);
    ctx.stroke();
    ctx.shadowBlur = 0;
  });

  // === WANDERING ALCHEMIST NPC (88x96) ===
  reg(scene, 'prop_alchemist', 88, 96, (ctx) => {
    drawGlow(ctx, 44, 52, 40, '#5effa1', 0.42);
    // Giant potion-stuffed backpack
    ctx.beginPath();
    ctx.roundRect(48, 30, 26, 36, 8);
    ink(ctx, '#7a4b26', 2.3);
    // Glowing potion flasks sticking out
    ctx.beginPath();
    ctx.arc(58, 25, 6.5, 0, Math.PI * 2);
    ink(ctx, '#ff4d6d', 1.8);
    ctx.beginPath();
    ctx.arc(68, 30, 5.5, 0, Math.PI * 2);
    ink(ctx, '#5effa1', 1.8);
    // Emerald merchant cloak & hood
    ctx.beginPath();
    ctx.moveTo(28, 38);
    ctx.lineTo(18, 78);
    ctx.lineTo(62, 78);
    ctx.lineTo(52, 38);
    ctx.closePath();
    ink(ctx, '#1f6e52', 2.4);
    ctx.beginPath();
    ctx.moveTo(22, 40);
    ctx.quadraticCurveTo(40, 12, 58, 40);
    ctx.closePath();
    ink(ctx, '#2ba375', 2.4);
    ctx.fillStyle = '#ffe566';
    ctx.fillRect(32, 31, 4.5, 3);
    ctx.fillRect(42, 31, 4.5, 3);
    // Warm hanging lantern on staff
    ctx.beginPath();
    ctx.arc(20, 46, 7, 0, Math.PI * 2);
    ink(ctx, '#ffe875', 2);
  });

  // === BIOME EXPLOSIVE BARRELS / CORES & TREASURE GEODES (64x64) ===
  reg(scene, 'barrel_spores', 64, 64, (ctx) => {
    drawGlow(ctx, 32, 34, 28, '#7dff59', 0.5);
    ctx.beginPath();
    ctx.ellipse(32, 36, 20, 18, 0, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(26, 28, 2, 32, 35, 20);
    g.addColorStop(0, '#e3ff85');
    g.addColorStop(0.55, '#46d645');
    g.addColorStop(1, '#164a1f');
    ink(ctx, g, 2.5);
    for (const [px, py, pr] of [[24, 30, 5], [39, 32, 4.5], [32, 42, 4]]) {
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ink(ctx, '#f2ff9e', 1.6);
    }
  });

  reg(scene, 'barrel_lava', 64, 64, (ctx) => {
    drawGlow(ctx, 32, 32, 29, '#ff6a24', 0.55);
    ctx.beginPath();
    ctx.roundRect(14, 12, 36, 40, 9);
    const g = ctx.createLinearGradient(14, 12, 50, 52);
    g.addColorStop(0, '#c74820');
    g.addColorStop(0.5, '#732310');
    g.addColorStop(1, '#361007');
    ink(ctx, g, 2.6);
    ctx.fillStyle = '#2d3442';
    ctx.fillRect(14, 19, 36, 5);
    ctx.fillRect(14, 40, 36, 5);
    ctx.beginPath();
    ctx.arc(32, 32, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = '#fff066';
    ctx.shadowColor = '#ff5e00';
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
  });

  reg(scene, 'barrel_frost', 64, 64, (ctx) => {
    drawGlow(ctx, 32, 32, 28, '#59e8ff', 0.55);
    ctx.beginPath();
    ctx.moveTo(32, 6);
    ctx.lineTo(50, 24);
    ctx.lineTo(44, 52);
    ctx.lineTo(20, 52);
    ctx.lineTo(14, 24);
    ctx.closePath();
    const g = ctx.createRadialGradient(27, 21, 2, 32, 32, 24);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#73ecff');
    g.addColorStop(1, '#1a68ad');
    ink(ctx, g, 2.5);
  });

  reg(scene, 'barrel_void', 64, 64, (ctx) => {
    drawGlow(ctx, 32, 32, 29, '#d975ff', 0.58);
    ctx.strokeStyle = '#ffd54a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(32, 32, 24, 10, 0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(32, 32, 14, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(27, 26, 2, 32, 32, 14);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#df7aff');
    g.addColorStop(1, '#3c096c');
    ink(ctx, g, 2.4);
  });

  reg(scene, 'interact_loot_crystal', 62, 62, (ctx) => {
    drawGlow(ctx, 31, 32, 27, '#ffd54a', 0.52);
    ctx.beginPath();
    ctx.ellipse(31, 47, 20, 9, 0, 0, Math.PI * 2);
    ink(ctx, '#292e3d', 2.3);
    for (const [x1, y1, x2, w, colA, colB] of [
      [19, 18, 22, 8, '#a6ecff', '#2563eb'],
      [43, 16, 40, 8, '#fff3a1', '#d98a16'],
      [31, 8, 31, 10, '#fffce0', '#f59e0b']
    ] as Array<[number, number, number, number, string, string]>) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2 + w, 37);
      ctx.lineTo(x2, 48);
      ctx.lineTo(x2 - w, 37);
      ctx.closePath();
      const g = ctx.createLinearGradient(x1, y1, x2, 48);
      g.addColorStop(0, colA);
      g.addColorStop(1, colB);
      ink(ctx, g, 2.1);
    }
  });

  reg(scene, 'prop_forest_mushrooms', 56, 56, (ctx) => {
    drawGlow(ctx, 28, 30, 22, '#6bff8a', 0.28);
    for (const [mx, my, r] of [[21, 34, 9], [36, 38, 7], [29, 25, 11]]) {
      ctx.fillStyle = '#9db8a1';
      ctx.fillRect(mx - 2.2, my, 4.4, 10);
      ctx.beginPath();
      ctx.arc(mx, my, r, Math.PI, 0);
      ctx.closePath();
      ink(ctx, '#38c76d', 1.8);
    }
  });
}

/**
 * Generates seamless 512x512 painterly natural biome floor textures (V5)
 */
export function generateMapGroundTexture(scene: Phaser.Scene, map: MapDef): string {
  const texKey = `ground_v5_${map.id}`;
  if (scene.textures.exists(texKey)) return texKey;

  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);

  let seed = map.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 37, 2026);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const drawWrapped = (fn: (ox: number, oy: number) => void) => {
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        fn(ox, oy);
      }
    }
  };

  ctx.fillStyle = map.palette.tileB;
  ctx.fillRect(0, 0, size, size);

  // Layer 1: Soft Painterly Biome Soil/Rock Patches
  for (let i = 0; i < 30; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rx = 58 + rand() * 92;
    const ry = 44 + rand() * 72;
    const rot = rand() * Math.PI;
    const col = i % 2 === 0 ? map.palette.tileA : map.palette.tileAccent;
    const alpha = 0.24 + rand() * 0.22;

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

  // Layer 2: Organic Ruined Flagstones with top highlight bevels
  for (let i = 0; i < 32; i++) {
    const sx = rand() * size;
    const sy = rand() * size;
    const sw = 20 + rand() * 30;
    const sh = 14 + rand() * 20;
    const rot = (rand() - 0.5) * 1.1;
    drawWrapped((ox, oy) => {
      ctx.save();
      ctx.translate(sx + ox, sy + oy);
      ctx.rotate(rot);
      ctx.globalAlpha = 0.28 + (i % 3) * 0.08;
      ctx.fillStyle = i % 3 === 0 ? map.palette.tileAccent : map.palette.tileA;
      ctx.beginPath();
      ctx.roundRect(-sw / 2, -sh / 2, sw, sh, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.42)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-sw * 0.35, -sh * 0.35);
      ctx.lineTo(sw * 0.35, -sh * 0.35);
      ctx.stroke();
      ctx.restore();
    });
  }

  // Layer 3: Biome Signature Details
  if (map.hazardType === 'spores') {
    for (let i = 0; i < 18; i++) {
      const rx = rand() * size;
      const ry = rand() * size;
      const a = rand() * Math.PI * 2;
      const len = 42 + rand() * 54;
      drawWrapped((ox, oy) => {
        ctx.strokeStyle = 'rgba(10, 24, 15, 0.58)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(rx + ox, ry + oy);
        ctx.quadraticCurveTo(
          rx + ox + Math.cos(a + 0.45) * len * 0.5,
          ry + oy + Math.sin(a + 0.45) * len * 0.5,
          rx + ox + Math.cos(a) * len,
          ry + oy + Math.sin(a) * len
        );
        ctx.stroke();
      });
    }
    for (let i = 0; i < 52; i++) {
      ctx.fillStyle = i % 5 === 0 ? 'rgba(132, 255, 160, 0.44)' : 'rgba(54, 168, 90, 0.34)';
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, i % 5 === 0 ? 2.2 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (map.hazardType === 'lava') {
    for (let i = 0; i < 18; i++) {
      const lx = rand() * size;
      const ly = rand() * size;
      const a = rand() * Math.PI * 2;
      const s1 = 30 + rand() * 38;
      const s2 = 26 + rand() * 34;
      drawWrapped((ox, oy) => {
        const x0 = lx + ox;
        const y0 = ly + oy;
        const x1 = x0 + Math.cos(a) * s1;
        const y1 = y0 + Math.sin(a) * s1;
        const x2 = x1 + Math.cos(a + 0.65) * s2;
        const y2 = y1 + Math.sin(a + 0.65) * s2;
        ctx.strokeStyle = 'rgba(255, 82, 24, 0.28)';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 184, 66, 0.62)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      });
    }
  } else if (map.hazardType === 'frost') {
    for (let i = 0; i < 18; i++) {
      const ix = rand() * size;
      const iy = rand() * size;
      const a = rand() * Math.PI * 2;
      const len = 46 + rand() * 58;
      drawWrapped((ox, oy) => {
        ctx.strokeStyle = 'rgba(156, 238, 255, 0.32)';
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(ix + ox, iy + oy);
        ctx.lineTo(ix + ox + Math.cos(a) * len * 0.55, iy + oy + Math.sin(a) * len * 0.55);
        ctx.lineTo(ix + ox + Math.cos(a - 0.5) * len, iy + oy + Math.sin(a - 0.5) * len);
        ctx.stroke();
      });
    }
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = 'rgba(220, 248, 255, 0.28)';
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, 1.8 + rand() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (let i = 0; i < 15; i++) {
      const vx = rand() * size;
      const vy = rand() * size;
      const r = 30 + rand() * 44;
      drawWrapped((ox, oy) => {
        ctx.strokeStyle = 'rgba(218, 152, 255, 0.19)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(vx + ox, vy + oy, r, 0, Math.PI * 1.35);
        ctx.stroke();
      });
    }
    for (let i = 0; i < 55; i++) {
      ctx.fillStyle = i % 4 === 0 ? 'rgba(255, 222, 102, 0.5)' : 'rgba(218, 144, 255, 0.38)';
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, i % 4 === 0 ? 2.2 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  scene.textures.addCanvas(texKey, canvas);
  return texKey;
}

/**
 * Draws the grand 2800x2000 multi-zone arena landmarks, outer biome pools,
 * stone boulevards, central ritual sanctuary, and fortified perimeter walls!
 */
export function drawGrandArenaArchitecture(g: Phaser.GameObjects.Graphics, map: MapDef): void {
  g.clear();
  const w = map.arenaWidth;
  const h = map.arenaHeight;
  const pad = 42;
  const accent = Phaser.Display.Color.HexStringToColor(map.palette.accentHex).color;
  const wallCol = Phaser.Display.Color.HexStringToColor(map.palette.wallColor).color;
  const cx = w / 2;
  const cy = h / 2;

  // 1. Sunken Stone Cross-Boulevards + Outer Ring Avenue
  g.fillStyle(0x000000, 0.22);
  g.fillRoundedRect(cx - 105, pad + 30, 210, h - (pad + 30) * 2, 18);
  g.fillRoundedRect(pad + 30, cy - 96, w - (pad + 30) * 2, 192, 18);
  g.lineStyle(2, accent, 0.16);
  g.strokeRoundedRect(cx - 105, pad + 30, 210, h - (pad + 30) * 2, 18);
  g.strokeRoundedRect(pad + 30, cy - 96, w - (pad + 30) * 2, 192, 18);

  // Outer Sanctuary Ring Road
  g.lineStyle(54, 0x000000, 0.14);
  g.strokeEllipse(cx, cy, 1780, 1240);
  g.lineStyle(1.8, accent, 0.16);
  g.strokeEllipse(cx, cy, 1834, 1294);
  g.strokeEllipse(cx, cy, 1726, 1186);

  // 2. Four Distinct Biome Outer Zone Pools / Features (Visual depth in 2800x2000 arena!)
  const poolCol =
    map.hazardType === 'spores'
      ? 0x2fd668
      : map.hazardType === 'lava'
      ? 0xff5a1f
      : map.hazardType === 'frost'
      ? 0x45c8ff
      : 0x9d4edd;

  const zoneCenters: Array<[number, number]> = [
    [cx - 760, cy - 520],
    [cx + 760, cy - 520],
    [cx - 760, cy + 520],
    [cx + 760, cy + 520]
  ];
  for (const [qx, qy] of zoneCenters) {
    g.fillStyle(0x000000, 0.26);
    g.fillCircle(qx, qy, 146);
    g.fillStyle(poolCol, 0.13);
    g.fillCircle(qx, qy, 126);
    g.fillStyle(poolCol, 0.08);
    g.fillCircle(qx, qy, 82);
    g.lineStyle(2.4, accent, 0.28);
    g.strokeCircle(qx, qy, 146);
    g.lineStyle(1.4, accent, 0.2);
    g.strokeCircle(qx, qy, 98);
  }

  // 3. Grand Central Sacred Astrolabe Sanctuary
  g.fillStyle(0x000000, 0.22);
  g.fillCircle(cx, cy, 260);
  g.fillStyle(map.palette.glowHex, 0.07);
  g.fillCircle(cx, cy, 225);
  g.lineStyle(3, accent, 0.34);
  g.strokeCircle(cx, cy, 260);
  g.lineStyle(2, accent, 0.24);
  g.strokeCircle(cx, cy, 188);
  g.lineStyle(1.5, accent, 0.18);
  g.strokeCircle(cx, cy, 115);

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.lineStyle(i % 3 === 0 ? 2.2 : 1.2, accent, i % 3 === 0 ? 0.28 : 0.15);
    g.lineBetween(
      cx + Math.cos(a) * 62,
      cy + Math.sin(a) * 62,
      cx + Math.cos(a) * 255,
      cy + Math.sin(a) * 255
    );
  }

  // 4. Thick Fortified Perimeter Walls, Battlement Buttresses & 16 Glowing Watch-Beacons
  g.lineStyle(pad * 2, wallCol, 1);
  g.strokeRect(0, 0, w, h);

  // Carved stone wall crenellations along border
  g.fillStyle(0x000000, 0.45);
  for (let bx = pad + 40; bx < w - pad - 40; bx += 120) {
    g.fillRoundedRect(bx, pad - 14, 52, 16, 4);
    g.fillRoundedRect(bx, h - pad - 2, 52, 16, 4);
  }
  for (let by = pad + 40; by < h - pad - 40; by += 120) {
    g.fillRoundedRect(pad - 14, by, 16, 52, 4);
    g.fillRoundedRect(w - pad - 2, by, 16, 52, 4);
  }

  g.lineStyle(4.5, accent, 0.72);
  g.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
  g.lineStyle(1.6, accent, 0.28);
  g.strokeRect(pad + 12, pad + 12, w - (pad + 12) * 2, h - (pad + 12) * 2);

  const beaconPts: Array<[number, number]> = [
    [pad + 6, pad + 6], [w * 0.25, pad + 4], [w * 0.5, pad + 4], [w * 0.75, pad + 4], [w - pad - 6, pad + 6],
    [pad + 6, h - pad - 6], [w * 0.25, h - pad - 4], [w * 0.5, h - pad - 4], [w * 0.75, h - pad - 4], [w - pad - 6, h - pad - 6],
    [pad + 4, h * 0.3], [pad + 4, h * 0.5], [pad + 4, h * 0.7],
    [w - pad - 4, h * 0.3], [w - pad - 4, h * 0.5], [w - pad - 4, h * 0.7]
  ];
  for (const [bx, by] of beaconPts) {
    g.fillStyle(map.palette.glowHex, 0.26);
    g.fillCircle(bx, by, 34);
    g.fillStyle(accent, 0.92);
    g.fillCircle(bx, by, 7);
    g.fillStyle(0xffffff, 0.85);
    g.fillCircle(bx, by, 3);
  }
}
