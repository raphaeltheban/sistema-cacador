// Sons curtos gerados na hora (sem arquivos). Só tocam depois de um toque na tela.
let audio = null;
export let enabled = true;
export const setSound = (on) => { enabled = on; };

const TUNES = { done: [[660, 0, 0.09]], set: [[520, 0, 0.07]], rest: [[880, 0, 0.14], [880, 0.2, 0.14], [1175, 0.4, 0.3]],
  level: [[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.12], [1047, 0.36, 0.4]] };

export function unlock() {
  if (!enabled) return;
  try {
    audio ??= new (window.AudioContext ?? window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume().catch(() => {});
  } catch { /* sem som neste aparelho */ }
}

export function play(name) {
  if (!enabled || !audio) return;
  for (const [freq, delay, len] of TUNES[name]) {
    const t = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.16, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + len + 0.02);
  }
  if (name === 'rest') navigator.vibrate?.([200, 100, 200]);
}
