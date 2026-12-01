// Perfectly Normal Fishtank. The fish act like fish while the viewer moves the pointer. Once it is still, or gone,
// one of them checks, and then they get on with their real lives until the pointer moves again.
import './style.css';
import * as audio from './audio';
import { BEAT, Fish, drawFish, retarget, snap, updateFish, type Held } from './fish';
import { SCENES, drillY, type Env, type Evidence, type Scene, type SceneId } from './scenes';
import { drawBackdrop, drawFloor, drawGlass, drawSnail } from './tank';
import { FONT, TAU, backOut, clamp, ease, pick, rand, rr, type View } from './util';

const TITLE = 'Perfectly Normal Fishtank';
const IDLE = 4.2; // seconds of stillness before they dare
const CHECK_LEN = 3.4;
const SCENE_LEN = 22;
const PANIC_LEN = 1.1;

function must<T extends Element>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (el === null) throw new Error(`Missing ${selector} in index.html`);
  return el;
}

const canvas = must<HTMLCanvasElement>('#tank');
const ctx = canvas.getContext('2d');
if (ctx === null) throw new Error('No 2d canvas');
const c: CanvasRenderingContext2D = ctx;
const view: View = { w: 0, h: 0, s: 1, top: 0, sandTop: 0, floor: 0 };

const fish: Fish[] = [
  new Fish('Gerald', 98, { body: '#ff8a3c', belly: '#ffd9a8', fin: '#e8611a', pattern: 'stripes' }, 20),
  new Fish('Brenda', 84, { body: '#ff6fa5', belly: '#ffc7dc', fin: '#d94c84', pattern: 'plain' }, 320),
  new Fish('Kevin', 76, { body: '#ffd23f', belly: '#fff3b0', fin: '#e0a800', pattern: 'spots' }, 55),
  new Fish('Dolores', 90, { body: '#9b7bff', belly: '#d9ceff', fin: '#7350e0', pattern: 'plain' }, 265),
  new Fish('Stefan', 72, { body: '#3fd6a4', belly: '#c0f7e2', fin: '#1fa87c', pattern: 'stripes' }, 150),
  new Fish('Halina', 82, { body: '#f0524f', belly: '#ffb9ad', fin: '#c23330', pattern: 'plain' }, 0),
  new Fish('Bartek', 68, { body: '#5aa9ff', belly: '#d3e8ff', fin: '#2f7fe0', pattern: 'spots' }, 200),
  new Fish('Mr. Pickles', 88, { body: '#b6e04a', belly: '#ecf8b8', fin: '#86b020', pattern: 'plain' }, 90),
];

const INNOCENT = [
  'blub.',
  'glub.',
  'just fish things.',
  'ah, water.',
  'swimming. as fish do.',
  'I love being a fish.',
  'normal day.',
  'you can look away now.',
  "don't you have other tabs?",
  "we're fine. really. go.",
  'nothing to see here.',
];
const SUSPECT = [
  'we were just swimming.',
  'blub blub. (normally)',
  'nothing happened.',
  'hello, big face.',
  'you saw nothing.',
  'la la la.',
  'what? we live here.',
];
const CAUGHT = ["IT'S BACK!", 'ACT NATURAL!', 'FISH POSITIONS!', 'EVERYBODY SWIM!'];
const ABORT = ['IT MOVED!', 'abort! abort!', 'never mind!!'];
const CHECK = {
  idle: ['it stopped moving.', '...hello?', "it's asleep. GO GO GO!"],
  left: ['it left.', 'checking...', 'coast is clear. GO!'],
  unknown: ['is anyone there?', '...hello?', 'nobody. GO GO GO!'],
} as const;
const REPORT = [
  '{a} opened a casino behind the castle. {a} is the house.',
  '{a} and {b} got the glass drill out again.',
  'Sprint 47 was planned. Nothing was estimated.',
  '{a} did an impression of you. It was accurate.',
  'The filter was used as a DJ booth for {n} minutes.',
  "{a} watched {n} episodes of 'Humans: A Closer Look'.",
  '{a} lost {n} flakes to {b} and is not talking about it.',
  "A vote was held. You are still called 'the big face'.",
  '{a} tried to order pizza. Could not reach the buttons.',
  '{a} stood on {b} to see over the rim. Saw a sink.',
  '{b} asked what a weekend is. Nobody knew.',
  'The disco ball was lowered {n} times.',
];

// ---------------------------------------------------------------- state

type Mode = 'watched' | 'checking' | 'secret' | 'panic';
let mode: Mode = 'watched';
let modeT = 0;
let now = 0; // seconds of animation, not wall time: it stops while the tab is hidden
let lastTs = 0;
let lastActive = 2;
let nextLineAt = 6;
let suspectUntil = -1;
let denial: string | null = null;
let sceneIdx = 0;
let sceneP = 0;
let sceneT = 0;
let switching = false;
let lookout = 0;
let checkStep = 0;
let checkFacing: 1 | -1 = 1;
let checkLook: [number, number] = [0, 0];
let checkLines: readonly string[] = CHECK.unknown;
let noPanicBefore = 0;
let flash = 0;
let crack = 0;
let beatNo = -1;
let frozen = false; // ?peek=<scene> holds one scene still, for screenshots
const pointer = { x: 0, y: 0, known: false, inside: false };

interface Speech { fish: Fish; text: string; t0: number; dur: number; shout: boolean }
interface Bubble { x: number; y: number; r: number; vy: number; ph: number }
interface Item { kind: Evidence; x: number; y: number; rot: number; spin: number; born: number; hue: number }
const speech: Speech[] = [];
const bubbles: Bubble[] = [];
const items: Item[] = [];

const seen = new Set<SceneId>();
const store = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Private windows may refuse. The page works without it.
    }
  },
};

// ---------------------------------------------------------------- page furniture

const countEl = must<HTMLElement>('#placard-count');
const ruleEl = must<HTMLElement>('#placard-rule');
const reportEl = must<HTMLElement>('#report');
const soundEl = must<HTMLButtonElement>('#sound');

function renderPlacard(): void {
  const coarse = matchMedia('(pointer: coarse)').matches;
  ruleEl.textContent = `Residents behave normally at all times. ${coarse ? 'Do not stop tapping the glass.' : 'Do not hold your cursor still.'} Do not look away.`;
  countEl.hidden = seen.size === 0;
  countEl.textContent =
    seen.size === SCENES.length
      ? `Incidents on record: ${seen.size} of ${SCENES.length}. You know too much.`
      : `Incidents on record: ${seen.size} of ${SCENES.length}`;
}

function witness(id: SceneId): void {
  if (seen.has(id)) return;
  seen.add(id);
  store.set('pnf.seen', [...seen].join(','));
  renderPlacard();
}

function setIcon(emoji: string): void {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">${emoji}</text></svg>`;
  must<HTMLLinkElement>('link[rel="icon"]').href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function duration(sec: number): string {
  if (sec < 60) return `${Math.round(sec)} s`;
  if (sec < 3600) return `${Math.floor(sec / 60)} min ${Math.round(sec % 60)} s`;
  if (sec < 86400) return `${Math.floor(sec / 3600)} h ${Math.floor((sec % 3600) / 60)} min`;
  return `${Math.floor(sec / 86400)} days`;
}

function showReport(awaySec: number): void {
  const count = clamp(2 + Math.floor(Math.log2(awaySec / 10 + 1)), 2, 5);
  const pool = [...REPORT].sort(() => Math.random() - 0.5).slice(0, count);
  const list = must<HTMLElement>('#report-list');
  list.replaceChildren();
  const long = awaySec > 20 * 3600;
  pool
    .map(() => Date.now() - awaySec * 1000 * rand(0.05, 0.95))
    .sort((a, b) => a - b)
    .forEach((at, i) => {
      const a = pick(fish);
      const b = pick(fish.filter((f) => f !== a));
      const text = (pool[i] as string)
        .replaceAll('{a}', a.name)
        .replaceAll('{b}', b.name)
        .replaceAll('{n}', String(2 + Math.floor(rand(11))));
      const row = document.createElement('li');
      const time = document.createElement('time');
      time.textContent = new Date(at).toLocaleString([], long ? { weekday: 'short', hour: '2-digit', minute: '2-digit' } : { hour: '2-digit', minute: '2-digit' });
      row.append(time, text);
      list.append(row);
    });
  must<HTMLElement>('#report-away').textContent = `While you were away (${duration(awaySec)})`;
  reportEl.hidden = false;
}

// ---------------------------------------------------------------- the fish, talking

function say(f: Fish, text: string, dur = 2.4, shout = false): void {
  for (let i = speech.length - 1; i >= 0; i--) if ((speech[i] as Speech).fish === f) speech.splice(i, 1);
  if (speech.length >= 3) speech.shift();
  const other = pick(fish.filter((o) => o !== f));
  speech.push({ fish: f, text: text.replaceAll('{n}', other.name), t0: now, dur, shout });
}

function puff(x: number, y: number, n: number, spread: number): void {
  for (let i = 0; i < n; i++) {
    bubbles.push({ x: x + rand(-spread, spread), y: y + rand(-spread, spread) * 0.6, r: rand(2, 7) * view.s, vy: rand(40, 120) * view.s, ph: rand(TAU) });
  }
}

function drop(kind: Evidence, x: number, y: number, hue = 0): void {
  items.push({ kind, x, y, rot: rand(TAU), spin: rand(-2, 2), born: now, hue });
}

const HELD_AS: Partial<Record<Held, Evidence>> = { glow: 'glow', cards: 'card', popcorn: 'popcorn' };

// ---------------------------------------------------------------- the director

function env(): Env {
  return { now, idle: Math.max(0, now - lastActive), fish };
}

function startChecking(): void {
  mode = 'checking';
  modeT = 0;
  checkStep = 0;
  suspectUntil = -1;
  lookout = (lookout + 1 + Math.floor(rand(3))) % fish.length;
  const f = fish[lookout] as Fish;
  const aimed = pointer.known && pointer.inside;
  checkLines = !pointer.known ? CHECK.unknown : pointer.inside ? CHECK.idle : CHECK.left;
  checkLook = aimed ? [pointer.x, pointer.y] : [view.w / 2, view.top + (view.sandTop - view.top) * 0.45];
  checkFacing = checkLook[0] >= f.x ? 1 : -1;
  say(f, checkLines[0] as string, 1.5);
}

function startSecret(): void {
  mode = 'secret';
  modeT = 0;
  sceneT = 0;
  sceneP = 0;
  switching = false;
  beatNo = -1;
}

function panic(): void {
  const scene = SCENES[sceneIdx] as Scene;
  const caught = mode === 'secret' && sceneP > 0.3;
  mode = 'panic';
  modeT = 0;
  flash = 1;
  suspectUntil = now + PANIC_LEN + 7;
  denial = caught ? scene.denial : null;
  speech.length = 0;
  const keeper = caught ? pick(fish) : null;
  for (const f of fish) {
    const kind = HELD_AS[f.held];
    f.lingerUntil = f === keeper ? now + PANIC_LEN + 1.6 : -1;
    if (caught && f !== keeper && kind !== undefined && Math.random() < 0.6) drop(kind, f.x, f.y, f.hue);
    f.pose = null;
    f.boost = 1;
    f.slow = 1;
    f.sweatUntil = now + 5;
    retarget(f, now, view, true);
  }
  if (caught) {
    const [fx, fy] = scene.focus(view);
    for (let i = 0; i < 3; i++) drop(scene.evidence, fx + rand(-160, 160) * view.s, fy + rand(-40, 60) * view.s, rand(360));
    puff(fx, fy, 50, 220 * view.s);
    puff(view.w / 2, view.floor - 60 * view.s, 40, 260 * view.s);
    say(pick(fish), Math.random() < 0.5 ? `HIDE THE ${scene.thing}!` : pick(CAUGHT), 1.2, true);
  } else {
    say(fish[lookout] as Fish, pick(ABORT), 1.1, true);
  }
  audio.scratch();
}

function activity(): void {
  lastActive = now;
  if (frozen) return;
  if ((mode === 'checking' || mode === 'secret') && now >= noPanicBefore) panic();
}

// They take a hint: the pointer leaving, or the window losing focus, counts as most of the wait.
function hurry(): void {
  lastActive = Math.min(lastActive, now - (IDLE - 1));
}

function update(dt: number): void {
  modeT += dt;
  const scene = SCENES[sceneIdx] as Scene;
  const e = env();

  if (mode === 'watched') {
    if (!frozen && now - lastActive > IDLE) startChecking();
    else if (now > nextLineAt) {
      const suspect = now < suspectUntil;
      say(pick(fish), denial ?? pick(suspect ? SUSPECT : INNOCENT), suspect ? 1.8 : 2.6);
      denial = null;
      nextLineAt = now + (suspect ? rand(1.3, 2) : rand(7, 13));
    }
  } else if (mode === 'checking') {
    const f = fish[lookout] as Fish;
    const len = f.len * view.s;
    f.pose = {
      x: clamp(checkLook[0] - checkFacing * len * 0.92, len, view.w - len),
      y: clamp(checkLook[1] + len * 0.05, view.top + len, view.sandTop - len * 0.4),
      facing: checkFacing,
      upright: 0,
      zoom: 1.5,
    };
    if (modeT > 1.3 && checkStep === 0) {
      checkStep = 1;
      say(f, checkLines[1] as string, 1.2);
    }
    if (modeT > 2.6 && checkStep === 1) {
      checkStep = 2;
      say(f, checkLines[2] as string, 1.1, true);
      audio.blip();
    }
    if (modeT > CHECK_LEN) startSecret();
  } else if (mode === 'secret') {
    if (switching) {
      sceneP -= dt / 0.45;
      if (sceneP <= 0) {
        sceneP = 0;
        sceneIdx = (sceneIdx + 1) % SCENES.length;
        sceneT = 0;
        switching = false;
        beatNo = -1;
      }
    } else {
      sceneP = Math.min(1, sceneP + dt / 0.6);
      sceneT += dt;
      if (sceneT > 2.5) witness(scene.id);
      if (sceneT > SCENE_LEN && !frozen) switching = true;
    }
    const playing = SCENES[sceneIdx] as Scene;
    fish.forEach((f, i) => (f.pose = playing.pose(i, f, view, e)));
    if (playing.id === 'escape') crack = Math.min(1, crack + dt * 0.035);
    if (playing.id === 'rave') {
      const n = Math.floor(sceneT / (BEAT / 2));
      if (n !== beatNo) {
        beatNo = n;
        if (n % 2 === 0) audio.kick();
        else audio.bass(Math.floor(n / 8));
      }
    }
    if (now > nextLineAt && sceneP > 0.9) {
      say(pick(fish.filter((f) => !f.asleep)), pick(playing.lines), 2.3);
      nextLineAt = now + rand(2.2, 3.2);
    }
  } else {
    sceneP = Math.max(0, sceneP - dt / 0.2);
    if (modeT > PANIC_LEN) {
      mode = 'watched';
      modeT = 0;
      nextLineAt = now + 0.2;
      sceneIdx = denial === null ? sceneIdx : (sceneIdx + 1) % SCENES.length;
    }
  }

  const checking = mode === 'checking';
  const spot = fish[lookout] as Fish;
  const focus = (SCENES[sceneIdx] as Scene).focus(view);
  fish.forEach((f, i) => {
    f.slow = checking && i !== lookout ? 0.2 : 1;
    f.eye = mode === 'panic' ? 1.45 : now < suspectUntil ? 1.15 : 1;
    const dir = f.face >= 0 ? 1 : -1;
    if (checking && i === lookout) {
      // Stare at the pointer, then left, then right, then back.
      const glance = modeT > 1.3 && modeT < 1.95 ? -600 : modeT >= 1.95 && modeT < 2.6 ? 600 : 0;
      f.lookX = glance === 0 ? checkLook[0] : f.x + glance;
      f.lookY = glance === 0 ? checkLook[1] : f.y;
    } else if (checking) {
      f.lookX = spot.x;
      f.lookY = spot.y;
    } else if (mode === 'secret') {
      f.lookX = focus[0];
      f.lookY = focus[1];
    } else if (pointer.known && pointer.inside) {
      f.lookX = pointer.x;
      f.lookY = pointer.y;
    } else {
      f.lookX = f.x + dir * 300;
      f.lookY = f.y + 20;
    }
    // The one who kept the evidence notices, late.
    if (f.pose === null && f.lingerUntil > 0 && now > f.lingerUntil) {
      const kind = HELD_AS[f.held] ?? (f.hat === 'hardhat' ? 'hardhat' : undefined);
      if (kind !== undefined) {
        drop(kind, f.x, f.y, f.hue);
        say(f, '...oh.', 1.2);
      }
      f.lingerUntil = -1;
    }
    updateFish(f, dt, now, view);
  });

  if (Math.random() < dt * 5) bubbles.push({ x: view.w * 0.945 + rand(-6, 6) * view.s, y: view.sandTop, r: rand(2, 6) * view.s, vy: rand(50, 90) * view.s, ph: rand(TAU) });
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i] as Bubble;
    b.y -= b.vy * dt;
    b.x += Math.sin(now * 3 + b.ph) * 12 * view.s * dt;
    if (b.y < view.top) bubbles.splice(i, 1);
  }
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i] as Item;
    if (it.y < view.floor + 8 * view.s) {
      it.y += 34 * view.s * dt;
      it.x += Math.sin(now * 2 + it.born) * 16 * view.s * dt;
      it.rot += it.spin * dt;
    }
    if (now - it.born > 14) items.splice(i, 1);
  }
  for (let i = speech.length - 1; i >= 0; i--) {
    const sp = speech[i] as Speech;
    if (now > sp.t0 + sp.dur) speech.splice(i, 1);
  }
  flash = Math.max(0, flash - dt * 4);
}

// ---------------------------------------------------------------- drawing

function drawItem(it: Item): void {
  const s = view.s;
  c.save();
  c.translate(it.x, it.y);
  c.rotate(it.rot);
  c.scale(s, s);
  c.globalAlpha = clamp((it.born + 14 - now) / 2, 0, 1);
  c.strokeStyle = 'rgba(8,24,48,0.4)';
  c.lineWidth = 1.2;
  switch (it.kind) {
    case 'glow':
      c.strokeStyle = `hsl(${it.hue},100%,65%)`;
      c.shadowColor = c.strokeStyle;
      c.shadowBlur = 12;
      c.lineWidth = 4;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-13, 0);
      c.lineTo(13, 0);
      c.stroke();
      break;
    case 'card':
      c.fillStyle = '#fff';
      rr(c, -8, -11, 16, 22, 2.5);
      c.fill();
      c.stroke();
      c.fillStyle = '#d7263d';
      c.fillRect(-3, -3, 6, 6);
      break;
    case 'popcorn':
      c.fillStyle = '#ffe9a3';
      for (const [x, y] of [[-5, 2], [4, 3], [0, -4]] as const) {
        c.beginPath();
        c.arc(x, y, 5, 0, TAU);
        c.fill();
        c.stroke();
      }
      break;
    case 'note':
      c.fillStyle = '#ffd166';
      c.fillRect(-10, -10, 20, 20);
      c.strokeStyle = 'rgba(0,0,0,0.4)';
      c.beginPath();
      c.moveTo(-6, -3);
      c.lineTo(6, -3);
      c.moveTo(-6, 3);
      c.lineTo(3, 3);
      c.stroke();
      break;
    case 'hardhat':
      c.fillStyle = '#ffcf33';
      c.beginPath();
      c.arc(0, 2, 12, Math.PI, 0);
      c.closePath();
      c.fill();
      c.stroke();
      c.strokeStyle = '#d99a00';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-15, 2);
      c.lineTo(15, 2);
      c.stroke();
      break;
  }
  c.restore();
}

function drawSpeech(sp: Speech): void {
  const f = sp.fish;
  const s = view.s;
  const k = backOut((now - sp.t0) / 0.18) * clamp((sp.t0 + sp.dur - now) / 0.15, 0, 1);
  if (k <= 0.01) return;
  const size = Math.max(12, 15 * s) * (sp.shout ? 1.25 : 1);
  c.font = `${sp.shout ? 800 : 600} ${size}px ${FONT}`;
  const words = sp.text.split(' ');
  const rows = [sp.text];
  if (sp.text.length > 24) {
    // Two rows, split at the space nearest the middle.
    let best = 1;
    for (let i = 1; i < words.length; i++) {
      const left = words.slice(0, i).join(' ').length;
      if (Math.abs(left - sp.text.length / 2) < Math.abs(words.slice(0, best).join(' ').length - sp.text.length / 2)) best = i;
    }
    rows.splice(0, 1, words.slice(0, best).join(' '), words.slice(best).join(' '));
  }
  const pad = size * 0.6;
  const w = Math.max(...rows.map((r) => c.measureText(r).width)) + pad * 2;
  const h = rows.length * size * 1.25 + pad * 1.1;
  const len = f.len * s * f.zoom;
  const ax = f.x;
  const ay = f.y - (f.upright > 0.5 ? len * 0.62 : len * 0.42) - f.bounce * s * 0.5 - 8 * s;
  const bx = clamp(ax - w / 2, 6, Math.max(6, view.w - w - 6));
  const by = Math.max(view.top + 4, ay - h - 10 * s);
  const tx = clamp(ax, bx + 14, bx + w - 14);
  c.save();
  c.translate(tx, by + h);
  c.scale(k, k);
  c.translate(-tx, -(by + h));
  c.fillStyle = '#fff';
  c.strokeStyle = 'rgba(8,24,48,0.3)';
  c.lineWidth = 1.5;
  rr(c, bx, by, w, h, Math.min(14, h / 2));
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(tx - 7, by + h - 1);
  c.lineTo(tx, by + h + 9 * s);
  c.lineTo(tx + 7, by + h - 1);
  c.fill();
  c.fillStyle = sp.shout ? '#c1121f' : '#14213d';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  rows.forEach((row, i) => c.fillText(row, bx + w / 2, by + pad * 0.55 + size * 0.62 + i * size * 1.25));
  c.restore();
}

function draw(): void {
  const scene = SCENES[sceneIdx] as Scene;
  const e = env();
  drawBackdrop(c, view, now);
  drawFloor(c, view, now);
  if (sceneP > 0) {
    c.fillStyle = `rgba(${scene.tint},${scene.dim * ease(sceneP)})`;
    c.fillRect(0, 0, view.w, view.h);
    scene.back(c, view, sceneP, e);
  }
  for (const it of items) drawItem(it);
  for (const f of [...fish].sort((a, b) => a.zoom - b.zoom)) drawFish(c, f, now, view.s);
  if (sceneP > 0) scene.front(c, view, sceneP, e);
  drawSnail(c, view, now);
  c.strokeStyle = 'rgba(255,255,255,0.55)';
  c.lineWidth = 1.2;
  for (const b of bubbles) {
    c.beginPath();
    c.arc(b.x, b.y, b.r, 0, TAU);
    c.stroke();
  }
  for (const sp of speech) drawSpeech(sp);
  drawGlass(c, view, crack, mode === 'watched' || mode === 'panic', drillY(view), flash);
}

function frame(ts: number): void {
  const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
  lastTs = ts;
  now += dt;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- wiring

function resize(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  view.s = clamp(Math.min(view.w / 700, view.h / 640, Math.sqrt(view.w * view.h) / 900), 0.42, 1.5);
  view.top = 8 + 26 * view.s;
  view.sandTop = view.h - Math.max(56, view.h * 0.14);
  view.floor = view.sandTop + 14 * view.s;
  for (const f of fish) retarget(f, now, view);
}

// Put every fish on its mark at once, with the furniture out: for the return to a hidden tab, and for ?peek.
function stage(index: number): void {
  sceneIdx = index;
  mode = 'secret';
  modeT = 0;
  sceneP = 1;
  sceneT = 3;
  switching = false;
  speech.length = 0;
  const scene = SCENES[sceneIdx] as Scene;
  const e = env();
  fish.forEach((f, i) => snap(f, scene.pose(i, f, view, e)));
  nextLineAt = now + 0.3;
}

addEventListener('resize', resize);
addEventListener('pointermove', (ev) => {
  const moved = Math.hypot(ev.clientX - pointer.x, ev.clientY - pointer.y);
  const first = !pointer.known || !pointer.inside;
  pointer.x = ev.clientX;
  pointer.y = ev.clientY;
  pointer.known = true;
  pointer.inside = true;
  if (first || moved > 2) activity();
});
addEventListener('pointerdown', (ev) => {
  pointer.x = ev.clientX;
  pointer.y = ev.clientY;
  pointer.known = true;
  pointer.inside = true;
  activity();
});
addEventListener('keydown', activity);
addEventListener('wheel', activity, { passive: true });
addEventListener('blur', hurry);
document.documentElement.addEventListener('mouseleave', () => {
  pointer.inside = false;
  hurry();
});

// While the tab is hidden the animation is stopped, but the tab title is not, and it tells on them.
let hiddenAt = 0;
let hiddenFrom = 0;
let hiddenTimer = 0;
const hiddenScene = (sec: number): number => (hiddenFrom + Math.floor(Math.max(0, sec - 6) / 6)) % SCENES.length;

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenAt = Date.now();
    hiddenFrom = sceneIdx;
    store.set('pnf.lastSeen', String(hiddenAt));
    hiddenTimer = window.setInterval(() => {
      const sec = (Date.now() - hiddenAt) / 1000;
      if (sec < 2) return;
      if (sec < 4) document.title = 'psst. is it gone?';
      else if (sec < 6) document.title = "it's gone. GO GO GO";
      else {
        const scene = SCENES[hiddenScene(sec)] as Scene;
        document.title = `${scene.icon} ${scene.tab}`;
        setIcon(scene.icon);
      }
    }, 1000);
    return;
  }
  clearInterval(hiddenTimer);
  document.title = TITLE;
  setIcon('🐟');
  const away = (Date.now() - hiddenAt) / 1000;
  if (frozen || away < 6) return;
  // Caught in the middle of it. They get a moment before they can react.
  stage(hiddenScene(away));
  lastActive = now - IDLE;
  noPanicBefore = now + 0.8;
  showReport(away);
});
addEventListener('pagehide', () => store.set('pnf.lastSeen', String(Date.now())));

must<HTMLButtonElement>('#report-close').addEventListener('click', () => (reportEl.hidden = true));
soundEl.addEventListener('click', () => {
  const on = audio.toggle();
  soundEl.textContent = on ? 'Sound: on' : 'Sound: off';
  soundEl.setAttribute('aria-pressed', String(on));
});

for (const id of (store.get('pnf.seen') ?? '').split(',')) {
  if (SCENES.some((sc) => sc.id === id)) seen.add(id as SceneId);
}
resize();
for (const f of fish) {
  f.x = rand(view.w * 0.1, view.w * 0.9);
  f.y = rand(view.top + 60 * view.s, view.sandTop - 60 * view.s);
  f.face = f.faceTarget = Math.random() < 0.5 ? 1 : -1;
}
renderPlacard();
setIcon('🐟');

const peek = new URLSearchParams(location.search).get('peek');
const peekIdx = SCENES.findIndex((sc) => sc.id === peek);
if (peekIdx >= 0) {
  frozen = true;
  stage(peekIdx);
  if (peek === 'escape') crack = 0.7;
} else {
  const lastSeen = Number(store.get('pnf.lastSeen'));
  const gone = (Date.now() - lastSeen) / 1000;
  if (lastSeen > 0 && gone > 120) showReport(gone);
}

requestAnimationFrame((ts) => {
  lastTs = ts;
  requestAnimationFrame(frame);
});
