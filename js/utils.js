/* AKS Games: helpers shared by the welcome screen and background */
(function () {
  "use strict";
  const AKS = (window.AKS = window.AKS || {});
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const conn = navigator.connection;
  const lowPerf = calm || Boolean(conn && conn.saveData)
    || (typeof navigator.hardwareConcurrency === "number" && navigator.hardwareConcurrency <= 4)
    || (typeof navigator.deviceMemory === "number" && navigator.deviceMemory <= 4);
  const COLORS = ["#22e6ff", "#8b5cff", "#ff2fb3", "#ffc247"];

  function sizeCanvas(canvas) {
    const maxDpr = lowPerf ? 1 : 1.5;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const w = window.innerWidth, h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  Object.assign(AKS, { calm, lowPerf, COLORS, sizeCanvas });
})();
