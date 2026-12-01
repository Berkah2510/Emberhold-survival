// All the sound, and none of it heard until the first gesture (browsers insist). Every effect is a
// couple of oscillators and a gain envelope: a low thunk for chopping, a bright pluck for berries,
// a soft gravelly growl for wolves, a munch for eating, a rising sting at nightfall and a gentle
// crackle that loops under the fire. Nothing is sampled; nothing is fetched.
const MASTER_VOLUME = 0.35;

export function createAudio() {
  let ctx = null;
  let master = null;
  let fireGain = null;
  let fireSource = null;
  let muted = false;

  function ensure() {
    if (ctx !== null) return ctx;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = MASTER_VOLUME;
    master.connect(ctx.destination);
    return ctx;
  }

  function now() {
    return ctx.currentTime;
  }

  function blip(freq, duration, type, volume, slideTo) {
    if (ctx === null || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    const t = now();
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + duration);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  function noiseBurst(duration, volume, filterFreq) {
    if (ctx === null || muted) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
  }

  function startFire() {
    if (ctx === null || fireSource !== null) return;
    const length = Math.floor(ctx.sampleRate * 2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2 * (0.6 + 0.4 * Math.sin(i * 0.0021));
    }
    fireSource = ctx.createBufferSource();
    fireSource.buffer = buffer;
    fireSource.loop = true;
    fireGain = ctx.createGain();
    fireGain.gain.value = 0;
    fireSource.connect(fireGain);
    fireGain.connect(master);
    fireSource.start();
  }

  return {
    /** Call from a real gesture: builds the context the first time, resumes it after a pause. */
    unlock() {
      const c = ensure();
      if (c === null) return;
      if (c.state === 'suspended') c.resume();
      startFire();
    },
    toggleMute() {
      muted = !muted;
      if (master !== null) master.gain.value = muted ? 0 : MASTER_VOLUME;
      return muted;
    },
    chop() {
      blip(150, 0.16, 'triangle', 0.5, 70);
      noiseBurst(0.08, 0.16, 1400);
    },
    pick() {
      blip(880, 0.12, 'sine', 0.28, 1320);
      blip(1320, 0.09, 'sine', 0.12, 1560);
    },
    mine() {
      blip(240, 0.12, 'square', 0.18, 90);
      noiseBurst(0.1, 0.12, 2600);
    },
    growl() {
      if (ctx === null || muted) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      osc.type = 'sawtooth';
      const t = now();
      osc.frequency.setValueAtTime(90, t);
      osc.frequency.linearRampToValueAtTime(64, t + 0.5);
      lfo.frequency.value = 18;
      lfoGain.gain.value = 14;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      osc.connect(gain);
      gain.connect(master);
      lfo.start(t);
      osc.start(t);
      osc.stop(t + 0.6);
      lfo.stop(t + 0.6);
    },
    eat() {
      noiseBurst(0.12, 0.2, 900);
      setTimeout(() => noiseBurst(0.1, 0.16, 700), 130);
    },
    hurt() {
      blip(220, 0.18, 'sawtooth', 0.22, 90);
    },
    swing() {
      noiseBurst(0.07, 0.08, 3200);
    },
    place() {
      blip(320, 0.14, 'triangle', 0.3, 210);
      noiseBurst(0.09, 0.12, 900);
    },
    nightSting() {
      if (ctx === null || muted) return;
      const t = now();
      const notes = [196, 233, 294, 392];
      notes.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = f;
        gain.gain.setValueAtTime(0, t + i * 0.09);
        gain.gain.linearRampToValueAtTime(0.14, t + i * 0.09 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.9);
        osc.connect(gain);
        gain.connect(master);
        osc.start(t + i * 0.09);
        osc.stop(t + i * 0.09 + 1);
      });
    },
    /** The fire's crackle follows how close the player is to it and fades out when it is gone. */
    setFireLevel(level) {
      if (fireGain === null || ctx === null) return;
      const target = Math.max(0, Math.min(1, level)) * 0.22;
      fireGain.gain.setTargetAtTime(target, now(), 0.3);
    },
    isMuted() {
      return muted;
    },
  };
}
