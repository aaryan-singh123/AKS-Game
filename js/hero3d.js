/* AKS Games: 3D game controller in the banner (Three.js) */
(function () {
  "use strict";
  const stage = document.getElementById("heroStage");
  const canvas = document.getElementById("heroCanvas");
  const THREE = window.THREE;
  if (!stage) return;
  let lite = null;
  const useLite = () => (lite || (lite = window.AKS.heroLite(stage))).show();
  if (!THREE || !canvas) return useLite();

  const lowPerf = Boolean(window.AKS?.lowPerf);
  let renderer;
  // Try full quality first, then a lighter setup for weak or busy graphics chips
  for (const antialias of [true, false]) {
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias, powerPreference: "default" });
      break;
    } catch (_) { /* try the next option */ }
  }
  if (!renderer) return useLite();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPerf ? 1.15 : 1.5));
  renderer.outputEncoding = THREE.sRGBEncoding;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 80);

  const mat = (color, opts = {}) => new THREE.MeshStandardMaterial(
    Object.assign({ color, roughness: 0.3, metalness: 0.3 }, opts));
  const glow = (color) => mat(color, { emissive: color, emissiveIntensity: 0.75, roughness: 0.2 });

  const shell = mat(0x8f9be2, { metalness: 0.5, roughness: 0.3 });
  const dark = mat(0x12132b, { metalness: 0.6, roughness: 0.28 });
  const violet = mat(0x5b2be0, { metalness: 0.55, roughness: 0.25, emissive: 0x1d0a55 });
  const cyan = glow(0x22e6ff), pink = glow(0xff2fb3), amber = glow(0xffc247), lime = glow(0x7dff6a);

  function mesh(geometry, material, parent, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  const cylSeg = lowPerf ? 28 : 36;
  function disc(r, h, material, parent, x, y, z) {
    const m = mesh(new THREE.CylinderGeometry(r, r, h, cylSeg), material, parent, x, y, z);
    m.rotation.x = Math.PI / 2;
    return m;
  }

  /* ---------- Controller ---------- */
  function padShape(scale) {
    const s = new THREE.Shape();
    const p = (x, y) => [x * scale, y * scale];
    s.moveTo(...p(-1.15, 0.95));
    s.bezierCurveTo(...p(-0.6, 1.08), ...p(0.6, 1.08), ...p(1.15, 0.95));
    s.bezierCurveTo(...p(1.95, 0.92), ...p(2.25, 0.35), ...p(2.42, -0.45));
    s.bezierCurveTo(...p(2.62, -1.45), ...p(2.02, -1.85), ...p(1.55, -1.38));
    s.bezierCurveTo(...p(1.2, -1.02), ...p(1.05, -0.68), ...p(0.55, -0.66));
    s.lineTo(...p(-0.55, -0.66));
    s.bezierCurveTo(...p(-1.05, -0.68), ...p(-1.2, -1.02), ...p(-1.55, -1.38));
    s.bezierCurveTo(...p(-2.02, -1.85), ...p(-2.62, -1.45), ...p(-2.42, -0.45));
    s.bezierCurveTo(...p(-2.25, 0.35), ...p(-1.95, 0.92), ...p(-1.15, 0.95));
    return s;
  }

  const pad = new THREE.Group();
  const bodyGeo = new THREE.ExtrudeGeometry(padShape(1), {
    depth: 0.34, curveSegments: lowPerf ? 20 : 28, bevelEnabled: true, bevelThickness: 0.22, bevelSize: 0.16, bevelSegments: lowPerf ? 4 : 6
  });
  bodyGeo.translate(0, 0, -0.17);
  mesh(bodyGeo, shell, pad);

  // Violet layer behind, to outline the controller
  const backGeo = new THREE.ExtrudeGeometry(padShape(1.07), {
    depth: 0.16, curveSegments: lowPerf ? 20 : 28, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: lowPerf ? 3 : 4
  });
  backGeo.translate(0, 0.02, -0.36);
  mesh(backGeo, violet, pad);

  const FRONT = 0.4;
  // touchpad + light bar
  mesh(new THREE.BoxGeometry(1.1, 0.55, 0.08), dark, pad, 0, 0.48, FRONT);
  mesh(new THREE.BoxGeometry(0.8, 0.06, 0.05), cyan, pad, 0, 0.66, FRONT + 0.05);
  disc(0.14, 0.09, pink, pad, 0, -0.2, FRONT);

  // thumbsticks
  const ringGeo = new THREE.TorusGeometry(0.34, 0.035, 12, 48);
  [[-0.72, -0.2], [0.72, -0.2]].forEach(([x, y], i) => {
    disc(0.38, 0.08, dark, pad, x, y, FRONT);
    mesh(ringGeo, i ? pink : cyan, pad, x, y, FRONT + 0.06);
    disc(0.15, 0.26, dark, pad, x, y, FRONT + 0.12);
    disc(0.25, 0.1, violet, pad, x, y, FRONT + 0.28);
  });

  // D-pad
  disc(0.45, 0.06, dark, pad, -1.5, 0.36, FRONT);
  mesh(new THREE.BoxGeometry(0.62, 0.2, 0.14), shell, pad, -1.5, 0.36, FRONT + 0.07);
  mesh(new THREE.BoxGeometry(0.2, 0.62, 0.14), shell, pad, -1.5, 0.36, FRONT + 0.075);

  // action buttons
  disc(0.45, 0.06, dark, pad, 1.5, 0.36, FRONT);
  [[0, 0.24, amber], [0.24, 0, pink], [0, -0.24, cyan], [-0.24, 0, lime]].forEach(([dx, dy, m]) =>
    disc(0.12, 0.16, m, pad, 1.5 + dx, 0.36 + dy, FRONT + 0.07));

  // shoulder buttons
  [[-1.35, 0.16, cyan], [1.35, -0.16, pink]].forEach(([x, rz, m]) => {
    mesh(new THREE.BoxGeometry(0.78, 0.2, 0.36), m, pad, x, 1.06, -0.08).rotation.z = rz;
  });

  // Neon strip on the grip
  [-1, 1].forEach((side) => {
    const strip = mesh(new THREE.BoxGeometry(0.08, 0.7, 0.06), side < 0 ? cyan : pink, pad, side * 1.95, -0.85, FRONT);
    strip.rotation.z = side * 0.42;
  });

  // Centre the controller so it rotates around its middle
  const centre = new THREE.Box3().setFromObject(pad).getCenter(new THREE.Vector3());
  pad.children.forEach((child) => child.position.sub(centre));

  const rig = new THREE.Group();
  rig.add(pad);
  scene.add(rig);

  /* ---------- Items orbiting around it ---------- */
  const floaters = [];
  function floater(obj, x, y, z) {
    obj.position.set(x, y, z);
    scene.add(obj);
    floaters.push({ obj, y, phase: floaters.length * 1.7 });
  }
  floater(new THREE.Mesh(new THREE.OctahedronGeometry(0.36), mat(0x22e6ff, { emissive: 0x0a6f88, flatShading: true, metalness: 0.6 })), -2.5, 1.35, -0.6);
  floater(new THREE.Mesh(new THREE.IcosahedronGeometry(0.34), mat(0xff2fb3, { emissive: 0x6d0b4a, flatShading: true, metalness: 0.6 })), 2.6, -1.25, 0.2);
  const coin = new THREE.Group();
  disc(0.32, 0.09, mat(0xffc247, { metalness: 0.8, emissive: 0x553500 }), coin, 0, 0, 0);
  mesh(new THREE.TorusGeometry(0.22, 0.035, 10, 32), amber, coin, 0, 0, 0.06);
  floater(coin, 2.45, 1.45, -0.3);
  floater(new THREE.Mesh(new THREE.TorusKnotGeometry(0.2, 0.065, lowPerf ? 48 : 64, 8), mat(0x8b5cff, { emissive: 0x2d1180 })), -2.55, -1.3, 0);

  /* ---------- Lights ---------- */
  scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x1a0b33, 0.4));
  const key = new THREE.DirectionalLight(0xffffff, 0.45);
  key.position.set(1, 3, 5);
  scene.add(key);
  const left = new THREE.PointLight(0x22e6ff, 1.25, 14);
  left.position.set(-4, 0.5, 2);
  const right = new THREE.PointLight(0xff2fb3, 1.35, 14);
  right.position.set(4, -0.5, 2);
  scene.add(left, right);

  /* ---------- Size, drag, animation ---------- */
  // Precompute how far the model reaches at every rotation and tilt
  const reach = (() => {
    pad.updateMatrixWorld(true);
    const local = new Map();
    const v = new THREE.Vector3();
    const keyOf = (p) => ((Math.round(p.x * 10) + 512) & 1023)
      | (((Math.round(p.y * 10) + 512) & 1023) << 10)
      | (((Math.round(p.z * 10) + 512) & 1023) << 20);
    pad.traverse((node) => {
      const position = node.geometry?.attributes.position;
      if (!position) return;
      for (let i = 0; i < position.count; i++) {
        v.fromBufferAttribute(position, i).applyMatrix4(node.matrixWorld);
        const k = keyOf(v);
        if (!local.has(k)) local.set(k, v.clone());
      }
    });
    const out = new Map();
    const euler = new THREE.Euler();
    const keep = (p) => {
      const k = ((Math.round(Math.abs(p.x) * 10) & 1023))
        | (((Math.round(Math.abs(p.y) * 10) & 1023)) << 10)
        | (((Math.round(p.z * 10) + 512) & 1023) << 20);
      if (!out.has(k)) out.set(k, [Math.abs(p.x), Math.abs(p.y), p.z]);
    };
    for (let turn = 0; turn < Math.PI * 2; turn += Math.PI / 12) {
      for (const tilt of [-0.48, -0.28, -0.08]) {
        euler.set(tilt, turn, 0.09);
        for (const p of local.values()) keep(v.copy(p).applyEuler(euler));
      }
    }
    for (const f of floaters) {
      const p = f.obj.position;
      for (const dx of [-0.4, 0.4]) for (const dy of [-0.55, 0.55]) keep(v.set(p.x + dx, p.y + dy, p.z));
    }
    return [...out.values()];
  })();

  let winW = window.innerWidth, winH = window.innerHeight;
  function resize() {
    winW = window.innerWidth;
    winH = window.innerHeight;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const tanH = tanV * camera.aspect;
    let distance = 0;
    for (const [x, y, z] of reach) {
      distance = Math.max(distance, z + (x * 1.04) / tanH, z + ((y + 0.16) * 1.04) / tanV);
    }
    camera.position.set(0, 0, distance);
  }

  let tx = 0, ty = 0, spin = 0, velocity = 0, dragX = null;
  const onMove = (e) => {
    if ((paused || !visible) && dragX === null) return;
    tx = (e.clientX / winW - 0.5) * 2;
    ty = (e.clientY / winH - 0.5) * 2;
    if (dragX !== null) {
      velocity = (e.clientX - dragX) * 0.012;
      spin += velocity;
      dragX = e.clientX;
    }
  };
  const onDown = (e) => { dragX = e.clientX; };
  const onUp = () => { dragX = null; };
  window.addEventListener("pointermove", onMove, { passive: true });
  stage.addEventListener("pointerdown", onDown);
  ["pointerup", "pointercancel"].forEach((n) => window.addEventListener(n, onUp));

  const calm = Boolean(window.AKS?.calm ?? window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  let t = 0, last = 0, raf = 0, visible = true, paused = false, disposed = false;

  function render() {
    if (disposed) return;
    rig.position.y = Math.sin(t * 1.3) * 0.11;
    pad.rotation.x = -0.28 + ty * 0.16 + Math.sin(t * 0.9) * 0.04;
    pad.rotation.y = -0.24 + tx * 0.34 + Math.sin(t * 0.6) * 0.16 + spin;
    pad.rotation.z = 0.09 + Math.sin(t * 0.8) * 0.035;
    for (const f of floaters) {
      f.obj.position.y = f.y + Math.sin(t * 1.4 + f.phase) * 0.16;
      f.obj.rotation.x = t * 0.5 + f.phase;
      f.obj.rotation.y = t * 0.8 + f.phase;
    }
    renderer.render(scene, camera);
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (lowPerf && now - last < 28) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    t += dt;
    if (dragX === null) {
      spin += velocity;
      velocity *= 0.92;
      spin += (Math.round(spin / (Math.PI * 2)) * Math.PI * 2 - spin) * 0.035; // Return to facing front
    }
    render();
  }
  function refresh() {
    if (disposed) return;
    const run = visible && !paused && !document.hidden && !calm;
    if (run && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
    if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  const ro = new ResizeObserver(() => { resize(); if (!raf && !paused && visible) render(); });
  ro.observe(canvas);
  const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; refresh(); });
  io.observe(stage);
  document.addEventListener("visibilitychange", refresh);

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf);
    raf = 0;
    ro.disconnect();
    io.disconnect();
    document.removeEventListener("visibilitychange", refresh);
    window.removeEventListener("pointermove", onMove);
    stage.removeEventListener("pointerdown", onDown);
    ["pointerup", "pointercancel"].forEach((n) => window.removeEventListener(n, onUp));
    const mats = new Set();
    scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) mats.add(obj.material);
    });
    mats.forEach((m) => m.dispose());
    renderer.dispose();
  }
  // The browser can drop WebGL for a moment (GPU reset, heavy game): show the picture, then come back
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    useLite();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    lite?.hide();
    resize();
    render();
  });
  window.addEventListener("pagehide", (e) => { if (!e.persisted) dispose(); });
  resize();
  render();
  window.AKS.onPause((on) => { paused = on; refresh(); });
})();
