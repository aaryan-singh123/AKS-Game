/**
 * AKS Games — Shared Game Audio & Lifecycle Bridge
 * -------------------------------------------------------------------------
 * Include this file in every HTML5 game under `games/<game-id>/index.html`:
 *   <script src="../shared/aks-game-audio.js"></script>
 *
 * Responsibilities:
 *  1. Provides a single Web Audio API master GainNode (`getMasterNode()`), so
 *     all background music and sound effects scale together cleanly.
 *  2. Listens for volume/mute postMessage commands from the AKS Games parent
 *     player and validates sender source & origin.
 *  3. Announces READY to the parent player so the loading overlay dismisses
 *     and the current session volume/mute state is pushed immediately.
 *  4. Safely handles browser autoplay rules by unlocking AudioContext on the
 *     first valid user gesture inside the game.
 */
(function (global) {
  "use strict";

  const MESSAGE_TYPE = "AKS_GAME_AUDIO";

  const state = {
    volume: 1.0,
    muted: false,
    ctx: null,
    masterGain: null,
    initialized: false,
    readySent: false,
    allowedOrigins: [],
    listeners: new Set(),
    mediaElements: new Set()
  };

  function resolveDefaultAllowedOrigins() {
    const origins = [];
    try {
      if (global.location && global.location.origin && global.location.origin !== "null") {
        origins.push(global.location.origin);
      }
      if (global.AKS_AUDIO_CONFIG && Array.isArray(global.AKS_AUDIO_CONFIG.allowedOrigins)) {
        for (const origin of global.AKS_AUDIO_CONFIG.allowedOrigins) {
          if (typeof origin === "string" && origin.trim()) {
            origins.push(origin.trim());
          }
        }
      }
    } catch (_) {
      // Ignore restricted location reads
    }
    return Array.from(new Set(origins));
  }

  function isOriginAllowed(origin) {
    if (!origin || typeof origin !== "string") return false;
    if (state.allowedOrigins.length > 0) {
      return state.allowedOrigins.includes(origin);
    }
    // Special fallback ONLY when running directly from file:// where origin is "null"
    try {
      if (global.location && global.location.protocol === "file:" && origin === "null") {
        return true;
      }
    } catch (_) {}
    return false;
  }

  function getPostMessageTargetOrigin() {
    try {
      if (global.location && global.location.origin && global.location.origin !== "null") {
        return global.location.origin;
      }
      if (state.allowedOrigins.length > 0) {
        return state.allowedOrigins[0];
      }
    } catch (_) {}
    return null;
  }

  function clampVolume(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return state.volume;
    return Math.min(1, Math.max(0, num));
  }

  function getEffectiveVolume() {
    return state.muted ? 0 : state.volume;
  }

  function applyGain() {
    const effective = getEffectiveVolume();

    if (state.masterGain && state.ctx) {
      try {
        const now = state.ctx.currentTime;
        state.masterGain.gain.cancelScheduledValues(now);
        state.masterGain.gain.setTargetAtTime(effective, now, 0.015);
      } catch (_) {
        state.masterGain.gain.value = effective;
      }
    }

    for (const el of state.mediaElements) {
      try {
        el.muted = state.muted;
        el.volume = state.volume;
      } catch (_) {}
    }

    for (const cb of state.listeners) {
      try {
        cb({
          volume: state.volume,
          muted: state.muted,
          effectiveVolume: effective
        });
      } catch (_) {}
    }
  }

  function ensureAudioContext() {
    if (!state.ctx) {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      state.ctx = new AudioCtx();
      state.masterGain = state.ctx.createGain();
      state.masterGain.gain.value = getEffectiveVolume();
      state.masterGain.connect(state.ctx.destination);
    }
    return state.ctx;
  }

  function unlockAudio() {
    const ctx = ensureAudioContext();
    if (!ctx) return Promise.resolve(false);
    if (ctx.state === "suspended") {
      return ctx.resume().then(() => {
        applyGain();
        return true;
      }).catch(() => false);
    }
    applyGain();
    return Promise.resolve(true);
  }

  function bindAutoplayUnlock() {
    const unlockEvents = ["pointerdown", "keydown", "touchstart"];
    const onGesture = () => {
      if (state.ctx && state.ctx.state === "running") return;
      unlockAudio();
    };
    for (const evName of unlockEvents) {
      global.addEventListener(evName, onGesture, { passive: true, capture: true });
    }
  }

  function handleParentMessage(event) {
    if (!event) return;
    if (global.parent && global.parent !== global && event.source !== global.parent) {
      return;
    }
    if (!isOriginAllowed(event.origin)) {
      return;
    }

    const msg = event.data;
    if (!msg || typeof msg !== "object" || msg.type !== MESSAGE_TYPE) {
      return;
    }

    if (msg.action === "SET_VOLUME" || msg.action === "SYNC_STATE") {
      if (typeof msg.volume === "number") {
        state.volume = clampVolume(msg.volume);
      }
      if (typeof msg.muted === "boolean") {
        state.muted = msg.muted;
      } else if (state.volume === 0) {
        state.muted = true;
      }
      applyGain();
    } else if (msg.action === "SET_MUTED") {
      state.muted = Boolean(msg.muted);
      applyGain();
    }
  }

  function notifyReady() {
    if (!global.parent || global.parent === global) return;
    const targetOrigin = getPostMessageTargetOrigin();
    if (!targetOrigin) return;
    try {
      global.parent.postMessage(
        {
          type: MESSAGE_TYPE,
          action: "READY"
        },
        targetOrigin
      );
      state.readySent = true;
    } catch (_) {}
  }

  function init(options) {
    if (!state.initialized) {
      state.allowedOrigins = resolveDefaultAllowedOrigins();
      if (options && Array.isArray(options.allowedOrigins)) {
        state.allowedOrigins = Array.from(
          new Set([...state.allowedOrigins, ...options.allowedOrigins])
        );
      }
      global.addEventListener("message", handleParentMessage);
      bindAutoplayUnlock();
      state.initialized = true;
    }

    if (options && options.createContextImmediately) {
      ensureAudioContext();
    }

    if (!state.readySent && (!options || options.autoNotifyReady !== false)) {
      notifyReady();
    }

    return api;
  }

  const api = {
    init,
    configure(options) {
      if (options && Array.isArray(options.allowedOrigins)) {
        state.allowedOrigins = Array.from(
          new Set(options.allowedOrigins.filter((o) => typeof o === "string" && o.trim()))
        );
      }
      return api;
    },
    unlock: unlockAudio,
    notifyReady,
    getContext() {
      return ensureAudioContext();
    },
    getMasterNode() {
      ensureAudioContext();
      return state.masterGain;
    },
    connect(audioNode) {
      const master = api.getMasterNode();
      if (master && audioNode && typeof audioNode.connect === "function") {
        audioNode.connect(master);
      }
      return master;
    },
    registerMediaElement(mediaEl) {
      if (!mediaEl || typeof mediaEl !== "object") return;
      state.mediaElements.add(mediaEl);
      try {
        mediaEl.muted = state.muted;
        mediaEl.volume = state.volume;
      } catch (_) {}
    },
    getVolume() {
      return state.volume;
    },
    isMuted() {
      return state.muted;
    },
    getEffectiveVolume,
    onChange(callback) {
      if (typeof callback !== "function") return function () {};
      state.listeners.add(callback);
      return function unsubscribe() {
        state.listeners.delete(callback);
      };
    }
  };

  global.AKSGameAudio = api;
})(window);
