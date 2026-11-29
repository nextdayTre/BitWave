/**
 * Ramanujan Chime bridge, cyclic-endomorphism expression primitives,
 * register-as-modulator taps and AST-aware evaluation ordering (D55).
 */

import { after, test } from "node:test";
import assert from "node:assert/strict";

import {
  evaluateExpression,
  expressionDependencies,
} from "../src/core/expression.ts";
import { fold } from "../src/core/ops.ts";
import {
  CHIME_CHANNEL,
  CHIME_IN_TYPE,
  CHIME_OUT_TYPE,
  buildChimeFeedMessage,
  formatChimeSourceNote,
  parseChimeOutMessage,
} from "../src/core/chime-protocol.ts";
import {
  DEFAULT_GREEN_HUE_DEG,
  analyzeSeedScale,
  centsToChromaHue,
  extractHexRgbSlices,
  hexSliceRgb,
  nibbleJustPitch,
  seedCarrierWord,
  voidWord,
} from "../src/core/seed-scale.ts";
import { tableValues } from "../src/core/ops.ts";
import { bigToReg, fromHex, regToBig, setNibAt, toHex } from "../src/core/registers.ts";
import { S } from "../src/state/instrument.ts";
import { addFreeFrame, setHexWord } from "../src/state/actions.ts";
import { bindExpression, bindFreeExpression } from "../src/state/bindings.ts";
import { applyProject, captureProject } from "../src/state/project-bridge.ts";
import { evaluate } from "../src/state/routing.ts";
import { exampleProjectDoc } from "../src/core/agent-defaults.ts";

const pristine = captureProject();
after(() => {
  applyProject(pristine);
  S.chime.lambda = 0;
  S.chime.kappa = 0;
  S.chime.sigma = 0;
  S.chime.xi = 1;
  S.lfo.t = 0;
});

function hexOf(value: bigint, width: number): string {
  const bits = new Uint8Array(width);
  bigToReg(value, bits, width);
  return toHex(bits, width);
}

test("rol and ror perform exact cyclic bit rotation including 90-deg quadrature", () => {
  const word = 0xfedcba9876543210n;
  const env = { width: 64, frames: { A: word } };
  assert.equal(hexOf(evaluateExpression("rol(A, 4)", env), 64), "EDCBA9876543210F");
  assert.equal(hexOf(evaluateExpression("ror(A, 4)", env), 64), "0FEDCBA987654321");
  // Quarter-turn quadrature: ror(A, N/4) rotates by 16 bits (4 nibbles)
  assert.equal(hexOf(evaluateExpression("ror(A, N / 4)", env), 64), "3210FEDCBA987654");
  assert.equal(hexOf(evaluateExpression("rol(ror(A, N / 4), N / 4)", env), 64), "FEDCBA9876543210");
  // Negative shift reverses direction cleanly
  assert.equal(hexOf(evaluateExpression("rol(A, -4)", env), 64), "0FEDCBA987654321");
});

test("conj and anti are exact involutions preserving Chime twin symmetries", () => {
  const word = 0x0123456789abcdefn;
  const env = { width: 64, frames: { A: word } };
  assert.equal(hexOf(evaluateExpression("conj(A)", env), 64), "FEDCBA9876543210");
  assert.equal(hexOf(evaluateExpression("conj(conj(A))", env), 64), "0123456789ABCDEF");

  // Bipolar 0x8 reflection: (16 - n) & 15 preserves 0 and 8, swaps 1<->F, A<->6
  assert.equal(hexOf(evaluateExpression("anti(A)", env), 64), "0FEDCBA987654321");
  assert.equal(hexOf(evaluateExpression("anti(anti(A))", env), 64), "0123456789ABCDEF");
  assert.equal(
    hexOf(evaluateExpression("anti(0x8888888888888888)", env), 64),
    "8888888888888888",
  );
});

test("collapse, attract and lerp compute exact-rational per-nibble homotopy", () => {
  const env = { width: 16, frames: { A: 0xf08an, B: 0x0f86n } };
  assert.equal(hexOf(evaluateExpression("collapse(A, 0)", env), 16), "F08A");
  assert.equal(hexOf(evaluateExpression("collapse(A, 1)", env), 16), "8888");
  // Halfway to 8: (15+8)/2=11.5->12(C), (0+8)/2=4, (8+8)/2=8, (10+8)/2=9
  assert.equal(hexOf(evaluateExpression("collapse(A, 0.5)", env), 16), "C489");

  assert.equal(hexOf(evaluateExpression("attract(A, B, 0)", env), 16), "F08A");
  assert.equal(hexOf(evaluateExpression("attract(A, B, 1)", env), 16), "0F86");
  assert.equal(hexOf(evaluateExpression("attract(A, B, 1) ^ B", env), 16), "0000");
  assert.equal(hexOf(evaluateExpression("lerp(A, B, 1/2)", env), 16), "8888");

  // Clamping out-of-range parameters safely stays in [0, 1]
  assert.equal(hexOf(evaluateExpression("collapse(A, -2)", env), 16), "F08A");
  assert.equal(hexOf(evaluateExpression("collapse(A, 5)", env), 16), "8888");
});

test("cavity gate keeps nibbles inside |n-8|/8 <= eta and flips shell nibbles to ~P", () => {
  const env = { width: 64, frames: { A: 0x0123456789abcdefn } };
  // eta = 0: only 8 stays 8; everything else flips to 15-n
  assert.equal(hexOf(evaluateExpression("cavity(A, 0)", env), 64), "FEDCBA9886543210");
  // eta = 1: everything is inside cavity
  assert.equal(hexOf(evaluateExpression("cavity(A, 1)", env), 64), "0123456789ABCDEF");
  // eta = 0.5: |n-8| <= 4 keeps 4..12 (4..C), flips 0..3 -> F..C and D..F -> 2..0
  assert.equal(hexOf(evaluateExpression("cavity(A, 0.5)", env), 64), "FEDC456789ABC210");
});

test("tent and fold match SWAR wavefolder primitives exactly", () => {
  const env = { width: 64, frames: { A: 0x0123456789abcdefn } };
  assert.equal(hexOf(evaluateExpression("tent(A)", env), 64), "02468ACEFDB97531");
  const expectedFold = toHex(fold(fromHex("0123456789ABCDEF", 64), 64), 64);
  assert.equal(hexOf(evaluateExpression("fold(A)", env), 64), expectedFold);
});

test("register-as-modulator taps (t, nib, tap, tapb) and chime telemetry evaluate deterministically", () => {
  const frames = {
    F1: 0xf0f0f0f0f0f0f0f0n,
    F2: 0x08f0000000000000n,
  };
  // t = 0 -> F2 nibble 0 = 0 -> tap = 0 -> collapse leaves F1 unchanged
  assert.equal(
    hexOf(evaluateExpression("collapse(F1, tap(F2, t))", { width: 64, frames, tick: 0 }), 64),
    "F0F0F0F0F0F0F0F0",
  );
  // t = 2 -> F2 nibble 2 = F (15) -> tap = 1 -> collapse produces 8888...
  assert.equal(
    hexOf(evaluateExpression("collapse(F1, tap(F2, t))", { width: 64, frames, tick: 2 }), 64),
    "8888888888888888",
  );
  // nib() wraps cyclically for indices >= M and negative indices
  assert.equal(
    evaluateExpression("nib(F2, 18)", { width: 64, frames }),
    15n,
  );
  assert.equal(
    evaluateExpression("nib(F2, -14)", { width: 64, frames }),
    15n,
  );
  // tapb() centers exactly on 0x8 -> 0
  assert.equal(
    evaluateExpression("round(tapb(F2, 1) * 8)", { width: 64, frames }),
    0n,
  );
  assert.equal(
    evaluateExpression("round(tapb(F2, 0) * 8)", { width: 64, frames }),
    (1n << 64n) - 8n, // -8 mod 2^64
  );

  // chime.lambda / chime.kappa default to 0 when absent, apply when present
  assert.equal(
    hexOf(evaluateExpression("collapse(F1, chime.lambda)", { width: 64, frames }), 64),
    "F0F0F0F0F0F0F0F0",
  );
  assert.equal(
    hexOf(
      evaluateExpression("collapse(F1, chime.lambda)", {
        width: 64,
        frames,
        chime: { lambda: 1, kappa: 0.5 },
      }),
      64,
    ),
    "8888888888888888",
  );
});

test("expressionDependencies extracts frame names and ignores built-in scalars", () => {
  assert.deepEqual(
    expressionDependencies("attract(collapse(F1, chime.lambda), ror(F2, N / 4), tap(Z1, t + log.A))"),
    ["F1", "F2", "Z1"],
  );
  assert.deepEqual(expressionDependencies("bad syntax +++"), []);
});

test("AST-aware evaluation settles F1 -> F2 -> Lane 1 expression chains in one pass", () => {
  applyProject(pristine);
  const f1Key = addFreeFrame({ hex: "0123456789ABCDEF" })!;
  const f2Key = addFreeFrame({ hex: "0000000000000000" })!;
  bindFreeExpression(S.freeFrames[f2Key], "conj(F1)");
  bindExpression(S.lanes["1"], "a", "F2");
  evaluate(true);
  assert.equal(toHex(S.freeFrames[f2Key].reg.bits, S.N), "FEDCBA9876543210");
  assert.equal(toHex(S.lanes["1"].A.bits, S.N), "FEDCBA9876543210");
  assert.deepEqual(S.expressionErrors, {});

  // Mutating F1 and evaluating once updates both F2 and Lane 1 A in the same pass
  setHexWord(S.freeFrames[f1Key].reg, "000000000000000F");
  evaluate(true);
  assert.equal(toHex(S.freeFrames[f2Key].reg.bits, S.N), "F000000000000000");
  assert.equal(toHex(S.lanes["1"].A.bits, S.N), "F000000000000000");

  // Cyclic expression deps do not hang or throw
  bindFreeExpression(S.freeFrames[f1Key], "F2 ^ 1");
  evaluate(true);
  assert.deepEqual(S.expressionErrors, {});
});

test("Chime protocol parses bitwave-chime-out and builds bitwave-feed messages cleanly", () => {
  assert.equal(CHIME_CHANNEL, "bitwave-feed");

  const parsed = parseChimeOutMessage({
    type: CHIME_IN_TYPE,
    source: "ramanujan-chime",
    hex: "0xFD80038FFC80038F",
    width: 64,
    meta: { preset: 12, lambda: 0.5, kappa: 0.35, contact: true },
  });
  assert.ok(parsed);
  assert.equal(parsed.hex, "FD80038FFC80038F");
  assert.equal(parsed.width, 64);
  assert.equal(parsed.supportedWidth, 64);
  assert.deepEqual(parsed.meta, {
    preset: 12,
    lambda: 0.5,
    kappa: 0.35,
    sigma: null,
    xi: null,
    contact: true,
  });
  assert.equal(formatChimeSourceNote(parsed), "chime · P12 · λ=0.50 κ=0.35 · bow");

  // Sentinel sigma + xi telemetry parses cleanly and formats σ when non-zero
  const sentinelMsg = parseChimeOutMessage({
    type: CHIME_IN_TYPE,
    hex: "8ADEFEDA85210125",
    width: 64,
    meta: { preset: 19, lambda: 0.25, kappa: 0.5, sigma: 3, xi: 1.5, contact: false },
  });
  assert.ok(sentinelMsg);
  assert.equal(sentinelMsg.meta.sigma, 3);
  assert.equal(sentinelMsg.meta.xi, 1.5);
  assert.equal(formatChimeSourceNote(sentinelMsg), "chime · P19 · λ=0.25 κ=0.50 σ=+3");

  // 128-bit ×2b width step
  const wideHex = "F".repeat(32);
  const wide = parseChimeOutMessage({ type: CHIME_IN_TYPE, hex: wideHex, width: 128 });
  assert.ok(wide);
  assert.equal(wide.supportedWidth, 128);
  assert.equal(formatChimeSourceNote(wide), "chime · 128b");

  // Unrelated messages & invalid hex are ignored without throwing
  assert.equal(parseChimeOutMessage({ type: CHIME_OUT_TYPE, hex: "ABCD" }), null);
  assert.equal(parseChimeOutMessage({ type: CHIME_IN_TYPE, hex: "ZZZZ" }), null);
  assert.equal(parseChimeOutMessage(null), null);

  // Outbound messages for Free Frame, Lane, and ProjectDoc
  const regMsg = buildChimeFeedMessage({
    kind: "register",
    name: "BitWave · F1 (chime)",
    label: "F1 · chime",
    hex: "8ADEFEDA85210125",
    width: 64,
  });
  assert.equal(regMsg.type, CHIME_OUT_TYPE);
  assert.equal(regMsg.source, "bitwave");
  assert.equal(regMsg.payload.hex, "8ADEFEDA85210125");
  assert.equal((regMsg.payload.nibbles as number[]).length, 16);

  const laneMsg = buildChimeFeedMessage({
    kind: "lane",
    name: "BitWave · Lane 1 (Z1)",
    label: "Z1",
    hexA: "8ADE",
    hexB: "FFFF",
    op: "xor",
    width: 16,
    nibblesZ: [7, 5, 2, 1],
  });
  assert.equal(laneMsg.payload.op, "xor");
  assert.deepEqual(laneMsg.payload.nibblesZ, [7, 5, 2, 1]);

  const docMsg = buildChimeFeedMessage({
    kind: "project",
    name: "BitWave · Lane 1 (A)",
    doc: exampleProjectDoc(),
  });
  assert.equal((docMsg.payload.doc as { app: string }).app, "bitwave");
});

test("seed(), just(), chime.sigma and chime.xi evaluate exact width-adaptive rationals", () => {
  for (const W of [8, 16, 32, 64, 128, 256]) {
    const vals = tableValues("sine", W);
    const bits = new Uint8Array(W);
    for (let j = 0; j < vals.length; j += 1) setNibAt(bits, W, j, vals[j]);
    const expected = regToBig(bits, W);
    assert.equal(seedCarrierWord(W, 1), expected, `seedCarrierWord(${W}, 1) drifted from TABLES.sine`);
    assert.equal(evaluateExpression("seed()", { width: W, frames: {} }), expected);
    assert.equal(evaluateExpression("seed(1)", { width: W, frames: {} }), expected);
    assert.equal(voidWord(W) * 15n, 8n * ((1n << BigInt(W)) - 1n), `voidWord(${W}) exact 8/15 identity`);
  }

  // Modular 2*R at 64b vs clean 2nd harmonic seed(2)
  assert.equal(hexOf(evaluateExpression("2 * seed(1)", { width: 64, frames: {} }), 64), "15BDFDB50A42024A");
  assert.equal(hexOf(evaluateExpression("seed(2)", { width: 64, frames: {} }), 64), "8DFD82028DFD8202");

  // SWAR Just Intonation scaling: 3/2 (Perfect Fifth) and 1/2 (-1 octave)
  const env16 = { width: 16, frames: { A: 0x8420n } };
  assert.equal(hexOf(evaluateExpression("just(A, 3, 2)", env16), 16), "C630");
  assert.equal(hexOf(evaluateExpression("just(A, 3 / 2)", env16), 16), "C630");
  assert.equal(hexOf(evaluateExpression("just(A, 1, 2)", env16), 16), "4210");
  assert.equal(hexOf(evaluateExpression("just(A, 2, 1)", env16), 16), "F840"); // 8*2=16 clamped to F

  // chime.sigma (default 0) and chime.xi (default 1)
  assert.equal(evaluateExpression("chime.sigma + round(chime.xi * 10)", { width: 64, frames: {} }), 10n);
  assert.equal(
    evaluateExpression("chime.sigma + round(chime.xi * 100)", {
      width: 64,
      frames: {},
      chime: { sigma: 4, xi: 1.25 },
    }),
    129n,
  );
});

test("Natural Just Intonation, Hex-RGB slices, and super-width Sentinel factoring match Seed Calculus §5", () => {
  // Basis bits {8, 4, 2, 1} are exact octaves returning to 150° Default Green; 0 is silence
  assert.equal(nibbleJustPitch(0).cents, null);
  assert.equal(nibbleJustPitch(0).wavelengthText, "∞");
  for (const [h, oct, cents] of [
    [8, 0, 0],
    [4, -1, -1200],
    [2, -2, -2400],
    [1, -3, -3600],
  ] as const) {
    const p = nibbleJustPitch(h);
    assert.equal(p.octaveOffset, oct);
    assert.equal(p.cents, cents);
    assert.equal(p.hueDeg, DEFAULT_GREEN_HUE_DEG);
  }
  assert.equal(nibbleJustPitch(0xc).ratioText, "3/2");
  assert.equal(nibbleJustPitch(0xc).wavelengthText, "2/3");
  assert.equal(nibbleJustPitch(0xf).ratioText, "15/8");
  assert.equal(centsToChromaHue(1200), DEFAULT_GREEN_HUE_DEG);
  assert.equal(centsToChromaHue(-2400), DEFAULT_GREEN_HUE_DEG);

  // Machine Hex-RGB slice FAED5E32 -> #FAED5E (hue = exact 55.0 deg)
  const rgb = hexSliceRgb("FAED5E32");
  assert.ok(rgb);
  assert.equal(rgb.hexRgb, "#FAED5E");
  assert.equal(rgb.hexRgba, "#FAED5E32");
  assert.equal(rgb.r, 250);
  assert.equal(rgb.g, 237);
  assert.equal(rgb.b, 94);
  assert.equal(rgb.a, 50);
  assert.equal(rgb.hueDeg, 55);
  assert.equal(rgb.deltaFromGreenDeg, -95);
  assert.equal(extractHexRgbSlices("8ADEFEDA85210125").length, 2);

  // Proportional factoring: 1*R, 2*R (returns to 150° Green), secp256k1, and 512-bit secp256k1^2
  const r64 = seedCarrierWord(64, 1);
  const a1 = analyzeSeedScale(r64, 64);
  assert.equal(a1.quotient, 1n);
  assert.equal(a1.remainder, 0n);
  assert.equal(a1.bitOctave, 0);
  assert.equal(a1.cents, 0);
  assert.equal(a1.chromaHueDeg, DEFAULT_GREEN_HUE_DEG);
  assert.equal(a1.sineResidualsCents[4], 0); // crest 0xF exact lock
  assert.equal(a1.sineResidualsCents[12], 0); // trough 0x0 exact lock

  const a2 = analyzeSeedScale(2n * r64, 64);
  assert.equal(a2.quotient, 2n);
  assert.equal(a2.remainder, 0n);
  assert.equal(a2.bitOctave, 1);
  assert.equal(a2.cents, 0);
  assert.equal(a2.chromaHueDeg, DEFAULT_GREEN_HUE_DEG);

  const r256 = seedCarrierWord(256, 1);
  const secp = (1n << 256n) - (1n << 32n) - 977n;
  const aSecp = analyzeSeedScale(secp, 256, r256);
  assert.equal(aSecp.quotient * r256 + aSecp.remainder, secp);
  assert.equal(aSecp.quotient, 1n);
  assert.equal(aSecp.bitOctave, 0);
  assert.ok(Math.abs((aSecp.cents ?? 0) - 1087.371) < 0.01);

  const secp2 = secp * secp;
  const aSecp2 = analyzeSeedScale(secp2, 256, r256);
  assert.equal(aSecp2.quotient * r256 + aSecp2.remainder, secp2);
  assert.equal(aSecp2.bitOctave, 256);
  assert.equal(aSecp2.nibbleOctave, 64);
  assert.equal(aSecp2.remainderHex.length, 64);
});
