/* AKS Games: "Tap to start" screen and welcome animation */
(function () {
  "use strict";
  const AKS = window.AKS;
  const { calm, lowPerf, COLORS, sizeCanvas } = AKS;

  /* ---------- Welcome screen ---------- */
  const splash = document.getElementById("splash");
  const direct = location.hash.startsWith("#play=") || /[?&]game=/.test(location.search);
  // Refresh or Back in the same tab: go straight to the home page
  const skip = direct || document.documentElement.classList.contains("no-splash");
  let splashOn = !skip;

  if (skip) {
    splash.remove();
    AKS.sound?.unlock(); // plays now if the browser allows, otherwise on the first click
  } else {
    const canvas = document.getElementById("splashCanvas");
    let view = sizeCanvas(canvas);
    const starCount = lowPerf || window.innerWidth < 700 ? 140 : 260;
    const stars = Array.from({ length: starCount }, (_, i) => ({
      x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random(), c: COLORS[i % 4]
    })).sort((a, b) => a.c.localeCompare(b.c));
    const onResize = () => { view = sizeCanvas(canvas); };
    window.addEventListener("resize", onResize);
    document.body.classList.add("no-scroll");

    const sound = AKS.sound;
    const gate = document.getElementById("gate");
    let start = 0, last = 0, warpRaf = 0;
    let tapped = false, started = false;
    splash.classList.add("is-ready");
    AKS.setSplash?.(true);
    sound?.setSplash(true);

    function warp(now) {
      if (!splashOn) { warpRaf = 0; return; }
      warpRaf = requestAnimationFrame(warp);
      if (document.hidden || calm) { last = now; return; }
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const { ctx, w, h } = view;
      const speed = 0.18 + Math.min(Math.max(now - start, 0) / 2600, 1) * 0.5;
      ctx.clearRect(0, 0, w, h);
      let prevColor = "";
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const pz = s.z;
        s.z -= speed * dt;
        if (s.z <= 0.04) { s.z = 1; continue; }
        const k = 0.45 / s.z, pk = 0.45 / Math.min(pz + speed * 0.06, 1);
        if (s.c !== prevColor) { prevColor = s.c; ctx.strokeStyle = s.c; }
        ctx.globalAlpha = 1 - s.z;
        ctx.lineWidth = (1 - s.z) * 2.6;
        ctx.beginPath();
        ctx.moveTo(w / 2 + s.x * pk * w, h / 2 + s.y * pk * h);
        ctx.lineTo(w / 2 + s.x * k * w, h / 2 + s.y * k * h);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    const close = () => {
      splash.classList.add("is-leaving");
      document.body.classList.remove("no-scroll");
      const browse = document.getElementById("browse");
      browse?.classList.add("is-entering");
      AKS.setSplash?.(false);
      sound?.setSplash(false); // Start the home page music
      setTimeout(() => {
        splashOn = false;
        if (warpRaf) { cancelAnimationFrame(warpRaf); warpRaf = 0; }
        splash.remove();
        browse?.classList.remove("is-entering");
        window.removeEventListener("resize", onResize);
      }, 1100);
    };

    // After the tap: welcome animation, then home after 3 seconds
    const begin = () => {
      if (started) return;
      started = true;
      splash.classList.remove("is-waiting");
      view = sizeCanvas(canvas);
      start = last = performance.now();
      warpRaf = requestAnimationFrame(warp);
      setTimeout(close, 3000);
      setTimeout(() => gate.remove(), 700);
    };

    const onKey = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } };
    function go() {
      if (tapped) return;
      tapped = true;
      window.removeEventListener("keydown", onKey);
      gate.classList.add("is-gone");
      begin();
      // This tap is what lets the browser play audio
      (sound ? sound.unlock() : Promise.resolve()).then(() => {
        sound?.intro((performance.now() - start) / 1000);
      });
    }
    gate.addEventListener("click", go);
    window.addEventListener("keydown", onKey);
  }
})();
