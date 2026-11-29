/**
 * Pure, DOM-free wire protocol between BitWave and The Ramanujan Chime over
 * `BroadcastChannel('bitwave-feed')`.
 *
 * Matches the bidirectional contract in `Ramanujan Sphere/js/bitwave-feed.js`:
 *   - Inbound (Chime -> BitWave): `{ type: "bitwave-chime-out", source, hex, width, meta }`
 *   - Outbound (BitWave -> Chime): `{ type: "bitwave-feed", source: "bitwave", name, payload }`
 *
 * All parsing, normalization, width validation, provenance formatting and
 * outbound message construction live here so browser I/O, the agent bridge and
 * Node unit tests share one deterministic implementation.
 */

import { SIZES, bitsToNibbles, fromHex, toHex, type RegisterSize } from "./registers.ts";
import { FREE_FRAME_NOTE_MAX, sanitizeFreeFrameText } from "./lanedefs.ts";
import type { ProjectDoc } from "./project.ts";
import type { BinOp } from "./types.ts";

export const CHIME_CHANNEL = "bitwave-feed";
export const CHIME_IN_TYPE = "bitwave-chime-out";
export const CHIME_OUT_TYPE = "bitwave-feed";
export const CHIME_SOURCE = "ramanujan-chime";
export const BITWAVE_SOURCE = "bitwave";

export interface ChimeMeta {
  preset: number | null;
  lambda: number | null;
  kappa: number | null;
  sigma: number | null;
  xi: number | null;
  contact: boolean;
}

export interface ParsedChimeOut {
  type: typeof CHIME_IN_TYPE;
  source: string;
  /** Uppercase hexadecimal word, stripped of 0x prefix and whitespace. */
  hex: string;
  /** Declared or inferred width in bits (multiple of 4). */
  width: number;
  /** Exact matching BitWave width if in `SIZES` (8..256), else null. */
  supportedWidth: RegisterSize | null;
  meta: ChimeMeta;
}

export type ChimeTxPayload =
  | {
      kind: "project";
      name: string;
      doc: ProjectDoc;
    }
  | {
      kind: "register";
      name: string;
      label: string;
      hex: string;
      width: number;
    }
  | {
      kind: "lane";
      name: string;
      label: string;
      hexA: string;
      hexB: string;
      op: BinOp;
      width: number;
      nibblesZ?: number[];
    };

export interface ChimeFeedMessage {
  type: typeof CHIME_OUT_TYPE;
  source: typeof BITWAVE_SOURCE;
  name: string;
  payload: Record<string, unknown>;
}

function clampUnit3(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const clamped = Math.max(0, Math.min(1, value));
  return Math.round(clamped * 1000) / 1000;
}

function clampSigma(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  return Math.max(-24, Math.min(64, rounded));
}

function clampXi3(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
  const clamped = Math.max(0.001, Math.min(1_000_000, value));
  return Math.round(clamped * 1000) / 1000;
}

function asSupportedWidth(width: number): RegisterSize | null {
  return (SIZES as readonly number[]).includes(width) ? (width as RegisterSize) : null;
}

/**
 * Parse and validate an inbound `bitwave-chime-out` message from The Ramanujan
 * Chime. Returns `null` for unrelated channel traffic or malformed payloads
 * (never throws).
 */
export function parseChimeOutMessage(raw: unknown): ParsedChimeOut | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (obj.type !== CHIME_IN_TYPE) return null;
  if (typeof obj.hex !== "string") return null;

  const cleanHex = obj.hex
    .trim()
    .replace(/^0[xX]/, "")
    .replace(/[\s_-]+/g, "")
    .toUpperCase();
  if (cleanHex.length === 0 || cleanHex.length > 1024 || !/^[0-9A-F]+$/.test(cleanHex)) {
    return null;
  }

  const inferredWidth = cleanHex.length * 4;
  const declaredWidth =
    typeof obj.width === "number" && Number.isInteger(obj.width) && obj.width > 0 && obj.width % 4 === 0
      ? obj.width
      : inferredWidth;
  const width = declaredWidth;
  const supportedWidth = asSupportedWidth(width) ?? asSupportedWidth(inferredWidth);

  const rawMeta =
    typeof obj.meta === "object" && obj.meta !== null && !Array.isArray(obj.meta)
      ? (obj.meta as Record<string, unknown>)
      : {};
  const preset =
    typeof rawMeta.preset === "number" && Number.isInteger(rawMeta.preset)
      ? rawMeta.preset
      : null;
  const meta: ChimeMeta = {
    preset,
    lambda: clampUnit3(rawMeta.lambda),
    kappa: clampUnit3(rawMeta.kappa),
    sigma: clampSigma(rawMeta.sigma ?? rawMeta.sentinelOctave),
    xi: clampXi3(rawMeta.xi),
    contact: rawMeta.contact === true,
  };

  const source =
    typeof obj.source === "string" && obj.source.trim() !== ""
      ? obj.source.trim()
      : CHIME_SOURCE;

  return {
    type: CHIME_IN_TYPE,
    source,
    hex: cleanHex,
    width,
    supportedWidth,
    meta,
  };
}

/**
 * Compact, deterministic provenance note for a Free Frame receiving from Chime,
 * e.g. `chime · P12 · λ=0.50 κ=0.35 · bow`.
 */
export function formatChimeSourceNote(msg: ParsedChimeOut): string {
  const parts: string[] = ["chime"];
  if (msg.meta.preset !== null) parts.push(`P${msg.meta.preset}`);
  const params: string[] = [];
  if (msg.meta.lambda !== null) params.push(`\u03BB=${msg.meta.lambda.toFixed(2)}`);
  if (msg.meta.kappa !== null) params.push(`\u03BA=${msg.meta.kappa.toFixed(2)}`);
  if (msg.meta.sigma !== null && msg.meta.sigma !== 0) {
    params.push(`\u03C3=${msg.meta.sigma > 0 ? "+" : ""}${msg.meta.sigma}`);
  }
  if (params.length > 0) parts.push(params.join(" "));
  if (msg.meta.contact) parts.push("bow");
  if (parts.length === 1) parts.push(`${msg.width}b`);
  return sanitizeFreeFrameText(parts.join(" \u00B7 "), FREE_FRAME_NOTE_MAX);
}

/**
 * Construct an outbound `bitwave-feed` message compatible with Chime's
 * `Harmony.BitWaveFeed.parseInput` (supports full multi-lane ProjectDocs,
 * single registers / Free Frames, and explicit A/B/op/Z lane bundles).
 */
export function buildChimeFeedMessage(input: ChimeTxPayload): ChimeFeedMessage {
  if (input.kind === "project") {
    return {
      type: CHIME_OUT_TYPE,
      source: BITWAVE_SOURCE,
      name: input.name,
      payload: {
        name: input.name,
        doc: input.doc,
      },
    };
  }
  if (input.kind === "lane") {
    const aBits = fromHex(input.hexA, input.width);
    const bBits = fromHex(input.hexB, input.width);
    const payload: Record<string, unknown> = {
      hexA: toHex(aBits, input.width),
      hexB: toHex(bBits, input.width),
      op: input.op,
      width: input.width,
      label: input.label,
    };
    if (input.nibblesZ && input.nibblesZ.length === input.width >> 2) {
      payload.nibblesZ = input.nibblesZ.slice();
    }
    return {
      type: CHIME_OUT_TYPE,
      source: BITWAVE_SOURCE,
      name: input.name,
      payload,
    };
  }
  const bits = fromHex(input.hex, input.width);
  const canonical = toHex(bits, input.width);
  return {
    type: CHIME_OUT_TYPE,
    source: BITWAVE_SOURCE,
    name: input.name,
    payload: {
      hex: canonical,
      nibbles: bitsToNibbles(bits, input.width),
      width: input.width,
      label: input.label,
    },
  };
}
