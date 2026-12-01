import { TAU, clamp, rand, rr, type Ctx, type View } from './util';

export const BEAT = 60 / 126;

export type Hat = 'none' | 'visor' | 'hardhat';
export type Held = 'none' | 'glow' | 'cards' | 'mug' | 'popcorn' | 'pointer' | 'drill';

// Where a scene wants a fish, and what it wears there. A fish with no pose just swims.
export interface Pose {
  x: number;
  y: number;
  facing: 1 | -1;
  upright: number; // 1: standing on its tail, legs out
  hat?: Hat;
  held?: Held;
  shades?: boolean;
  tie?: boolean;
  bounce?: number; // dance height, in design pixels
  wave?: boolean;
  asleep?: boolean;
  zoom?: number;
}

export interface Look {
  body: string;
  belly: string;
  fin: string;
  pattern: 'plain' | 'stripes' | 'spots';
}

export class Fish {
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  face = 1;
  faceTarget: 1 | -1 = 1;
  upright = 0;
  tilt = 0;
  zoom = 1;
  phase = rand(TAU);
  wx = 0;
  wy = 0;
  wanderUntil = 0;
  boost = 0;
  slow = 1;
  pose: Pose | null = null;
  hat: Hat = 'none';
  held: Held = 'none';
  shades = false;
  tie = false;
  asleep = false;
  bounce = 0;
  wave = 0;
  eye = 1;
  lookX = 0;
  lookY = 0;
  sweatUntil = -1;
  lingerUntil = -1; // still holding the evidence for a moment after being caught

  constructor(
    readonly name: string,
    readonly len: number,
    readonly look: Look,
    readonly hue: number,
  ) {}
}

export function retarget(f: Fish, now: number, v: View, far = false): void {
  const m = f.len * v.s * 0.7;
  let x = rand(m, v.w - m);
  if (far) x = f.x < v.w / 2 ? rand(v.w * 0.55, v.w - m) : rand(m, v.w * 0.45);
  f.wx = x;
  f.wy = rand(v.top + m * 0.8, v.sandTop - m * 0.5);
  f.wanderUntil = now + rand(4, 9);
}

export function snap(f: Fish, p: Pose): void {
  f.pose = p;
  f.x = p.x;
  f.y = p.y;
  f.vx = 0;
  f.vy = 0;
  f.face = p.facing;
  f.upright = p.upright;
}

export function updateFish(f: Fish, dt: number, now: number, v: View): void {
  const p = f.pose;
  if (p !== null) {
    // A damped spring to the mark.
    f.vx += ((p.x - f.x) * 34 - f.vx * 11) * dt;
    f.vy += ((p.y - f.y) * 34 - f.vy * 11) * dt;
    f.faceTarget = p.facing;
    f.hat = p.hat ?? 'none';
    f.held = p.held ?? 'none';
    f.shades = p.shades ?? false;
    f.tie = p.tie ?? false;
    f.asleep = p.asleep ?? false;
  } else {
    if (now > f.wanderUntil || Math.hypot(f.wx - f.x, f.wy - f.y) < 30 * v.s) retarget(f, now, v);
    const dx = f.wx - f.x;
    const dy = f.wy - f.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = (38 + f.len * 0.25) * v.s * f.slow * (1 + 9 * f.boost);
    const turn = Math.min(1, dt * (1.6 + 10 * f.boost));
    f.vx += ((dx / dist) * speed - f.vx) * turn;
    f.vy += ((dy / dist) * speed * 0.6 - f.vy) * turn;
    if (Math.abs(f.vx) > 6 * v.s) f.faceTarget = f.vx > 0 ? 1 : -1;
    if (now > f.lingerUntil) {
      f.hat = 'none';
      f.held = 'none';
      f.shades = false;
      f.tie = false;
    }
    f.asleep = false;
  }
  f.boost *= Math.exp(-dt * 2.2);
  f.x += f.vx * dt;
  f.y += f.vy * dt;

  const k = (rate: number): number => Math.min(1, dt * rate);
  f.face += (f.faceTarget - f.face) * k(9);
  f.upright += ((p?.upright ?? 0) - f.upright) * k(7);
  const tilt = p !== null ? 0 : clamp(Math.atan2(f.vy, Math.abs(f.vx) + 40 * v.s) * 0.7, -0.5, 0.5);
  f.tilt += (tilt - f.tilt) * k(5);
  f.zoom += ((p?.zoom ?? 1) - f.zoom) * k(4);
  f.bounce += ((p?.bounce ?? 0) - f.bounce) * k(6);
  f.wave += ((p?.wave === true ? 1 : 0) - f.wave) * k(6);
}

const OUTLINE = 'rgba(8,24,48,0.45)';

// Drawn in fish units: the nose is at (0.5, 0), the tail at (-0.6, 0), the belly towards +y.
export function drawFish(c: Ctx, f: Fish, now: number, s: number): void {
  const L = f.len * s * f.zoom;
  const beat = (now * Math.PI) / BEAT;
  const offY = -Math.abs(Math.sin(beat)) * f.bounce * s;
  const side = f.face >= 0 ? 1 : -1;
  const u = f.upright;
  const rot = f.tilt * (1 - u) - (u * Math.PI) / 2 + Math.sin(beat) * 0.012 * f.bounce;
  const speed = Math.hypot(f.vx, f.vy) / (60 * s);
  const wag = Math.sin(now * (5 + 5 * Math.min(3, speed)) + f.phase) * (0.05 + 0.04 * Math.min(2, speed));
  const { body, belly, fin, pattern } = f.look;

  c.save();
  c.translate(f.x, f.y + offY);
  c.scale(side * Math.max(0.25, Math.abs(f.face)) * L, L);
  c.rotate(rot);
  c.lineJoin = 'round';
  c.lineCap = 'round';

  if (u > 0.1) {
    const walk = Math.sin(now * 12 + f.phase) * Math.min(1, speed) * 0.07;
    c.strokeStyle = fin;
    c.lineWidth = 0.05;
    for (const leg of [-1, 1]) {
      const y0 = 0.07 * leg + 0.02;
      const x1 = -0.36 - 0.36 * u;
      c.beginPath();
      c.moveTo(-0.34, y0);
      c.lineTo(x1, y0 + walk * leg);
      c.lineTo(x1, y0 + walk * leg + 0.09);
      c.stroke();
    }
  }

  c.fillStyle = fin;
  c.strokeStyle = OUTLINE;
  c.lineWidth = 0.018;
  // The tail tucks in when standing, so the legs show.
  const tl = 1 - 0.5 * u;
  c.beginPath();
  c.moveTo(-0.33, 0);
  c.quadraticCurveTo(-0.33 - 0.15 * tl, -0.06 + wag, -0.33 - 0.3 * tl, (-0.23 + wag * 2) * tl);
  c.quadraticCurveTo(-0.33 - 0.21 * tl, wag * 2, -0.33 - 0.3 * tl, (0.23 + wag * 2) * tl);
  c.quadraticCurveTo(-0.33 - 0.15 * tl, 0.06 + wag, -0.33, 0);
  c.closePath();
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(-0.2, -0.2);
  c.quadraticCurveTo(-0.05, -0.45, 0.16, -0.24);
  c.closePath();
  c.fill();
  c.stroke();

  const outline = (): void => {
    c.beginPath();
    c.moveTo(0.5, 0.02);
    c.bezierCurveTo(0.44, -0.3, -0.08, -0.36, -0.38, -0.05);
    c.lineTo(-0.38, 0.05);
    c.bezierCurveTo(-0.08, 0.36, 0.44, 0.3, 0.5, 0.02);
    c.closePath();
  };
  outline();
  c.fillStyle = body;
  c.fill();
  c.save();
  outline();
  c.clip();
  c.fillStyle = belly;
  c.beginPath();
  c.ellipse(0.08, 0.3, 0.5, 0.19, 0, 0, TAU);
  c.fill();
  if (pattern === 'stripes') {
    c.fillStyle = 'rgba(255,255,255,0.8)';
    for (const x of [-0.2, 0.03]) c.fillRect(x - 0.035, -0.4, 0.075, 0.8);
  } else if (pattern === 'spots') {
    c.fillStyle = 'rgba(0,0,0,0.13)';
    for (const [x, y, r] of [[-0.18, -0.1, 0.05], [-0.02, -0.17, 0.04], [0.08, -0.05, 0.035], [-0.1, 0.03, 0.03]] as const) {
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }
  }
  c.restore();
  outline();
  c.stroke();

  if (f.tie) {
    c.fillStyle = '#d7263d';
    c.beginPath();
    c.moveTo(0.29, 0.21);
    c.lineTo(0.23, 0.29);
    c.lineTo(0.02, 0.33);
    c.lineTo(-0.04, 0.29);
    c.lineTo(0.03, 0.25);
    c.lineTo(0.23, 0.22);
    c.closePath();
    c.fill();
    c.stroke();
  }

  if (u > 0.3 || f.held !== 'none') {
    let a = Math.PI / 2 - 0.5 + Math.sin(now * 1.7 + f.phase) * 0.08;
    a += (Math.sin(beat * 2 + f.phase) * 0.7 - 0.5) * f.wave;
    if (f.held === 'pointer') a = 0.75;
    let hx = 0.1 + Math.cos(a) * 0.2;
    let hy = 0.2 + Math.sin(a) * 0.2;
    if (f.held === 'drill') {
      hx = 0.47;
      hy = 0.27;
    }
    c.strokeStyle = fin;
    c.lineWidth = 0.05;
    c.beginPath();
    c.moveTo(0.1, 0.2);
    c.lineTo(hx, hy);
    c.stroke();
    drawHeld(c, f, hx, hy, a, now);
  } else {
    c.save();
    c.translate(0.05, 0.12);
    c.rotate(0.6 + Math.sin(now * 6 + f.phase) * 0.3);
    c.fillStyle = fin;
    c.strokeStyle = OUTLINE;
    c.lineWidth = 0.018;
    c.beginPath();
    c.ellipse(-0.06, 0, 0.1, 0.05, 0, 0, TAU);
    c.fill();
    c.stroke();
    c.restore();
  }

  // Eye. The pupil follows the look target, which is in page space, so undo the flip and the rotation.
  const ex = 0.29;
  const ey = -0.08;
  const er = 0.085 * f.eye;
  const dx = (f.lookX - f.x) * side;
  const dy = f.lookY - (f.y + offY);
  const dn = Math.hypot(dx, dy) || 1;
  const lx = (dx * Math.cos(-rot) - dy * Math.sin(-rot)) / dn;
  const ly = (dx * Math.sin(-rot) + dy * Math.cos(-rot)) / dn;
  c.fillStyle = '#fff';
  c.strokeStyle = OUTLINE;
  c.lineWidth = 0.018;
  c.beginPath();
  c.arc(ex, ey, er, 0, TAU);
  c.fill();
  c.stroke();
  const blink = (now + f.phase * 3) % 4.2 < 0.12;
  if (f.asleep || blink) {
    c.strokeStyle = '#14213d';
    c.lineWidth = 0.022;
    c.beginPath();
    c.arc(ex, ey - er * 0.2, er * 0.6, 0.2, Math.PI - 0.2);
    c.stroke();
  } else {
    c.fillStyle = '#14213d';
    c.beginPath();
    c.arc(ex + lx * er * 0.42, ey + ly * er * 0.42, er * 0.52, 0, TAU);
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(ex + lx * er * 0.42 + er * 0.15, ey + ly * er * 0.42 - er * 0.18, er * 0.15, 0, TAU);
    c.fill();
  }
  if (f.shades) {
    c.strokeStyle = '#111';
    c.lineWidth = 0.025;
    c.beginPath();
    c.moveTo(ex - 0.02, -0.27);
    c.lineTo(ex - 0.02, 0.22);
    c.stroke();
    c.fillStyle = '#111';
    c.beginPath();
    c.arc(ex, ey, 0.115, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.7)';
    c.lineWidth = 0.02;
    c.beginPath();
    c.arc(ex, ey, 0.07, -2.4, -1.5);
    c.stroke();
  }

  c.strokeStyle = '#14213d';
  c.fillStyle = '#14213d';
  c.lineWidth = 0.02;
  c.beginPath();
  if (f.eye > 1.25) {
    c.arc(0.45, 0.085, 0.03, 0, TAU);
    c.fill();
  } else {
    c.arc(0.42, 0.06, 0.05, 0.3, 1.5);
    c.stroke();
  }

  if (f.hat !== 'none') {
    // Hat space: +x is up, +y is forward. On a standing fish the top of the head is the nose.
    c.save();
    if (u > 0.5) c.translate(0.4, 0);
    else {
      c.translate(0.2, -0.24);
      c.rotate(-Math.PI / 2 + 0.25);
    }
    c.strokeStyle = OUTLINE;
    c.lineWidth = 0.018;
    if (f.hat === 'hardhat') {
      c.fillStyle = '#ffcf33';
      c.beginPath();
      c.ellipse(0, 0, 0.15, 0.17, 0, -Math.PI / 2, Math.PI / 2);
      c.closePath();
      c.fill();
      c.stroke();
      c.strokeStyle = '#d99a00';
      c.lineWidth = 0.04;
      c.beginPath();
      c.moveTo(0, -0.18);
      c.lineTo(0, 0.23);
      c.stroke();
    } else {
      c.fillStyle = 'rgba(40,190,110,0.75)';
      c.beginPath();
      c.ellipse(0, 0.2, 0.035, 0.13, 0, 0, TAU);
      c.fill();
      c.stroke();
      c.strokeStyle = '#167a44';
      c.lineWidth = 0.05;
      c.beginPath();
      c.moveTo(0, -0.14);
      c.lineTo(0, 0.14);
      c.stroke();
    }
    c.restore();
  }

  if (now < f.sweatUntil) {
    c.fillStyle = '#c9efff';
    for (let i = 0; i < 2; i++) {
      const ph = (now * 1.4 + i * 0.5 + f.phase) % 1;
      c.beginPath();
      c.arc(0.22 - ph * 0.25 - i * 0.1, -0.3 - ph * 0.18, 0.03 * (1 - ph), 0, TAU);
      c.fill();
    }
  }
  c.restore();
}

function drawHeld(c: Ctx, f: Fish, hx: number, hy: number, a: number, now: number): void {
  c.save();
  c.strokeStyle = OUTLINE;
  c.lineWidth = 0.015;
  switch (f.held) {
    case 'glow': {
      const col = `hsl(${f.hue},100%,65%)`;
      c.strokeStyle = col;
      c.shadowColor = col;
      c.shadowBlur = 14;
      c.lineWidth = 0.045;
      c.beginPath();
      c.moveTo(hx, hy);
      c.lineTo(hx + Math.cos(a) * 0.28, hy + Math.sin(a) * 0.28);
      c.stroke();
      break;
    }
    case 'cards':
      c.translate(hx, hy);
      for (let k = -1; k <= 1; k++) {
        c.save();
        c.rotate(k * 0.32);
        c.fillStyle = '#fff';
        rr(c, 0, -0.045, 0.15, 0.09, 0.012);
        c.fill();
        c.stroke();
        c.fillStyle = k === 0 ? '#111' : '#d7263d';
        c.fillRect(0.1, -0.025, 0.025, 0.025);
        c.restore();
      }
      break;
    case 'mug':
      c.translate(hx, hy);
      c.fillStyle = '#fff';
      c.lineWidth = 0.02;
      c.beginPath();
      c.arc(0.05, 0.065, 0.035, 0, TAU);
      c.stroke();
      rr(c, -0.02, -0.055, 0.13, 0.11, 0.015);
      c.fill();
      c.stroke();
      c.fillStyle = '#6f4e37';
      c.fillRect(0.085, -0.045, 0.02, 0.09);
      break;
    case 'popcorn':
      c.translate(hx, hy);
      c.fillStyle = '#fff';
      c.beginPath();
      c.moveTo(-0.02, -0.04);
      c.lineTo(0.13, -0.06);
      c.lineTo(0.13, 0.06);
      c.lineTo(-0.02, 0.04);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#d7263d';
      c.fillRect(-0.02, -0.014, 0.15, 0.028);
      c.fillStyle = '#ffe9a3';
      for (const y of [-0.04, 0, 0.04]) {
        c.beginPath();
        c.arc(0.145, y, 0.028, 0, TAU);
        c.fill();
        c.stroke();
      }
      break;
    case 'pointer': {
      const b = a - 0.55;
      c.strokeStyle = '#5a3a22';
      c.lineWidth = 0.022;
      c.beginPath();
      c.moveTo(hx, hy);
      c.lineTo(hx + Math.cos(b) * 0.6, hy + Math.sin(b) * 0.6);
      c.stroke();
      c.fillStyle = '#d7263d';
      c.beginPath();
      c.arc(hx + Math.cos(b) * 0.6, hy + Math.sin(b) * 0.6, 0.022, 0, TAU);
      c.fill();
      break;
    }
    case 'drill': {
      const jit = Math.sin(now * 90) * 0.006;
      c.fillStyle = '#f5a623';
      rr(c, 0.4, 0.1, 0.22, 0.1, 0.02);
      c.fill();
      c.stroke();
      rr(c, 0.43, 0.19, 0.07, 0.1, 0.02);
      c.fill();
      c.stroke();
      c.strokeStyle = '#cfd8dc';
      c.lineWidth = 0.025;
      c.beginPath();
      c.moveTo(0.62, 0.15 + jit);
      c.lineTo(0.8, 0.15 - jit);
      c.stroke();
      break;
    }
    case 'none':
      break;
  }
  c.restore();
}
