/**
 * Unary operations and wavetable presets.
 *
 * Every function returns a NEW bit array and never mutates its input, so the
 * app can snapshot before applying an op (and a future undo stack is trivial).
 * Faithful port of the ops in index.html, with N explicit.
 */

import { nibAt, setNibAt, nibCount } from "./registers.ts";

export const clampNib = (v: number): number => Math.max(0, Math.min(15, Math.round(v)));

/** ROL — phase shift. Bit b moves to b+k, wrapping. */
export function rotateLeft(bits: Uint8Array, N: number, k: number): Uint8Array {
  const shift = ((k % N) + N) % N;
  const out = new Uint8Array(N);
  for (let b = 0; b < N; b++) out[(b + shift) % N] = bits[b];
  return out;
}

export function rotateRight(bits: Uint8Array, N: number, k: number): Uint8Array {
  const shift = ((k % N) + N) % N;
  const out = new Uint8Array(N);
  for (let b = 0; b < N; b++) out[(b - shift + N) % N] = bits[b];
  return out;
}

/** SHL — bits past the MSB are discarded, not folded. */
export function shiftLeft(bits: Uint8Array, N: number, k: number): Uint8Array {
  const out = new Uint8Array(N);
  for (let b = 0; b + k < N; b++) out[b + k] = bits[b];
  return out;
}

export function shiftRight(bits: Uint8Array, N: number, k: number): Uint8Array {
  const out = new Uint8Array(N);
  for (let b = N - 1; b - k >= 0; b--) out[b - k] = bits[b];
  return out;
}

/** NOT — polarity inversion, the vertical flip. */
export function invert(bits: Uint8Array, N: number): Uint8Array {
  const out = new Uint8Array(N);
  for (let b = 0; b < N; b++) out[b] = bits[b] ^ 1;
  return out;
}

/** XOR against a rising nibble ramp — the wavefolder. */
export function fold(bits: Uint8Array, N: number): Uint8Array {
  const out = bits.slice();
  const n = nibCount(N);
  for (let j = 0; j < n; j++) setNibAt(out, N, j, nibAt(out, N, j) ^ (j & 15));
  return out;
}

/**
 * BSWAP — reverse byte (nibble-pair) order; bit order inside a byte is kept.
 * A no-op at 8 bits: one byte has no byte order. When invoked on an odd-nibble
 * local band, whole bytes reverse and the trailing unpaired nibble stays put.
 */
export function byteSwap(bits: Uint8Array, N: number): Uint8Array {
  const n = nibCount(N);
  const bytes = n >> 1;
  if (bytes < 2) return bits.slice();

  const cur = new Array<number>(n);
  for (let j = 0; j < n; j++) cur[j] = nibAt(bits, N, j);
  const out = new Uint8Array(N);
  for (let j = 0; j < n; j++) {
    const byteIdx = j >> 1;
    if (byteIdx >= bytes) {
      setNibAt(out, N, j, cur[j]);
      continue;
    }
    const inByte = j & 1;
    const dest = (bytes - 1 - byteIdx) * 2 + inByte;
    setNibAt(out, N, dest, cur[j]);
  }
  return out;
}

export interface NibbleBand {
  /** Inclusive MSB-first start nibble index (`0 <= start < end <= N / 4`). */
  start: number;
  /** Exclusive MSB-first end nibble index (`0 < end <= N / 4`). */
  end: number;
}

export interface BandBounds {
  start: number;
  end: number;
  nibs: number;
  /** Inclusive LSB-first start bit index (`bits[lo]` is the band's LSB). */
  lo: number;
  /** Exclusive LSB-first end bit index (`bits[hi - 1]` is the band's MSB). */
  hi: number;
  /** Band width in bits (`hi - lo = nibs * 4`). */
  bitWidth: number;
}

export interface BandSummary extends BandBounds {
  /** Uppercase hex of the band's local nibbles (MSB-first, length = `nibs`). */
  hex: string;
  /** Number of 1-bits inside the band. */
  pop: number;
}

/** Validate and normalize an MSB-first nibble band `[start, end)` against width `N`. */
export function normalizeBand(band: NibbleBand | null | undefined, N: number): NibbleBand | null {
  if (!band) return null;
  const max = nibCount(N);
  const start = Math.trunc(band.start);
  const end = Math.trunc(band.end);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  if (start < 0 || end > max || start >= end) return null;
  return { start, end };
}

/** Convert an MSB-first nibble band `[start, end)` into contiguous LSB-first bit bounds. */
export function bandBounds(band: NibbleBand, N: number): BandBounds | null {
  const norm = normalizeBand(band, N);
  if (!norm) return null;
  const max = nibCount(N);
  const nibs = norm.end - norm.start;
  const lo = (max - norm.end) * 4;
  const hi = (max - norm.start) * 4;
  return { start: norm.start, end: norm.end, nibs, lo, hi, bitWidth: hi - lo };
}

/**
 * Apply any width-agnostic bit-slice unary op strictly inside `[start, end)`,
 * leaving all bits outside the band untouched.
 */
export function applyOpToBand(
  bits: Uint8Array,
  N: number,
  band: NibbleBand,
  op: (slice: Uint8Array, bandN: number) => Uint8Array,
): Uint8Array {
  const b = bandBounds(band, N);
  if (!b) return bits.slice();
  const slice = bits.slice(b.lo, b.hi);
  const next = op(slice, b.bitWidth);
  const out = bits.slice();
  out.set(next, b.lo);
  return out;
}

/**
 * Stamp one full cycle of a wavetable preset locally into `[start, end)`,
 * leaving every nibble outside the band untouched.
 */
export function applyTableToBand(
  bits: Uint8Array,
  N: number,
  band: NibbleBand,
  name: TableName,
): Uint8Array {
  const b = bandBounds(band, N);
  if (!b) return bits.slice();
  const out = bits.slice();
  const fn = TABLES[name];
  for (let k = 0; k < b.nibs; k++) {
    setNibAt(out, N, b.start + k, fn(b.nibs, k));
  }
  return out;
}

/**
 * Summarize a contiguous band's local hex, popcount and exact power-of-2
 * place-value offset (`value = parseInt(hex, 16) * 2^lo`).
 */
export function summarizeBand(bits: Uint8Array, N: number, band: NibbleBand): BandSummary | null {
  const b = bandBounds(band, N);
  if (!b) return null;
  let hex = "";
  for (let j = b.start; j < b.end; j++) {
    hex += nibAt(bits, N, j).toString(16).toUpperCase();
  }
  let pop = 0;
  for (let i = b.lo; i < b.hi; i++) pop += bits[i];
  return { ...b, hex, pop };
}

export type TableName = "zero" | "max" | "sine" | "cosine" | "triangle" | "sawDown" | "sawUp" | "square";

type TableFn = (n: number, j: number) => number;

/** Wavetable presets, identical to the formulas in index.html. */
export const TABLES: Record<TableName, TableFn> = {
  zero: () => 0,
  max: () => 15,
  sine: (n, j) => clampNib(7.5 + 7.5 * Math.sin((2 * Math.PI * j) / n)),
  cosine: (n, j) => clampNib(7.5 + 7.5 * Math.cos((2 * Math.PI * j) / n)),
  triangle: (n, j) => {
    const t = n === 1 ? 0 : j / (n - 1);
    return clampNib(15 * (1 - Math.abs(2 * t - 1)));
  },
  sawDown: (n, j) => clampNib(15 * (1 - j / Math.max(1, n - 1))),
  sawUp: (n, j) => clampNib(15 * (j / Math.max(1, n - 1))),
  square: (n, j) => (j < n / 2 ? 15 : 0),
};

export function tableValues(name: TableName, N: number): number[] {
  const n = nibCount(N);
  const fn = TABLES[name];
  const out = new Array<number>(n);
  for (let j = 0; j < n; j++) out[j] = fn(n, j);
  return out;
}
