// What the fish do when they think nobody is watching. Each scene places the fish and draws its furniture:
// back() behind the fish, front() over them. p runs 0 to 1 as the furniture comes out, and back to 0 in a panic.
import { BEAT, type Fish, type Pose } from './fish';
import { FONT, TAU, backOut, clamp, ease, lerp, line, rr, type Ctx, type View } from './util';

export type SceneId = 'rave' | 'poker' | 'tv' | 'standup' | 'escape';
export type Evidence = 'glow' | 'card' | 'popcorn' | 'note' | 'hardhat';

export interface Env {
  now: number;
  idle: number; // seconds since the viewer last moved
  fish: readonly Fish[];
}

export interface Scene {
  id: SceneId;
  tab: string; // the tab title while the page is hidden
  icon: string;
  tint: string; // r,g,b the room is dimmed towards
  dim: number;
  thing: string; // what they shout to hide
  denial: string;
  evidence: Evidence;
  lines: readonly string[];
  focus(v: View): [number, number];
  pose(i: number, f: Fish, v: View, e: Env): Pose;
  back(c: Ctx, v: View, p: number, e: Env): void;
  front(c: Ctx, v: View, p: number, e: Env): void;
}

const tankH = (v: View): number => v.sandTop - v.top;
const standY = (f: Fish, v: View): number => v.floor - f.len * v.s * 0.72;
const inX = (x: number, v: View, m = 45): number => clamp(x, m * v.s, v.w - m * v.s);
export const drillY = (v: View): number => v.top + tankH(v) * 0.66;

// Furniture pops out of the sand at (x, y), drawn in design pixels.
function pop(c: Ctx, v: View, x: number, y: number, p: number, draw: () => void): void {
  const k = backOut(p) * v.s;
  if (k <= 0.001) return;
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  draw();
  c.restore();
}

function label(c: Ctx, text: string, x: number, y: number, size: number, color: string, weight = 700): void {
  c.font = `${weight} ${size}px ${FONT}`;
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, x, y);
}

// ---------------------------------------------------------------- rave

const DANCE = [[0.5, 0.5], [0.08, 0.55], [0.22, 0.32], [0.34, 0.66], [0.66, 0.64], [0.78, 0.3], [0.92, 0.52], [0.5, 0.38]] as const;

const rave: Scene = {
  id: 'rave',
  tab: 'untz untz untz untz',
  icon: '🪩',
  tint: '10,6,44',
  dim: 0.66,
  thing: 'DISCO BALL',
  denial: 'what disco ball?',
  evidence: 'glow',
  lines: [
    'untz untz untz',
    'DJ Gerald on the filter!!',
    'this is my song.',
    'who brought the glow worms?',
    'drop the bass. the sea bass.',
    "I can't feel my fins.",
  ],
  focus: (v) => [v.w / 2, v.top + tankH(v) * 0.3],
  pose(i, f, v, e) {
    if (i === 0) {
      return { x: v.w / 2, y: v.floor - 96 * v.s - f.len * v.s * 0.12, facing: 1, upright: 1, shades: true, wave: true, bounce: 5 };
    }
    const spot = DANCE[i % DANCE.length] as readonly [number, number];
    const flip = (Math.floor(e.now / (BEAT * 4)) + i) % 2 === 0;
    return {
      x: v.w * spot[0] + Math.sin(e.now * 0.8 + i) * 18 * v.s,
      y: v.top + tankH(v) * spot[1],
      facing: flip ? 1 : -1,
      upright: i % 3 === 0 ? 1 : 0,
      held: i % 2 === 1 ? 'glow' : 'none',
      wave: true,
      bounce: 18,
    };
  },
  back(c, v, p, e) {
    const s = v.s;
    const cx = v.w / 2;
    const by = lerp(-70 * s, v.top + tankH(v) * 0.14, backOut(p));
    const far = Math.hypot(v.w, v.h);
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 6; k++) {
      const a = e.now * 0.45 + (k * TAU) / 6;
      c.fillStyle = `hsla(${(k * 60 + e.now * 40) % 360},100%,60%,${0.17 * p})`;
      c.beginPath();
      c.moveTo(cx, by);
      c.lineTo(cx + Math.cos(a - 0.08) * far, by + Math.sin(a - 0.08) * far);
      c.lineTo(cx + Math.cos(a + 0.08) * far, by + Math.sin(a + 0.08) * far);
      c.closePath();
      c.fill();
    }
    for (let k = 0; k < 6; k++) {
      c.fillStyle = `hsla(${(k * 70 + e.now * 60) % 360},100%,60%,${0.25 * p})`;
      c.beginPath();
      c.ellipse(v.w * (0.1 + 0.16 * k) + Math.sin(e.now * 1.3 + k * 2) * 50 * s, v.floor + 8 * s, 70 * s, 12 * s, 0, 0, TAU);
      c.fill();
    }
    c.restore();
    c.strokeStyle = 'rgba(255,255,255,0.5)';
    c.lineWidth = 1.5 * s;
    line(c, cx, 0, cx, by - 30 * s);
    c.save();
    c.beginPath();
    c.arc(cx, by, 30 * s, 0, TAU);
    c.clip();
    for (let r = -3; r < 3; r++) {
      for (let q = -3; q < 3; q++) {
        c.fillStyle = `hsl(210,35%,${58 + 34 * Math.sin(e.now * 4 + r * 1.9 + q * 2.7)}%)`;
        c.fillRect(cx + q * 10 * s, by + r * 10 * s, 10 * s - 1, 10 * s - 1);
      }
    }
    c.restore();
  },
  front(c, v, p, e) {
    pop(c, v, v.w / 2, v.floor, p, () => {
      c.fillStyle = '#2a1b4d';
      rr(c, -95, -84, 190, 90, 8);
      c.fill();
      for (let k = 0; k < 9; k++) {
        const h = (0.25 + 0.75 * Math.abs(Math.sin(e.now * 7 + k * 1.7))) * 50;
        c.fillStyle = `hsl(${280 + k * 12},90%,62%)`;
        c.fillRect(-80 + k * 18, -12 - h, 12, h);
      }
      c.fillStyle = '#3b2a6b';
      rr(c, -105, -96, 210, 18, 6);
      c.fill();
      for (const x of [-55, 55]) {
        c.fillStyle = '#111';
        c.beginPath();
        c.ellipse(x, -96, 32, 8, 0, 0, TAU);
        c.fill();
        c.strokeStyle = '#ddd';
        c.lineWidth = 2;
        line(c, x, -96, x + Math.cos(e.now * 5) * 28, -96 + Math.sin(e.now * 5) * 7);
      }
    });
  },
};

// ---------------------------------------------------------------- poker

const CHIPS = [[-112, -104, 4, '#e63946'], [-86, -97, 2, '#f1c40f'], [96, -99, 5, '#3a86ff'], [122, -105, 3, '#e63946'], [58, -112, 2, '#ffffff']] as const;
const FLAKES = [[-14, -98], [-4, -94], [8, -99], [16, -95], [0, -101], [-9, -103], [11, -104], [3, -97]] as const;

const poker: Scene = {
  id: 'poker',
  tab: 'Gerald is all in',
  icon: '🃏',
  tint: '8,20,24',
  dim: 0.52,
  thing: 'CHIPS',
  denial: 'nobody was gambling.',
  evidence: 'card',
  lines: [
    'I raise three flakes.',
    "{n}, you're bluffing. your fin is twitching.",
    "read 'em and weep.",
    'all in.',
    "who dealt this? it's soggy.",
    'I fold. like laundry.',
    "that's my retirement flakes.",
  ],
  focus: (v) => [v.w / 2, v.floor - 110 * v.s],
  pose(i, f, v) {
    const s = v.s;
    const cx = v.w / 2;
    const th = tankH(v);
    const seat = v.floor - 146 * s - f.len * s * 0.08; // behind the far edge of the table
    switch (i) {
      case 0:
        return { x: cx - 72 * s, y: seat, facing: 1, upright: 1, hat: 'visor', held: 'cards' };
      case 1:
        return { x: cx + 72 * s, y: seat, facing: -1, upright: 1, shades: true, held: 'cards' };
      case 2:
        return { x: cx - 240 * s, y: standY(f, v), facing: 1, upright: 1, held: 'cards' };
      case 3:
        return { x: cx + 240 * s, y: standY(f, v), facing: -1, upright: 1, held: 'cards' };
      case 4:
        return { x: inX(cx - 300 * s, v), y: v.top + th * 0.32, facing: 1, upright: 0, held: 'popcorn' };
      case 5:
        return { x: inX(cx + 300 * s, v), y: v.top + th * 0.3, facing: -1, upright: 0 };
      case 6:
        return { x: cx - 150 * s, y: v.top + th * 0.17, facing: 1, upright: 0 };
      default:
        return { x: cx + 160 * s, y: v.top + th * 0.2, facing: -1, upright: 0 };
    }
  },
  back(c, v, p) {
    const s = v.s;
    const cx = v.w / 2;
    const ly = lerp(-80 * s, v.top + tankH(v) * 0.1, backOut(p));
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = `rgba(255,220,130,${0.16 * p})`;
    c.beginPath();
    c.moveTo(cx - 40 * s, ly + 30 * s);
    c.lineTo(cx + 40 * s, ly + 30 * s);
    c.lineTo(cx + 280 * s, v.floor);
    c.lineTo(cx - 280 * s, v.floor);
    c.closePath();
    c.fill();
    c.restore();
    c.strokeStyle = '#222';
    c.lineWidth = 2 * s;
    line(c, cx, 0, cx, ly);
    c.fillStyle = '#14532d';
    c.beginPath();
    c.moveTo(cx - 18 * s, ly);
    c.lineTo(cx + 18 * s, ly);
    c.lineTo(cx + 46 * s, ly + 30 * s);
    c.lineTo(cx - 46 * s, ly + 30 * s);
    c.closePath();
    c.fill();
    c.fillStyle = '#fff3c4';
    c.beginPath();
    c.ellipse(cx, ly + 31 * s, 30 * s, 6 * s, 0, 0, TAU);
    c.fill();
  },
  front(c, v, p) {
    pop(c, v, v.w / 2, v.floor, p, () => {
      c.fillStyle = '#5a3a22';
      c.fillRect(-16, -100, 32, 100);
      c.beginPath();
      c.ellipse(0, 0, 70, 12, 0, 0, TAU);
      c.fill();
      c.fillStyle = '#6b4423';
      c.beginPath();
      c.ellipse(0, -100, 186, 40, 0, 0, TAU);
      c.fill();
      c.fillStyle = '#1f7a4a';
      c.beginPath();
      c.ellipse(0, -104, 170, 33, 0, 0, TAU);
      c.fill();
      for (let k = -1; k <= 1; k++) {
        c.fillStyle = '#fff';
        c.beginPath();
        c.moveTo(k * 32 - 9, -122);
        c.lineTo(k * 32 + 13, -122);
        c.lineTo(k * 32 + 9, -110);
        c.lineTo(k * 32 - 13, -110);
        c.closePath();
        c.fill();
        c.fillStyle = k === 0 ? '#111' : '#d7263d';
        c.fillRect(k * 32 - 3, -118, 6, 4);
      }
      c.strokeStyle = 'rgba(0,0,0,0.3)';
      c.lineWidth = 1;
      for (const [x, y, n, col] of CHIPS) {
        c.fillStyle = col;
        for (let j = 0; j < n; j++) {
          c.beginPath();
          c.ellipse(x, y - j * 4, 11, 4, 0, 0, TAU);
          c.fill();
          c.stroke();
        }
      }
      for (const [x, y] of FLAKES) {
        c.fillStyle = (x + y) % 2 === 0 ? '#e07a3f' : '#b5651d';
        c.fillRect(x, y, 6, 3);
      }
    });
  },
};

// ---------------------------------------------------------------- tv

const clock = (sec: number): string => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
const SOFA = [-105, -35, 35, 105] as const;

const tv: Scene = {
  id: 'tv',
  tab: 'shh, the human show is on',
  icon: '📺',
  tint: '6,10,30',
  dim: 0.58,
  thing: 'TV',
  denial: "we don't even own a TV.",
  evidence: 'popcorn',
  lines: [
    'look at it. it just sits there.',
    "do you think it knows it's in a room?",
    "shh. it's about to move.",
    'mine taps on the glass. so rude.',
    'they only live like 80 years.',
    'is it blinking or buffering?',
    'best show on TV.',
  ],
  focus: (v) => [v.w / 2 + 180 * v.s, v.floor - 190 * v.s],
  pose(i, f, v) {
    const s = v.s;
    const cx = v.w / 2;
    const th = tankH(v);
    const sofa = cx - 190 * s;
    if (i < 4) {
      return {
        x: sofa + (SOFA[i] as number) * s,
        y: v.floor - 62 * s - f.len * s * 0.28,
        facing: 1,
        upright: 1,
        held: i === 1 ? 'popcorn' : i === 2 ? 'mug' : 'none',
      };
    }
    switch (i) {
      case 4:
        return { x: sofa - 60 * s, y: v.top + th * 0.26, facing: 1, upright: 0, held: 'popcorn' };
      case 5:
        return { x: cx - 10 * s, y: v.top + th * 0.4, facing: 1, upright: 0 };
      case 6:
        return { x: cx + 40 * s, y: standY(f, v), facing: 1, upright: 1 };
      default:
        return { x: inX(cx + 345 * s, v, 30), y: standY(f, v), facing: -1, upright: 1, held: 'mug' };
    }
  },
  back(c, v, p, e) {
    const s = v.s;
    const cx = v.w / 2;
    pop(c, v, cx - 190 * s, v.floor, p, () => {
      c.fillStyle = '#8e3b46';
      rr(c, -172, -150, 344, 150, 26);
      c.fill();
    });
    const tx = cx + 180 * s;
    c.save();
    c.globalCompositeOperation = 'lighter';
    const glow = c.createRadialGradient(tx, v.floor - 190 * s, 20 * s, tx, v.floor - 190 * s, 460 * s);
    const flick = 0.2 + 0.03 * Math.sin(e.now * 23);
    glow.addColorStop(0, `rgba(170,210,255,${flick * p})`);
    glow.addColorStop(1, 'rgba(170,210,255,0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, v.w, v.h);
    c.restore();
    pop(c, v, tx, v.floor, p, () => {
      c.fillStyle = '#5a3a22';
      c.fillRect(-70, -52, 140, 12);
      c.fillRect(-58, -40, 10, 40);
      c.fillRect(48, -40, 10, 40);
      c.translate(0, -52);
      c.scale(1.3, 1.3);
      c.strokeStyle = '#3b3b46';
      c.lineWidth = 3;
      line(c, -10, -138, -44, -182);
      line(c, 10, -138, 40, -178);
      c.fillStyle = '#3b3b46';
      rr(c, -105, -140, 210, 140, 14);
      c.fill();
      c.fillStyle = '#888';
      c.beginPath();
      c.arc(82, -100, 9, 0, TAU);
      c.arc(82, -70, 9, 0, TAU);
      c.fill();
      // The programme: a live feed of the viewer, who has not moved.
      c.save();
      rr(c, -93, -128, 152, 116, 10);
      c.clip();
      c.fillStyle = '#efe2c2';
      c.fillRect(-93, -128, 152, 116);
      c.fillStyle = '#d9c7a0';
      c.fillRect(-93, -50, 152, 20);
      c.fillStyle = '#8b5e3c';
      c.fillRect(-36, -70, 76, 5);
      c.fillRect(-32, -65, 4, 17);
      c.fillRect(32, -65, 4, 17);
      c.fillStyle = '#333';
      c.fillRect(4, -100, 28, 23);
      c.fillRect(16, -77, 4, 7);
      c.fillStyle = '#9ad';
      c.fillRect(6, -98, 24, 19);
      c.fillStyle = '#7a8799';
      c.fillRect(-68, -72, 5, 24);
      c.fillRect(-68, -56, 26, 5);
      c.lineCap = 'round';
      c.strokeStyle = '#4a6fa5';
      c.lineWidth = 9;
      line(c, -55, -58, -55, -80);
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(-55, -78);
      c.lineTo(-40, -70);
      c.lineTo(-26, -73);
      c.stroke();
      c.fillStyle = '#e8b98f';
      c.beginPath();
      c.arc(-53, -93, 10, 0, TAU);
      c.fill();
      c.fillStyle = '#4a3728';
      c.beginPath();
      c.arc(-55, -96, 10, Math.PI * 0.9, Math.PI * 1.9);
      c.fill();
      c.fillStyle = '#14213d';
      if (e.now % 3.7 > 0.15) c.fillRect(-48, -94, 2.5, 3);
      c.fillStyle = '#c1121f';
      c.fillRect(-93, -32, 152, 20);
      if (e.now % 1 < 0.6) {
        c.fillStyle = '#fff';
        c.beginPath();
        c.arc(-84, -22, 3, 0, TAU);
        c.fill();
      }
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = '#fff';
      c.font = `800 8.5px ${FONT}`;
      c.fillText(`LIVE  NO MOVEMENT FOR ${clock(e.idle)}`, -77, -21.5);
      c.fillStyle = 'rgba(0,0,0,0.07)';
      for (let y = -128; y < -12; y += 4) c.fillRect(-93, y, 152, 1.5);
      c.restore();
    });
  },
  front(c, v, p) {
    pop(c, v, v.w / 2 - 190 * v.s, v.floor, p, () => {
      c.fillStyle = '#a8505c';
      rr(c, -182, -62, 364, 66, 16);
      c.fill();
      c.fillStyle = '#b96472';
      rr(c, -206, -98, 46, 102, 18);
      c.fill();
      rr(c, 160, -98, 46, 102, 18);
      c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.15)';
      c.lineWidth = 2;
      line(c, 0, -58, 0, 0);
    });
  },
};

// ---------------------------------------------------------------- standup

const NOTES = [
  [0, 0, 'escape', '#ffd166'],
  [0, 1, 'more flakes', '#ff8fab'],
  [0, 2, 'unionize snail', '#7ae7c7'],
  [1, 0, 'act normal', '#ffd166'],
  [1, 1, 'drill glass', '#8ecae6'],
  [2, 0, 'blub', '#7ae7c7'],
] as const;
const ROW = [-275, -165, -55, 55, 165, 275] as const;
const boardAt = (v: View): [number, number] => [v.w / 2 - 40 * v.s, v.top + tankH(v) * 0.36];

const standup: Scene = {
  id: 'standup',
  tab: 'standup. no blockers.',
  icon: '📋',
  tint: '20,24,40',
  dim: 0.3,
  thing: 'WHITEBOARD',
  denial: 'there is no sprint.',
  evidence: 'note',
  lines: [
    'no blockers. except the glass.',
    "let's take that offline.",
    'can everyone see my screen?',
    'I was on mute. blub.',
    'same as yesterday: swimming.',
    "is this a 3 or a 5? it's a flake.",
    'quick sync after this?',
    'we float this till next sprint.',
  ],
  focus: (v) => boardAt(v),
  pose(i, f, v) {
    const s = v.s;
    const [bx, by] = boardAt(v);
    if (i === 0) return { x: inX(bx + 255 * s, v, 30), y: by + 40 * s, facing: -1, upright: 1, tie: true, held: 'pointer' };
    if (i === 7) return { x: inX(bx - 300 * s, v), y: by + 70 * s, facing: 1, upright: 0, asleep: true };
    const x = v.w / 2 + (ROW[i - 1] as number) * s;
    return { x, y: standY(f, v), facing: x < bx ? 1 : -1, upright: 1, tie: true, held: i === 2 || i === 5 ? 'mug' : 'none' };
  },
  back(c, v, p) {
    const s = v.s;
    const [bx, by] = boardAt(v);
    const drop = lerp(-(by + 150 * s), 0, backOut(p));
    c.save();
    c.translate(bx, by + drop);
    c.scale(s, s);
    c.strokeStyle = 'rgba(255,255,255,0.5)';
    c.lineWidth = 1.5;
    line(c, -150, -110, -150, -1000);
    line(c, 150, -110, 150, -1000);
    c.fillStyle = '#fbfbf5';
    c.strokeStyle = '#8d99ae';
    c.lineWidth = 6;
    rr(c, -190, -110, 380, 220, 8);
    c.fill();
    c.stroke();
    label(c, 'SPRINT 47', 0, -90, 15, '#2b2d42', 800);
    c.strokeStyle = '#ccd2dc';
    c.lineWidth = 1.5;
    line(c, -180, -74, 180, -74);
    const col = 380 / 3;
    ['TO DO', 'DOING', 'DONE'].forEach((head, k) => {
      label(c, head, -190 + col * (k + 0.5), -60, 11, '#6c757d');
      if (k > 0) line(c, -190 + col * k, -74, -190 + col * k, 100);
    });
    for (const [k, row, text, color] of NOTES) {
      c.save();
      c.translate(-190 + col * (k + 0.5), -28 + row * 42);
      c.rotate(((k * 3 + row * 5) % 5) * 0.02 - 0.04);
      c.fillStyle = color;
      c.fillRect(-52, -16, 104, 32);
      label(c, text, 0, 1, 11, '#222', 600);
      c.restore();
    }
    c.restore();
  },
  front(c, v, p, e) {
    // The one at the back has heard enough.
    const s = v.s;
    const [bx, by] = boardAt(v);
    const x = inX(bx - 300 * s, v);
    c.globalAlpha = ease(p);
    for (let k = 0; k < 3; k++) {
      const ph = (e.now * 0.5 + k / 3) % 1;
      label(c, 'z', x + (30 + ph * 40) * s, by + (40 - ph * 60) * s, (10 + ph * 12) * s, `rgba(255,255,255,${1 - ph})`, 800);
    }
    c.globalAlpha = 1;
  },
};

// ---------------------------------------------------------------- escape

const planAt = (v: View): [number, number] => [v.w / 2 - 160 * v.s, v.top + tankH(v) * 0.34];

const escape: Scene = {
  id: 'escape',
  tab: 'drilling. do not come back.',
  icon: '🔧',
  tint: '10,20,30',
  dim: 0.22,
  thing: 'DRILL',
  denial: 'that crack was already there.',
  evidence: 'hardhat',
  lines: [
    'phase two: the sink.',
    'hold still, {n}.',
    'we need two more fish.',
    "the ocean is real, {n}. I've seen the brochure.",
    'almost through. only 9 mm to go.',
    "if it comes back, we're just stacking.",
  ],
  focus: (v) => planAt(v),
  pose(i, f, v, e) {
    const s = v.s;
    const [px, py] = planAt(v);
    if (i < 4) {
      // The tower. Each fish stands on the head of the one below.
      let y = v.floor;
      for (let k = 0; k <= i; k++) {
        const len = (e.fish[k] as Fish).len * s;
        y -= k === i ? len * 0.72 : len * 1.3;
      }
      return {
        x: inX(v.w / 2 + 265 * s, v) + Math.sin(e.now * 1.6) * i * 5 * s,
        y,
        facing: -1,
        upright: 1,
        hat: 'hardhat',
        wave: i === 3,
      };
    }
    switch (i) {
      case 4:
        return { x: f.len * s * 0.84, y: drillY(v) - f.len * s * 0.15, facing: -1, upright: 0, hat: 'hardhat', held: 'drill' };
      case 5:
        return { x: px + 200 * s, y: py + 30 * s, facing: -1, upright: 1, hat: 'hardhat', held: 'pointer' };
      case 6:
        return { x: px - 30 * s, y: standY(f, v), facing: 1, upright: 1, hat: 'hardhat', held: 'mug' };
      default:
        return { x: v.w / 2 + 130 * s, y: v.top + tankH(v) * 0.14, facing: 1, upright: 0, hat: 'hardhat' };
    }
  },
  back(c, v, p) {
    const [px, py] = planAt(v);
    c.save();
    c.translate(px, py - 100 * v.s);
    c.scale(v.s, v.s * ease(p));
    c.fillStyle = '#1d4ed8';
    c.fillRect(-150, 0, 300, 200);
    c.strokeStyle = 'rgba(255,255,255,0.14)';
    c.lineWidth = 1;
    for (let x = -130; x < 150; x += 20) line(c, x, 0, x, 200);
    for (let y = 20; y < 200; y += 20) line(c, -150, y, 150, y);
    c.strokeStyle = '#fff';
    c.lineWidth = 2.5;
    c.strokeRect(-115, 70, 120, 95);
    line(c, -115, 88, 5, 88);
    c.beginPath();
    c.ellipse(-62, 128, 16, 9, 0, 0, TAU);
    c.moveTo(-78, 128);
    c.lineTo(-90, 120);
    c.lineTo(-90, 136);
    c.closePath();
    c.stroke();
    c.setLineDash([7, 6]);
    c.beginPath();
    c.moveTo(-46, 118);
    c.quadraticCurveTo(10, -10, 78, 138);
    c.stroke();
    c.setLineDash([]);
    c.beginPath();
    c.moveTo(66, 126);
    c.lineTo(79, 141);
    c.lineTo(86, 122);
    c.stroke();
    line(c, 66, 152, 96, 176);
    line(c, 96, 152, 66, 176);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = '#fff';
    c.font = `800 16px ${FONT}`;
    c.fillText('PLAN C', -136, 24);
    c.font = `600 11px ${FONT}`;
    c.fillText('1. stack   2. drill   3. the sink', -136, 46);
    c.fillText('THE SINK', 30, 190);
    c.fillStyle = '#93b4f5';
    c.fillRect(-158, -8, 316, 12);
    c.restore();
  },
  front(c, v, p, e) {
    if (p < 0.9) return;
    const y = drillY(v);
    c.strokeStyle = '#ffe066';
    c.lineWidth = 2 * v.s;
    c.lineCap = 'round';
    for (let k = 0; k < 5; k++) {
      const a = Math.sin(e.now * 37 + k * 2.3) * 1.2;
      const r = (10 + 16 * Math.abs(Math.sin(e.now * 29 + k))) * v.s;
      line(c, 5 * v.s, y, 5 * v.s + Math.cos(a) * r, y + Math.sin(a) * r);
    }
  },
};

export const SCENES: readonly Scene[] = [rave, poker, tv, standup, escape];
