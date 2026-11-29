/**
 * Natural Just Intonation, proportional seed scaling (`1 R / 2 R / (N+1) R`),
 * Sentinel octave factoring, and rotational Hex-RGB chroma coordinates.
 *
 * DOM-free and deterministic — see `docs/BITWAVE-SEED-CALCULUS.md` §5 and
 * `docs/COLOR-PHASE-AXIS.md` §3/§8. All arbitrary-size integer scaling uses
 * exact `BigInt` arithmetic so super-width values (e.g. 512-bit squares of
 * `secp256k1`) factor cleanly against a fixed-width carrier `R_sin(W)` with
 * zero float64 overflow.
 */

import { clampNib } from "./ops.ts";

/** Neutral Emerald Green anchor on the circular color wheel (`docs/COLOR-PHASE-AXIS.md` §3). */
export const DEFAULT_GREEN_HUE_DEG = 150;
export const CENTS_PER_OCTAVE = 1200;
export const DEG_PER_CENT = 360 / CENTS_PER_OCTAVE; // 0.3 deg/cent

export interface NibbleJustPitch {
  hex: string;
  dec: number;
  ratioNum: number;
  ratioDen: number;
  ratioText: string;
  wavelengthNum: number | null;
  wavelengthDen: number | null;
  wavelengthText: string;
  /** Exact Just Intonation cents relative to `0x8 = 1/1` (`null` at `0x0` silence). */
  cents: number | null;
  /** Integer octave offset relative to `0x8` (`0` for `8..F`, `-1..-3` for `1..7`, `null` for `0`). */
  octaveOffset: number | null;
  /** Rotational pitch-chroma hue in `[0, 360)` anchored at `150°` Green (`null` at `0x0`). */
  hueDeg: number | null;
  /** Per-nibble antipodal complement `(16 - h) & 15` as uppercase hex. */
  antiHex: string;
}

export interface HexRgbSlice {
  offsetNibbles: number;
  hexRgb: string;
  hexRgba: string | null;
  r: number;
  g: number;
  b: number;
  a: number | null;
  hueDeg: number;
  satPct: number;
  lightPct: number;
  /** Signed shortest angular offset in `(-180, 180]` from Default Green (`150°`). */
  deltaFromGreenDeg: number;
  /** Forward rotational pitch equivalent `(150° - hueDeg) mod 360°` expressed in cents `[0, 1200)`. */
  centsFromGreen: number;
}

export interface SeedScaleAnalysis {
  width: number;
  nibbleCount: number;
  isZero: boolean;
  refSeed: bigint;
  refSeedHex: string;
  /** Exact Euclidean multitude `q = floor(word / refSeed)`. */
  quotient: bigint;
  /** Exact Euclidean residual `r = word % refSeed` (`0 <= r < refSeed`, fits in `width` bits). */
  remainder: bigint;
  remainderHex: string;
  /** Exact Sentinel bit-octave `sigma_2` such that `2^sigma_2 * refSeed <= word < 2^(sigma_2+1) * refSeed`. */
  bitOctave: number | null;
  /** Coarse Base-16 nibble-octave `floor(bitOctave / 4)`. */
  nibbleOctave: number | null;
  /** Normalized sub-octave Just ratio `rho = word / (2^bitOctave * refSeed)` in `[1, 2)`. */
  ratio: number;
  /** Sub-octave cents `1200 * log2(rho)` in `[0, 1200)` (`null` when `word === 0n`). */
  cents: number | null;
  /** Rotational pitch-chroma hue anchored at `150°` Green (every pure octave returns to `150°`). */
  chromaHueDeg: number | null;
  /** Per-nibble Just Intonation breakdown of the low `width` bits (`word mod 2^width`). */
  nibblePitches: NibbleJustPitch[];
  /** Per-nibble Just cent residuals comparing continuous `7.5 + 7.5 sin(2πj/M)` to each nibble. */
  sineResidualsCents: (number | null)[];
}

function gcdNum(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const r = x % y;
    x = y;
    y = r;
  }
  return x || 1;
}

function round3(value: number): number {
  const r = Math.round(value * 1000) / 1000;
  return Object.is(r, -0) ? 0 : r;
}

function bitLength(value: bigint): number {
  return value === 0n ? 0 : value.toString(2).length;
}

function assertNibbleWidth(width: number, where: string): number {
  if (!Number.isInteger(width) || width < 4 || width % 4 !== 0) {
    throw new RangeError(`${where}: width must be a positive multiple of 4 bits`);
  }
  return width >> 2;
}

/**
 * Exact `width`-bit Void baseline (`0x8888…`), satisfying `voidWord(W) * 15 === 8 * (2^W - 1)`.
 */
export function voidWord(width: number): bigint {
  const count = assertNibbleWidth(width, "voidWord");
  return BigInt("0x" + "8".repeat(count));
}

/**
 * Exact `width`-bit circular Sine carrier `R_sin(W)^(cycles)`.
 * For `cycles = 1`, bit-identical to `TABLES.sine` in `src/core/ops.ts` across all widths.
 */
export function seedCarrierWord(width: number, cycles = 1): bigint {
  const count = assertNibbleWidth(width, "seedCarrierWord");
  if (!Number.isInteger(cycles)) {
    throw new RangeError("seedCarrierWord: cycles must be an integer");
  }
  let out = 0n;
  for (let j = 0; j < count; j += 1) {
    // Reduce phase modulo `count` before Math.sin so exact cycle boundaries
    // (2kπ) hit sin(0) === 0 -> 0x8 cleanly without IEEE-754 sin(2π) < 0 drift.
    const phaseIdx = (((cycles * j) % count) + count) % count;
    const nib = clampNib(7.5 + 7.5 * Math.sin((2 * Math.PI * phaseIdx) / count));
    out = (out << 4n) | BigInt(nib & 0xf);
  }
  return out;
}

/**
 * Map a Just Intonation cent offset to its circular hue angle anchored at
 * Default Emerald Green (`150°`). Every exact octave (`±1200¢`) returns to `150°`.
 */
export function centsToChromaHue(cents: number, anchorHueDeg = DEFAULT_GREEN_HUE_DEG): number {
  const raw = (((anchorHueDeg - cents * DEG_PER_CENT) % 360) + 360) % 360;
  const rounded = round3(raw);
  return rounded >= 360 ? 0 : rounded;
}

/**
 * Zero-bias Natural Just Intonation pitch & wavelength identity of one hex nibble `0x0..0xF`,
 * pivoted at `0x8` (`8/8 = 1/1` Unison).
 */
export function nibbleJustPitch(h: number): NibbleJustPitch {
  const dec = Math.trunc(h) & 0xf;
  const hex = dec.toString(16).toUpperCase();
  const antiHex = ((16 - dec) & 0xf).toString(16).toUpperCase();
  if (dec === 0) {
    return {
      hex,
      dec,
      ratioNum: 0,
      ratioDen: 1,
      ratioText: "0/1",
      wavelengthNum: null,
      wavelengthDen: null,
      wavelengthText: "\u221E",
      cents: null,
      octaveOffset: null,
      hueDeg: null,
      antiHex,
    };
  }
  const g = gcdNum(dec, 8);
  const ratioNum = dec / g;
  const ratioDen = 8 / g;
  const cents = round3(CENTS_PER_OCTAVE * Math.log2(dec / 8));
  const octaveOffset = dec >= 8 ? 0 : dec >= 4 ? -1 : dec >= 2 ? -2 : -3;
  return {
    hex,
    dec,
    ratioNum,
    ratioDen,
    ratioText: `${ratioNum}/${ratioDen}`,
    wavelengthNum: ratioDen,
    wavelengthDen: ratioNum,
    wavelengthText: `${ratioDen}/${ratioNum}`,
    cents,
    octaveOffset,
    hueDeg: centsToChromaHue(cents),
    antiHex,
  };
}

/**
 * Decode a literal machine Hex-RGB (`#RRGGBB`, optional `#RRGGBBAA`) slice from
 * any hexadecimal register string at `offsetNibbles`.
 */
export function hexSliceRgb(hex: string, offsetNibbles = 0): HexRgbSlice | null {
  if (typeof hex !== "string" || !Number.isInteger(offsetNibbles) || offsetNibbles < 0) return null;
  const clean = hex
    .trim()
    .replace(/^0[xX]/, "")
    .replace(/[\s_-]+/g, "")
    .toUpperCase();
  if (!/^[0-9A-F]+$/.test(clean) || offsetNibbles + 6 > clean.length) return null;

  const rgbStr = clean.slice(offsetNibbles, offsetNibbles + 6);
  const hasAlpha = offsetNibbles + 8 <= clean.length;
  const rgbaStr = hasAlpha ? clean.slice(offsetNibbles, offsetNibbles + 8) : null;

  const r = parseInt(rgbStr.slice(0, 2), 16);
  const g = parseInt(rgbStr.slice(2, 4), 16);
  const b = parseInt(rgbStr.slice(4, 6), 16);
  const a = rgbaStr ? parseInt(rgbaStr.slice(6, 8), 16) : null;

  const rf = r / 255;
  const gf = g / 255;
  const bf = b / 255;
  const max = Math.max(rf, gf, bf);
  const min = Math.min(rf, gf, bf);
  const delta = max - min;
  const light = (max + min) / 2;
  const sat = delta === 0 ? 0 : delta / (1 - Math.abs(2 * light - 1));

  let hue = 0;
  if (delta !== 0) {
    if (max === rf) hue = 60 * (((gf - bf) / delta) % 6);
    else if (max === gf) hue = 60 * ((bf - rf) / delta + 2);
    else hue = 60 * ((rf - gf) / delta + 4);
    if (hue < 0) hue += 360;
  }

  const hueDeg = round3(hue >= 360 ? 0 : hue);
  let deltaDeg = hueDeg - DEFAULT_GREEN_HUE_DEG;
  if (deltaDeg > 180) deltaDeg -= 360;
  if (deltaDeg <= -180) deltaDeg += 360;
  const forwardDeg = (((DEFAULT_GREEN_HUE_DEG - hueDeg) % 360) + 360) % 360;

  return {
    offsetNibbles,
    hexRgb: `#${rgbStr}`,
    hexRgba: rgbaStr ? `#${rgbaStr}` : null,
    r,
    g,
    b,
    a,
    hueDeg,
    satPct: round3(sat * 100),
    lightPct: round3(light * 100),
    deltaFromGreenDeg: round3(deltaDeg),
    centsFromGreen: round3(forwardDeg / DEG_PER_CENT),
  };
}

/** Extract consecutive 6-nibble machine `#RRGGBB` slices across a hex word. */
export function extractHexRgbSlices(hex: string, stepNibbles = 6): HexRgbSlice[] {
  if (!Number.isInteger(stepNibbles) || stepNibbles < 1) {
    throw new RangeError("extractHexRgbSlices: stepNibbles must be a positive integer");
  }
  const clean = hex
    .trim()
    .replace(/^0[xX]/, "")
    .replace(/[\s_-]+/g, "")
    .toUpperCase();
  const out: HexRgbSlice[] = [];
  for (let offset = 0; offset + 6 <= clean.length; offset += stepNibbles) {
    const slice = hexSliceRgb(clean, offset);
    if (slice) out.push(slice);
  }
  return out;
}

/** Exact comparison of `word` against `ref * 2^shift` for any integer `shift`. */
function compareAgainstShifted(word: bigint, ref: bigint, shift: number): number {
  const left = shift < 0 ? word << BigInt(-shift) : word;
  const right = shift > 0 ? ref << BigInt(shift) : ref;
  return left < right ? -1 : left > right ? 1 : 0;
}

/**
 * Factor any non-negative `BigInt` `word` proportionately against a fixed-width
 * carrier seed `R_W` (default `seedCarrierWord(width, 1)`), returning exact
 * Euclidean multitude `(q, r)`, Sentinel bit/nibble octaves `(sigma_2, sigma_16)`,
 * sub-octave Just ratio & cents, rotational chroma hue, and per-nibble Just pitch.
 */
export function analyzeSeedScale(
  word: bigint,
  width: number,
  refSeed?: bigint,
): SeedScaleAnalysis {
  const count = assertNibbleWidth(width, "analyzeSeedScale");
  if (word < 0n) {
    throw new RangeError("analyzeSeedScale: word must be a non-negative BigInt");
  }
  const ref = refSeed ?? seedCarrierWord(width, 1);
  if (ref <= 0n) {
    throw new RangeError("analyzeSeedScale: refSeed must be positive");
  }

  const mod = 1n << BigInt(width);
  const lowWord = word & (mod - 1n);
  const nibblePitches: NibbleJustPitch[] = new Array(count);
  const sineResidualsCents: (number | null)[] = new Array(count);
  let cur = lowWord;
  const nibs = new Array<number>(count);
  for (let j = count - 1; j >= 0; j -= 1) {
    nibs[j] = Number(cur & 0xfn);
    cur >>= 4n;
  }
  for (let j = 0; j < count; j += 1) {
    const h = nibs[j];
    nibblePitches[j] = nibbleJustPitch(h);
    const exactSine = 7.5 + 7.5 * Math.sin((2 * Math.PI * j) / count);
    if (h > 0 && exactSine > 1e-12) {
      sineResidualsCents[j] = round3(CENTS_PER_OCTAVE * Math.log2(exactSine / h));
    } else if (h === 0 && exactSine <= 1e-12) {
      sineResidualsCents[j] = 0;
    } else {
      sineResidualsCents[j] = null;
    }
  }

  const refSeedHex = ref.toString(16).toUpperCase().padStart(count, "0");

  if (word === 0n) {
    return {
      width,
      nibbleCount: count,
      isZero: true,
      refSeed: ref,
      refSeedHex,
      quotient: 0n,
      remainder: 0n,
      remainderHex: "0".repeat(count),
      bitOctave: null,
      nibbleOctave: null,
      ratio: 0,
      cents: null,
      chromaHueDeg: null,
      nibblePitches,
      sineResidualsCents,
    };
  }

  const quotient = word / ref;
  const remainder = word % ref;
  const remainderHex = remainder.toString(16).toUpperCase().padStart(count, "0");

  let bitOctave = bitLength(word) - bitLength(ref);
  while (compareAgainstShifted(word, ref, bitOctave) < 0) bitOctave -= 1;
  while (compareAgainstShifted(word, ref, bitOctave + 1) >= 0) bitOctave += 1;

  const SCALE = 1_000_000_000_000n;
  const ratioScaled =
    bitOctave >= 0
      ? (word * SCALE) / (ref << BigInt(bitOctave))
      : ((word << BigInt(-bitOctave)) * SCALE) / ref;
  const ratio = Number(ratioScaled) / 1e12;
  const cents = round3(CENTS_PER_OCTAVE * Math.log2(ratio));
  const chromaHueDeg = centsToChromaHue(cents);

  return {
    width,
    nibbleCount: count,
    isZero: false,
    refSeed: ref,
    refSeedHex,
    quotient,
    remainder,
    remainderHex,
    bitOctave,
    nibbleOctave: Math.floor(bitOctave / 4),
    ratio,
    cents,
    chromaHueDeg,
    nibblePitches,
    sineResidualsCents,
  };
}
