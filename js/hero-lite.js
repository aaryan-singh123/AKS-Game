/* AKS Games: banner controller for devices without WebGL (plain 2D canvas, works everywhere) */
(function () {
  "use strict";
  const AKS = (window.AKS = window.AKS || {});
  const FRAMES = 48, COLS = 8, W = 480, H = 603;

  AKS.heroLite = function (stage) {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    canvas.className = "hero-lite";
    stage.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    const sheet = new Image();
    let on = false, ready = false, visible = true, paused = false, raf = 0;
    let spin = 0, dragX = null, shown = -1;

    function draw(angle) {
      const i = ((Math.round(angle / (Math.PI * 2) * FRAMES) % FRAMES) + FRAMES) % FRAMES;
      if (i === shown) return;
      shown = i;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(sheet, (i % COLS) * W, Math.floor(i / COLS) * H, W, H, 0, 0, W, H);
    }
    function loop(now) {
      raf = requestAnimationFrame(loop);
      if (dragX === null) spin += (Math.round(spin / (Math.PI * 2)) * Math.PI * 2 - spin) * 0.04;
      draw(spin + Math.sin(now * 0.0006) * 0.4);
      canvas.style.transform = "translateY(" + (Math.sin(now * 0.0013) * 8).toFixed(2) + "px)";
    }
    function refresh() {
      const run = on && ready && visible && !paused && !document.hidden && !AKS.calm;
      if (run && !raf) raf = requestAnimationFrame(loop);
      if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
    }

    stage.addEventListener("pointerdown", (e) => { dragX = e.clientX; });
    window.addEventListener("pointermove", (e) => {
      if (!on || dragX === null) return;
      spin += (e.clientX - dragX) * 0.012;
      dragX = e.clientX;
    }, { passive: true });
    ["pointerup", "pointercancel"].forEach((n) => window.addEventListener(n, () => { dragX = null; }));
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; refresh(); }).observe(stage);
    document.addEventListener("visibilitychange", refresh);
    AKS.onPause?.((value) => { paused = value; refresh(); });
    sheet.onload = () => { ready = true; draw(0); refresh(); };

    return {
      show() {
        on = true;
        stage.classList.add("no-3d");
        if (!sheet.src) sheet.src = "assets/images/controller-frames.webp";
        refresh();
      },
      hide() {
        on = false;
        stage.classList.remove("no-3d");
        refresh();
      }
    };
  };
})();
