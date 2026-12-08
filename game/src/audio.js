// Every sound is synthesized with WebAudio: no audio files. A whistle, a kick thump, a
// pass tick, and a crowd that swells into a cheer when a goal goes in.
export function createAudio() {
  return { ctx: null, crowd: null, crowdGain: null, muted: false };
}

/** Start the audio context (call from a user gesture) and begin the low crowd bed. */
export function startAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audio.ctx = new Ctx();
    // The crowd bed: looped filtered noise, quiet until a goal swells it.
    const len = audio.ctx.sampleRate * 2;
    const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = audio.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 500;
    filter.Q.value = 0.6;
    audio.crowdGain = audio.ctx.createGain();
    audio.crowdGain.gain.value = 0.015;
    noise.connect(filter).connect(audio.crowdGain).connect(audio.ctx.destination);
    noise.start();
    audio.crowd = noise;
  } catch {
    audio.ctx = null;
  }
}

function blip(audio, freq, dur, type, gainValue, slideTo) {
  if (!audio.ctx || audio.muted) return;
  try {
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audio.ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audio.ctx.currentTime + dur);
    gain.gain.setValueAtTime(gainValue, audio.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + dur);
    osc.connect(gain).connect(audio.ctx.destination);
    osc.start();
    osc.stop(audio.ctx.currentTime + dur);
  } catch { /* a sound failing must never stop the game */ }
}

/** A referee's whistle: one blast, or three for full time. */
export function playWhistle(audio, blasts = 1) {
  if (!audio.ctx) return;
  for (let i = 0; i < blasts; i += 1) {
    const at = audio.ctx.currentTime + i * 0.45;
    try {
      const osc = audio.ctx.createOscillator();
      const gain = audio.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2300, at);
      osc.frequency.linearRampToValueAtTime(2600, at + 0.08);
      osc.frequency.linearRampToValueAtTime(2300, at + 0.3);
      gain.gain.setValueAtTime(0.06, at);
      gain.gain.setValueAtTime(0.06, at + 0.3);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.38);
      osc.connect(gain).connect(audio.ctx.destination);
      osc.start(at);
      osc.stop(at + 0.4);
    } catch { /* ignore */ }
  }
}

/** The thump of a boot on the ball; harder for a shot than a pass. */
export function playKick(audio, power = 0.5) {
  blip(audio, 140, 0.12, 'sine', 0.15 + power * 0.25, 55);
}

/** A short tick when a pass leaves a foot. */
export function playPass(audio) {
  blip(audio, 700, 0.06, 'triangle', 0.08, 500);
}

/** The crowd erupts: the bed swells, then settles back over a few seconds. */
export function playCheer(audio) {
  if (!audio.ctx || !audio.crowdGain) return;
  try {
    const now = audio.ctx.currentTime;
    audio.crowdGain.gain.cancelScheduledValues(now);
    audio.crowdGain.gain.setValueAtTime(audio.crowdGain.gain.value, now);
    audio.crowdGain.gain.linearRampToValueAtTime(0.22, now + 0.15);
    audio.crowdGain.gain.linearRampToValueAtTime(0.05, now + 2.5);
    audio.crowdGain.gain.linearRampToValueAtTime(0.015, now + 5);
  } catch { /* ignore */ }
  blip(audio, 880, 0.5, 'sine', 0.05, 1320);
}
