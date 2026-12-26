/* AKS Games: game list, cards, search and player. (No need to edit this file.) */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const AKS = (window.AKS = window.AKS || {});

  /* ---------- 1. Read the <div class="game"> blocks from my-games.js ---------- */
  function safeUrl(value) {
    const url = (value || "").trim();
    if (!url || url === "#" || /^(javascript|data|vbscript):/i.test(url)) return "";
    return url;
  }

  const CATEGORIES = [
    { name: "Car Racing", icon: "🏎️" },
    { name: "Adventure", icon: "🗺️" },
    { name: "Puzzle", icon: "🧩" }
  ];
  // Accept spellings such as "racing", "car racing" or "PUZZLE"
  function tidyCategory(raw) {
    if (/^(car[\s-]*)?rac(e|ing)$/i.test(raw)) return "Car Racing";
    const known = CATEGORIES.find((c) => c.name.toLowerCase() === raw.toLowerCase());
    return known ? known.name : raw || "Adventure";
  }

  function readGames() {
    const tpl = document.createElement("template"); // inert: nothing is loaded in advance
    tpl.innerHTML = window.AKS_GAMES || "";
    const used = new Set();

    return Array.from(tpl.content.querySelectorAll(".game")).map((box) => {
      const text = (sel) => (box.querySelector(sel)?.textContent || "").replace(/\s+/g, " ").trim();
      const attr = (sel, name) => safeUrl(box.querySelector(sel)?.getAttribute(name));
      const name = text(".name");
      const play = attr(".play", "href");
      if (!name || !play || /^yes$/i.test(box.dataset.hide || "")) return null;

      const base = name.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g, "-").replace(/^-|-$/g, "") || "game";
      let id = base, n = 2;
      while (used.has(id)) id = `${base}-${n++}`;
      used.add(id);

      return {
        id, name, play,
        category: tidyCategory(text(".category")),
        about: text(".about"),
        photo: attr(".photo", "src") || "assets/images/fallback-thumb.svg",
        preview: attr(".preview", "src"),
        poki: attr(".poki", "href"),
        crazy: attr(".crazy", "href"),
        badges: (box.dataset.badge || "").split(",").map((s) => s.trim()).filter(Boolean)
      };
    }).filter(Boolean);
  }

  const games = readGames();
  const byId = (id) => games.find((g) => g.id === id);

  /* ---------- 2. Small DOM helper (text is always inserted safely) ---------- */
  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = value;
      else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value);
    }
    node.append(...children.filter(Boolean));
    return node;
  }

  function platformButton(label, url, kind) {
    if (!url) {
      return el("span", { class: `btn btn--${kind} is-soon`, "aria-disabled": "true", title: "Coming soon" },
        el("span", { text: label }), el("small", { text: "Soon" }));
    }
    return el("a", { class: `btn btn--${kind}`, href: url, target: "_blank", rel: "noopener noreferrer" },
      el("span", { text: label + " ↗" }));
  }

  /* ---------- 3. Game card ---------- */
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const calm = Boolean(AKS.calm ?? window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  function makeCard(game) {
    const img = el("img", { src: game.photo, alt: game.name, loading: "lazy", decoding: "async" });
    img.addEventListener("error", () => { img.src = "assets/images/fallback-thumb.svg"; }, { once: true });

    const media = el("div", { class: "card__media" }, img);
    let video = null;
    let wantPreview = false;

    const stopPreview = () => {
      wantPreview = false;
      media.classList.remove("is-previewing");
      if (video && !video.paused) video.pause();
    };
    const startPreview = () => {
      if (!game.preview) return;
      wantPreview = true;
      if (!video) {
        video = el("video", { src: game.preview, loop: "", playsinline: "" });
        video.muted = true;
        media.insertBefore(video, img.nextSibling);
      }
      media.classList.add("is-previewing");
      video.play().then(() => { if (!wantPreview && !video.paused) video.pause(); }).catch(stopPreview);
    };

    media.append(
      el("div", { class: "card__badges" }, ...game.badges.map((b) =>
        el("span", { class: "badge badge--" + b.toLowerCase().replace(/\W+/g, ""), text: b }))),
      el("button", { type: "button", class: "card__open", "aria-label": `Play ${game.name}`, onclick: () => go(game.id) },
        el("span", { class: "card__playicon", text: "▶" }))
    );
    if (game.preview && !finePointer) {
      media.append(el("button", {
        type: "button", class: "card__previewbtn", text: "Preview",
        onclick: () => (media.classList.contains("is-previewing") ? stopPreview() : startPreview())
      }));
    }

    const card = el("article", { class: "card" },
      el("div", { class: "card__inner" },
        media,
        el("div", { class: "card__body" },
          el("div", { class: "card__meta" },
            el("span", { class: "tag", text: game.category }),
            el("button", { type: "button", class: "link", text: "Read more", onclick: () => openGameModal(game) })),
          el("h3", { class: "card__title", text: game.name }),
          el("p", { class: "card__about", text: game.about }),
          el("div", { class: "card__buttons" },
            el("button", { type: "button", class: "btn btn--play btn--wide", text: "▶ Play Game", onclick: () => go(game.id) }),
            platformButton("Poki Game", game.poki, "poki"),
            platformButton("Crazy Game", game.crazy, "crazy"))),
        el("div", { class: "card__shine", "aria-hidden": "true" })));

    if (finePointer) {
      let rect = null, rafId = 0, mx = 0, my = 0;
      const applyTilt = () => {
        rafId = 0;
        if (!rect) return;
        const x = Math.min(1, Math.max(0, (mx - rect.left) / rect.width));
        const y = Math.min(1, Math.max(0, (my - rect.top) / rect.height));
        card.style.setProperty("--rx", `${((0.5 - y) * 7).toFixed(2)}deg`);
        card.style.setProperty("--ry", `${((x - 0.5) * 9).toFixed(2)}deg`);
        card.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
        card.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
      };
      card.addEventListener("pointerenter", () => {
        startPreview();
        if (!calm) {
          rect = card.getBoundingClientRect();
          card.classList.add("is-tilting");
        }
      });
      card.addEventListener("pointermove", (e) => {
        if (calm) return;
        if (!rect) rect = card.getBoundingClientRect();
        mx = e.clientX;
        my = e.clientY;
        if (!rafId) rafId = requestAnimationFrame(applyTilt);
      }, { passive: true });
      card.addEventListener("pointerleave", () => {
        stopPreview();
        if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
        rect = null;
        card.classList.remove("is-tilting");
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
      });
    }
    return card;
  }

  function fillGrid(grid, list) {
    const nextIds = list.map((g) => g.id).join("\0");
    if (grid._ids === nextIds) return;
    grid._ids = nextIds;
    grid.querySelectorAll("video").forEach((v) => {
      v.pause();
      v.removeAttribute("src");
      v.load();
    });
    grid.replaceChildren(...list.map(makeCard));
  }

  /* ---------- 4. Search + categories ---------- */
  let category = "All";
  const search = $("searchInput");

  /* ---------- Search: match the start of any word in the title ----------
     "p"  ->  "Pixel Drift", "Super Puzzle"   (yes)
     "p"  ->  "Happy Jump"                    (no, p is inside a word)   */
  const cleanQuery = () => search.value.toLowerCase().replace(/\s+/g, " ").trim();

  // Index where the match starts, or -1
  function matchAt(name, q) {
    const lower = name.toLowerCase();
    for (const word of lower.matchAll(/[\p{L}\p{M}\p{N}'’]+/gu)) {
      if (lower.startsWith(q, word.index)) return word.index;
    }
    return -1;
  }

  // Games matching on the first word come first
  function searchGames(q) {
    return games.map((game) => ({ game, at: matchAt(game.name, q) }))
      .filter((r) => r.at >= 0)
      .sort((a, b) => a.at - b.at || a.game.name.localeCompare(b.game.name));
  }

  function renderList() {
    const q = cleanQuery();
    const list = (q ? searchGames(q).map((r) => r.game) : games).filter((g) =>
      category === "All" || g.category.toLowerCase() === category.toLowerCase());
    fillGrid($("grid"), list);
    $("resultCount").textContent = `${list.length} ${list.length === 1 ? "game" : "games"}`;
    $("empty").hidden = list.length > 0;
    $("emptyTitle").textContent = category !== "All" && !q ? `${category} games coming soon` : "No games found";
    $("emptyText").textContent = "Try another search or category.";
    if (!games.length) {
      $("emptyText").textContent = "Games could not be loaded. Site owner: please check my-games.js.";
      $("resetBtn").hidden = true;
    }
  }

  // The three main categories always show; new names are added automatically
  function categoryList() {
    const list = CATEGORIES.map((c) => ({ ...c }));
    for (const g of games) {
      if (!list.some((c) => c.name.toLowerCase() === g.category.toLowerCase())) list.push({ name: g.category, icon: "🎮" });
    }
    return list;
  }
  const countOf = (name) => games.filter((g) => name === "All" || g.category.toLowerCase() === name.toLowerCase()).length;

  function renderChips() {
    const names = ["All", ...categoryList().map((c) => c.name)];
    $("categories").replaceChildren(...names.map((name) =>
      el("button", {
        type: "button", class: "chip", text: name === "All" ? "All Games" : name,
        "aria-pressed": String(name === category),
        onclick: () => { category = name; renderChips(); renderList(); }
      })));
  }

  function pickCategory(name) {
    category = name;
    search.value = "";
    renderChips();
    renderList();
    setDrop(false);
    setMenu(false);
    go(null, "games");
  }

  function renderDropMenu() {
    const items = [{ name: "All", icon: "🎮" }, ...categoryList()];
    $("catMenu").replaceChildren(el("div", { class: "drop__panel" }, ...items.map((c) =>
      el("button", { type: "button", class: "drop__item", onclick: () => pickCategory(c.name) },
        el("span", { class: "drop__icon", "aria-hidden": "true", text: c.icon }),
        el("span", { text: c.name === "All" ? "All Games" : c.name }),
        el("small", { text: String(countOf(c.name)) })))));
  }

  /* The menu opens on hover (mouse) and tap (mobile) */
  function setDrop(open) {
    $("catDrop").classList.toggle("is-open", open);
    $("catBtn").setAttribute("aria-expanded", String(open));
  }
  $("catDrop").addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") setDrop(true); });
  $("catDrop").addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") setDrop(false); });
  $("catDrop").addEventListener("focusout", (e) => { if (!$("catDrop").contains(e.relatedTarget)) setDrop(false); });
  $("catBtn").addEventListener("click", (e) => {
    const mouse = e.pointerType === "mouse";
    setDrop(mouse || !$("catDrop").classList.contains("is-open"));
  });
  document.addEventListener("click", (e) => { if (!e.target.closest("#catDrop")) setDrop(false); });

  /* Suggestions below the search bar */
  const suggest = $("suggest");
  let picked = -1;

  function closeSuggest() {
    suggest.hidden = true;
    picked = -1;
    search.setAttribute("aria-expanded", "false");
    search.removeAttribute("aria-activedescendant");
  }

  function highlight(name, at, length) {
    return el("span", { class: "suggest__name" },
      name.slice(0, at), el("mark", { text: name.slice(at, at + length) }), name.slice(at + length));
  }

  function showSuggest() {
    const q = cleanQuery();
    if (!q) return closeSuggest();
    const results = searchGames(q).slice(0, 6);
    picked = -1;
    search.removeAttribute("aria-activedescendant");
    suggest.replaceChildren(...(results.length
      ? results.map(({ game, at }, i) =>
          el("button", {
            type: "button", class: "suggest__item", id: `sg-${i}`, role: "option", tabindex: "-1", "aria-selected": "false",
            onclick: () => { closeSuggest(); search.blur(); openGameModal(game); }
          },
            el("img", { src: game.photo, alt: "", loading: "lazy", decoding: "async" }),
            el("span", {}, highlight(game.name, at, q.length), el("small", { text: game.category }))))
      : [el("p", { class: "suggest__none", text: "No game found" })]));
    suggest.hidden = false;
    search.setAttribute("aria-expanded", "true");
  }

  function move(step) {
    const items = suggest.querySelectorAll(".suggest__item");
    if (!items.length) return;
    picked = picked < 0 ? (step > 0 ? 0 : items.length - 1) : (picked + step + items.length) % items.length;
    items.forEach((item, i) => item.setAttribute("aria-selected", String(i === picked)));
    search.setAttribute("aria-activedescendant", `sg-${picked}`);
  }

  search.addEventListener("input", () => {
    if (category !== "All") { category = "All"; renderChips(); } // Search covers all games
    renderList();
    showSuggest();
  });
  search.addEventListener("focus", showSuggest);
  search.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (suggest.hidden) showSuggest();
      move(e.key === "ArrowDown" ? 1 : -1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = suggest.querySelectorAll(".suggest__item")[picked];
      if (!suggest.hidden && item) return item.click();
      closeSuggest();
      search.blur();
      go(null, "games");
    } else if (e.key === "Escape") closeSuggest();
  });
  suggest.addEventListener("pointerdown", (e) => e.preventDefault()); // Keep the list open until the click lands
  $("searchWrap").addEventListener("focusout", (e) => { if (!$("searchWrap").contains(e.relatedTarget)) closeSuggest(); });
  window.addEventListener("hashchange", closeSuggest);
  $("resetBtn").addEventListener("click", () => { search.value = ""; category = "All"; renderChips(); renderList(); });

  /* ---------- 5. Player + volume bridge ---------- */
  const stage = $("stage");
  let current = null;
  let frame = null;
  let volume = 1;
  let muted = false;

  function frameOrigin() {
    return location.protocol === "file:" ? "*" : location.origin;
  }
  function syncAudio() {
    $("volume").value = muted ? 0 : Math.round(volume * 100);
    document.querySelectorAll(".js-mute").forEach((b) => { b.textContent = muted ? "Unmute" : "Mute"; });
    frame?.contentWindow?.postMessage({ type: "AKS_GAME_AUDIO", action: "SET_VOLUME", volume, muted: muted || Boolean(AKS.sound?.isAway()) }, frameOrigin());
  }
  window.addEventListener("aks:away", syncAudio);
  window.addEventListener("message", (e) => {
    if (!frame || e.source !== frame.contentWindow) return;
    if (e.data?.type === "AKS_GAME_AUDIO" && e.data.action === "READY") syncAudio();
  });
  $("volume").addEventListener("input", (e) => {
    volume = e.target.value / 100;
    muted = volume === 0;
    syncAudio();
  });
  document.querySelectorAll(".js-mute").forEach((b) => b.addEventListener("click", () => {
    muted = !muted;
    if (!muted && volume === 0) volume = 1;
    syncAudio();
  }));

  function removeFrame() {
    if (!frame) return;
    try { frame.src = "about:blank"; } catch (_) {}
    frame.remove();
    frame = null;
  }

  // The game loads immediately, with no fake loading screen
  function loadFrame(game) {
    removeFrame();
    $("playerError").hidden = true;
    frame = el("iframe", {
      title: game.name,
      sandbox: "allow-scripts allow-same-origin allow-pointer-lock",
      allow: "fullscreen; autoplay; gamepad"
    });
    const mine = frame;
    mine.addEventListener("load", () => { syncAudio(); mine.focus(); });
    mine.src = game.play; // Set src before adding to the DOM so the browser Back button works
    $("frameHost").append(mine);

    if (location.protocol !== "file:") {
      fetch(game.play, { method: "HEAD" }).then((res) => {
        if (res.status === 404 && frame === mine) { removeFrame(); $("playerError").hidden = false; }
      }).catch(() => {});
    }
  }

  function setMinimized(on) {
    stage.classList.toggle("is-min", on);
    document.querySelector(".controls").hidden = on;
    $("miniBar").hidden = !on;
  }

  const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement;
  function exitFullscreen() {
    stage.classList.remove("is-pseudo-fs");
    document.body.classList.remove("no-scroll");
    if (fsElement()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  }
  function enterFullscreen() {
    const request = stage.requestFullscreen || stage.webkitRequestFullscreen;
    const fallback = () => { stage.classList.add("is-pseudo-fs"); document.body.classList.add("no-scroll"); };
    if (!request) return fallback(); // iPhone
    const result = request.call(stage);
    result?.catch?.(fallback);
    frame?.focus();
  }

  ["browse", "player"].forEach((id) =>
    $(id).addEventListener("animationend", (e) => {
      if (e.target === $(id) && e.animationName === "page-enter") $(id).classList.remove("page-enter");
    }));
  function animatePage(node) {
    node.classList.remove("page-enter");
    void node.offsetWidth;
    node.classList.add("page-enter");
  }

  function showPlayer(game) {
    if (current && current.id === game.id) return;
    current = game;
    $("grid").querySelectorAll("video").forEach((v) => v.pause());
    $("browse").classList.remove("page-enter");
    $("browse").hidden = true;
    $("player").hidden = false;
    animatePage($("player"));
    $("playerTitle").textContent = game.name;
    $("playerCat").textContent = game.category;
    $("playerAbout").textContent = game.about;
    $("playerLinks").replaceChildren(
      platformButton("Poki Game", game.poki, "poki"),
      platformButton("Crazy Game", game.crazy, "crazy"));
    // Other game cards: same category first
    const others = games.filter((g) => g.id !== game.id)
      .sort((a, b) => Number(b.category === game.category) - Number(a.category === game.category));
    fillGrid($("moreGrid"), others);
    $("moreEmpty").hidden = others.length > 0;
    setMinimized(false);
    document.title = `${game.name} — AKS Games`;
    window.scrollTo({ top: 0, behavior: "instant" });
    $("moreGrid").hidden = !others.length;
    loadFrame(game);
    AKS.pause?.(true);
  }

  function showBrowse(section) {
    if (current) {
      exitFullscreen();
      removeFrame();
      current = null;
      $("player").classList.remove("page-enter");
      $("player").hidden = true;
      $("browse").hidden = false;
      animatePage($("browse"));
      document.title = "AKS Games — Play Beyond Limits";
      AKS.pause?.(false);
    }
    if (section) {
      const target = $(section);
      if (section === "home") window.scrollTo({ top: 0, behavior: "smooth" });
      else target?.scrollIntoView({ behavior: "smooth" });
    }
    document.querySelectorAll("#navLinks a").forEach((a) =>
      a.classList.toggle("is-active", a.hash === "#" + (section || "home")));
  }

  /* ---------- 6. Routing: #play=game-name ---------- */
  function route() {
    closeModal();
    const hash = decodeURIComponent(location.hash.slice(1));
    if (hash.startsWith("play=")) {
      const game = byId(hash.slice(5));
      if (game) return showPlayer(game);
    }
    showBrowse(["home", "games", "categories"].includes(hash) ? hash : "");
  }
  function go(id, section) {
    const next = id ? `play=${encodeURIComponent(id)}` : section || "games";
    if (decodeURIComponent(location.hash.slice(1)) === decodeURIComponent(next)) route();
    else location.hash = next;
  }

  document.addEventListener("click", (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (link && !link.classList.contains("skip-link")) {
      e.preventDefault();
      setMenu(false);
      go(null, link.hash.slice(1));
    }
    const info = e.target.closest("[data-info]");
    if (info) {
      const content = $("info-" + info.dataset.info).content.cloneNode(true);
      const heading = content.querySelector("h2");
      const title = heading.textContent;
      heading.remove();
      openModal(title, [content]);
    }
  });
  window.addEventListener("hashchange", route);

  /* ---------- 7. Menu, popup, keyboard ---------- */
  function setMenu(open) {
    $("menuBtn").setAttribute("aria-expanded", String(open));
    $("navLinks").classList.toggle("is-open", open);
  }
  $("menuBtn").addEventListener("click", () => setMenu($("menuBtn").getAttribute("aria-expanded") !== "true"));

  /* Read more popup: thumbnail (video loops on hover), title, category, description, 3 buttons */
  function makeModalMedia(game) {
    const img = el("img", { src: game.photo, alt: game.name });
    img.addEventListener("error", () => { img.src = "assets/images/fallback-thumb.svg"; }, { once: true });
    const box = el("div", { class: "gm__media" }, img);
    if (!game.preview) return box;

    const video = el("video", { src: game.preview, loop: "", playsinline: "", preload: "metadata" });
    video.muted = true;
    const hint = el("span", { class: "gm__hint", text: finePointer ? "▶ Hover to preview" : "▶ Tap to preview" });
    box.append(video, hint);

    const play = () => {
      box.classList.add("is-previewing");
      video.play().catch((err) => { if (err.name !== "AbortError") stop(); });
    };
    const stop = () => {
      box.classList.remove("is-previewing");
      video.pause();
      video.currentTime = 0;
    };
    video.addEventListener("error", () => { video.remove(); hint.remove(); box.classList.remove("is-previewing"); });
    box.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") play(); });
    box.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") stop(); });
    box.addEventListener("click", (e) => {
      if (e.pointerType === "mouse") return play();
      if (box.classList.contains("is-previewing")) stop();
      else play();
    });
    return box;
  }

  function openGameModal(game) {
    openModal(game.name, [
      el("span", { class: "tag", text: game.category }),
      el("p", { class: "gm__about", text: game.about }),
      el("div", { class: "card__buttons" },
        el("button", { type: "button", class: "btn btn--play btn--wide", text: "▶ Play Game", onclick: () => { closeModal(); go(game.id); } }),
        platformButton("Poki Game", game.poki, "poki"),
        platformButton("Crazy Game", game.crazy, "crazy"))
    ], makeModalMedia(game));
  }

  let opener = null;
  function openModal(title, content, media) {
    opener = document.activeElement;
    $("modalTitle").textContent = title;
    $("modalBody").replaceChildren(...content);
    $("modalMedia").replaceChildren(...(media ? [media] : []));
    $("modal").classList.toggle("modal--game", Boolean(media));
    $("modal").hidden = false;
    document.body.classList.add("no-scroll");
    document.querySelector(".modal__close").focus();
  }
  function closeModal() {
    if ($("modal").hidden) return;
    $("modal").hidden = true;
    $("modalMedia").querySelector("video")?.pause();
    $("modalMedia").replaceChildren();
    document.body.classList.remove("no-scroll");
    if (opener !== search) opener?.focus();
  }
  $("modal").addEventListener("click", (e) => {
    if (e.target === $("modal") || e.target.closest(".modal__close")) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { closeModal(); setMenu(false); setDrop(false); if (stage.classList.contains("is-pseudo-fs")) exitFullscreen(); }
    if (e.key === "Tab" && !$("modal").hidden) {
      const items = [...$("modal").querySelectorAll("button, a[href]")];
      const next = items.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1);
      e.preventDefault();
      items[(next + items.length) % items.length].focus();
    }
    if (e.key === "/" && document.activeElement !== search && !current) { e.preventDefault(); search.focus(); }
  });

  document.querySelectorAll(".js-back").forEach((b) => b.addEventListener("click", () => go(null, "games")));
  $("restartBtn").addEventListener("click", () => current && loadFrame(current));
  $("minBtn").addEventListener("click", () => setMinimized(true));
  $("restoreBtn").addEventListener("click", () => setMinimized(false));
  $("fsBtn").addEventListener("click", enterFullscreen);
  $("fsExitBtn").addEventListener("click", exitFullscreen);

  /* Update the active navbar link while scrolling */
  new IntersectionObserver(([entry]) => {
    if (current) return;
    const section = entry.isIntersecting ? "games" : "home";
    document.querySelectorAll("#navLinks a").forEach((link) =>
      link.classList.toggle("is-active", link.hash === "#" + section));
  }, { rootMargin: "-30% 0px -55% 0px" }).observe($("games"));

  /* ---------- 8. Start ---------- */
  const featured = games.find((g) => g.badges.some((b) => /featured/i.test(b))) || games[0];
  if (featured) {
    $("featuredBtn").hidden = false;
    $("featuredBtn").addEventListener("click", () => go(featured.id));
  }
  $("year").textContent = new Date().getFullYear();
  renderChips();
  renderDropMenu();
  renderList();

  // Keep old ?game=xyz links working
  const old = new URLSearchParams(location.search).get("game");
  if (old && !location.hash) location.replace(location.pathname + "#play=" + encodeURIComponent(old));
  route();
})();
