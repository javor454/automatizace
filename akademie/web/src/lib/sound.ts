// Tiny synthesized sound effects (no audio files, AK-UI-12).
let ctx: AudioContext | null = null;
let enabled = true;

export const setSoundEnabled = (on: boolean) => { enabled = on; };

function tone(freq: number, start: number, duration: number, type: OscillatorType = 'sine', gain = 0.12) {
  ctx ??= new AudioContext();
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0, ctx.currentTime + start);
  g.gain.linearRampToValueAtTime(gain, ctx.currentTime + start + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration);
  osc.connect(g).connect(ctx.destination);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + duration + 0.05);
}

export function play(kind: 'click' | 'success' | 'badge' | 'bug' | 'level' | 'oops') {
  if (!enabled) return;
  try {
    if (kind === 'click') tone(880, 0, 0.08, 'triangle', 0.05);
    if (kind === 'success') [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.25, 'triangle'));
    if (kind === 'badge') [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.4, 'sine', 0.15));
    if (kind === 'level') [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.08, 0.35, 'square', 0.06));
    if (kind === 'bug') { tone(300, 0, 0.12, 'sawtooth', 0.06); [660, 880].forEach((f, i) => tone(f, 0.15 + i * 0.1, 0.25)); }
    if (kind === 'oops') [330, 262].forEach((f, i) => tone(f, i * 0.15, 0.25, 'triangle', 0.08));
  } catch {
    // Audio may be blocked until the first user gesture; ignore.
  }
}
