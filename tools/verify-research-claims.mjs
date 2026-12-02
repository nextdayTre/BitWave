#!/usr/bin/env node
/**
 * Independent audit of the numbers in the "Binary Symmetry, Metallic Ratios and
 * Architectural Acoustics" research note (a Gemini deep-research report about BitWave).
 *
 * Every word identity is recomputed by the instrument's own core (`computeZ`,
 * `fromHex`/`toHex`, `popcount`); per-nibble transforms go through the real
 * expression evaluator (`rol4`/duplation are not core operations, but
 * `band(A, ~A, 4, 8)` and the mask shifts are, so the note's registers are
 * rebuilt with the shipped grammar rather than a private copy of it).
 *
 * Only the 8-point DFT and the statistics are local: the instrument has no
 * spectral readout and no binomial test, so those cannot be delegated.
 *
 * Usage:
 *   node tools/verify-research-claims.mjs            # human table, exit 1 on a mismatch
 *   node tools/verify-research-claims.mjs --json     # machine envelope on stdout
 *   node tools/verify-research-claims.mjs --tables   # include the per-frame spectra
 *
 * The note's own claims are marked `claim`; the last section holds the two
 * *discriminating* checks (`counter`) that show what the claims do NOT establish.
 */

import { fromHex, toHex, popcount, nibCount } from "../src/core/registers.ts";
import { computeZ } from "../src/core/derive.ts";
import { evaluateExpression } from "../src/core/expression.ts";

const args = new Set(process.argv.slice(2));
const asJson = args.has("--json");
const showTables = args.has("--tables");

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

const N8 = 32; // an 8-nibble register: the width the note's experiments assume
const N16 = 64;

/** Word -> MSB-first nibble array, via the core. */
function nibs(hex, N = N8) {
  const bits = fromHex(hex, N);
  return Array.from({ length: nibCount(N) }, (_, j) => nibAt(bits, N, j));
}

/** Core nibble read (re-exported shape so the DFT and the UI agree). */
function nibAt(bits, N, j) {
  const shift = 4 * (nibCount(N) - 1 - j);
  let v = 0;
  for (let k = 3; k >= 0; k -= 1) v = (v << 1) | bits[shift + k];
  return v;
}

/** Unnormalised N-point DFT magnitude, the convention the note's tables use. */
function dft(x) {
  const n = x.length;
  const out = [];
  for (let k = 0; k < n; k += 1) {
    let re = 0;
    let im = 0;
    for (let t = 0; t < n; t += 1) {
      const th = (-2 * Math.PI * k * t) / n;
      re += x[t] * Math.cos(th);
      im += x[t] * Math.sin(th);
    }
    out.push(Math.hypot(re, im));
  }
  return out;
}
const spectrum = (hex, N = N8) => dft(nibs(hex, N));
const r2 = (v) => Math.round(v * 100) / 100;

/** Even bins k = 2, 4, 6 -> the note's "EvMax"; odd bins -> "OdMax". */
function bins(hex, N = N8) {
  const m = spectrum(hex, N);
  const ev = m.filter((_, k) => k > 0 && k % 2 === 0);
  const od = m.filter((_, k) => k % 2 === 1);
  return {
    dc: r2(m[0] / m.length),
    mag: m.map(r2),
    evMax: r2(Math.max(...ev)),
    odMax: r2(Math.max(...od)),
  };
}

/** Per-nibble map through the shipped expression grammar. */
function mapNibbles(hex, fnSource, N = N8) {
  const bits = fromHex(hex, N);
  const frames = { A: BigInt("0x" + toHex(bits, N)) };
  const v = evaluateExpression(fnSource, { width: N, frames });
  return toHex(fromHex(v.toString(16).toUpperCase(), N), N);
}

const rol4 = (hex, N = N8) => mapNibbles(hex, "((A & 0x77777777) << 1) | ((A & 0x88888888) >> 3)", N);
const dup4 = (hex, N = N8) => mapNibbles(hex, "(A & 0x77777777) << 1", N);
const shr4 = (hex, N = N8) => mapNibbles(hex, "(A >> 1) & 0x77777777", N);

/** Unicode-free nibble string for messages. */
const H = (v) => BigInt(v).toString(16).toUpperCase().padStart(8, "0");

// ---------------------------------------------------------------------------
// claim book
// ---------------------------------------------------------------------------

const rows = [];
const record = (kind, label, got, want, note = "") => {
  const ok = String(got) === String(want);
  rows.push({ kind, label, got: String(got), want: String(want), ok, note });
  return ok;
};
const claim = (label, got, want, note) => record("claim", label, got, want, note);
const counter = (label, got, want, note) => record("counter", label, got, want, note);

// --- 1. the words ---------------------------------------------------------
claim("phi ^ deltaS", toHex(computeZ(fromHex("9E3761C8", N8), fromHex("6A0995F6", N8), N8, "xor"), N8), "F43EF43E");
claim("phi & deltaS", toHex(computeZ(fromHex("9E3761C8", N8), fromHex("6A0995F6", N8), N8, "and"), N8), "0A0101C0");
claim("phi | deltaS", toHex(computeZ(fromHex("9E3761C8", N8), fromHex("6A0995F6", N8), N8, "or"), N8), "FE3FF5FE");
claim("per-nibble duplation(deltaS)", dup4("6A0995F6"), "C4022AEC", "note writes (B << 1) & 0xF, which in a 32-bit register is 0000000C");
claim("per-nibble duplation(phi)", dup4("9E3761C8"), "2C6EC280");
claim("per-nibble mediation(phi)", shr4("9E3761C8"), "47133064");
claim("per-nibble mediation(deltaS)", shr4("6A0995F6"), "35044273");

// --- 2. spectra -----------------------------------------------------------
const spec = {
  phi: bins("9E3761C8"),
  deltaS: bins("6A0995F6"),
  rc28hex: bins("001CFFE3"),
  rc28bcd: bins("0028FFD7"),
  horus: bins("84217BDE"),
  doubler: bins("F43EF43E"),
  and: bins("0A0101C0"),
  or: bins("FE3FF5FE"),
};
claim("phi DC", spec.phi.dc, 7.5);
claim("phi EvMax", spec.phi.evMax, 0);
claim("phi |X1| / |X3|", `${spec.phi.mag[1]} / ${spec.phi.mag[3]}`, "12.91 / 18.8");
claim("deltaS EvMax", spec.deltaS.evMax, 0);
claim("deltaS |X1| / |X3|", `${spec.deltaS.mag[1]} / ${spec.deltaS.mag[3]}`, "9.48 / 21.12");
claim("RC28 hex |X1| / |X3|", `${spec.rc28hex.mag[1]} / ${spec.rc28hex.mag[3]}`, "36.32 / 8.98");
claim("RC28 BCD |X1| / |X3|", `${spec.rc28bcd.mag[1]} / ${spec.rc28bcd.mag[3]}`, "33.6 / 3.85");
claim("Horus |X1| / |X3|", `${spec.horus.mag[1]} / ${spec.horus.mag[3]}`, "25.68 / 4.52");
claim("doubler F43EF43E DC", spec.doubler.dc, 9);
claim("doubler OdMax", spec.doubler.odMax, 0);
claim("doubler |X2|", spec.doubler.mag[2], 31.24);
claim("doubler Nyquist X4", spec.doubler.mag[4], 0);
claim("AND DC + OR DC", `${spec.and.dc} + ${spec.or.dc}`, "3 + 12");
claim("AND AC bands = OR AC bands", [1, 2, 3, 4].map((k) => spec.and.mag[k]).join(" "), [1, 2, 3, 4].map((k) => spec.or.mag[k]).join(" "), "true for this pair only");
claim("Khufu BCD 27272727 |X4|", bins("27272727").mag[4], 20);
claim("Khufu hex 45D1745D |X1..X4|", bins("45D1745D").mag.slice(1, 5).join(" "), "6.2 8.6 19.94 6");
for (const [label, hex, want] of [["0440", "0440", 0], ["0220", "0220", 0], ["0011", "0011", 0], ["01B8", "01B8", 2], ["00DC", "00DC", 1], ["000B", "000B", 11]]) {
  claim(`BCD Nyquist null |X2| ${label}`, bins(hex, 16).mag[2], want);
}

// --- 3. the ROL4 parity sequencer ----------------------------------------
const cycle = (seed, max = 16) => {
  const out = [];
  let z = "00000000";
  for (let t = 0; t < max; t += 1) {
    z = toHex(computeZ(fromHex(seed, N8), fromHex(rol4(z), N8), N8, "xor"), N8);
    out.push(z);
    if (z === "00000000") break;
  }
  return out;
};
const parityMask = (hex) => nibs(hex).map((v) => (pop(v) % 2 ? "F" : "0")).join("");
const pop = (v) => v.toString(2).split("1").length - 1;

const gold = cycle("9E3761C8");
const silver = cycle("6A0995F6");
const horus = cycle("84217BDE");
claim("golden period", gold.length, 8);
claim("silver period", silver.length, 4);
claim("horus period", horus.length, 8);
claim("golden walk", gold.join(" "), "9E3761C8 A359A359 C894376B 0F0F0F0F 91386EC7 AC56AC56 C79B3864 00000000");
claim("silver walk", silver.join(" "), "6A0995F6 AF0AAF0A 350CCAF3 00000000");
claim("horus walk", horus.join(" "), "84217BDE 9C639C63 BDE74218 FFFFFFFF 7BDE8421 639C639C 4218BDE7 00000000");
claim("P(phi) parity mask", parityMask("9E3761C8"), "0F0F0F0F");
claim("P(deltaS) parity mask", parityMask("6A0995F6"), "00000000");
claim("P(horus) parity mask", parityMask("84217BDE"), "FFFFFFFF");
claim("t=4 of the golden walk is the odd-nibble complement of t=0", gold[4], "91386EC7");
claim("golden t=4 swaps |X1|/|X3|", `${bins(gold[4]).mag[1]} / ${bins(gold[4]).mag[3]}`, "18.8 / 12.91");
claim("golden t=3 is the Nyquist burst", `${gold[3]} |X4|=${bins(gold[3]).mag[4]}`, "0F0F0F0F |X4|=60");
claim("horus t=3 is the DC rail", `${horus[3]} DC=${bins(horus[3]).dc}`, "FFFFFFFF DC=15");

// --- 4. zero-fill duplation / mediation fixed points ---------------------
const fixed = (seed, step) => {
  let z = "00000000";
  for (let t = 0; t < 6; t += 1) z = toHex(computeZ(fromHex(seed, N8), fromHex(step(z), N8), N8, "xor"), N8);
  return z;
};
claim("silver freezes under zero-fill duplation", fixed("6A0995F6", dup4), "26077352");
claim("silver freezes under zero-fill mediation", fixed("6A0995F6", shr4), "4C0EE6A4");
claim("golden freezes under zero-fill duplation", fixed("9E3761C8", dup4), "7A1D2F48");
claim("golden freezes under zero-fill mediation", fixed("9E3761C8", shr4), "EB25418F");

// --- 5. the Ramanujan convergent prefix wall ----------------------------
const wall = (seq) =>
  seq.slice(1).map((s, i) => {
    const x = BigInt("0x" + s) ^ BigInt("0x" + seq[i]);
    return x === 0n ? 16 : 16 - x.toString(16).length;
  });
const GOLD_SEQ = ["51715609F7C746C6", "517CC0ED15358CE5", "517CC1B71864E71D", "517CC1B72720ED87", "517CC1B727220A7E", "517CC1B727220A94", "517CC1B727220A94"];
const SILVER_SEQ = ["51799DE576D42E2B", "517CC1A67A1FD09C", "517CC1B726C3439A", "517CC1B727220864", "517CC1B727220A94", "517CC1B727220A94"];
claim("golden prefix wall", wall(GOLD_SEQ).join(" -> "), "3 -> 5 -> 8 -> 11 -> 14 -> 16");
claim("silver prefix wall", wall(SILVER_SEQ).join(" -> "), "3 -> 6 -> 9 -> 13 -> 16");

// --- 6. the 4096-nibble statistics -------------------------------------
function isqrt(v) {
  if (v < 2n) return v;
  let x = 1n << BigInt((v.toString(2).length >> 1) + 1);
  for (;;) {
    const y = (x + v / x) >> 1n;
    if (y >= x) return x;
    x = y;
  }
}
const NIBS = 4096;
const PAD = 96;
/** floor((sqrt(m) - 1) * 2^k) for m in (1, 4), m nonsquare. */
function sqrtMinusOne(m, k) {
  const p = k + PAD;
  return (isqrt(BigInt(m) << BigInt(2 * p)) - (1n << BigInt(p))) >> BigInt(PAD);
}
const fracPhi = sqrtMinusOne(5, NIBS * 4) >> 1n; // frac(phi) = (sqrt5 - 1)/2
const fracSqrt2 = sqrtMinusOne(2, NIBS * 4); // frac(deltaS) = sqrt2 - 1
const audit = (bits) => {
  const vals = [];
  for (let i = 0; i < NIBS; i += 1) vals.push(Number((bits >> BigInt((NIBS - 1 - i) * 4)) & 0xfn));
  const pal = new Set([0, 6, 9, 15]);
  let palCount = 0;
  let compPairs = 0;
  let ones = 0;
  for (let i = 0; i < vals.length; i += 1) {
    if (pal.has(vals[i])) palCount += 1;
    ones += pop(vals[i]);
    if (i + 1 < vals.length && vals[i] + vals[i + 1] === 15) compPairs += 1;
  }
  return {
    pal: r2((100 * palCount) / NIBS),
    comp: r2((100 * compPairs) / (NIBS - 1)),
    ones: r2((100 * ones) / (4 * NIBS)),
  };
};
const phiStat = audit(fracPhi);
const dsStat = audit(fracSqrt2);
claim("phi leading nibbles", Array.from({ length: 16 }, (_, i) => Number((fracPhi >> BigInt((NIBS - 1 - i) * 4)) & 0xfn).toString(16)).join("").toUpperCase(), "9E3779B97F4A7C15");
claim("deltaS leading nibbles", Array.from({ length: 16 }, (_, i) => Number((fracSqrt2 >> BigInt((NIBS - 1 - i) * 4)) & 0xfn).toString(16)).join("").toUpperCase(), "6A09E667F3BCC908");
claim("phi hex-palindromic nibbles %", phiStat.pal, 24.49);
claim("phi complement pairs %", phiStat.comp, 6.3);
claim("phi mean bit density %", phiStat.ones, 50.1);
claim("deltaS hex-palindromic nibbles %", dsStat.pal, 24.8);
claim("deltaS complement pairs %", dsStat.comp, 6.3);
claim("deltaS mean bit density %", dsStat.ones, 50.23);

// --- 7. counter-checks: what the note's framing does NOT establish ------
// The registers the note calls "the golden/silver registers" are half-wave
// complements [s, ~s] of a 16-bit seed; the constants' own 8-nibble words are not.
const realPhi = bins("9E3779B9");
const realDeltaS = bins("6A09E667");
counter("the real phi word is NOT pure-odd (EvMax > 0)", realPhi.evMax > 0, true, `EvMax = ${realPhi.evMax}`);
counter("the real deltaS word is NOT pure-odd (EvMax > 0)", realDeltaS.evMax > 0, true, `EvMax = ${realDeltaS.evMax}`);
const merged = (seedHex) => mapNibbles(seedHex, "band(A, ~A, 4, 8)");
counter("band(A,~A,4,8) rebuilds the phi register from s||s", merged("9E379E37"), "9E3761C8");
counter("band(A,~A,4,8) on the real phi word is not the phi register", merged("9E3779B9"), "9E378646");
// half-wave complement => even bins vanish, for any seed at all
let pure = 0;
let seedState = 0x2545f491;
const nextSeed = () => {
  seedState = (Math.imul(seedState, 1664525) + 1013904223) >>> 0;
  return seedState >>> 16;
};
for (let i = 0; i < 2000; i += 1) {
  const s = nextSeed();
  const nib = [3, 2, 1, 0].map((j) => (s >> (4 * j)) & 0xf);
  const word = nib.concat(nib.map((v) => 15 - v));
  const hex = word.reduce((acc, v) => acc + v.toString(16), "").toUpperCase();
  if (bins(hex).evMax === 0) pure += 1;
}
counter("[s, ~s] is pure-odd for every seed", pure, 2000);

// ---------------------------------------------------------------------------
// output
// ---------------------------------------------------------------------------
const failed = rows.filter((r) => !r.ok);
if (asJson) {
  process.stdout.write(
    JSON.stringify(
      {
        ok: failed.length === 0,
        checked: rows.length,
        failed: failed.length,
        rows,
        spectra: showTables ? spec : undefined,
      },
      null,
      2,
    ) + "\n",
  );
  process.exit(failed.length === 0 ? 0 : 3);
}

const pad = (s, n) => String(s).padEnd(n);
let lastKind = "";
for (const r of rows) {
  if (r.kind !== lastKind) {
    console.log(`\n${r.kind === "claim" ? "claims in the note" : "discriminating checks"}`);
    lastKind = r.kind;
  }
  console.log(`  ${r.ok ? "ok  " : "FAIL"} ${pad(r.label, 58)} ${r.got}${r.ok || r.kind === "claim" ? "" : `  want ${r.want}`}`);
  if (r.note && !r.ok) console.log(`        ${r.note}`);
}

if (showTables) {
  console.log("\nspectra (unnormalised 8-point DFT, DC = mean of the 8 nibbles)");
  for (const [name, s] of Object.entries(spec)) {
    console.log(`  ${pad(name, 10)} DC ${s.dc.toFixed(2)}  |X1..X4| ${s.mag.slice(1, 5).map((v) => v.toFixed(2)).join(" ")}  EvMax ${s.evMax.toFixed(2)}`);
  }
  console.log("\nthe ROL4 walk, frame by frame");
  for (const [name, seq] of [["golden", gold], ["silver", silver], ["horus", horus]]) {
    for (const w of seq) {
      const s = bins(w);
      console.log(`  ${pad(name, 7)} ${w}  DC ${s.dc.toFixed(2)}  |X1..X4| ${s.mag.slice(1, 5).map((v) => v.toFixed(2)).join(" ")}  EvMax ${s.evMax.toFixed(2)}`);
    }
    console.log("");
  }
}

console.log(`\n${rows.length - failed.length}/${rows.length} checks hold`);
if (failed.length) {
  console.log(`FAILED: ${failed.map((r) => r.label).join("; ")}`);
  process.exit(1);
}
