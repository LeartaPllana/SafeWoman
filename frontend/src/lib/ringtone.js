// Original chime. Prime audio from the tap that starts or unmutes the call.
const CHIME = [
  [0, 783.99], [0.11, 1046.5], [0.22, 1318.51], [0.36, 1046.5],
  [0.68, 880], [0.79, 1174.66], [0.90, 1396.91], [1.04, 1174.66],
];
let ctx = null;
let loop = null;
let generation = 0;
const tones = new Set();

export function prime() {
  try {
    const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioContext) return;
    ctx ||= new AudioContext();
    ctx.resume().catch(() => {});
  } catch { ctx = null; }
}

function vibrate(pattern) {
  try { globalThis.navigator?.vibrate?.(pattern); } catch { /* optional on supported devices */ }
}

function chime(context, start) {
  for (const [offset, frequency] of CHIME) {
    const time = start + offset;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'triangle';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.22, time + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.26);
    osc.connect(gain).connect(context.destination);
    tones.add(osc);
    osc.onended = () => { tones.delete(osc); osc.disconnect(); gain.disconnect(); };
    osc.start(time);
    osc.stop(time + 0.3);
  }
}

/** Resolves true only if the browser is running the ringtone audio. */
export async function startRingtone() {
  stopRingtone();
  const attempt = generation;
  prime();
  const context = ctx;
  if (!context) return false;
  if (context.state !== 'running') {
    await Promise.race([context.resume().catch(() => {}), new Promise((resolve) => setTimeout(resolve, 300))]);
  }
  if (context.state !== 'running' || attempt !== generation) return false;
  const ring = () => {
    chime(context, context.currentTime + 0.04);
    vibrate([260, 160, 260]);
  };
  ring();
  loop = setInterval(ring, 3100);
  return true;
}

export function stopRingtone() {
  generation += 1;
  clearInterval(loop);
  loop = null;
  for (const tone of tones) { try { tone.stop(); } catch { /* already stopped */ } }
  tones.clear();
  vibrate(0);
}
