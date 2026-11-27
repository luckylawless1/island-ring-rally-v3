// audio.js — all sound is synthesised with WebAudio; there are no audio
// files. A low puttering engine whose pitch follows the throttle, wind rush
// that grows with airspeed, a bright chime for a threaded ring, a rising arpeggio
// for a combo, and a soft thud for touchdown.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();

    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 320;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    // Wind: filtered noise.
    const len = ctx.sampleRate * 1.2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter).connect(windGain).connect(ctx.destination);
    noise.start();
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  return {
    unlock: ensure,
    setMuted(m) { muted = m; },
    update(throttle, speed, flying) {
      if (!ctx) return;
      const target = muted ? 0 : flying || throttle > 0.03 ? 0.05 + throttle * 0.075 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.12);
      engineOsc.frequency.setTargetAtTime(48 + throttle * 65 + speed * 0.25, ctx.currentTime, 0.1);
      windGain.gain.setTargetAtTime(muted ? 0 : clamp01(speed / 90) * 0.06, ctx.currentTime, 0.2);
    },
    ring(combo) {
      tone(660, 0.16, 'sine', 0.16);
      tone(990, 0.22, 'sine', 0.14, 0.07);
      if (combo >= 2) tone(1320, 0.26, 'triangle', 0.13, 0.14);
      if (combo >= 4) tone(1760, 0.3, 'triangle', 0.12, 0.21);
    },
    miss() { tone(220, 0.2, 'square', 0.05, 0, 160); },
    touchdown() {
      tone(90, 0.25, 'sine', 0.25, 0, 45);
      tone(1400, 0.05, 'square', 0.03);
    },
    fanfare() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.14, i * 0.13));
    },
    thud() { tone(70, 0.4, 'sine', 0.3, 0, 38); },
  };
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
