import { TAU, line, mulberry, rr, type Ctx, type View } from './util';

const rnd = mulberry(7);
const PLANT_X = [0.03, 0.09, 0.27, 0.41, 0.58, 0.69, 0.86, 0.92, 0.975];
const PLANTS = PLANT_X.map((x, i) => ({
  x,
  h: 90 + rnd() * 150,
  hue: 110 + rnd() * 50,
  blades: 3 + Math.floor(rnd() * 3),
  ph: rnd() * TAU,
  back: i % 2 === 0,
}));
const PEBBLES = Array.from({ length: 24 }, () => ({ x: rnd(), y: rnd(), r: 3 + rnd() * 7, shade: rnd() }));
const SPECKS = Array.from({ length: 110 }, () => ({ x: rnd(), y: rnd() }));
// The crack the escape committee leaves in the left glass: one segment per step, in design pixels.
const CRACK = [[14, -8], [10, 9], [16, -4], [9, -14], [13, 6], [12, 12], [15, -3], [8, -10]] as const;

function plant(c: Ctx, v: View, pl: (typeof PLANTS)[number], now: number): void {
  const by = v.sandTop + 12 * v.s;
  const bx = pl.x * v.w;
  for (let b = 0; b < pl.blades; b++) {
    const h = pl.h * v.s * (0.6 + 0.4 * (((b * 37) % 10) / 10));
    const lean = (b - (pl.blades - 1) / 2) * 14 * v.s;
    const sway = Math.sin(now * 0.9 + pl.ph + b) * 14 * v.s;
    const wd = 9 * v.s;
    c.fillStyle = `hsl(${pl.hue + b * 6},${pl.back ? 38 : 58}%,${pl.back ? 24 : 36}%)`;
    c.beginPath();
    c.moveTo(bx + lean * 0.3 - wd, by);
    c.quadraticCurveTo(bx + lean - wd + sway * 0.3, by - h * 0.5, bx + lean * 2 + sway, by - h);
    c.quadraticCurveTo(bx + lean + wd + sway * 0.3, by - h * 0.5, bx + lean * 0.3 + wd, by);
    c.closePath();
    c.fill();
  }
}

function castle(c: Ctx, x: number, y: number, s: number): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.fillStyle = '#7f8fa6';
  c.fillRect(-55, -110, 110, 110);
  c.fillRect(-80, -160, 40, 160);
  c.fillRect(40, -140, 40, 140);
  for (let i = 0; i < 5; i++) c.fillRect(-55 + i * 24, -122, 14, 12);
  for (let i = 0; i < 2; i++) {
    c.fillRect(-80 + i * 26, -172, 14, 12);
    c.fillRect(40 + i * 26, -152, 14, 12);
  }
  c.fillStyle = 'rgba(20,30,50,0.12)';
  for (const [bx, by] of [[-40, -90], [10, -70], [-20, -50], [20, -25], [-74, -100], [50, -60]] as const) {
    c.fillRect(bx, by, 22, 9);
  }
  c.fillStyle = '#22324d';
  c.beginPath();
  c.moveTo(-18, 0);
  c.lineTo(-18, -40);
  c.arc(0, -40, 18, Math.PI, 0);
  c.lineTo(18, 0);
  c.fill();
  rr(c, -67, -130, 14, 22, 7);
  c.fill();
  rr(c, 53, -112, 14, 22, 7);
  c.fill();
  c.strokeStyle = '#33415c';
  c.lineWidth = 2;
  line(c, -60, -172, -60, -208);
  c.fillStyle = '#ef476f';
  c.beginPath();
  c.moveTo(-60, -208);
  c.lineTo(-36, -200);
  c.lineTo(-60, -192);
  c.fill();
  c.restore();
}

export function drawBackdrop(c: Ctx, v: View, now: number): void {
  const g = c.createLinearGradient(0, 0, 0, v.h);
  g.addColorStop(0, '#3ecbdc');
  g.addColorStop(0.45, '#1787b8');
  g.addColorStop(1, '#0b3d6e');
  c.fillStyle = g;
  c.fillRect(0, 0, v.w, v.h);

  c.save();
  c.globalCompositeOperation = 'lighter';
  const rays = c.createLinearGradient(0, v.top, 0, v.sandTop);
  rays.addColorStop(0, 'rgba(255,255,255,0.11)');
  rays.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = rays;
  const slant = v.h * 0.35;
  for (let i = 0; i < 6; i++) {
    const x = v.w * (0.12 + i * 0.19) + Math.sin(now * 0.3 + i * 1.7) * 40 * v.s;
    const wd = (50 + (i % 3) * 30) * v.s;
    c.beginPath();
    c.moveTo(x, v.top);
    c.lineTo(x + wd, v.top);
    c.lineTo(x + wd * 1.6 - slant, v.sandTop);
    c.lineTo(x - wd * 0.6 - slant, v.sandTop);
    c.closePath();
    c.fill();
  }
  c.restore();

  // The air above the water line.
  const wave = (x: number): number => v.top + Math.sin(x * 0.02 + now * 1.5) * 3 * v.s;
  c.fillStyle = '#062433';
  c.beginPath();
  c.moveTo(0, 0);
  for (let x = 0; x <= v.w + 16; x += 16) c.lineTo(x, wave(x));
  c.lineTo(v.w, 0);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.55)';
  c.lineWidth = 2 * v.s;
  c.beginPath();
  for (let x = 0; x <= v.w + 16; x += 16) c.lineTo(x, wave(x));
  c.stroke();

  for (const pl of PLANTS) if (pl.back) plant(c, v, pl, now);
  castle(c, v.w * 0.13, v.floor, v.s);
}

export function drawFloor(c: Ctx, v: View, now: number): void {
  const g = c.createLinearGradient(0, v.sandTop, 0, v.h);
  g.addColorStop(0, '#f0dba0');
  g.addColorStop(1, '#c79f5c');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(0, v.h);
  for (let x = 0; x <= v.w + 20; x += 20) {
    c.lineTo(x, v.sandTop + Math.sin(x * 0.012) * 6 * v.s + Math.sin(x * 0.031 + 2) * 3 * v.s);
  }
  c.lineTo(v.w, v.h);
  c.closePath();
  c.fill();
  const depth = v.h - v.sandTop - 14 * v.s;
  c.fillStyle = 'rgba(120,85,40,0.28)';
  for (const sp of SPECKS) c.fillRect(sp.x * v.w, v.sandTop + 12 * v.s + sp.y * depth, 2.5 * v.s, 1.5 * v.s);
  for (const pb of PEBBLES) {
    c.fillStyle = `hsl(30,12%,${45 + pb.shade * 30}%)`;
    c.beginPath();
    c.ellipse(pb.x * v.w, v.sandTop + 30 * v.s + pb.y * (depth - 20 * v.s), pb.r * v.s, pb.r * 0.65 * v.s, 0, 0, TAU);
    c.fill();
  }
  for (const pl of PLANTS) if (!pl.back) plant(c, v, pl, now);
}

// The snail takes no part in anything. It files the reports.
export function drawSnail(c: Ctx, v: View, now: number): void {
  const x = v.w * (0.5 + 0.3 * Math.sin(now * 0.02));
  const dir = Math.cos(now * 0.02) >= 0 ? 1 : -1;
  c.save();
  c.translate(x, v.floor + 30 * v.s);
  c.scale(dir * v.s, v.s);
  c.lineCap = 'round';
  c.strokeStyle = '#c9a36b';
  c.lineWidth = 3;
  line(c, 20, -8, 24, -22);
  line(c, 26, -8, 32, -20);
  c.fillStyle = '#e0c08a';
  c.beginPath();
  c.ellipse(4, -4, 28, 7, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#14213d';
  c.beginPath();
  c.arc(24, -23, 2.4, 0, TAU);
  c.arc(32, -21, 2.4, 0, TAU);
  c.fill();
  c.fillStyle = '#b5651d';
  c.beginPath();
  c.arc(-2, -18, 15, 0, TAU);
  c.fill();
  c.strokeStyle = '#7a3f10';
  c.lineWidth = 2;
  c.beginPath();
  for (let a = 0; a < 9; a += 0.3) c.lineTo(-2 + Math.cos(a) * a * 1.4, -18 + Math.sin(a) * a * 1.4);
  c.stroke();
  c.restore();
}

// Everything on the viewer's side of the water: the crack, reflections, the dark edges, the flash of panic.
export function drawGlass(c: Ctx, v: View, crack: number, patched: boolean, crackY: number, flash: number): void {
  if (crack > 0.02) {
    const s = v.s;
    c.save();
    c.translate(0, crackY);
    c.strokeStyle = 'rgba(255,255,255,0.85)';
    c.lineWidth = 1.6 * s;
    c.lineCap = 'round';
    const steps = crack * CRACK.length;
    let x = 0;
    let y = 0;
    c.beginPath();
    c.moveTo(0, 0);
    for (let i = 0; i < CRACK.length && i < steps; i++) {
      const seg = CRACK[i] as readonly [number, number];
      const part = Math.min(1, steps - i);
      // Every other step also throws a short branch.
      if (i % 2 === 1) {
        c.moveTo(x, y);
        c.lineTo(x + seg[1] * 0.8 * s * part, y - seg[0] * 0.6 * s * part);
        c.moveTo(x, y);
      }
      x += seg[0] * s * part;
      y += seg[1] * s * part;
      c.lineTo(x, y);
    }
    c.stroke();
    if (patched) {
      c.rotate(-0.35);
      c.fillStyle = '#f2c79b';
      rr(c, 4 * s, -9 * s, 46 * s, 18 * s, 8 * s);
      c.fill();
      c.fillStyle = '#e3ad78';
      c.fillRect(19 * s, -9 * s, 16 * s, 18 * s);
    }
    c.restore();
  }

  c.save();
  c.globalAlpha = 0.05;
  c.fillStyle = '#fff';
  for (const [x0, wd] of [[0.62, 0.05], [0.7, 0.015]] as const) {
    c.beginPath();
    c.moveTo(v.w * x0, 0);
    c.lineTo(v.w * (x0 + wd), 0);
    c.lineTo(v.w * (x0 + wd) - v.h * 0.45, v.h);
    c.lineTo(v.w * x0 - v.h * 0.45, v.h);
    c.fill();
  }
  c.restore();
  const vg = c.createRadialGradient(v.w / 2, v.h / 2, Math.min(v.w, v.h) * 0.45, v.w / 2, v.h / 2, Math.hypot(v.w, v.h) * 0.6);
  vg.addColorStop(0, 'rgba(0,10,30,0)');
  vg.addColorStop(1, 'rgba(0,10,30,0.4)');
  c.fillStyle = vg;
  c.fillRect(0, 0, v.w, v.h);
  if (flash > 0.01) {
    c.fillStyle = `rgba(255,255,255,${flash * 0.35})`;
    c.fillRect(0, 0, v.w, v.h);
  }
}
