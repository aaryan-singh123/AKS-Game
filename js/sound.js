/* AKS Games: all sounds are generated in code (Web Audio), with no audio files or samples.
   To change the music notes or speed, see the "MUSIC" section below. */
(function () {
  "use strict";
  const AKS = (window.AKS = window.AKS || {});
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const STORE = "aks_sound";

  let volume = 0.7;
  let muted = false;
  try {
    const saved = JSON.parse(localStorage.getItem(STORE));
    if (saved) { volume = Math.min(1, Math.max(0, Number(saved.volume) || 0)); muted = Boolean(saved.muted); }
  } catch (_) {}

  let ctx, master, musicBus, songBus, padBus, sfxBus, echo, noiseBuffer;
  let inGame = false, inSplash = false, timer = 0, awayTimer = 0, step = 0, nextTime = 0, unlockedAt = 0;
  let away = false; // true when the user is on another tab or app

  function setup() {
    if (ctx || !AudioCtx) return ctx;
    ctx = new AudioCtx();
    const comp = ctx.createDynamicsCompressor(); // Prevents sudden loud peaks
    comp.threshold.value = -14;
    comp.ratio.value = 6;
    comp.connect(ctx.destination);
    master = gain(muted ? 0 : volume, comp);
    musicBus = gain(0.75, master);
    sfxBus = gain(0.8, master);

    echo = ctx.createDelay(1);
    echo.delayTime.value = 0.363;
    const tone = ctx.createBiquadFilter();
    tone.frequency.value = 2600;
    const feedback = gain(0.34, echo);
    echo.connect(tone);
    tone.connect(feedback);
    tone.connect(gain(0.5, master));

    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    ctx.onstatechange = update;
    return ctx;
  }

  function gain(value, to) {
    const node = ctx.createGain();
    node.gain.value = value;
    node.connect(to);
    return node;
  }

  /* One "voice": oscillator or noise -> filter -> envelope */
  function voice(o) {
    const t = o.t, dur = o.dur, attack = o.attack || 0.005;
    let source;
    if (o.noise) {
      source = ctx.createBufferSource();
      source.buffer = noiseBuffer;
      source.loop = true;
    } else {
      source = ctx.createOscillator();
      source.type = o.type || "sine";
      source.frequency.setValueAtTime(o.freq, t);
      if (o.to) source.frequency.exponentialRampToValueAtTime(o.to, t + (o.slide || dur));
      if (o.detune) source.detune.value = o.detune;
    }
    let out = source;
    if (o.filter) {
      const filter = ctx.createBiquadFilter();
      filter.type = o.filter;
      filter.Q.value = o.q || 0.8;
      filter.frequency.setValueAtTime(o.cut, t);
      if (o.cutTo) filter.frequency.exponentialRampToValueAtTime(o.cutTo, t + dur);
      source.connect(filter);
      out = filter;
    }
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    if (o.linear) env.gain.linearRampToValueAtTime(o.gain, t + attack);
    else env.gain.exponentialRampToValueAtTime(o.gain, t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, attack + 0.01));
    out.connect(env);
    env.connect(o.dest || sfxBus);
    if (o.echo) env.connect(echo);
    source.start(t);
    source.stop(t + dur + 0.05);
  }
  const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  /* ---------- MUSIC: energetic synthwave loop (original), 124 BPM ---------- */
  const STEP = 60 / 124 / 4;
  const ROOTS = [45, 41, 48, 43];                       // Am  F  C  G
  const CHORDS = [[57, 60, 64], [57, 60, 65], [55, 60, 64], [55, 59, 62]];
  const MELODY = [
    [76, 0, 72, 74, 76, 0, 81, 0],
    [77, 0, 76, 72, 0, 74, 72, 0],
    [79, 0, 76, 74, 72, 0, 74, 76],
    [74, 0, 71, 74, 79, 0, 76, 0]
  ];

  function playStep(n, t) {
    const i = n % 16;
    const bar = Math.floor(n / 16) % 16;
    const c = bar % 4;

    if (i % 4 === 0) { // Kick + pad "pump"
      voice({ t, freq: 150, to: 45, slide: 0.11, dur: 0.24, gain: 0.5, dest: songBus });
      padBus.gain.setValueAtTime(0.35, t);
      padBus.gain.linearRampToValueAtTime(1, t + STEP * 3);
    }
    if (i === 4 || i === 12) voice({ t, noise: true, filter: "bandpass", cut: 1700, q: 0.9, dur: 0.17, gain: 0.2, dest: songBus });
    if (i % 4 === 2) voice({ t, noise: true, filter: "highpass", cut: 8500, dur: 0.07, gain: 0.1, dest: songBus });
    else if (i % 2 === 1) voice({ t, noise: true, filter: "highpass", cut: 9500, dur: 0.03, gain: 0.035, dest: songBus });

    if (i % 4 !== 0) { // rolling bass
      voice({ t, type: "sawtooth", freq: hz(ROOTS[c] - (i % 4 === 2 ? 0 : 12)), filter: "lowpass", cut: 750, cutTo: 180, dur: STEP * 0.95, gain: 0.17, dest: songBus });
    }
    if (i === 0) { // chords
      for (const note of CHORDS[c]) for (const detune of [-9, 9]) {
        voice({ t, type: "sawtooth", freq: hz(note), detune, filter: "lowpass", cut: 1300, attack: 0.25, dur: STEP * 16, gain: 0.028, dest: padBus });
      }
    }
    // arpeggio
    const arp = CHORDS[c][[0, 1, 2, 1][i % 4]] + (i % 8 < 4 ? 12 : 24);
    voice({ t, type: "square", freq: hz(arp), filter: "lowpass", cut: 2200, dur: 0.1, gain: 0.028, dest: songBus, echo: i % 4 === 0 });
    // Lead melody: second half only
    if (bar >= 8 && i % 2 === 0) {
      const note = MELODY[c][i / 2];
      if (note) {
        voice({ t, type: "triangle", freq: hz(note), attack: 0.012, dur: STEP * 2.6, gain: 0.11, dest: songBus, echo: true });
        voice({ t, type: "sawtooth", freq: hz(note), detune: 7, filter: "lowpass", cut: 2400, dur: STEP * 1.8, gain: 0.025, dest: songBus });
      }
    }
  }

  function schedule() {
    if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.005;
    while (nextTime < ctx.currentTime + 0.15) {
      playStep(step++, nextTime);
      nextTime += STEP;
    }
  }

  /* Music plays only on the home page, unmuted, tab visible, no game open */
  function update() {
    if (!ctx) return;
    const want = !inGame && !inSplash && !muted && volume > 0 && !away && ctx.state === "running";
    if (want && !timer) {
      const now = ctx.currentTime;
      step = 0;
      nextTime = now + 0.005;
      songBus = gain(0.0001, musicBus);
      songBus.gain.setValueAtTime(0.0001, now);
      songBus.gain.linearRampToValueAtTime(1, now + 0.015);
      padBus = gain(1, songBus);
      schedule();
      timer = setInterval(schedule, 25);
    } else if (!want && timer) {
      clearInterval(timer);
      timer = 0;
      const old = songBus;
      songBus = null;
      padBus = null;
      if (old) {
        const now = ctx.currentTime;
        old.gain.cancelScheduledValues(now);
        old.gain.setTargetAtTime(0, now, 0.01);
        setTimeout(() => old.disconnect(), 120);
      }
    }
  }

  /* Browsers block audio until a click or tap, so unlock on the first touch */
  function unlock() {
    checkAway();
    if (!setup()) return Promise.resolve(false);
    if (ctx.state === "running") return Promise.resolve(true);
    return ctx.resume().then(() => { update(); return true; }).catch(() => false);
  }
  ["pointerdown", "keydown", "touchend"].forEach((name) =>
    window.addEventListener(name, (e) => {
      if ((!ctx || ctx.state !== "running") && e.target?.closest?.("#sound")) {
        unlockedAt = performance.now();
      }
      unlock();
    }, { capture: true, passive: true }));
  /* Silence everything when the user leaves this page, resume on return.
     hasFocus() stays true while the game iframe is focused. */
  function checkAway() {
    const next = document.hidden || !document.hasFocus();
    if (next === away) return;
    away = next;
    if (away) document.querySelectorAll("video").forEach((v) => v.pause());
    if (ctx) {
      if (away) ctx.suspend();
      else ctx.resume().then(update).catch(() => {});
      update();
    }
    window.dispatchEvent(new Event("aks:away")); // the game player listens to this
  }
  const checkSoon = () => setTimeout(checkAway, 0);
  function syncAwayPoll() {
    if (inGame && !awayTimer) awayTimer = setInterval(checkAway, 300); // leaving while the game iframe has focus fires no event here
    else if (!inGame && awayTimer) { clearInterval(awayTimer); awayTimer = 0; }
  }
  document.addEventListener("visibilitychange", checkAway);
  window.addEventListener("blur", checkSoon);
  window.addEventListener("focus", checkAway);

  /* ---------- Sound effects ---------- */
  const ready = () => ctx && ctx.state === "running" && !muted && !away;

  const SFX = {
    click(t) {
      voice({ t, freq: 540, to: 920, dur: 0.09, gain: 0.14 });
      voice({ t, noise: true, filter: "highpass", cut: 5000, dur: 0.025, gain: 0.04 });
    },
    open(t) {
      voice({ t, noise: true, filter: "bandpass", cut: 500, cutTo: 3200, q: 1.5, attack: 0.08, dur: 0.22, gain: 0.09 });
      voice({ t, freq: 330, to: 660, dur: 0.18, gain: 0.1 });
    },
    play(t) {
      voice({ t, noise: true, filter: "bandpass", cut: 300, cutTo: 5200, q: 1.2, attack: 0.2, dur: 0.45, gain: 0.16 });
      [69, 76, 81].forEach((n, i) => voice({ t: t + i * 0.06, type: "sawtooth", freq: hz(n), filter: "lowpass", cut: 3000, dur: 0.3, gain: 0.07, echo: true }));
    }
  };
  function sfx(name) {
    if (ready() && !inGame) SFX[name](ctx.currentTime + 0.005);
  }

  /* Welcome screen: riser -> notes with the letters -> big impact -> shimmer */
  function intro(elapsed = 0) {
    if (!ready()) return;
    const now = ctx.currentTime + 0.005;
    const t = now - elapsed;
    // If audio starts late, skip the parts already passed to stay in sync
    const cue = (o) => { if (o.t >= now - 0.1) voice(o); };
    cue({ t, noise: true, filter: "bandpass", cut: 180, cutTo: 6000, q: 1.4, attack: 1.25, dur: 1.5, gain: 0.2, linear: true });
    cue({ t, type: "sawtooth", freq: 55, to: 220, filter: "lowpass", cut: 200, cutTo: 2200, attack: 1.1, dur: 1.45, gain: 0.09, linear: true });
    [57, 60, 64, 67, 69, 72, 76, 79].forEach((n, i) =>
      cue({ t: t + 0.55 + i * 0.09, type: "triangle", freq: hz(n + 12), dur: 0.16, gain: 0.08, echo: true }));
    const hit = t + 1.45;
    cue({ t: hit, freq: 110, to: 32, slide: 0.5, dur: 1.1, gain: 0.55 });
    cue({ t: hit, noise: true, filter: "highpass", cut: 3000, dur: 1.3, gain: 0.13 });
    for (const n of [45, 57, 64, 71, 72]) for (const detune of [-10, 10]) {
      cue({ t: hit, type: "sawtooth", freq: hz(n), detune, filter: "lowpass", cut: 4200, cutTo: 500, attack: 0.02, dur: 1.8, gain: 0.035 });
    }
    [81, 84, 88, 93].forEach((n, i) => cue({ t: hit + 0.35 + i * 0.11, freq: hz(n), dur: 0.5, gain: 0.05, echo: true }));
  }

  /* Sound on every button and link */
  document.addEventListener("click", (e) => {
    const target = e.target.closest("button, a");
    if (!target || target.closest("#splash, #sound")) return;
    if (target.matches(".btn--play, .card__open, #featuredBtn")) sfx("play");
    else if (target.matches(".link, .suggest__item, [data-info]")) sfx("open");
    else sfx("click");
  }, true);

  /* ---------- Sound button + mouse wheel volume ---------- */
  const root = document.getElementById("sound");
  const button = document.getElementById("soundBtn");
  let scrolled = 0;

  function render() {
    const off = muted || volume === 0;
    root.classList.toggle("is-muted", off);
    button.setAttribute("aria-pressed", String(off));
    button.setAttribute("aria-label", off ? "Unmute sound" : "Mute sound");
    document.getElementById("soundHint").innerHTML = `Scroll: volume up / down<br>Click: ${off ? "unmute" : "mute"}`;
    document.getElementById("soundPct").textContent = off ? "Muted" : `${Math.round(volume * 100)}%`;
  }
  function apply() {
    if (ctx) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.006);
    try { localStorage.setItem(STORE, JSON.stringify({ volume, muted })); } catch (_) {}
    render();
    update();
  }
  function setVolume(value) {
    volume = Math.round(Math.min(1, Math.max(0, value)) * 100) / 100;
    muted = volume === 0;
    apply();
  }

  // Wheel over the icon changes volume. Small trackpad movements are added up
  function onWheel(e) {
    e.preventDefault(); // stop the page from scrolling
    scrolled += e.deltaY * (e.deltaMode === 1 ? 33 : 1);
    if (Math.abs(scrolled) < 40) return;
    setVolume((muted ? 0 : volume) + (scrolled < 0 ? 0.05 : -0.05));
    scrolled = 0;
  }
  root.addEventListener("wheel", onWheel, { passive: false });
  button.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    setVolume((muted ? 0 : volume) + (e.key === "ArrowUp" ? 0.05 : -0.05));
  });

  button.addEventListener("click", () => {
    // If this is the first click, it enables sound and does not mute
    const wasLocked = !ctx || ctx.state !== "running";
    const justUnlocked = wasLocked || (unlockedAt > 0 && performance.now() - unlockedAt < 1000);
    unlockedAt = 0;
    if (!(justUnlocked && !muted)) {
      muted = !muted;
      if (!muted && volume === 0) volume = 0.7;
    }
    const wasRunning = Boolean(ctx && ctx.state === "running");
    apply();
    if (wasRunning) {
      sfx("click");
    } else {
      unlock().then((ok) => {
        if (!ok) return;
        apply();
        sfx("click");
      });
    }
  });
  render();

  AKS.sound = {
    unlock, intro, sfx,
    isAway: () => away,
    canPlayNow() { setup(); return Boolean(ctx && ctx.state === "running"); },
    isMuted: () => muted || volume === 0,
    setSplash(on) { inSplash = on; update(); },
    setInGame(on) { inGame = on; syncAwayPoll(); update(); }
  };
})();
