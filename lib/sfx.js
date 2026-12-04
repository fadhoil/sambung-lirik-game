// Efek suara sintetis (Web Audio), tanpa file suara.
let ctx;
export const audio = () => {
  if (typeof window === 'undefined') return null;
  ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
};

export function tone(f, d = 0.12, type = 'sine', vol = 0.15, at = 0) {
  if (localStorage.mute === '1') return;
  const a = audio();
  if (!a) return;
  const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d);
}

const S = {
  click: () => tone(700, 0.07, 'triangle', 0.12),
  good: () => { tone(660, 0.1); tone(880, 0.16, 'sine', 0.15, 0.09); },
  bad: () => tone(280, 0.25, 'sawtooth', 0.08),
  emote: () => { tone(988, 0.08, 'triangle', 0.1); tone(1319, 0.14, 'sine', 0.1, 0.07); },
  intro: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'triangle', 0.12, i * 0.09)),
};
export const sfx = n => S[n]?.();
