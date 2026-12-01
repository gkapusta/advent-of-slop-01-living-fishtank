// Optional sound, off until the button is pressed. Everything goes through a low-pass filter: it is under water.
let ac: AudioContext | null = null;
let out: GainNode | null = null;
let enabled = false;

export function toggle(): boolean {
  enabled = !enabled;
  if (enabled && ac === null) {
    ac = new AudioContext();
    const muffle = ac.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = 750;
    out = ac.createGain();
    out.gain.value = 0.6;
    out.connect(muffle);
    muffle.connect(ac.destination);
  }
  if (ac !== null) void (enabled ? ac.resume() : ac.suspend());
  return enabled;
}

function tone(type: OscillatorType, from: number, to: number, dur: number, vol: number, delay = 0): void {
  if (!enabled || ac === null || out === null) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(out);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

const BASS = [55, 55, 65.41, 49] as const;

export const kick = (): void => tone('sine', 140, 42, 0.26, 0.9);
export const bass = (bar: number): void => {
  const note = BASS[bar % BASS.length] as number;
  tone('sawtooth', note, note, 0.16, 0.22);
};
export const blip = (): void => {
  tone('sine', 660, 660, 0.08, 0.25);
  tone('sine', 990, 990, 0.12, 0.25, 0.09);
};
export const scratch = (): void => tone('sawtooth', 900, 60, 0.3, 0.4);
