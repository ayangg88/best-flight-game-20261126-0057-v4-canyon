// Canyon Dawn Run — procedural WebAudio: engine drone, wind rush, chimes.
// No audio files, no network. Everything is synthesised when the player
// first touches a key or button, so headless renders stay silent and safe.

export function buildAudio() {
  let ctx = null, engine = null, engineGain = null, windSrc = null, windGain = null, windFilter = null;
  let started = false;

  function ensure() {
    if (started) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      // Engine: two detuned saws through a lowpass, pitch follows throttle.
      engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 62;
      const engine2 = ctx.createOscillator(); engine2.type = 'sawtooth'; engine2.frequency.value = 93;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
      engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
      engine.connect(lp); engine2.connect(lp); lp.connect(engineGain); engineGain.connect(ctx.destination);
      engine.start(); engine2.start();
      // Wind: looped noise buffer through a bandpass that opens with speed.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      windSrc = ctx.createBufferSource(); windSrc.buffer = buf; windSrc.loop = true;
      windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 500; windFilter.Q.value = 0.6;
      windGain = ctx.createGain(); windGain.gain.value = 0.0;
      windSrc.connect(windFilter); windFilter.connect(windGain); windGain.connect(ctx.destination);
      windSrc.start();
      started = true;
      return true;
    } catch (e) { return false; }
  }

  function blip(freq, dur, type, vol) {
    if (!started) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.18, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur);
  }

  return {
    ensure,
    update(st) {
      if (!started) return;
      const t = ctx.currentTime;
      engine.frequency.setTargetAtTime(55 + st.throttle * 95 + st.speed * 0.35, t, 0.1);
      engineGain.gain.setTargetAtTime(st.onGround && st.throttle < 0.05 ? 0.0 : 0.05 + st.throttle * 0.06, t, 0.1);
      windGain.gain.setTargetAtTime(Math.min(0.14, st.speed * 0.0016), t, 0.15);
      windFilter.frequency.setTargetAtTime(300 + st.speed * 9, t, 0.15);
    },
    ring() { blip(880, 0.35, 'sine', 0.22); setTimeout(() => blip(1318, 0.4, 'sine', 0.18), 90); },
    land() { blip(140, 0.3, 'triangle', 0.25); },
    crash() { blip(70, 0.8, 'sawtooth', 0.3); },
    click() { blip(660, 0.08, 'square', 0.08); },
  };
}
