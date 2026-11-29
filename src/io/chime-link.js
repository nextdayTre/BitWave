/**
 * Live bidirectional bridge over `BroadcastChannel('bitwave-feed')` (and
 * optional `window.postMessage`) between BitWave and The Ramanujan Chime.
 *
 * Dormant on boot (`rx: false`, `tx: false`) so default state, `?fresh`
 * sessions, `.bitwave` files and rendered pixels remain 100% untouched.
 *
 * Safety invariants:
 *   - Inbound `bitwave-chime-out` messages auto-target a dedicated Free Frame
 *     (`F1`, auto-created if absent and undriven) so focused user registers are
 *     never clobbered by accident.
 *   - Echo-loop guard suppresses auto-TX when the outbound frame matches the
 *     inbound RX target during an inbound transaction and deduplicates repeats.
 *   - Graceful degradation under `file://` opaque origins where browsers
 *     isolate BroadcastChannel across tabs.
 */

import {
  CHIME_CHANNEL,
  buildChimeFeedMessage,
  formatChimeSourceNote,
  parseChimeOutMessage,
} from "../core/chime-protocol.ts";
import {
  APP_FREE_FRAME_CAP,
  frameRefFromName,
  freeFrameKeyFromName,
  freeFrameName,
} from "../core/agent-defaults.ts";
import { SIZES, bitsToNibbles, toHex } from "../core/registers.ts";
import {
  S,
  activeEditable,
  activeFrameLabel,
  curFreeFrame,
  curLane,
  focusKey,
  frameName,
  liveFreeFrameKeys,
  regOf,
  syncTarget,
} from "../state/instrument.ts";
import { addFreeFrame, setFreeFrameMeta, setHexWord } from "../state/actions.ts";
import { isFocusDriven, isFreeInputDriven, isInputDriven } from "../state/bindings.ts";
import { evaluate } from "../state/routing.ts";
import { captureProject } from "../state/project-bridge.ts";

const AUTO_TX_DEBOUNCE_MS = 90;

export function createChimeLink(deps) {
  const {
    store,
    resizeRegister,
    setSize,
    lfoStop,
    syncEditUi,
    syncViewUi,
    renderStrip,
    updateReadouts,
    renderSources,
    setStatus,
    announce,
  } = deps;

  const listeners = new Set();
  const isFileOrigin = typeof location !== "undefined" && location.protocol === "file:";
  let channel = null;
  let supported = false;
  let inRxTransaction = false;
  let lastRxFrame = null;
  let lastTxSignature = "";
  let txTimer = 0;

  if (typeof BroadcastChannel === "function") {
    try {
      channel = new BroadcastChannel(CHIME_CHANNEL);
      supported = true;
      channel.onmessage = (event) => {
        handleWireMessage(event && event.data, "broadcast");
      };
    } catch (_) {
      channel = null;
      supported = false;
    }
  }

  if (typeof window !== "undefined") {
    window.addEventListener("message", (event) => {
      handleWireMessage(event && event.data, "postMessage");
    });
  }

  function snapshot() {
    return {
      channel: CHIME_CHANNEL,
      supported,
      isFileOrigin,
      rx: S.chime.rx,
      tx: S.chime.tx,
      target: S.chime.target,
      txSource: S.chime.txSource,
      autoWidth: S.chime.autoWidth,
      rxCount: S.chime.rxCount,
      txCount: S.chime.txCount,
      lastHex: S.chime.lastHex,
      lastWidth: S.chime.lastWidth,
      preset: S.chime.preset,
      lambda: S.chime.lambda,
      kappa: S.chime.kappa,
      sigma: S.chime.sigma,
      xi: S.chime.xi,
      contact: S.chime.contact,
    };
  }

  function notify() {
    const snap = snapshot();
    for (const fn of [...listeners]) {
      try {
        fn(snap);
      } catch (_) {
        /* isolate listener */
      }
    }
  }

  function handleWireMessage(data, transport) {
    if (!S.chime.rx) return;
    const parsed = parseChimeOutMessage(data);
    if (!parsed) return;
    applyInbound(parsed, transport);
  }

  /**
   * Resolve (or safely create) the destination register for an inbound Chime
   * message. `"auto"` picks an undriven `F1` (or existing `"chime"` free frame,
   * or creates the next free frame) so focused user work is never overwritten.
   */
  function resolveRxDestination(targetSpec, sourceNote) {
    if (targetSpec === "auto") {
      // 1. Prefer an existing undriven free frame already tagged "chime".
      for (const fk of liveFreeFrameKeys()) {
        const ff = S.freeFrames[fk];
        if (ff && ff.label.toLowerCase() === "chime" && !isFreeInputDriven(ff)) {
          return { kind: "free", key: fk, name: freeFrameName(fk), ff, created: false };
        }
      }
      // 2. Otherwise use F1 if live and undriven.
      if (S.freeFrames["1"] && !isFreeInputDriven(S.freeFrames["1"])) {
        return { kind: "free", key: "1", name: "F1", ff: S.freeFrames["1"], created: false };
      }
      // 3. Otherwise allocate a fresh Free Frame tagged "chime".
      const createdKey = addFreeFrame({ label: "chime", sourceNote });
      if (!createdKey) {
        return {
          error: {
            code: "E_OUT_OF_RANGE",
            message: `all ${APP_FREE_FRAME_CAP} free frames are occupied; choose an explicit RX target`,
          },
        };
      }
      return {
        kind: "free",
        key: createdKey,
        name: freeFrameName(createdKey),
        ff: S.freeFrames[createdKey],
        created: true,
      };
    }

    if (targetSpec === "focus") {
      const ff = curFreeFrame();
      if (ff) {
        if (isFreeInputDriven(ff)) {
          return {
            error: {
              code: "E_DRIVEN_INPUT",
              message: `${freeFrameName(ff.key)} is driven; unplug it or choose another RX target`,
            },
          };
        }
        return { kind: "free", key: ff.key, name: freeFrameName(ff.key), ff, created: false };
      }
      if (!activeEditable() || isFocusDriven()) {
        return {
          error: {
            code: "E_DRIVEN_INPUT",
            message: `${activeFrameLabel()} is read-only or driven; choose an editable RX target`,
          },
        };
      }
      const sl = curLane();
      const fk = focusKey(sl);
      return { kind: "lane", lane: sl, operand: fk, name: frameName(sl.key, fk), created: false };
    }

    const freeKey = freeFrameKeyFromName(targetSpec);
    if (freeKey !== null) {
      const ff = S.freeFrames[freeKey];
      if (!ff) {
        return {
          error: {
            code: "E_OUT_OF_RANGE",
            message: `free frame ${freeFrameName(freeKey)} is not live`,
          },
        };
      }
      if (isFreeInputDriven(ff)) {
        return {
          error: {
            code: "E_DRIVEN_INPUT",
            message: `${freeFrameName(freeKey)} is driven; unplug it first`,
          },
        };
      }
      return { kind: "free", key: freeKey, name: freeFrameName(freeKey), ff, created: false };
    }

    const ref = frameRefFromName(targetSpec);
    if (!ref || ref.frame === "z") {
      return {
        error: {
          code: "E_BAD_ENUM",
          message: `invalid RX target: ${String(targetSpec)}`,
        },
      };
    }
    const sl = S.lanes[ref.lane];
    if (!sl) {
      return {
        error: {
          code: "E_OUT_OF_RANGE",
          message: `lane ${ref.lane} is not live`,
        },
      };
    }
    if (isInputDriven(sl, ref.frame)) {
      return {
        error: {
          code: "E_DRIVEN_INPUT",
          message: `${ref.name} is driven; unplug it first`,
        },
      };
    }
    return { kind: "lane", lane: sl, operand: ref.frame, name: ref.name, created: false };
  }

  function applyInbound(parsed, transport = "broadcast") {
    const sourceNote = formatChimeSourceNote(parsed);
    let outcome = null;

    inRxTransaction = true;
    try {
      store.patch(() => {
        if (
          S.chime.autoWidth &&
          parsed.supportedWidth !== null &&
          parsed.supportedWidth !== S.N
        ) {
          resizeRegister(parsed.supportedWidth);
          if (setSize) setSize(SIZES.indexOf(parsed.supportedWidth));
        }

        const dest = resolveRxDestination(S.chime.target, sourceNote);
        if (dest.error) {
          outcome = { ok: false, error: dest.error };
          return;
        }

        if (lfoStop && S.lfo.on && S.lfo.mode !== "clock") {
          /* Keep `clock` LFO running so Chime-fed cyclic endomorphisms stay live! */
          lfoStop();
        }

        const reg = dest.kind === "free" ? dest.ff.reg : regOf(dest.operand, dest.lane);
        setHexWord(reg, parsed.hex);
        syncTarget(reg, true);

        if (dest.kind === "free") {
          const nextLabel = dest.ff.label || "chime";
          setFreeFrameMeta(dest.ff, { label: nextLabel, sourceNote });
        }

        S.chime.rxCount += 1;
        S.chime.lastHex = toHex(reg.bits, S.N);
        S.chime.lastWidth = S.N;
        S.chime.preset = parsed.meta.preset;
        if (parsed.meta.lambda !== null) S.chime.lambda = parsed.meta.lambda;
        if (parsed.meta.kappa !== null) S.chime.kappa = parsed.meta.kappa;
        if (parsed.meta.sigma !== null) S.chime.sigma = parsed.meta.sigma;
        if (parsed.meta.xi !== null) S.chime.xi = parsed.meta.xi;
        S.chime.contact = parsed.meta.contact;
        lastRxFrame = dest.name;

        evaluate(true);
        renderStrip();
        updateReadouts();
        if (syncEditUi) syncEditUi();
        if (syncViewUi) syncViewUi();
        outcome = {
          ok: true,
          frame: dest.name,
          width: S.N,
          hex: S.chime.lastHex,
          created: dest.created,
          transport,
        };
      });
    } finally {
      inRxTransaction = false;
    }

    if (outcome && outcome.ok) {
      if (renderSources) renderSources();
      if (setStatus) {
        setStatus(`chime rx → ${outcome.frame} (${outcome.width}b · ${outcome.hex.slice(0, 16)}${outcome.hex.length > 16 ? "…" : ""})`);
      }
      if (announce) announce(`received Chime register into ${outcome.frame}`);
      notify();
      // Echo-safe forwarding: if Auto TX is on and targeting a DIFFERENT derived frame,
      // schedule a debounced TX so closed-loop transforms (e.g. F1 -> Z1 -> Chime) stream cleanly.
      if (S.chime.tx) {
        const txFrame = currentTxFrameName();
        if (txFrame && txFrame !== lastRxFrame) scheduleAutoTx();
      }
    } else if (outcome && outcome.error && setStatus) {
      setStatus(`chime rx refused: ${outcome.error.message}`, true);
      notify();
    }

    return outcome || { ok: false, error: { code: "E_INTERNAL", message: "failed to apply Chime message" } };
  }

  function currentTxFrameName() {
    const spec = S.chime.txSource;
    if (spec === "focus") return activeFrameLabel();
    return spec;
  }

  function buildOutboundPayload() {
    const spec = S.chime.txSource;

    if (spec === "focus") {
      const ff = curFreeFrame();
      if (ff) {
        const name = freeFrameName(ff.key);
        const hex = toHex(ff.reg.bits, S.N);
        return {
          frame: name,
          message: buildChimeFeedMessage({
            kind: "register",
            name: ff.label ? `BitWave · ${name} (${ff.label})` : `BitWave · ${name}`,
            label: ff.label ? `${name} · ${ff.label}` : name,
            hex,
            width: S.N,
          }),
        };
      }
      const sl = curLane();
      const fk = focusKey(sl);
      const name = frameName(sl.key, fk);
      // Full project doc preserves all 1–8 lanes & focus lens in Chime's BitWaveFeed.
      return {
        frame: name,
        message: buildChimeFeedMessage({
          kind: "project",
          name: `BitWave · Lane ${sl.key} (${name})`,
          doc: captureProject("1970-01-01T00:00:00.000Z"),
        }),
      };
    }

    const freeKey = freeFrameKeyFromName(spec);
    if (freeKey !== null) {
      const ff = S.freeFrames[freeKey];
      if (!ff) return null;
      const name = freeFrameName(freeKey);
      return {
        frame: name,
        message: buildChimeFeedMessage({
          kind: "register",
          name: ff.label ? `BitWave · ${name} (${ff.label})` : `BitWave · ${name}`,
          label: ff.label ? `${name} · ${ff.label}` : name,
          hex: toHex(ff.reg.bits, S.N),
          width: S.N,
        }),
      };
    }

    const ref = frameRefFromName(spec);
    if (!ref || !S.lanes[ref.lane]) return null;
    const sl = S.lanes[ref.lane];
    if (ref.frame === "z") {
      return {
        frame: ref.name,
        message: buildChimeFeedMessage({
          kind: "lane",
          name: `BitWave · Lane ${sl.key} (${ref.name})`,
          label: ref.name,
          hexA: toHex(sl.A.bits, S.N),
          hexB: toHex(sl.B.bits, S.N),
          op: sl.binop,
          width: S.N,
          nibblesZ: bitsToNibbles(sl.Z.bits, S.N),
        }),
      };
    }
    const reg = regOf(ref.frame, sl);
    return {
      frame: ref.name,
      message: buildChimeFeedMessage({
        kind: "register",
        name: `BitWave · ${ref.name}`,
        label: ref.name,
        hex: toHex(reg.bits, S.N),
        width: S.N,
      }),
    };
  }

  function sendNow({ silent = false, dedupe = false } = {}) {
    const built = buildOutboundPayload();
    if (!built) {
      return {
        ok: false,
        error: { code: "E_OUT_OF_RANGE", message: `TX source ${S.chime.txSource} is not live` },
        link: snapshot(),
      };
    }
    const sig = JSON.stringify(built.message);
    if (dedupe && sig === lastTxSignature) {
      return { ok: true, skipped: true, posted: false, frame: built.frame, message: built.message, link: snapshot() };
    }
    let posted = false;
    if (channel) {
      try {
        channel.postMessage(built.message);
        posted = true;
      } catch (_) {
        posted = false;
      }
    }
    lastTxSignature = sig;
    S.chime.txCount += 1;
    if (!silent && setStatus) {
      setStatus(`chime tx → ${built.frame} (${S.N}b)`);
    }
    notify();
    return { ok: true, skipped: false, posted, frame: built.frame, message: built.message, link: snapshot() };
  }

  function scheduleAutoTx() {
    clearTimeout(txTimer);
    txTimer = setTimeout(() => {
      if (!S.chime.tx || S.drag >= 0) return;
      sendNow({ silent: true, dedupe: true });
    }, AUTO_TX_DEBOUNCE_MS);
  }

  /* Auto TX hooks into the store transaction stream, guarded against drag churn
     and inbound RX echo. */
  store.subscribe(() => {
    if (!S.chime.tx || S.drag >= 0) return;
    if (inRxTransaction) return;
    scheduleAutoTx();
  });

  function validateTargetSpec(value, allowZ) {
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    if (trimmed === "focus") return "focus";
    if (!allowZ && trimmed === "auto") return "auto";
    const fk = freeFrameKeyFromName(trimmed);
    if (fk !== null) return freeFrameName(fk);
    const ref = frameRefFromName(trimmed);
    if (ref && (allowZ || ref.frame !== "z")) return ref.name;
    return null;
  }

  function configure(patch) {
    if (!patch || typeof patch !== "object" || Array.isArray(patch)) {
      return {
        ok: false,
        error: { code: "E_BAD_ARGS", message: "setChimeLink expects an object" },
        link: snapshot(),
      };
    }
    const allowed = ["rx", "tx", "target", "txSource", "autoWidth"];
    for (const key of Object.keys(patch)) {
      if (!allowed.includes(key)) {
        return {
          ok: false,
          error: { code: "E_BAD_ARGS", message: `unknown chimeLink option: ${key}` },
          link: snapshot(),
        };
      }
    }
    if (patch.rx !== undefined && typeof patch.rx !== "boolean") {
      return { ok: false, error: { code: "E_BAD_ARGS", message: "rx must be a boolean" }, link: snapshot() };
    }
    if (patch.tx !== undefined && typeof patch.tx !== "boolean") {
      return { ok: false, error: { code: "E_BAD_ARGS", message: "tx must be a boolean" }, link: snapshot() };
    }
    if (patch.autoWidth !== undefined && typeof patch.autoWidth !== "boolean") {
      return { ok: false, error: { code: "E_BAD_ARGS", message: "autoWidth must be a boolean" }, link: snapshot() };
    }
    let nextTarget;
    if (patch.target !== undefined) {
      nextTarget = validateTargetSpec(patch.target, false);
      if (!nextTarget) {
        return {
          ok: false,
          error: { code: "E_BAD_ENUM", message: "target must be auto, focus, F1–F16 or an operand frame (A–P)" },
          link: snapshot(),
        };
      }
    }
    let nextTxSource;
    if (patch.txSource !== undefined) {
      nextTxSource = validateTargetSpec(patch.txSource, true);
      if (!nextTxSource) {
        return {
          ok: false,
          error: { code: "E_BAD_ENUM", message: "txSource must be focus, F1–F16 or a lane frame (A–P, Z1–Z8)" },
          link: snapshot(),
        };
      }
    }

    if (patch.rx !== undefined) S.chime.rx = patch.rx;
    if (patch.tx !== undefined) {
      S.chime.tx = patch.tx;
      if (!patch.tx) clearTimeout(txTimer);
      else lastTxSignature = ""; // fresh arm transmits next update
    }
    if (nextTarget !== undefined) S.chime.target = nextTarget;
    if (nextTxSource !== undefined) {
      S.chime.txSource = nextTxSource;
      lastTxSignature = "";
    }
    if (patch.autoWidth !== undefined) S.chime.autoWidth = patch.autoWidth;

    notify();
    return { ok: true, link: snapshot() };
  }

  /** Direct deterministic injection path (bridge `receiveChime` + tests). */
  function receive(raw) {
    const parsed = parseChimeOutMessage(raw);
    if (!parsed) {
      return {
        ok: false,
        error: {
          code: "E_BAD_ARGS",
          message: "expected a valid bitwave-chime-out message with hexadecimal `hex`",
        },
        link: snapshot(),
      };
    }
    const res = applyInbound(parsed, "api");
    return res.ok
      ? { ok: true, frame: res.frame, width: res.width, hex: res.hex, created: res.created, link: snapshot() }
      : { ok: false, error: res.error, link: snapshot() };
  }

  function subscribe(fn) {
    if (typeof fn !== "function") return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  return {
    getState: snapshot,
    configure,
    sendNow,
    receive,
    subscribe,
  };
}
