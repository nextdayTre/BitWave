#!/usr/bin/env node
/**
 * Independent audit of "Binary Symmetry, Modular Fourier Series, and BitWave
 * Wavetables in Ramanujan's 1914 π Formulas" — the BitWave/DSP half.
 *
 * Every word identity is recomputed by the instrument's own core
 * (`computeZ`, `fromHex`/`toHex`, `bitsToNibbles`) and every per-nibble
 * transform goes through the real expression evaluator, so the comparison is
 * against what BitWave actually computes, not a private copy of the maths.
 *
 * Only the DFT and the Walsh–Hadamard transform are local: the instrument has
 * no spectral readout, so there is nothing to delegate them to. That absence is
 * itself one of the audit's findings.
 *
 * Usage:
 *   node tools/verify-ramanujan-bitwave.mjs            # table, exit 1 on mismatch
 *   node tools/verify-ramanujan-bitwave.mjs --json     # envelope on stdout
 *   node tools/verify-ramanujan-bitwave.mjs --tables   # include per-word spectra
 *
 * `claim` rows are the article's numbers. `counter` rows are the places where
 * the article's *instruction* and the instrument disagree, or where a general
 * claim fails on a counterexample. A counter is a finding, not a bug in the
 * harness: it is expected to be reported, not to match.
 */

import { fromHex, toHex, bitsToNibbles } from "../src/core/registers.ts";
import { computeZ } from "../src/core/derive.ts";
import { evaluateExpression } from "../src/core/expression.ts";

const args = new Set(process.argv.slice(2));
const asJson = args.has("--json");
const showTables = args.has("--tables");

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

const r2 = (v) => Math.round(v * 100) / 100;
const pop = (v) => BigInt(v).toString(2).split("1").length - 1;

const samples = (hex, N) => bitsToNibbles(fromHex(hex, N), N);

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
    out.push({ re, im, mag: Math.hypot(re, im) });
  }
  return out;
}
const spectrum = (hex, N) => dft(samples(hex, N));
const dc = (hex, N) => samples(hex, N).reduce((a, b) => a + b, 0) / (N / 4);
const magText = (hex, N, from = 1) =>
  spectrum(hex, N)
    .slice(from)
    .map((v) => r2(v.mag))
    .join(" ");

function fwht(a) {
  const out = a.slice();
  for (let len = 1; len < out.length; len <<= 1) {
    for (let i = 0; i < out.length; i += 2 * len) {
      for (let j = 0; j < len; j += 1) {
        const u = out[i + j];
        const v = out[i + len + j];
        out[i + j] = u + v;
        out[i + len + j] = u - v;
      }
    }
  }
  return out;
}

/** Sign changes of the natural-order Hadamard row S over 2^m samples. */
function signChanges(S, m) {
  const n = 1 << m;
  const at = (i) => (pop(S & i) & 1 ? -1 : 1);
  let prev = at(0);
  let count = 0;
  for (let i = 1; i < n; i += 1) {
    const cur = at(i);
    if (cur !== prev) count += 1;
    prev = cur;
  }
  return count;
}

const evalWord = (src, frames, width = 32) =>
  toHex(fromHex(evaluateExpression(src, { width, frames }).toString(16).toUpperCase(), width), width);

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

// --- 1. BCD is not binary ------------------------------------------------
claim("0x396 as an integer", BigInt("0x396").toString(), "918");
claim("0x18C as an integer", BigInt("0x18C").toString(), "396");
claim("0x9801 as an integer", BigInt("0x9801").toString(), "38913");
claim("0x1103 as an integer", BigInt("0x1103").toString(), "4355");
claim("0x26390 as an integer", BigInt("0x26390").toString(), "156560");
claim("0x58 as an integer", BigInt("0x58").toString(), "88");
claim("0x5B9C0D100 = 396^4", BigInt("0x5B9C0D100").toString(), String(396 ** 4));
claim("396 = 0x18C is 9 bits", (396).toString(2), "110001100");
claim("99 = 0x63 is a 7-bit palindrome", (99).toString(2), "1100011");
claim("85 = 0x55 is a 7-bit palindrome", (85).toString(2), "1010101");
claim("255 = 0xFF is 8-bit palindrome", (255).toString(2), "11111111");
claim("396^4 is 35 bits", (396 ** 4).toString(2).length, "35");
claim("396^4 hex nibbles", BigInt("0x5B9C0D100").toString(16).length, "9");
claim("1729 BCD weight", String([1, 7, 2, 9].reduce((a, d) => a + pop(d), 0)), "7");
claim("7 + 9 as 4-bit complements", String(7 + 9), "16");
claim("1729 binary is not a palindrome", (1729).toString(2), "11011000001");

for (let k = 1; k <= 6; k += 1) {
  const v = 396n ** BigInt(4 * k);
  const bits = v.toString(2).length;
  const zeros = (v & -v).toString(2).length - 1;
  claim(`396^(${4 * k}) trailing zeros`, String(zeros), String(8 * k));
  if (k === 2 || k === 6) claim(`396^(${4 * k}) bit length`, String(bits), k === 2 ? "70" : "208");
}

// --- 2. the spectra the article prints ------------------------------------
claim("396 BCD DC", r2(dc("0396", 16)), "4.5");
claim("396 BCD |X1..3|", magText("0396", 16), "9.49 0 9.49");
claim("396 hex DC", r2(dc("018C", 16)), "5.25");
claim("396 hex |X1..3|", magText("018C", 16), "13.6 5 13.6");
claim("9801 BCD DC", r2(dc("9801", 16)), "4.5");
claim("9801 BCD |X1..3|", magText("9801", 16), "11.4 0 11.4");
claim("9801 hex DC", r2(dc("2649", 16)), "5.25");
claim("9801 hex |X1..3|", magText("2649", 16), "3.61 9 3.61");

claim("0396FC69 DC", r2(dc("0396FC69", 32)), "7.5");
claim("0396FC69 X1/X3", r2(spectrum("0396FC69", 32)[1].mag / spectrum("0396FC69", 32)[3].mag), "1.27");
claim("018CFE73 DC", r2(dc("018CFE73", 32)), "7.5");
claim("018CFE73 X1/X3", r2(spectrum("018CFE73", 32)[1].mag / spectrum("018CFE73", 32)[3].mag), "7.91");
claim("396C69 |X|", spectrum("396C69", 24).map((v) => r2(v.mag)).join(" "), "45 6 0 15 0 6");
claim("396C69 max |Im| < 1e-9", Math.max(...spectrum("396C69", 24).map((v) => Math.abs(v.im))) < 1e-9, "true");

claim("A^B doubler word", toHex(computeZ(fromHex("0396FC69", 32), fromHex("018CFE73", 32), 32, "xor"), 32), "021A021A");
claim("A^B doubler odd bins", [1, 3, 5, 7].map((k) => r2(spectrum("021A021A", 32)[k].mag)).join(" "), "0 0 0 0");
claim("A&B word", toHex(computeZ(fromHex("0396FC69", 32), fromHex("018CFE73", 32), 32, "and"), 32), "0184FC61");
claim("A|B word", toHex(computeZ(fromHex("0396FC69", 32), fromHex("018CFE73", 32), 32, "or"), 32), "039EFE7B");
claim("A&B DC", r2(dc("0184FC61", 32)), "5.88");
claim("A|B DC", r2(dc("039EFE7B", 32)), "9.13");
claim("A&B + A|B DC", String(r2(dc("0184FC61", 32) + dc("039EFE7B", 32))), "15");
claim("De Morgan AC bands equal", magText("0184FC61", 32), magText("039EFE7B", 32));
claim("nibble duplation DC", r2(dc("062CE8C2", 32)), "7");
claim("nibble duplation even bins", [2, 4, 6].map((k) => r2(spectrum("062CE8C2", 32)[k].mag)).join(" "), "0 0 0");
claim("nibble mediation DC", r2(dc("01437634", 32)), "3.5");
claim("nibble mediation even bins", [2, 4, 6].map((k) => r2(spectrum("01437634", 32)[k].mag)).join(" "), "0 0 0");

// --- 3. what the article writes vs what BitWave computes ------------------
const A32 = "0396FC69";
const framesA = { A: BigInt("0x" + A32) };
const literal = (src) => evalWord(src, framesA);
claim("corrected per-nibble shift", literal("(A & 0x77777777) << 1"), "062CE8C2");
claim("corrected per-nibble mediation", literal("(A >> 1) & 0x77777777"), "01437634");
claim("corrected per-nibble ROL4", literal("((A & 0x77777777) << 1) | ((A & 0x88888888) >> 3)"), "063CF9C3");
counter("article's (x << 1) & 0xF is a register shift", literal("(A << 1) & 0xF"), "00000002", "the article claims 062CE8C2");
counter("article's ((x << 1) & 0xF) | (x >> 3) is register-wide", literal("((A << 1) & 0xF) | (A >> 3)"), "0072DF8F", "the article claims 063CF9C3");
counter("article's A >> 1 is register-wide", literal("A >> 1"), "01CB7E34", "the article claims 01437634");
counter("literal log.(k-1) is not valid syntax", (() => {
  try {
    evaluateExpression("log.(k-1)", { width: 32, frames: { A: 0n } });
    return "compiles";
  } catch (e) {
    return e.code;
  }
})(), "E_EXPR_SYNTAX", "BitWave names the previous row log.A / log.Z1, not log.(k-1)");

// --- 4. the recurrences ---------------------------------------------------
const rol4 = (h) => evalWord("((A & 0x77777777) << 1) | ((A & 0x88888888) >> 3)", { A: BigInt("0x" + h) });
const dup4 = (h) => evalWord("(A & 0x77777777) << 1", { A: BigInt("0x" + h) });
const xorStep = (a, b) => toHex(computeZ(fromHex(a, 32), fromHex(b, 32), 32, "xor"), 32);

let z = "00000000";
const zero = [];
for (let t = 0; t < 6; t += 1) {
  z = xorStep(A32, dup4(z));
  zero.push(z);
}
claim("zero-fill fixed point", zero[3], "01725427");
claim("zero-fill freezes at t=3", zero.slice(3).every((v) => v === zero[3]), "true");

let r = "00000000";
const rot = [];
for (let t = 0; t < 5; t += 1) {
  r = xorStep(A32, rol4(r));
  rot.push(r);
}
claim("period-4 cycle word 0", rot[0], "0396FC69");
claim("period-4 cycle word 1", rot[1], "05AA05AA");
claim("period-4 cycle word 2", rot[2], "09C3F63C");
claim("period-4 cycle word 3", rot[3], "00000000");
claim("period-4 returns at t=4", rot[4], "0396FC69");

const period = (seed, step) => {
  let s = seed;
  for (let t = 1; t <= 40; t += 1) {
    s = xorStep(seed, step(s));
    if (s === seed) return t;
  }
  return -1;
};
counter("odd-weight seed has period 8, not 4", period("0396FC6B", rol4), "8", "0x0396FC6B has one odd-weight nibble; the article's own frame-3 explanation gives the condition");
counter("9E3761C8 has period 8", period("9E3761C8", rol4), "8");

// --- 5. BitWave's native whole-register rotate ---------------------------
const rolW = (h) => evalWord("rol(A, 4)", { A: BigInt("0x" + h) });
claim("native rol(.,4) on 0396FC69: period 8", period("0396FC69", rolW), "8");
claim("native rol(.,4) on 00000001: period 16", period("00000001", rolW), "16");
claim("native rol(.,4) on FFFFFFFF: period 2", period("FFFFFFFF", rolW), "2");

const planeEven = (v) => {
  const ns = samples(v, 32);
  return [0, 1, 2, 3].every((bit) => ns.reduce((a, x) => a + ((x >> bit) & 1), 0) % 2 === 0);
};
const nibEven = (v) => samples(v, 32).every((x) => pop(x) % 2 === 0);
let nibBad = 0;
let wholeBad = 0;
let wholeMax = 0;
let seed = 0x9e3779b9;
const rnd = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed;
};
const hex8 = (v) => v.toString(16).toUpperCase().padStart(8, "0");
for (let i = 0; i < 300; i += 1) {
  const v = hex8(rnd());
  const pn = period(v, rol4);
  if ((nibEven(v) && pn > 4) || (!nibEven(v) && pn !== 8)) nibBad += 1;
  const pw = period(v, rolW);
  wholeMax = Math.max(wholeMax, pw);
  if ((planeEven(v) && pw > 8) || (!planeEven(v) && pw !== 16)) wholeBad += 1;
}
claim("nibble parity law, 300 seeds", nibBad, "0");
claim("bit-plane parity law, 300 seeds", wholeBad, "0");
claim("native cycle never exceeds 16", wholeMax <= 16, "true");

// --- 6. Walsh–Hadamard ----------------------------------------------------
const whtZeros = (hex, pred) => {
  const c = fwht(samples(hex, 32).map((v) => v - 7.5));
  return c.map((v, S) => (pred(S) && Math.abs(v) < 1e-9 ? 1 : 0)).reduce((a, b) => a + b, 0);
};
const oddS = (S) => pop(S) % 2 === 1;
claim("linear palindrome 03966930 kills every odd-popcount row", whtZeros("03966930", oddS), "4");
claim("linear palindrome 018CC810 kills every odd-popcount row", whtZeros("018CC810", oddS), "4");
claim("half-wave 0396FC69 kills every S < 4", whtZeros("0396FC69", (S) => S < 4), "4");
claim("half-wave 018CFE73 kills every S < 4", whtZeros("018CFE73", (S) => S < 4), "4");
claim("killed sequencies, N=8", Array.from({ length: 4 }, (_, S) => signChanges(S, 3)).sort((a, b) => a - b).join(","), "0,3,4,7");
claim(
  "killed sequencies, N=16",
  Array.from({ length: 8 }, (_, S) => signChanges(S, 4)).sort((a, b) => a - b).join(","),
  "0,3,4,7,8,11,12,15",
);
let residueBad = 0;
for (let m = 3; m <= 8; m += 1) {
  for (let S = 0; S < 1 << (m - 1); S += 1) {
    const s = signChanges(S, m);
    if (s % 4 !== 0 && s % 4 !== 3) residueBad += 1;
  }
}
claim("MSB=0 rows have sign changes = 0 or 3 mod 4 (m=3..8)", residueBad, "0");

// --- 7. the three theorems ------------------------------------------------
const invariantMasks = (hex, N = 32) => {
  const base = spectrum(hex, N).slice(1).map((v) => v.mag);
  const out = [];
  for (let M = 0; M < 16; M += 1) {
    const zHex = samples(hex, N)
      .map((v) => (v ^ M).toString(16))
      .join("");
    const mags = spectrum(zHex, N).slice(1).map((v) => v.mag);
    if (mags.every((v, i) => Math.abs(v - base[i]) < 1e-6)) out.push(M.toString(16).toUpperCase());
  }
  return out.join(",");
};
claim("0x018C invariant masks", invariantMasks("018C", 16), "0,2,D,F");

const allPlanesVary = (vals) =>
  [0, 1, 2, 3].every((bit) => vals.some((v) => (v >> bit) & 1) && vals.some((v) => !((v >> bit) & 1)));

// 0x0 and 0xF always preserve the AC magnitudes (0xF is the centred negation).
let zeroFBad = 0;
for (let i = 0; i < 2000; i += 1) {
  const vals = Array.from({ length: 8 }, () => (rnd() >>> 16) & 0xf);
  const base = dft(vals).slice(1).map((v) => v.mag);
  for (const M of [0, 0xf]) {
    const mags = dft(vals.map((v) => v ^ M)).slice(1).map((v) => v.mag);
    if (!mags.every((v, j) => Math.abs(v - base[j]) < 1e-9)) zeroFBad += 1;
  }
}
claim("0x0 and 0xF always preserve AC (2000 signals)", zeroFBad, "0");

// The "if and only if" is generic, not universal: an all-plane-varying signal
// can still admit an extra invariant mask. This one does, exactly.
const EXCEPTION = "3F986641";
claim("0x3F986641 and its M=2 image share AC", magText(EXCEPTION, 32), magText("3F986641".split("").map((c) => (parseInt(c, 16) ^ 2).toString(16)).join(""), 32));
counter("all-plane-varying is not sufficient for the iff", invariantMasks(EXCEPTION), "0,2,D,F", "0x3F986641 varies every bit-plane yet M=0x2 preserves all AC magnitudes");

let extra = 0;
let studied = 0;
for (let i = 0; i < 3000; i += 1) {
  const vals = Array.from({ length: 8 }, () => (rnd() >>> 16) & 0xf);
  if (!allPlanesVary(vals)) continue;
  studied += 1;
  const base = dft(vals).slice(1).map((v) => v.mag);
  let count = 0;
  for (let M = 0; M < 16; M += 1) {
    const mags = dft(vals.map((v) => v ^ M)).slice(1).map((v) => v.mag);
    if (mags.every((v, j) => Math.abs(v - base[j]) < 1e-6)) count += 1;
  }
  if (count !== 2) extra += 1;
}
counter("extra-mask signals are rare but real", extra > 0, "true", `${extra}/${studied} all-plane-varying signals`);

// A dedicated rank-4 sweep: all four bit-plane vectors linearly independent over R,
// so the "all planes vary" condition is as strong as the article's phrase suggests.
function planeRank(planes) {
  const m = planes.map((r) => r.slice());
  let rank = 0;
  for (let c = 0; c < 8 && rank < 4; c += 1) {
    let pivot = -1;
    for (let r = rank; r < 4; r += 1) if (Math.abs(m[r][c]) > 1e-12) { pivot = r; break; }
    if (pivot < 0) continue;
    [m[rank], m[pivot]] = [m[pivot], m[rank]];
    const pv = m[rank][c];
    for (let j = c; j < 8; j += 1) m[rank][j] /= pv;
    for (let r = 0; r < 4; r += 1) {
      if (r === rank) continue;
      const f = m[r][c];
      if (f) for (let j = c; j < 8; j += 1) m[r][j] -= f * m[rank][j];
    }
    rank += 1;
  }
  return rank;
}
let s4 = 0x1234567;
const rnd4 = () => { s4 = (Math.imul(s4, 1664525) + 1013904223) >>> 0; return s4; };
let rank4Tested = 0;
let rank4Extra = 0;
for (let i = 0; i < 20000; i += 1) {
  const vals = Array.from({ length: 8 }, () => (rnd4() >>> 16) & 0xf);
  if (planeRank([0, 1, 2, 3].map((b) => vals.map((v) => (v >> b) & 1))) < 4) continue;
  rank4Tested += 1;
  const base = dft(vals).slice(1).map((v) => v.mag);
  let count = 0;
  for (let M = 0; M < 16; M += 1) {
    const mags = dft(vals.map((v) => v ^ M)).slice(1).map((v) => v.mag);
    if (mags.every((v, j) => Math.abs(v - base[j]) < 1e-7)) count += 1;
  }
  if (count !== 2) rank4Extra += 1;
}
counter("rank-4 sweep still finds extra masks", rank4Extra > 0, "true", `${rank4Extra}/${rank4Tested} rank-4 signals`);

let thm3Bad = 0;
for (let i = 0; i < 500; i += 1) {
  const hw = (a) => a.concat(a.map((v) => 15 - v));
  const A8 = hw(Array.from({ length: 4 }, () => rnd() & 0xf));
  const B8 = hw(Array.from({ length: 4 }, () => rnd() & 0xf));
  const xor = A8.map((v, j) => v ^ B8[j]);
  const and = A8.map((v, j) => v & B8[j]);
  const or = A8.map((v, j) => v | B8[j]);
  const ma = dft(and).slice(1).map((v) => v.mag);
  const mo = dft(or).slice(1).map((v) => v.mag);
  if (!xor.slice(4).every((v, j) => v === xor[j])) thm3Bad += 1;
  if (!ma.every((v, j) => Math.abs(v - mo[j]) < 1e-9)) thm3Bad += 1;
}
claim("Theorem 3 random pair closure, 500 trials", thm3Bad, "0");

// --- 8. the one-line construction the article missed ---------------------
claim("band(A,~A,4,8) rebuilds 0396FC69", evalWord("band(A, ~A, 4, 8)", { A: BigInt("0x03960396") }), "0396FC69");
claim("band(A,~A,4,8) rebuilds 018CFE73", evalWord("band(A, ~A, 4, 8)", { A: BigInt("0x018C018C") }), "018CFE73");

// ---------------------------------------------------------------------------
// output
// ---------------------------------------------------------------------------
const failed = rows.filter((r) => r.kind === "claim" && !r.ok);
if (asJson) {
  process.stdout.write(
    JSON.stringify(
      {
        ok: failed.length === 0,
        checked: rows.filter((r) => r.kind === "claim").length,
        counters: rows.filter((r) => r.kind === "counter").length,
        failed: failed.length,
        rows,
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
    console.log(`\n${r.kind === "claim" ? "claims in the article" : "counter-checks (the article's instruction vs the tool)"}`);
    lastKind = r.kind;
  }
  console.log(`  ${r.ok ? "ok  " : "FAIL"} ${pad(r.label, 62)} ${r.got}${r.ok ? "" : `  want ${r.want}`}`);
  if (r.note) console.log(`        ${r.note}`);
}

if (showTables) {
  console.log("\nspectra (unnormalised DFT, DC = nibble mean)");
  for (const [label, hex, N] of [
    ["396 BCD", "0396", 16],
    ["396 hex", "018C", 16],
    ["9801 BCD", "9801", 16],
    ["9801 hex", "2649", 16],
    ["0396FC69", "0396FC69", 32],
    ["018CFE73", "018CFE73", 32],
    ["396C69", "396C69", 24],
  ]) {
    console.log(`  ${pad(label, 9)} N=${String(N).padEnd(2)} DC ${r2(dc(hex, N)).toFixed(2)}  |X[k>=1]| ${magText(hex, N)}`);
  }
}

const claims = rows.filter((r) => r.kind === "claim").length;
console.log(`\n${claims - failed.length}/${claims} claims hold; ${rows.length - claims} counter-checks recorded`);
if (failed.length) {
  console.log(`FAILED: ${failed.map((r) => r.label).join("; ")}`);
  process.exit(1);
}
