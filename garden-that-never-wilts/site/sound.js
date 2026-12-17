// A soft generative soundtrack: wind, slow plucked notes, and crickets after dark. No audio files.
const createSound = () => {
  let ctx,
    out,
    crickets,
    timer,
    step = 0;
  const scale = [220, 246.94, 293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25];
  const pluck = (freq, when, gain) => {
    [1, 2.01, 3].forEach((m, i) => {
      const o = ctx.createOscillator(),
        g = ctx.createGain();
      o.frequency.value = freq * m;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(gain / (1 + i * 3), when + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 2.8 / (1 + i));
      o.connect(g).connect(out);
      o.start(when);
      o.stop(when + 3);
    });
  };
  const start = (isNight) => {
    ctx = new AudioContext();
    out = ctx.createGain();
    out.connect(ctx.destination);
    const echo = ctx.createDelay(1),
      feed = ctx.createGain();
    echo.delayTime.value = 0.42;
    feed.gain.value = 0.34;
    out.connect(echo).connect(feed).connect(echo);
    feed.connect(ctx.destination);
    const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate),
      d = noise.getChannelData(0);
    for (let i = 0, v = 0; i < d.length; i++) d[i] = v = v * 0.98 + (Math.random() * 2 - 1) * 0.02;
    const wind = ctx.createBufferSource(),
      wg = ctx.createGain(),
      lfo = ctx.createOscillator(),
      lg = ctx.createGain();
    wind.buffer = noise;
    wind.loop = true;
    wg.gain.value = 0.22;
    lfo.frequency.value = 0.09;
    lg.gain.value = 0.12;
    lfo.connect(lg).connect(wg.gain);
    wind.connect(wg).connect(ctx.destination);
    wind.start();
    lfo.start();
    const c = ctx.createOscillator(),
      trem = ctx.createOscillator(),
      tg = ctx.createGain(),
      cg = ctx.createGain();
    crickets = ctx.createGain();
    crickets.gain.value = 0;
    c.frequency.value = 4300;
    trem.type = "square";
    trem.frequency.value = 17;
    tg.gain.value = 0.5;
    cg.gain.value = 0.5;
    trem.connect(tg).connect(cg.gain);
    c.connect(cg).connect(crickets).connect(ctx.destination);
    c.start();
    trem.start();
    timer = setInterval(() => {
      if (ctx.state !== "running") return;
      const t = ctx.currentTime + 0.05;
      crickets.gain.setTargetAtTime(isNight() && step % 4 < 2 ? 0.006 : 0, t, 0.06);
      if (step % 3 === 0) pluck(scale[(Math.random() * 4) | 0] / 2, t, 0.06);
      if (Math.random() < 0.62) pluck(scale[(Math.random() * scale.length) | 0], t, 0.05);
      step++;
    }, 480);
  };
  return {
    toggle(isNight) {
      if (!ctx) {
        start(isNight);
        return true;
      }
      if (ctx.state === "running") {
        ctx.suspend();
        return false;
      }
      ctx.resume();
      return true;
    },
  };
};
