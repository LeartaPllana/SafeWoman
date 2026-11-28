// Generated tone (no audio files). prime() must run inside a tap so that a delayed
// call is allowed to play sound under browser autoplay policies.
let ctx = null;
let loop = null;
let nodes = [];

export function prime() {
  try {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    ctx ||= new AC();
    ctx.resume?.().catch(() => {});
  } catch { ctx = null; }
}

function burst(start) {
  for (const [offset, freq] of [[0, 784], [0.18, 988], [0.36, 784], [0.54, 988], [1.0, 784], [1.18, 988], [1.36, 784], [1.54, 988]]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, start + offset);
    gain.gain.exponentialRampToValueAtTime(0.25, start + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start + offset);
    osc.stop(start + offset + 0.17);
    nodes.push(osc);
  }
}

/** Resolves true only if the browser reports that audio is actually running. */
export async function startRingtone() {
  stopRingtone();
  prime();
  if (!ctx) return false;
  if (ctx.state !== 'running') {
    await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 300))]);
  }
  if (ctx.state !== 'running') return false;
  stopRingtone();
  const ring = () => { nodes = []; burst(ctx.currentTime + 0.05); globalThis.navigator?.vibrate?.([400, 200, 400]); };
  ring();
  loop = setInterval(ring, 3200);
  return true;
}

export function stopRingtone() {
  clearInterval(loop);
  loop = null;
  for (const n of nodes) { try { n.stop(); } catch { /* already stopped */ } }
  nodes = [];
  try { globalThis.navigator?.vibrate?.(0); } catch { /* unsupported */ }
}
