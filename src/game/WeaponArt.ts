export type WeaponDrawer = (ctx: CanvasRenderingContext2D) => void;

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a = 0.35): void {
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = a;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function ink(ctx: CanvasRenderingContext2D, fill: string | CanvasGradient, lw = 2.4, stroke = '#0b0d14'): void {
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

function steelGrad(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, tint = '#b8cce0'): CanvasGradient {
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.45, tint);
  g.addColorStop(1, '#4c5d73');
  return g;
}

// All weapons drawn on 64x64 canvas, pointing RIGHT (angle = 0)
export const WEAPON_DRAWERS: Record<string, WeaponDrawer> = {
  wpn_broadsword: (ctx) => {
    glow(ctx, 38, 32, 24, '#ffd452', 0.32);
    // Broad tapered knight blade
    ctx.beginPath();
    ctx.moveTo(19, 25);
    ctx.lineTo(50, 26.5);
    ctx.lineTo(60, 32);
    ctx.lineTo(50, 37.5);
    ctx.lineTo(19, 39);
    ctx.closePath();
    ink(ctx, steelGrad(ctx, 19, 24, 58, 40, '#d2e2f5'), 2.4);
    // Ridge & gold rune fuller
    ctx.strokeStyle = '#ffe07d';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(22, 32);
    ctx.lineTo(48, 32);
    ctx.stroke();
    // Winged golden crossguard
    ctx.beginPath();
    ctx.moveTo(17, 15);
    ctx.lineTo(22, 23);
    ctx.lineTo(22, 41);
    ctx.lineTo(17, 49);
    ctx.lineTo(14, 41);
    ctx.lineTo(14, 23);
    ctx.closePath();
    ink(ctx, '#f5be3b', 2.2);
    // Sapphire gem in guard
    ctx.beginPath();
    ctx.arc(18, 32, 3, 0, Math.PI * 2);
    ink(ctx, '#4db8ff', 1.4);
    // Leather grip & gold pommel
    ctx.beginPath();
    ctx.roundRect(5, 29, 10, 6, 2);
    ink(ctx, '#6e3f24', 2);
    ctx.beginPath();
    ctx.arc(5, 32, 4.2, 0, Math.PI * 2);
    ink(ctx, '#ffd54a', 2);
  },

  wpn_dagger: (ctx) => {
    glow(ctx, 38, 32, 22, '#ff4575', 0.38);
    // Wicked curved twin-edge assassin blade
    ctx.beginPath();
    ctx.moveTo(20, 27);
    ctx.quadraticCurveTo(38, 21, 58, 31);
    ctx.quadraticCurveTo(42, 39, 34, 35);
    ctx.lineTo(20, 37);
    ctx.closePath();
    const g = ctx.createLinearGradient(20, 24, 58, 36);
    g.addColorStop(0, '#2a2038');
    g.addColorStop(0.55, '#eef4fc');
    g.addColorStop(1, '#ff3d71');
    ink(ctx, g, 2.3);
    // Blood groove
    ctx.strokeStyle = '#ff4d7e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24, 31);
    ctx.quadraticCurveTo(38, 28, 50, 31);
    ctx.stroke();
    // Swept crimson guard & ring pommel
    ctx.beginPath();
    ctx.moveTo(17, 20);
    ctx.lineTo(22, 32);
    ctx.lineTo(17, 44);
    ctx.lineTo(14, 32);
    ctx.closePath();
    ink(ctx, '#e62958', 2);
    ctx.beginPath();
    ctx.roundRect(7, 29.5, 8, 5, 2);
    ink(ctx, '#282136', 1.8);
    ctx.strokeStyle = '#ff4d7e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(5, 32, 3, 0, Math.PI * 2);
    ctx.stroke();
  },

  wpn_axe: (ctx) => {
    glow(ctx, 40, 32, 24, '#ff3d33', 0.36);
    // Long iron-shod haft
    ctx.beginPath();
    ctx.roundRect(4, 29, 48, 6, 3);
    ink(ctx, '#6e4023', 2.2);
    // Twin-crescent berserker greataxe blades
    ctx.beginPath();
    ctx.moveTo(31, 28);
    ctx.quadraticCurveTo(34, 9, 51, 10);
    ctx.quadraticCurveTo(59, 32, 51, 54);
    ctx.quadraticCurveTo(34, 55, 31, 36);
    ctx.closePath();
    const g = ctx.createLinearGradient(31, 10, 56, 52);
    g.addColorStop(0, '#ff6b57');
    g.addColorStop(0.5, '#e8eef5');
    g.addColorStop(1, '#9e171e');
    ink(ctx, g, 2.5);
    // Spike tip
    ctx.beginPath();
    ctx.moveTo(52, 29);
    ctx.lineTo(61, 32);
    ctx.lineTo(52, 35);
    ctx.closePath();
    ink(ctx, '#dce6f2', 2);
  },

  wpn_lance: (ctx) => {
    glow(ctx, 44, 32, 22, '#5ce0ff', 0.38);
    ctx.beginPath();
    ctx.roundRect(3, 29.5, 30, 5, 2);
    ink(ctx, '#4f6278', 2);
    // Flared jousting vamplate guard
    ctx.beginPath();
    ctx.moveTo(26, 21);
    ctx.lineTo(34, 27);
    ctx.lineTo(34, 37);
    ctx.lineTo(26, 43);
    ctx.closePath();
    ink(ctx, '#f0c246', 2);
    // Long faceted crystal-steel spearhead
    ctx.beginPath();
    ctx.moveTo(33, 23);
    ctx.lineTo(61, 32);
    ctx.lineTo(33, 41);
    ctx.lineTo(37, 32);
    ctx.closePath();
    const g = ctx.createLinearGradient(33, 23, 61, 36);
    g.addColorStop(0, '#2a8cf0');
    g.addColorStop(0.55, '#bdf5ff');
    g.addColorStop(1, '#ffffff');
    ink(ctx, g, 2.2);
  },

  wpn_scythe: (ctx) => {
    glow(ctx, 40, 26, 26, '#c25eff', 0.42);
    // Dark curved reaper shaft
    ctx.strokeStyle = '#0b0d14';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(6, 38);
    ctx.quadraticCurveTo(26, 32, 42, 36);
    ctx.stroke();
    ctx.strokeStyle = '#473059';
    ctx.lineWidth = 4.2;
    ctx.stroke();
    // Sweeping crescent reaper blade
    ctx.beginPath();
    ctx.moveTo(36, 35);
    ctx.quadraticCurveTo(45, 8, 60, 14);
    ctx.quadraticCurveTo(56, 34, 48, 52);
    ctx.quadraticCurveTo(47, 35, 36, 35);
    ctx.closePath();
    const g = ctx.createLinearGradient(36, 12, 58, 50);
    g.addColorStop(0, '#f3d6ff');
    g.addColorStop(0.5, '#b654ff');
    g.addColorStop(1, '#3b1566');
    ink(ctx, g, 2.4);
    // Skull collar
    ctx.beginPath();
    ctx.arc(38, 35, 4.5, 0, Math.PI * 2);
    ink(ctx, '#e2d9eb', 1.8);
  },

  wpn_hammer: (ctx) => {
    glow(ctx, 44, 32, 24, '#ffb43b', 0.36);
    ctx.beginPath();
    ctx.roundRect(4, 29, 36, 6, 2.5);
    ink(ctx, '#734226', 2.2);
    // Heavy dwarven warhammer block head
    ctx.beginPath();
    ctx.roundRect(35, 13, 20, 38, 4);
    ink(ctx, steelGrad(ctx, 35, 13, 55, 51, '#9ab0c7'), 2.6);
    // Gold rune band & impact studs
    ctx.fillStyle = '#ffc247';
    ctx.fillRect(42, 15, 6, 34);
    ctx.beginPath();
    ctx.moveTo(55, 22);
    ctx.lineTo(60, 25);
    ctx.lineTo(55, 28);
    ctx.moveTo(55, 36);
    ctx.lineTo(60, 39);
    ctx.lineTo(55, 42);
    ink(ctx, '#ffd466', 1.8);
  },

  wpn_katana: (ctx) => {
    glow(ctx, 38, 31, 24, '#5ce6ff', 0.38);
    // Sleek slightly curved katana blade
    ctx.beginPath();
    ctx.moveTo(18, 30);
    ctx.quadraticCurveTo(40, 25, 61, 27);
    ctx.quadraticCurveTo(56, 33, 18, 35);
    ctx.closePath();
    const g = ctx.createLinearGradient(18, 26, 61, 34);
    g.addColorStop(0, '#a6ecff');
    g.addColorStop(0.5, '#ffffff');
    g.addColorStop(1, '#36a8e8');
    ink(ctx, g, 2.1);
    // Circular gold tsuba guard
    ctx.beginPath();
    ctx.ellipse(18, 32.5, 3, 9, 0, 0, Math.PI * 2);
    ink(ctx, '#f2c144', 2);
    // Diamond-wrapped tsuka handle
    ctx.beginPath();
    ctx.roundRect(4, 30, 14, 5, 2);
    ink(ctx, '#1e2738', 2);
    ctx.fillStyle = '#5ce6ff';
    ctx.fillRect(7, 31.5, 2.5, 2);
    ctx.fillRect(12, 31.5, 2.5, 2);
  },

  wpn_flail: (ctx) => {
    glow(ctx, 46, 30, 22, '#a8c0db', 0.32);
    ctx.beginPath();
    ctx.roundRect(5, 34, 24, 5.5, 2.5);
    ink(ctx, '#6b3e23', 2);
    // Chain links
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(29, 36);
    ctx.quadraticCurveTo(36, 22, 46, 28);
    ctx.stroke();
    ctx.setLineDash([]);
    // Spiked morningstar iron ball
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(47 + Math.cos(a) * 8, 30 + Math.sin(a) * 8);
      ctx.lineTo(47 + Math.cos(a) * 15, 30 + Math.sin(a) * 15);
      ctx.lineTo(47 + Math.cos(a + 0.3) * 8, 30 + Math.sin(a + 0.3) * 8);
      ink(ctx, '#e2e8f0', 1.6);
    }
    ctx.beginPath();
    ctx.arc(47, 30, 9.5, 0, Math.PI * 2);
    ink(ctx, steelGrad(ctx, 38, 22, 56, 38, '#8fa3ba'), 2.3);
  },

  wpn_bow: (ctx) => {
    glow(ctx, 34, 32, 22, '#4be892', 0.34);
    ctx.strokeStyle = '#d9e6f2';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(23, 8);
    ctx.lineTo(15, 32);
    ctx.lineTo(23, 56);
    ctx.stroke();
    // Ornate Elven recurve limbs
    ctx.strokeStyle = '#0b0d14';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(23, 8);
    ctx.quadraticCurveTo(45, 18, 39, 32);
    ctx.quadraticCurveTo(45, 46, 23, 56);
    ctx.stroke();
    ctx.strokeStyle = '#a86b36';
    ctx.lineWidth = 4.4;
    ctx.stroke();
    // Emerald arrow
    ctx.strokeStyle = '#5effa1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(15, 32);
    ctx.lineTo(55, 32);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(49, 25);
    ctx.lineTo(60, 32);
    ctx.lineTo(49, 39);
    ctx.closePath();
    ink(ctx, '#c7ffe0', 1.8);
  },

  wpn_crossbow: (ctx) => {
    glow(ctx, 36, 32, 22, '#ffae47', 0.32);
    ctx.strokeStyle = '#0b0d14';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(35, 10);
    ctx.quadraticCurveTo(49, 32, 35, 54);
    ctx.stroke();
    ctx.strokeStyle = '#b6c7db';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(7, 28, 38, 8, 3);
    ink(ctx, '#7d4925', 2.2);
    ctx.strokeStyle = '#ffd54a';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(24, 32);
    ctx.lineTo(58, 32);
    ctx.stroke();
  },

  wpn_venom_knife: (ctx) => {
    glow(ctx, 38, 32, 22, '#7df542', 0.42);
    ctx.beginPath();
    ctx.moveTo(19, 25);
    ctx.lineTo(58, 32);
    ctx.lineTo(19, 39);
    ctx.lineTo(25, 32);
    ctx.closePath();
    const g = ctx.createLinearGradient(19, 25, 58, 34);
    g.addColorStop(0, '#1f6e1c');
    g.addColorStop(0.55, '#8aff47');
    g.addColorStop(1, '#edffd9');
    ink(ctx, g, 2.2);
    ctx.beginPath();
    ctx.roundRect(7, 29.5, 14, 5, 2);
    ink(ctx, '#22331e', 1.8);
  },

  wpn_shotgun: (ctx) => {
    glow(ctx, 46, 30, 22, '#ff7d3b', 0.36);
    // Wooden stock
    ctx.beginPath();
    ctx.moveTo(6, 40);
    ctx.lineTo(22, 31);
    ctx.lineTo(24, 38);
    ctx.lineTo(10, 46);
    ctx.closePath();
    ink(ctx, '#7a4522', 2.2);
    // Heavy iron barrel + flared brass blunderbuss muzzle
    ctx.beginPath();
    ctx.moveTo(20, 28);
    ctx.lineTo(48, 27);
    ctx.lineTo(58, 22);
    ctx.lineTo(58, 40);
    ctx.lineTo(48, 35);
    ctx.lineTo(20, 36);
    ctx.closePath();
    ink(ctx, steelGrad(ctx, 20, 24, 58, 40, '#8b9db3'), 2.4);
    ctx.fillStyle = '#f2b63f';
    ctx.fillRect(46, 26, 4, 10);
  },

  wpn_boomerang: (ctx) => {
    glow(ctx, 34, 32, 24, '#5cf5c8', 0.38);
    ctx.beginPath();
    ctx.moveTo(18, 10);
    ctx.quadraticCurveTo(48, 16, 52, 32);
    ctx.quadraticCurveTo(48, 48, 18, 54);
    ctx.quadraticCurveTo(34, 32, 18, 10);
    ctx.closePath();
    const g = ctx.createLinearGradient(18, 10, 52, 54);
    g.addColorStop(0, '#c4fff0');
    g.addColorStop(0.5, '#3fe0b5');
    g.addColorStop(1, '#196e5e');
    ink(ctx, g, 2.4);
    ctx.beginPath();
    ctx.arc(38, 32, 4, 0, Math.PI * 2);
    ink(ctx, '#ffd54a', 1.6);
  },

  wpn_shuriken: (ctx) => {
    glow(ctx, 32, 32, 24, '#b678ff', 0.42);
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const na = a + Math.PI / 4;
      const px = 32 + Math.cos(a) * 24;
      const py = 32 + Math.sin(a) * 24;
      const ix = 32 + Math.cos(na) * 8;
      const iy = 32 + Math.sin(na) * 8;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
      ctx.lineTo(ix, iy);
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(32, 32, 3, 32, 32, 24);
    g.addColorStop(0, '#362354');
    g.addColorStop(0.6, '#c799ff');
    g.addColorStop(1, '#ffffff');
    ink(ctx, g, 2.2);
    ctx.beginPath();
    ctx.arc(32, 32, 4.5, 0, Math.PI * 2);
    ink(ctx, '#0b0d14', 1.8, '#d49eff');
  },

  wpn_ballista: (ctx) => {
    glow(ctx, 38, 32, 24, '#ffd059', 0.36);
    // Heavy steel-plated siege arms
    ctx.strokeStyle = '#0b0d14';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(32, 6);
    ctx.quadraticCurveTo(50, 32, 32, 58);
    ctx.stroke();
    ctx.strokeStyle = '#f0be46';
    ctx.lineWidth = 5;
    ctx.stroke();
    // Reinforced frame
    ctx.beginPath();
    ctx.roundRect(5, 26, 40, 12, 3);
    ink(ctx, '#5a3a22', 2.4);
    // Giant armor-piercing lance bolt
    ctx.beginPath();
    ctx.moveTo(22, 28);
    ctx.lineTo(61, 32);
    ctx.lineTo(22, 36);
    ctx.closePath();
    ink(ctx, '#fff3b8', 2);
  },

  wpn_flame_staff: (ctx) => {
    glow(ctx, 46, 32, 24, '#ff6824', 0.58);
    ctx.beginPath();
    ctx.roundRect(5, 29.5, 34, 5, 2.5);
    ink(ctx, '#6e3a20', 2.2);
    // Golden dragon-claw cradle
    ctx.strokeStyle = '#f5be3d';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(46, 32, 11, Math.PI * 0.55, Math.PI * 1.45);
    ctx.stroke();
    // Blazing core sun-orb
    ctx.beginPath();
    ctx.arc(46, 32, 9.5, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(44, 29, 1, 46, 32, 10);
    g.addColorStop(0, '#fffde6');
    g.addColorStop(0.5, '#ffbe33');
    g.addColorStop(1, '#e62e12');
    ink(ctx, g, 2);
  },

  wpn_thunder_scepter: (ctx) => {
    glow(ctx, 46, 32, 24, '#4dc8ff', 0.55);
    ctx.beginPath();
    ctx.roundRect(5, 29.5, 32, 5, 2.5);
    ink(ctx, '#d4a438', 2.2);
    // Twin lightning prongs + diamond storm crystal
    ctx.beginPath();
    ctx.moveTo(35, 32);
    ctx.lineTo(46, 16);
    ctx.lineTo(59, 32);
    ctx.lineTo(46, 48);
    ctx.closePath();
    const g = ctx.createRadialGradient(46, 32, 1, 46, 32, 15);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, '#6ce2ff');
    g.addColorStop(1, '#1a70d6');
    ink(ctx, g, 2.2);
  },

  wpn_frost_tome: (ctx) => {
    glow(ctx, 32, 32, 24, '#6ceaff', 0.44);
    ctx.beginPath();
    ctx.roundRect(14, 10, 36, 44, 5);
    const g = ctx.createLinearGradient(14, 10, 50, 54);
    g.addColorStop(0, '#2b73c4');
    g.addColorStop(1, '#122f57');
    ink(ctx, g, 2.6);
    ctx.fillStyle = '#ffd55e';
    ctx.fillRect(14, 10, 6, 44);
    ctx.strokeStyle = '#c4fbff';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(34, 20);
    ctx.lineTo(34, 44);
    ctx.moveTo(24, 26);
    ctx.lineTo(44, 38);
    ctx.moveTo(44, 26);
    ctx.lineTo(24, 38);
    ctx.stroke();
  },

  wpn_void_orb: (ctx) => {
    glow(ctx, 32, 32, 28, '#a855f7', 0.58);
    // Accretion ring
    ctx.strokeStyle = '#e0aaff';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(32, 32, 23, 9, -0.45, 0, Math.PI * 2);
    ctx.stroke();
    // Event horizon blackhole sphere
    ctx.beginPath();
    ctx.arc(32, 32, 13, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(32, 32, 3, 32, 32, 14);
    g.addColorStop(0, '#05020a');
    g.addColorStop(0.7, '#280b4d');
    g.addColorStop(1, '#c77dff');
    ink(ctx, g, 2, '#f3d5ff');
  },

  wpn_soul_wand: (ctx) => {
    glow(ctx, 46, 32, 22, '#e86bff', 0.5);
    ctx.beginPath();
    ctx.roundRect(6, 30, 32, 4.5, 2);
    ink(ctx, '#38224a', 2);
    // Horned mini-skull & glowing soul gem
    ctx.beginPath();
    ctx.arc(44, 32, 9, 0, Math.PI * 2);
    ink(ctx, '#e8dff0', 2.2);
    ctx.fillStyle = '#e64aff';
    ctx.beginPath();
    ctx.arc(42, 30, 2.4, 0, Math.PI * 2);
    ctx.arc(48, 30, 2.4, 0, Math.PI * 2);
    ctx.fill();
  },

  wpn_chakram: (ctx) => {
    glow(ctx, 32, 32, 26, '#ffe066', 0.48);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(32 + Math.cos(a) * 16, 32 + Math.sin(a) * 16);
      ctx.lineTo(32 + Math.cos(a + 0.2) * 25, 32 + Math.sin(a + 0.2) * 25);
      ctx.lineTo(32 + Math.cos(a + 0.45) * 16, 32 + Math.sin(a + 0.45) * 16);
      ink(ctx, '#fff3a8', 1.8);
    }
    ctx.strokeStyle = '#0b0d14';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(32, 32, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd042';
    ctx.lineWidth = 5;
    ctx.stroke();
  },

  wpn_dragon_breath: (ctx) => {
    glow(ctx, 44, 32, 24, '#ff5926', 0.52);
    // Ornate golden dragon-head thurible cannon
    ctx.beginPath();
    ctx.roundRect(10, 22, 32, 20, 6);
    ink(ctx, '#5c281c', 2.4);
    ctx.beginPath();
    ctx.moveTo(38, 18);
    ctx.lineTo(54, 23);
    ctx.lineTo(48, 32);
    ctx.lineTo(54, 41);
    ctx.lineTo(38, 46);
    ctx.closePath();
    ink(ctx, '#f2b63d', 2.2);
    // Blazing fire tongue inside jaws
    ctx.beginPath();
    ctx.arc(48, 32, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#fff066';
    ctx.fill();
  },

  // === V5 NEW 8 WEAPONS ===
  wpn_holy_greatsword: (ctx) => {
    glow(ctx, 40, 32, 26, '#ffe570', 0.48);
    // Massive radiant winged greatsword blade
    ctx.beginPath();
    ctx.moveTo(19, 22);
    ctx.lineTo(50, 24);
    ctx.lineTo(62, 32);
    ctx.lineTo(50, 40);
    ctx.lineTo(19, 42);
    ctx.closePath();
    const g = ctx.createLinearGradient(19, 22, 62, 42);
    g.addColorStop(0, '#fffce0');
    g.addColorStop(0.5, '#ffe066');
    g.addColorStop(1, '#f59e0b');
    ink(ctx, g, 2.4);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(24, 32);
    ctx.lineTo(54, 32);
    ctx.stroke();
    // Angelic crossguard
    ctx.beginPath();
    ctx.moveTo(18, 10);
    ctx.lineTo(24, 22);
    ctx.lineTo(24, 42);
    ctx.lineTo(18, 54);
    ctx.lineTo(13, 42);
    ctx.lineTo(13, 22);
    ctx.closePath();
    ink(ctx, '#f7c548', 2.2);
    ctx.beginPath();
    ctx.roundRect(4, 29, 10, 6, 2);
    ink(ctx, '#7c3f1d', 2);
  },

  wpn_blood_claws: (ctx) => {
    glow(ctx, 40, 32, 24, '#ff2e63', 0.45);
    // Twin curved crimson talon blades mounted on dark steel gauntlet
    ctx.beginPath();
    ctx.roundRect(8, 22, 16, 20, 5);
    ink(ctx, '#2b1e36', 2.4);
    for (const [y0, y1, y2] of [
      [21, 14, 23],
      [32, 29, 32],
      [43, 50, 41]
    ]) {
      ctx.beginPath();
      ctx.moveTo(22, y0);
      ctx.quadraticCurveTo(42, y1, 59, y2);
      ctx.quadraticCurveTo(40, y0 + 2, 22, y0 + 4);
      ctx.closePath();
      const g = ctx.createLinearGradient(22, y0, 59, y2);
      g.addColorStop(0, '#78102d');
      g.addColorStop(0.55, '#ff4d79');
      g.addColorStop(1, '#ffd6e0');
      ink(ctx, g, 2);
    }
  },

  wpn_aegis_shield: (ctx) => {
    glow(ctx, 34, 32, 24, '#63c5ff', 0.4);
    ctx.beginPath();
    ctx.moveTo(16, 12);
    ctx.lineTo(44, 14);
    ctx.quadraticCurveTo(56, 32, 44, 50);
    ctx.lineTo(16, 52);
    ctx.quadraticCurveTo(10, 32, 16, 12);
    ctx.closePath();
    const g = ctx.createLinearGradient(12, 12, 52, 52);
    g.addColorStop(0, '#e3f4ff');
    g.addColorStop(0.5, '#3b82f6');
    g.addColorStop(1, '#1e3a8a');
    ink(ctx, g, 2.6);
    ctx.strokeStyle = '#ffd54a';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Front ramming spike
    ctx.beginPath();
    ctx.moveTo(46, 25);
    ctx.lineTo(61, 32);
    ctx.lineTo(46, 39);
    ctx.closePath();
    ink(ctx, '#fff099', 2);
  },

  wpn_gatling: (ctx) => {
    glow(ctx, 44, 32, 24, '#5ce8ff', 0.42);
    // Brass receiver housing
    ctx.beginPath();
    ctx.roundRect(6, 21, 22, 22, 5);
    ink(ctx, '#475569', 2.4);
    // 3 spinning arcane barrels
    for (const by of [22, 29.5, 37]) {
      ctx.beginPath();
      ctx.roundRect(26, by, 32, 5, 2);
      ink(ctx, steelGrad(ctx, 26, by, 58, by + 5, '#94a3b8'), 1.8);
    }
    // Glowing cyan barrel clamps
    ctx.fillStyle = '#5ce8ff';
    ctx.fillRect(36, 20, 4, 24);
    ctx.fillRect(49, 20, 4, 24);
  },

  wpn_acid_cannon: (ctx) => {
    glow(ctx, 42, 32, 24, '#8aff47', 0.48);
    ctx.beginPath();
    ctx.roundRect(8, 22, 42, 20, 8);
    ink(ctx, '#263829', 2.4);
    // Glass pressurized acid tank
    ctx.beginPath();
    ctx.roundRect(16, 15, 22, 14, 6);
    const g = ctx.createLinearGradient(16, 15, 38, 29);
    g.addColorStop(0, '#e2ff99');
    g.addColorStop(1, '#2da836');
    ink(ctx, g, 2);
    // Wide flared mortar nozzle
    ctx.beginPath();
    ctx.roundRect(46, 18, 12, 28, 4);
    ink(ctx, '#475569', 2.4);
    ctx.fillStyle = '#8aff47';
    ctx.fillRect(54, 23, 5, 18);
  },

  wpn_sniper: (ctx) => {
    glow(ctx, 44, 32, 22, '#ffe066', 0.4);
    // Sleek darkwood stock
    ctx.beginPath();
    ctx.moveTo(4, 39);
    ctx.lineTo(18, 30);
    ctx.lineTo(22, 37);
    ctx.lineTo(7, 45);
    ctx.closePath();
    ink(ctx, '#5c341d', 2);
    // Ultra-long rail barrel
    ctx.beginPath();
    ctx.roundRect(17, 29, 44, 6, 2);
    ink(ctx, steelGrad(ctx, 17, 29, 61, 35, '#cbd5e1'), 2.1);
    // Astral optic scope on top
    ctx.beginPath();
    ctx.roundRect(22, 20, 18, 6, 3);
    ink(ctx, '#1e293b', 1.8);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(38, 21, 3, 4);
    ctx.fillRect(28, 31, 24, 2);
  },

  wpn_bone_staff: (ctx) => {
    glow(ctx, 46, 32, 24, '#7df5a8', 0.5);
    ctx.beginPath();
    ctx.roundRect(5, 29.5, 34, 5, 2);
    ink(ctx, '#d4c9b8', 2.1);
    // Horned necromancer skull finial with emerald flame
    ctx.beginPath();
    ctx.arc(46, 32, 11, 0, Math.PI * 2);
    ink(ctx, '#ede6d8', 2.3);
    ctx.fillStyle = '#5eff96';
    ctx.beginPath();
    ctx.arc(43, 30, 3, 0, Math.PI * 2);
    ctx.arc(50, 30, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(40, 22);
    ctx.lineTo(35, 11);
    ctx.lineTo(44, 20);
    ctx.moveTo(52, 22);
    ctx.lineTo(57, 11);
    ctx.lineTo(48, 20);
    ink(ctx, '#b8ab98', 1.8);
  },

  wpn_storm_totem: (ctx) => {
    glow(ctx, 32, 32, 26, '#63f5d0', 0.52);
    // Floating carved rune obelisk totem
    ctx.beginPath();
    ctx.moveTo(32, 7);
    ctx.lineTo(45, 22);
    ctx.lineTo(42, 54);
    ctx.lineTo(22, 54);
    ctx.lineTo(19, 22);
    ctx.closePath();
    const g = ctx.createLinearGradient(19, 7, 45, 54);
    g.addColorStop(0, '#47687a');
    g.addColorStop(1, '#1a2b38');
    ink(ctx, g, 2.5);
    // Glowing storm core & lightning rings
    ctx.beginPath();
    ctx.moveTo(32, 18);
    ctx.lineTo(38, 30);
    ctx.lineTo(32, 42);
    ctx.lineTo(26, 30);
    ctx.closePath();
    ink(ctx, '#7af5e8', 1.8);
    ctx.strokeStyle = '#63f5d0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(32, 30, 21, 7, 0.25, 0, Math.PI * 2);
    ctx.stroke();
  }
};
