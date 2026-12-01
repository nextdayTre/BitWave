/**
 * Bit-strip renderer — the semantic editor under the curve.
 *
 * Moved out of main.js in F2. Reads the state tree; writes only the strip DOM.
 * The strip label (data-edit), compact mode and read-only class are DESIGN §8.
 *
 * F4: every operand nibble is a focusable `role="spinbutton"` (DESIGN §6/§8).
 * The roving tabindex lives here so a re-render can restore it — LFO ticks and
 * commits replace the strip's contents, and focus must never fall to <body>
 * (DESIGN §10.33). Read-only strips (derived or driven frames) expose the same
 * values with `aria-readonly` but no tab stop.
 */

import {
  S,
  activeBand,
  activeEditable,
  activeFrameLabel,
  activeReg,
  curFreeFrame,
  editReg,
  focusKey,
  nibCount,
  nibValue,
  nibWeightPow,
} from "../state/instrument.ts";
import { summarizeBand } from "../core/ops.ts";
import { isFocusDriven } from "../state/bindings.ts";

  const stripEl = document.getElementById("strip");
  const nibsEl = document.getElementById("nibs");
  const bandGlowEl = document.getElementById("bandGlow");
  const stripBandBarEl = document.getElementById("stripBandBar");
  const bandRangeTextEl = document.getElementById("bandRangeText");
  const bandMetaTextEl = document.getElementById("bandMetaText");
  const bandHexTextEl = document.getElementById("bandHexText");
  const bandPopTextEl = document.getElementById("bandPopText");
  const bandClearBtnEl = document.getElementById("bandClearBtn");
  const operateBandPillEl = document.getElementById("operateBandPill");

  /* Roving tabindex: the last-focused nibble survives every re-render and is
     where Tab enters the strip. Clamped when the register width changes. */
  let rovingJ = 0;

  function nibAriaText(j, v, n) {
    const base = S.N - 1 - 4 * j;
    const lo = base - 3;
    const hex = v.toString(16).toUpperCase();
    return `nibble ${j + 1} of ${n}, hex ${hex}, bits ${lo}–${base}, weight 2^${nibWeightPow(j)}`;
  }

  function spinAttrs(j, v, n, readonly) {
    const common =
      `role="spinbutton" aria-valuenow="${v}" aria-valuemin="0" aria-valuemax="15"` +
      ` aria-label="nibble ${j + 1} of ${n}" aria-valuetext="${nibAriaText(j, v, n)}"`;
    if (readonly) return `${common} aria-readonly="true"`;
    return `${common} tabindex="${j === rovingJ ? 0 : -1}"`;
  }

  /* The strip always shows the register you are editing. */
  function renderStrip() {
    const r = activeReg();
    const n = nibCount();
    const compact = S.compact;
    const readonly = !activeEditable() || isFocusDriven();
    const label = activeFrameLabel();

    /* If the strip had focus, remember the nibble before innerHTML wipes it. */
    const hadFocus = nibsEl.contains(document.activeElement);
    if (hadFocus) {
      const active = document.activeElement.closest(".nib");
      if (active) rovingJ = Number(active.dataset.j) || 0;
    }
    rovingJ = Math.max(0, Math.min(n - 1, rovingJ));

    const midA = S.N / 2 - 1;
    const midB = S.N / 2;

    let html = "";
    for (let j = 0; j < n; j++) {
      const base = S.N - 1 - 4 * j;
      const v = nibValue(r, j);
      const attrs = spinAttrs(j, v, n, readonly);

      html += `<div class="nib" data-j="${j}" ${attrs}><div class="bits">`;
      for (let k = 0; k < 4; k++) {
        const b = base - k;
        const cls = [
          "bit",
          r.bits[b] ? "on" : "",
          (b === midA || b === midB) ? "mid" : "",
        ].join(" ").trim();
        html += `<i class="${cls}" data-b="${b}">${r.bits[b]}</i>`;
      }
      html += `</div>`;
      html += `<div class="hex" title="scroll to adjust nibble · Shift+click/drag to select band">${v.toString(16).toUpperCase()}</div>`;
      html += `<div class="dec">${v}</div>`;

      /* At 256-bit density a weight under every column would collide, so
         mark every 8th nibble plus the LSB — the scale still reads, and the
         ratio between marks is always 2^32. */
      const showWt = !compact || j % 8 === 0 || j === n - 1;
      html += `<div class="wt">${showWt ? "2^" + nibWeightPow(j) : ""}</div>`;
      html += `</div>`;
    }
    nibsEl.innerHTML = html;

    /* Restore focus to the same nibble (DESIGN §10.33). */
    if (hadFocus && !readonly) {
      const back = nibsEl.querySelector(`.nib[data-j="${rovingJ}"]`);
      if (back) back.focus({ preventScroll: true });
    }

    stripEl.dataset.edit = label;
    stripEl.classList.toggle("is-readonly", readonly);
    stripEl.setAttribute("role", "group");
    stripEl.setAttribute(
      "aria-label",
      `${label} register${readonly ? ", read-only" : ""}`
    );
    syncHoverClasses();
    syncBandOverlay();
  }

  function patchNibble(j) {
    const ff = curFreeFrame();
    const r = ff ? ff.reg : editReg();
    const el = nibsEl.querySelector(`.nib[data-j="${j}"]`);
    if (!el) return;
    const base = S.N - 1 - 4 * j;
    const cells = el.querySelectorAll(".bit");
    for (let k = 0; k < 4; k++) {
      const b = base - k;
      cells[k].textContent = r.bits[b];
      cells[k].classList.toggle("on", !!r.bits[b]);
    }
    const v = nibValue(r, j);
    el.querySelector(".hex").textContent = v.toString(16).toUpperCase();
    const dec = el.querySelector(".dec");
    if (dec) dec.textContent = v;

    /* Keep the semantic value in sync — the fast patch must not leave a stale
       value for a screen reader (aria-valuenow/valuetext). */
    if (!el.hasAttribute("aria-readonly")) {
      const n = nibCount();
      el.setAttribute("aria-valuenow", String(v));
      el.setAttribute("aria-valuetext", nibAriaText(j, v, n));
    }
    if (S.band) syncBandOverlay();
  }

  /**
   * Moves the roving tabindex to nibble `j` and focuses it.
   * The caller owns the "is this strip editable" check.
   */
  function focusNibble(j) {
    const n = nibCount();
    rovingJ = Math.max(0, Math.min(n - 1, j));
    const kids = nibsEl.children;
    for (let k = 0; k < kids.length; k++) {
      if (kids[k].hasAttribute("role")) {
        kids[k].setAttribute("tabindex", k === rovingJ ? "0" : "-1");
      }
    }
    const target = nibsEl.querySelector(`.nib[data-j="${rovingJ}"]`);
    if (target) target.focus({ preventScroll: false });
    return rovingJ;
  }

  function syncHoverClasses() {
    const kids = nibsEl.children;
    const hotKey = focusKey();
    for (let j = 0; j < kids.length; j++) {
      kids[j].classList.toggle("hot", j === S.hoverJ && S.hoverReg === hotKey);
    }
  }

  /**
   * Sync the active nibble band's perimeter glow, `.in-band` classes and
   * local place-value readout (`hex × 2^lo · pop`). Safe to call on render,
   * fast nibble patches and viewport resizes with zero layout shift on `.nib`.
   */
  function syncBandOverlay() {
    const band = activeBand();
    const kids = nibsEl.children;
    for (let j = 0; j < kids.length; j++) {
      kids[j].classList.toggle("in-band", !!band && j >= band.start && j < band.end);
    }

    const r = activeReg();
    const summary = band ? summarizeBand(r.bits, S.N, band) : null;
    stripEl.classList.toggle("has-band", !!summary);

    if (!summary) {
      if (bandGlowEl) bandGlowEl.hidden = true;
      if (stripBandBarEl) stripBandBarEl.hidden = true;
      if (operateBandPillEl) operateBandPillEl.hidden = true;
      return;
    }

    const first = kids[summary.start];
    const last = kids[summary.end - 1];
    if (bandGlowEl && first && last) {
      const sr = stripEl.getBoundingClientRect();
      const fr = first.getBoundingClientRect();
      const lr = last.getBoundingClientRect();
      const left = fr.left - sr.left + stripEl.scrollLeft - 2;
      const right = lr.right - sr.left + stripEl.scrollLeft + 2;
      const top = fr.top - sr.top + stripEl.scrollTop - 1;
      const height = fr.height + 2;
      bandGlowEl.style.left = `${left.toFixed(2)}px`;
      bandGlowEl.style.top = `${top.toFixed(2)}px`;
      bandGlowEl.style.width = `${Math.max(0, right - left).toFixed(2)}px`;
      bandGlowEl.style.height = `${height.toFixed(2)}px`;
      bandGlowEl.hidden = false;
    }

    const label = activeFrameLabel();
    const scaleText = summary.lo === 0 ? "×2^0" : `×2^${summary.lo}`;
    if (bandRangeTextEl) bandRangeTextEl.textContent = `band ${summary.start}..${summary.end}`;
    if (bandMetaTextEl) bandMetaTextEl.textContent = `${summary.bitWidth}b · ${scaleText}`;
    if (bandHexTextEl) {
      bandHexTextEl.textContent = summary.hex;
      bandHexTextEl.title = `band(${label}, ${summary.start}, ${summary.end}) · 0x${summary.hex} ${scaleText}`;
    }
    if (bandPopTextEl) bandPopTextEl.textContent = `pop ${summary.pop}/${summary.bitWidth}`;
    if (stripBandBarEl) stripBandBarEl.hidden = false;
    if (operateBandPillEl) {
      operateBandPillEl.textContent = `band ${summary.start}..${summary.end}`;
      operateBandPillEl.hidden = false;
    }
  }

export {
  stripEl,
  nibsEl,
  bandClearBtnEl,
  renderStrip,
  patchNibble,
  focusNibble,
  syncHoverClasses,
  syncBandOverlay,
};
