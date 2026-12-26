/* AKS Games: animated 3D background */
(function () {
  "use strict";
  const AKS = window.AKS;
  const { calm, lowPerf, COLORS, sizeCanvas } = AKS;

  /* ---------- Background: floating 3D shapes ---------- */
  const bg = document.getElementById("bgCanvas");
  let view = sizeCanvas(bg);

  const SHAPES = [
    // cube
    { v: [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],
      e: [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]] },
    // diamond
    { v: [[1.4,0,0],[-1.4,0,0],[0,1.4,0],[0,-1.4,0],[0,0,1.4],[0,0,-1.4]],
      e: [[0,2],[0,3],[0,4],[0,5],[1,2],[1,3],[1,4],[1,5],[2,4],[4,3],[3,5],[5,2]] },
    // pyramid
    { v: [[0,-1.4,0],[-1.1,.8,-1.1],[1.1,.8,-1.1],[1.1,.8,1.1],[-1.1,.8,1.1]],
      e: [[0,1],[0,2],[0,3],[0,4],[1,2],[2,3],[3,4],[4,1]] }
  ];
  const small = lowPerf || window.innerWidth < 700;
  const count = small ? 6 : 12;
  const shapes = Array.from({ length: count }, (_, i) => {
    const shape = SHAPES[i % 3];
    return {
      shape,
      pts: new Float32Array(shape.v.length * 2),
      // Mostly at the edges so text stays readable
      x: (i % 2 ? 1 : 0) * 0.74 + 0.02 + Math.random() * 0.22,
      y: Math.random(), size: 12 + Math.random() * 26,
      a: Math.random() * 6, b: Math.random() * 6,
      spin: 0.2 + Math.random() * 0.4, rise: 0.008 + Math.random() * 0.014,
      color: COLORS[i % 4]
    };
  });
  const dotCount = small ? 45 : 110;
  const dots = Array.from({ length: dotCount }, (_, i) => ({
    x: Math.random(), y: Math.random(), r: (Math.random() * 1.5 + 0.3) * 1.6, t: Math.random() * 6, c: COLORS[i % 4]
  })).sort((a, b) => a.c.localeCompare(b.c));

  let paused = false, inSplash = false, dirtySize = false, raf = 0, last = 0, clock = 0;

  function draw(dt) {
    clock += dt;
    const { ctx, w, h } = view;
    ctx.clearRect(0, 0, w, h);
    let prevColor = "";
    for (let k = 0; k < dots.length; k++) {
      const d = dots[k];
      if (d.c !== prevColor) { prevColor = d.c; ctx.fillStyle = d.c; }
      ctx.globalAlpha = 0.3 + 0.45 * Math.abs(Math.sin(clock + d.t));
      ctx.fillRect(d.x * w, d.y * h, d.r, d.r);
    }
    for (let k = 0; k < shapes.length; k++) {
      const s = shapes[k];
      s.a += s.spin * dt; s.b += s.spin * 0.7 * dt;
      s.y -= s.rise * dt;
      if (s.y < -0.1) s.y = 1.1;
      const ca = Math.cos(s.a), sa = Math.sin(s.a), cb = Math.cos(s.b), sb = Math.sin(s.b);
      const verts = s.shape.v, pts = s.pts, cx = s.x * w, cy = s.y * h;
      for (let v = 0; v < verts.length; v++) {
        const vx = verts[v][0], vy = verts[v][1], vz = verts[v][2];
        const x1 = vx * ca - vz * sa, z1 = vx * sa + vz * ca;
        const y1 = vy * cb - z1 * sb, z2 = vy * sb + z1 * cb;
        const p = (4 / (4 + z2)) * s.size;
        pts[v * 2] = cx + x1 * p;
        pts[v * 2 + 1] = cy + y1 * p;
      }
      ctx.beginPath();
      const edges = s.shape.e;
      for (let e = 0; e < edges.length; e++) {
        const i = edges[e][0] * 2, j = edges[e][1] * 2;
        ctx.moveTo(pts[i], pts[i + 1]);
        ctx.lineTo(pts[j], pts[j + 1]);
      }
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = 0.14; ctx.lineWidth = 6; ctx.stroke(); // glow
      ctx.globalAlpha = 0.55; ctx.lineWidth = 1.3; ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (now - last < 28) return; // Smooth ~30fps cap without 60Hz frame-skip judder
    draw(Math.min((now - last) / 1000, 0.05));
    last = now;
  }
  function refresh() {
    const blocked = paused || inSplash;
    const run = !blocked && !document.hidden && !calm;
    if (run && dirtySize) { view = sizeCanvas(bg); dirtySize = false; draw(0); }
    if (run && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
    if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  const listeners = [];
  AKS.onPause = (fn) => { listeners.push(fn); fn(paused || inSplash); };
  AKS.setSplash = (on) => {
    inSplash = on;
    document.body.classList.toggle("is-splash", on);
    const total = paused || inSplash;
    listeners.forEach((fn) => fn(total));
    refresh();
  };
  // Stop all effects while a game is open, so it gets full speed
  AKS.pause = (on) => {
    paused = on;
    document.body.classList.toggle("is-playing", on);
    AKS.sound?.setInGame(on);
    const total = paused || inSplash;
    listeners.forEach((fn) => fn(total));
    refresh();
  };

  window.addEventListener("resize", () => {
    if (paused || inSplash) { dirtySize = true; return; }
    view = sizeCanvas(bg);
    if (!raf) draw(0);
  });
  document.addEventListener("visibilitychange", refresh);
  draw(0);
  refresh();
})();
