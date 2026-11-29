/**
 * Transient Ramanujan Chime Link panel (`#chimePanel`) opened from `01 // SOURCE`.
 *
 * Follows the exact D25 panel contract as `src/ui/source-table.js`:
 *   - hidden on boot (zero layout/pixel impact until opened)
 *   - closes on Esc, outside click, or switching to Frames view
 *   - dynamically lists live Free Frames (`F1`–`F16`) and Lane frames for RX/TX
 */

import {
  S,
  frameName,
  freeFrameName,
  liveFreeFrameKeys,
  liveLaneKeys,
} from "../state/instrument.ts";

export function createChimePanel(deps) {
  const { chimeLink } = deps;

  const btn = document.getElementById("chimeBtn");
  const panel = document.getElementById("chimePanel");
  const closeBtn = document.getElementById("chimeClose");
  const originEl = document.getElementById("chimeOrigin");
  const rxBtn = document.getElementById("chimeRxBtn");
  const targetSel = document.getElementById("chimeTargetSel");
  const autoWidthCb = document.getElementById("chimeAutoWidth");
  const telemetryEl = document.getElementById("chimeTelemetry");
  const sendBtn = document.getElementById("chimeSendBtn");
  const txBtn = document.getElementById("chimeTxBtn");
  const txSourceSel = document.getElementById("chimeTxSourceSel");
  const statusEl = document.getElementById("chimeStatus");

  if (!btn || !panel) {
    return { open: () => {}, close: () => {}, render: () => {}, isOpen: () => false };
  }

  function option(value, label) {
    const opt = document.createElement("option");
    opt.value = value;
    opt.textContent = label;
    return opt;
  }

  function populateSelects(linkState) {
    // RX target selector (auto F1, focus, live free frames, live lane operands — never Z)
    targetSel.textContent = "";
    targetSel.appendChild(option("auto", "auto · F1 (chime)"));
    targetSel.appendChild(option("focus", "focus · active frame"));

    const freeKeys = liveFreeFrameKeys();
    if (freeKeys.length > 0) {
      const grp = document.createElement("optgroup");
      grp.label = "free frames";
      for (const fk of freeKeys) {
        const ff = S.freeFrames[fk];
        const name = freeFrameName(fk);
        grp.appendChild(option(name, ff.label ? `${name} · ${ff.label}` : name));
      }
      targetSel.appendChild(grp);
    }

    const laneGrp = document.createElement("optgroup");
    laneGrp.label = "lane operands";
    for (const lk of liveLaneKeys()) {
      for (const op of ["a", "b"]) {
        const name = frameName(lk, op);
        laneGrp.appendChild(option(name, `Lane ${lk} · ${name}`));
      }
    }
    targetSel.appendChild(laneGrp);
    targetSel.value = linkState.target;
    if (targetSel.value !== linkState.target) targetSel.value = "auto";

    // TX source selector (focus, live free frames, live lane frames including Z)
    txSourceSel.textContent = "";
    txSourceSel.appendChild(option("focus", "focus · active frame / lane"));

    if (freeKeys.length > 0) {
      const grp = document.createElement("optgroup");
      grp.label = "free frames";
      for (const fk of freeKeys) {
        const ff = S.freeFrames[fk];
        const name = freeFrameName(fk);
        grp.appendChild(option(name, ff.label ? `${name} · ${ff.label}` : name));
      }
      txSourceSel.appendChild(grp);
    }

    const txLaneGrp = document.createElement("optgroup");
    txLaneGrp.label = "lane frames";
    for (const lk of liveLaneKeys()) {
      for (const fr of ["a", "b", "z"]) {
        const name = frameName(lk, fr);
        txLaneGrp.appendChild(option(name, `Lane ${lk} · ${name}`));
      }
    }
    txSourceSel.appendChild(txLaneGrp);
    txSourceSel.value = linkState.txSource;
    if (txSourceSel.value !== linkState.txSource) txSourceSel.value = "focus";
  }

  function render(linkState = chimeLink.getState()) {
    const active = linkState.rx || linkState.tx;
    btn.classList.toggle("on", active);
    btn.title = active
      ? `Chime link active (${linkState.rx ? "RX" : ""}${linkState.rx && linkState.tx ? "+" : ""}${linkState.tx ? "TX" : ""}) · ${linkState.rxCount} rx · ${linkState.txCount} tx`
      : "Live bidirectional link with The Ramanujan Chime (BroadcastChannel)";

    if (originEl) {
      if (!linkState.supported) {
        originEl.hidden = false;
        originEl.textContent = "BroadcastChannel unavailable in this browser context; bridge & postMessage remain active.";
      } else if (linkState.isFileOrigin) {
        originEl.hidden = false;
        originEl.textContent = "Opened via file:// — browsers isolate BroadcastChannel across file tabs. Serve both apps on the same http://localhost origin for live tab-to-tab streaming.";
      } else {
        originEl.hidden = true;
      }
    }

    rxBtn.setAttribute("aria-pressed", String(linkState.rx));
    rxBtn.classList.toggle("on", linkState.rx);
    rxBtn.textContent = linkState.rx ? "RX armed" : "RX off";

    txBtn.setAttribute("aria-pressed", String(linkState.tx));
    txBtn.classList.toggle("on", linkState.tx);
    txBtn.textContent = linkState.tx ? "auto TX on" : "auto TX off";

    autoWidthCb.checked = linkState.autoWidth;

    if (!panel.hidden) populateSelects(linkState);

    const lam = linkState.lambda.toFixed(2);
    const kap = linkState.kappa.toFixed(2);
    const sigTag = linkState.sigma ? ` σ=${linkState.sigma > 0 ? "+" : ""}${linkState.sigma}` : "";
    if (linkState.lastHex) {
      const hexShort = linkState.lastHex.length > 16
        ? `${linkState.lastHex.slice(0, 16)}…`
        : linkState.lastHex;
      const parts = [
        `${linkState.lastWidth ?? S.N}b ${hexShort}`,
        `λ=${lam} κ=${kap}${sigTag}`,
      ];
      if (linkState.preset !== null) parts.unshift(`P${linkState.preset}`);
      if (linkState.contact) parts.push("bow");
      telemetryEl.textContent = parts.join(" · ");
    } else {
      telemetryEl.textContent = `waiting for bitwave-chime-out · λ=${lam} κ=${kap}${sigTag}`;
    }

    const modeTag = linkState.rx && linkState.tx
      ? "two-way live"
      : linkState.rx
        ? "RX armed"
        : linkState.tx
          ? "auto TX"
          : "dormant";
    statusEl.textContent = `${modeTag} · ${linkState.rxCount} rx · ${linkState.txCount} tx`;
  }

  function openPanel() {
    panel.hidden = false;
    btn.setAttribute("aria-expanded", "true");
    render();
    rxBtn.focus();
  }

  function closePanel(returnFocus = false) {
    if (panel.hidden) return;
    panel.hidden = true;
    btn.setAttribute("aria-expanded", "false");
    if (returnFocus) btn.focus();
  }

  btn.addEventListener("click", () => (panel.hidden ? openPanel() : closePanel(true)));
  closeBtn.addEventListener("click", () => closePanel(true));

  rxBtn.addEventListener("click", () => {
    chimeLink.configure({ rx: !S.chime.rx });
  });

  txBtn.addEventListener("click", () => {
    const next = !S.chime.tx;
    chimeLink.configure({ tx: next });
    if (next) chimeLink.sendNow({ silent: false, dedupe: false });
  });

  sendBtn.addEventListener("click", () => {
    chimeLink.sendNow({ silent: false, dedupe: false });
  });

  targetSel.addEventListener("change", () => {
    chimeLink.configure({ target: targetSel.value });
  });

  txSourceSel.addEventListener("change", () => {
    chimeLink.configure({ txSource: txSourceSel.value });
  });

  autoWidthCb.addEventListener("change", () => {
    chimeLink.configure({ autoWidth: autoWidthCb.checked });
  });

  document.addEventListener("pointerdown", (e) => {
    if (panel.hidden) return;
    if (panel.contains(e.target) || e.target === btn) return;
    closePanel(false);
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !panel.hidden) {
      closePanel(true);
      e.preventDefault();
    }
  });

  chimeLink.subscribe((st) => render(st));
  render();

  return {
    open: openPanel,
    close: closePanel,
    render: () => render(),
    isOpen: () => !panel.hidden,
  };
}
