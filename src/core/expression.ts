/**
 * Expression evaluator for external routing / Lane Logic (prototype, not yet wired
 * into the app or the `.bitwave` schema).
 *
 * The rule that matters: this is a **deterministic register expression**, not a
 * scripting engine. Values are exact rationals internally, frame operands are
 * unsigned N-bit words, bitwise operators coerce to those words, and the final
 * value must be an integer before it wraps modulo 2^N. Float is a legitimate
 * authoring/transport format: callers convert a float to an exact rational once,
 * at the boundary (see `docs/EXTERNAL-ROUTING.md` §4.1). There is no `eval` and no
 * ambient state — the same text and environment always produce the same bits in
 * the browser, the CLI and plain Node.
 *
 * Grammar (prototype):
 *
 *   expression := or
 *   or         := xor ( '|' xor )*
 *   xor        := and ( '^' and )*
 *   and        := shift ( '&' shift )*
 *   shift      := sum ( ('<<' | '>>') sum )*
 *   sum        := product ( ('+' | '-') product )*
 *   product    := unary ( ('*' | '/' | '%') unary )*
 *   unary      := ('+' | '-' | '~') unary | primary
 *   primary    := number | name | name '(' args ')' | '(' expression ')'
 *
 * `number` is decimal, decimal-fraction or `0x` hex. `name` is any key present in
 * the environment's frame map (the three-lane app provides `A`–`F`, `Z1`–`Z3`;
 * a dynamic-lane environment provides `A`–`P`, `Z1`–`Z8`), the register width
 * `N`, or `log.<frame>` for the previous recorded snapshot. Functions: `floor`,
 * `ceil`, `round`, `abs`, `min`, `max` (round is half away from zero), plus the
 * register primitives `rol`, `ror`, `conj`, `anti`, `lerp`, `collapse`, `attract`,
 * `cavity`, `tent`, `fold`, `nib`, `tap`, `tapb`, `band`, `seed`, `just`.
 *
 * Errors are typed (`ExpressionError.code`) and never leak stacks. Limits bound
 * the source, AST depth, numeric size and shift counts so a bad patch cannot hang
 * the instrument.
 */

export const EXPRESSION_LIMITS = {
  /** Maximum source characters. */
  source: 4096,
  /** Maximum parser/AST nesting. */
  depth: 64,
  /** Maximum decimal digits in one literal. */
  digits: 128,
  /** Maximum total bits of a rational numerator + denominator. */
  bits: 4096,
  /** Maximum shift count. */
  shift: 4096,
  /** Maximum width accepted by the evaluator. */
  width: 4096,
} as const;

import { seedCarrierWord } from "./seed-scale.ts";

export type ExpressionErrorCode =
  | "E_EXPR_SYNTAX"
  | "E_EXPR_UNKNOWN_NAME"
  | "E_EXPR_TYPE"
  | "E_EXPR_DIV_ZERO"
  | "E_EXPR_DOMAIN"
  | "E_EXPR_RANGE"
  | "E_EXPR_TOO_LARGE";

export class ExpressionError extends Error {
  readonly code: ExpressionErrorCode;
  readonly hint?: string;
  readonly position?: number;

  constructor(code: ExpressionErrorCode, message: string, hint?: string, position?: number) {
    super(message);
    this.name = "ExpressionError";
    this.code = code;
    this.hint = hint;
    this.position = position;
  }
}

export interface ChimeExpressionTelemetry {
  /** Harmor Void Collapse λ in [0, 1] (default 0). */
  lambda?: number;
  /** Resonant Attraction κ in [0, 1] (default 0). */
  kappa?: number;
  /** Sentinel radius octave σ in [-24, 64] (default 0). */
  sigma?: number;
  /** State-space clock ratio Ξ = 2^σ · T (default 1). */
  xi?: number;
}

export interface ExpressionEnv {
  /** Register width in bits; operands and the result live in [0, 2^width). */
  width: number;
  /** Current frame words, keyed by global frame name (every key here is a valid name). */
  frames: Readonly<Record<string, bigint>>;
  /** Previous recorded snapshot, if any. Access as `log.<frame>`. */
  log?: Readonly<Record<string, bigint>>;
  /** Stepped LFO clock tick (0 when stopped). Access as `t`. */
  tick?: number;
  /** Optional live Chime telemetry (`chime.lambda`, `chime.kappa`). */
  chime?: ChimeExpressionTelemetry;
}

export interface CompiledExpression {
  readonly source: string;
  readonly ast: ExprNode;
}

// ---------------------------------------------------------------------------
// Exact rationals
// ---------------------------------------------------------------------------

interface Rational {
  /** Numerator; sign lives here. */
  n: bigint;
  /** Positive denominator. */
  d: bigint;
}

type ExprNode =
  | { kind: "number"; value: Rational }
  | { kind: "name"; name: string }
  | { kind: "unary"; op: string; operand: ExprNode }
  | { kind: "binary"; op: string; left: ExprNode; right: ExprNode }
  | { kind: "call"; name: string; args: ExprNode[] };

const ZERO: Rational = { n: 0n, d: 1n };
const ONE: Rational = { n: 1n, d: 1n };

function absBig(value: bigint): bigint {
  return value < 0n ? -value : value;
}

function bitLength(value: bigint): number {
  return value === 0n ? 0 : absBig(value).toString(2).length;
}

function gcd(a: bigint, b: bigint): bigint {
  let x = absBig(a);
  let y = absBig(b);
  while (y !== 0n) {
    const remainder = x % y;
    x = y;
    y = remainder;
  }
  return x;
}

function fail(code: ExpressionErrorCode, message: string, hint?: string, position?: number): never {
  throw new ExpressionError(code, message, hint, position);
}

function rational(n: bigint, d: bigint): Rational {
  if (d === 0n) fail("E_EXPR_DIV_ZERO", "division by zero");
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  if (n === 0n) return ZERO;
  const g = gcd(n, d);
  const out = { n: n / g, d: d / g };
  if (bitLength(out.n) + bitLength(out.d) > EXPRESSION_LIMITS.bits) {
    fail("E_EXPR_TOO_LARGE", "expression value grew beyond the supported size");
  }
  return out;
}

function ratAdd(a: Rational, b: Rational): Rational {
  return rational(a.n * b.d + b.n * a.d, a.d * b.d);
}

function ratSub(a: Rational, b: Rational): Rational {
  return rational(a.n * b.d - b.n * a.d, a.d * b.d);
}

function ratMul(a: Rational, b: Rational): Rational {
  return rational(a.n * b.n, a.d * b.d);
}

function ratDiv(a: Rational, b: Rational): Rational {
  if (b.n === 0n) fail("E_EXPR_DIV_ZERO", "division by zero");
  return rational(a.n * b.d, a.d * b.n);
}

function ratNeg(a: Rational): Rational {
  return { n: -a.n, d: a.d };
}

function ratCmp(a: Rational, b: Rational): number {
  const left = a.n * b.d;
  const right = b.n * a.d;
  return left < right ? -1 : left > right ? 1 : 0;
}

function intOf(value: Rational, what: string): bigint {
  if (value.d !== 1n) {
    fail("E_EXPR_TYPE", `${what} requires an integer, got a fraction`, "wrap the value in round(), floor() or ceil()");
  }
  return value.n;
}

function floorOf(value: Rational): bigint {
  const q = value.n / value.d;
  const r = value.n % value.d;
  return r !== 0n && value.n < 0n ? q - 1n : q;
}

function ceilOf(value: Rational): bigint {
  const q = value.n / value.d;
  const r = value.n % value.d;
  return r !== 0n && value.n > 0n ? q + 1n : q;
}

/** Round half away from zero (the usual "round()" in maths, not banker's). */
function roundOf(value: Rational): bigint {
  const sign = value.n < 0n ? -1n : 1n;
  const n = absBig(value.n);
  const q = n / value.d;
  const r = n % value.d;
  return sign * (r * 2n >= value.d ? q + 1n : q);
}

// ---------------------------------------------------------------------------
// Tokenizer
// ---------------------------------------------------------------------------

type Token =
  | { kind: "number"; value: Rational; text: string; pos: number }
  | { kind: "name"; value: string; pos: number }
  | { kind: "op"; value: string; pos: number }
  | { kind: "lparen" | "rparen" | "comma"; pos: number };

const IDENT_START = /[A-Za-z_]/;
const IDENT_PART = /[A-Za-z0-9_]/;

function skipWhitespace(source: string, at: number): number {
  let i = at;
  while (i < source.length && /\s/.test(source[i])) i += 1;
  return i;
}

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    i = skipWhitespace(source, i);
    if (i >= source.length) break;
    const ch = source[i];

    if (ch === "(") {
      tokens.push({ kind: "lparen", pos: i });
      i += 1;
      continue;
    }
    if (ch === ")") {
      tokens.push({ kind: "rparen", pos: i });
      i += 1;
      continue;
    }
    if (ch === ",") {
      tokens.push({ kind: "comma", pos: i });
      i += 1;
      continue;
    }

    if (ch === "0" && (source[i + 1] === "x" || source[i + 1] === "X")) {
      const start = i;
      i += 2;
      const digitsStart = i;
      while (i < source.length && /[0-9a-fA-F]/.test(source[i])) i += 1;
      if (i === digitsStart) fail("E_EXPR_SYNTAX", "hex literal has no digits", undefined, start);
      tokens.push({ kind: "number", value: rational(BigInt("0x" + source.slice(digitsStart, i)), 1n), text: source.slice(start, i), pos: start });
      continue;
    }

    if (/[0-9]/.test(ch)) {
      const start = i;
      while (i < source.length && /[0-9]/.test(source[i])) i += 1;
      if (source[i] === ".") {
        i += 1;
        const fracStart = i;
        while (i < source.length && /[0-9]/.test(source[i])) i += 1;
        if (i === fracStart) fail("E_EXPR_SYNTAX", "decimal literal has no fraction digits", undefined, start);
      }
      const text = source.slice(start, i);
      const dot = text.indexOf(".");
      if (dot === -1) {
        tokens.push({ kind: "number", value: rational(BigInt(text), 1n), text, pos: start });
      } else {
        const frac = text.slice(dot + 1);
        if (frac.length > EXPRESSION_LIMITS.digits) {
          fail("E_EXPR_TOO_LARGE", "decimal literal has too many digits", undefined, start);
        }
        const digits = text.slice(0, dot) + frac;
        tokens.push({ kind: "number", value: rational(BigInt(digits), 10n ** BigInt(frac.length)), text, pos: start });
      }
      continue;
    }

    if (IDENT_START.test(ch)) {
      const start = i;
      while (i < source.length && IDENT_PART.test(source[i])) i += 1;
      // One optional dotted suffix: log.A (not a general object path).
      if (source[i] === "." && i + 1 < source.length && IDENT_START.test(source[i + 1])) {
        i += 1;
        while (i < source.length && IDENT_PART.test(source[i])) i += 1;
      }
      tokens.push({ kind: "name", value: source.slice(start, i), pos: start });
      continue;
    }

    const two = source.slice(i, i + 2);
    if (two === "<<" || two === ">>") {
      tokens.push({ kind: "op", value: two, pos: i });
      i += 2;
      continue;
    }
    if ("+-*/%&|^~".includes(ch)) {
      tokens.push({ kind: "op", value: ch, pos: i });
      i += 1;
      continue;
    }

    fail("E_EXPR_SYNTAX", `unexpected character ${JSON.stringify(ch)}`, undefined, i);
  }
  return tokens;
}

// ---------------------------------------------------------------------------
// Parser
// ---------------------------------------------------------------------------

class Parser {
  private readonly tokens: Token[];
  private index = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(): Token | null {
    return this.tokens[this.index] ?? null;
  }

  private next(): Token | null {
    return this.tokens[this.index++] ?? null;
  }

  private expect(kind: "rparen"): Token {
    const token = this.next();
    if (!token || token.kind !== kind) fail("E_EXPR_SYNTAX", "expected ')'", undefined, token ? token.pos : undefined);
    return token;
  }

  parse(): ExprNode {
    if (this.tokens.length === 0) fail("E_EXPR_SYNTAX", "expression is empty");
    const node = this.parseOr(0);
    if (this.index !== this.tokens.length) {
      const token = this.tokens[this.index];
      fail("E_EXPR_SYNTAX", "unexpected input after expression", undefined, token.pos);
    }
    return node;
  }

  private depthCheck(depth: number): void {
    if (depth > EXPRESSION_LIMITS.depth) {
      fail("E_EXPR_TOO_LARGE", "expression is nested too deeply");
    }
  }

  private parseOr(depth: number): ExprNode {
    this.depthCheck(depth);
    let left = this.parseXor(depth + 1);
    while (this.peek()?.kind === "op" && (this.peek() as { value: string }).value === "|") {
      this.next();
      left = { kind: "binary", op: "|", left, right: this.parseXor(depth + 1) };
    }
    return left;
  }

  private parseXor(depth: number): ExprNode {
    let left = this.parseAnd(depth + 1);
    while (this.peek()?.kind === "op" && (this.peek() as { value: string }).value === "^") {
      this.next();
      left = { kind: "binary", op: "^", left, right: this.parseAnd(depth + 1) };
    }
    return left;
  }

  private parseAnd(depth: number): ExprNode {
    let left = this.parseShift(depth + 1);
    while (this.peek()?.kind === "op" && (this.peek() as { value: string }).value === "&") {
      this.next();
      left = { kind: "binary", op: "&", left, right: this.parseShift(depth + 1) };
    }
    return left;
  }

  private parseShift(depth: number): ExprNode {
    let left = this.parseSum(depth + 1);
    for (;;) {
      const token = this.peek();
      if (token?.kind !== "op" || (token.value !== "<<" && token.value !== ">>")) break;
      this.next();
      left = { kind: "binary", op: token.value, left, right: this.parseSum(depth + 1) };
    }
    return left;
  }

  private parseSum(depth: number): ExprNode {
    let left = this.parseProduct(depth + 1);
    for (;;) {
      const token = this.peek();
      if (token?.kind !== "op" || (token.value !== "+" && token.value !== "-")) break;
      this.next();
      left = { kind: "binary", op: token.value, left, right: this.parseProduct(depth + 1) };
    }
    return left;
  }

  private parseProduct(depth: number): ExprNode {
    let left = this.parseUnary(depth + 1);
    for (;;) {
      const token = this.peek();
      if (token?.kind !== "op" || (token.value !== "*" && token.value !== "/" && token.value !== "%")) break;
      this.next();
      left = { kind: "binary", op: token.value, left, right: this.parseUnary(depth + 1) };
    }
    return left;
  }

  private parseUnary(depth: number): ExprNode {
    this.depthCheck(depth);
    const token = this.peek();
    if (token?.kind === "op" && (token.value === "+" || token.value === "-" || token.value === "~")) {
      this.next();
      return { kind: "unary", op: token.value, operand: this.parseUnary(depth + 1) };
    }
    return this.parsePrimary(depth + 1);
  }

  private parsePrimary(depth: number): ExprNode {
    this.depthCheck(depth);
    const token = this.next();
    if (!token) fail("E_EXPR_SYNTAX", "unexpected end of expression");

    if (token.kind === "number") return { kind: "number", value: token.value };

    if (token.kind === "lparen") {
      const inner = this.parseOr(depth + 1);
      this.expect("rparen");
      return inner;
    }

    if (token.kind === "name") {
      const after = this.peek();
      if (after?.kind === "lparen") {
        this.next();
        const args: ExprNode[] = [];
        if (this.peek()?.kind !== "rparen") {
          for (;;) {
            args.push(this.parseOr(depth + 1));
            const sep = this.peek();
            if (sep?.kind === "comma") {
              this.next();
              continue;
            }
            break;
          }
        }
        this.expect("rparen");
        return { kind: "call", name: token.value, args };
      }
      return { kind: "name", name: token.value };
    }

    fail("E_EXPR_SYNTAX", "expected a number, name or '('", undefined, token.pos);
  }
}

// ---------------------------------------------------------------------------
// Evaluation
// ---------------------------------------------------------------------------

export const EXPRESSION_FUNCTIONS = [
  "floor",
  "ceil",
  "round",
  "abs",
  "min",
  "max",
  "rol",
  "ror",
  "conj",
  "anti",
  "lerp",
  "collapse",
  "attract",
  "cavity",
  "tent",
  "fold",
  "band",
  "nib",
  "tap",
  "tapb",
  "seed",
  "just",
] as const;

const FUNCTIONS: ReadonlySet<string> = new Set(EXPRESSION_FUNCTIONS);

function unitFloatToRational(value: number | undefined): Rational {
  if (typeof value !== "number" || !Number.isFinite(value)) return ZERO;
  const clamped = Math.max(0, Math.min(1, value));
  return rational(BigInt(Math.round(clamped * 1000)), 1000n);
}

function sigmaToRational(value: number | undefined): Rational {
  if (typeof value !== "number" || !Number.isFinite(value)) return ZERO;
  const clamped = Math.max(-24, Math.min(64, Math.round(value)));
  return rational(BigInt(clamped), 1n);
}

function xiToRational(value: number | undefined): Rational {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return ONE;
  const clamped = Math.max(0.001, Math.min(1_000_000, value));
  return rational(BigInt(Math.round(clamped * 1000)), 1000n);
}

/**
 * Deterministic hint for an unknown name: list the frame names the environment
 * actually provides. A dynamic-lane environment names eight or thirteen lanes;
 * the shipped three-lane app lists `A`–`F`, `Z1`–`Z3`.
 */
function frameNameHint(env: ExpressionEnv): string {
  const names = Object.keys(env.frames).sort();
  const framePart =
    names.length === 0 ? "this environment has no frame names" : `frame names are ${names.join(", ")}`;
  return `${framePart}; width is N; clock tick is t; chime.lambda/kappa/sigma/xi; log.<name>`;
}

function lookupName(name: string, env: ExpressionEnv): Rational {
  if (name === "N") return rational(BigInt(env.width), 1n);
  if (name === "t") {
    const tick = typeof env.tick === "number" && Number.isInteger(env.tick) && env.tick >= 0 ? env.tick : 0;
    return rational(BigInt(tick), 1n);
  }
  if (name === "chime.lambda") return unitFloatToRational(env.chime?.lambda);
  if (name === "chime.kappa") return unitFloatToRational(env.chime?.kappa);
  if (name === "chime.sigma") return sigmaToRational(env.chime?.sigma);
  if (name === "chime.xi") return xiToRational(env.chime?.xi);
  if (name.startsWith("log.")) {
    const frame = name.slice(4);
    if (!env.log || !Object.hasOwn(env.log, frame)) {
      fail("E_EXPR_UNKNOWN_NAME", `log.${frame} is not available`, "the log is empty until the first recorded update");
    }
    return rational(env.log[frame], 1n);
  }
  // Resolution is environment-driven: a name is valid exactly when the caller's
  // frame map carries it (no hardcoded three-lane whitelist to drift).
  if (!Object.hasOwn(env.frames, name)) {
    fail("E_EXPR_UNKNOWN_NAME", `unknown name: ${name}`, frameNameHint(env));
  }
  return rational(env.frames[name], 1n);
}

function wordOf(value: Rational, env: ExpressionEnv, what: string): bigint {
  const integer = intOf(value, what);
  const modulus = 1n << BigInt(env.width);
  return ((integer % modulus) + modulus) % modulus;
}

function shiftCount(value: Rational): bigint {
  const count = intOf(value, "a shift count");
  if (count < 0n) fail("E_EXPR_DOMAIN", "shift count must be non-negative");
  if (count > BigInt(EXPRESSION_LIMITS.shift)) {
    fail("E_EXPR_TOO_LARGE", `shift count exceeds ${EXPRESSION_LIMITS.shift}`);
  }
  return count;
}

function clampUnitRational(value: Rational): Rational {
  if (value.n <= 0n) return ZERO;
  if (value.n >= value.d) return ONE;
  return value;
}

function rotateWordLeft(word: bigint, shift: bigint, width: number): bigint {
  const W = BigInt(width);
  const k = ((shift % W) + W) % W;
  if (k === 0n) return word;
  const mask = (1n << W) - 1n;
  return ((word << k) | (word >> (W - k))) & mask;
}

function nibbleCountOf(env: ExpressionEnv, what: string): number {
  if (env.width < 4 || env.width % 4 !== 0) {
    fail("E_EXPR_DOMAIN", `${what}() requires width to be a positive multiple of 4 bits`);
  }
  return env.width >> 2;
}

/** Extract MSB-first nibble array [0..15] from an unsigned N-bit word. */
function wordToNibbles(word: bigint, count: number): number[] {
  const out = new Array<number>(count);
  let cur = word;
  for (let j = count - 1; j >= 0; j -= 1) {
    out[j] = Number(cur & 0xfn);
    cur >>= 4n;
  }
  return out;
}

/** Pack MSB-first nibble array [0..15] into an unsigned N-bit word. */
function nibblesToWord(nibbles: readonly number[]): bigint {
  let out = 0n;
  for (let j = 0; j < nibbles.length; j += 1) {
    out = (out << 4n) | BigInt(nibbles[j] & 0xf);
  }
  return out;
}

function clampNibbleBig(v: bigint): number {
  if (v <= 0n) return 0;
  if (v >= 15n) return 15;
  return Number(v);
}

/** Per-nibble exact-rational linear homotopy clamped to [0, 15]. */
function lerpWords(aWord: bigint, bWord: bigint, u: Rational, count: number): bigint {
  const clamped = clampUnitRational(u);
  if (clamped.n === 0n) return aWord;
  if (clamped.n === clamped.d) return bWord;
  const aNibs = wordToNibbles(aWord, count);
  const bNibs = wordToNibbles(bWord, count);
  const d = clamped.d;
  const un = clamped.n;
  const oneMinus = d - un;
  const out = new Array<number>(count);
  for (let j = 0; j < count; j += 1) {
    const num = BigInt(aNibs[j]) * oneMinus + BigInt(bNibs[j]) * un;
    out[j] = clampNibbleBig(roundOf({ n: num, d }));
  }
  return nibblesToWord(out);
}

/** Cyclic nibble index readout (0 = MSB, wraps modulo M = width/4). */
function cyclicNibble(word: bigint, index: bigint, count: number): number {
  const m = BigInt(count);
  const j = Number(((index % m) + m) % m);
  const shift = BigInt((count - 1 - j) * 4);
  return Number((word >> shift) & 0xfn);
}

function callFunction(name: string, args: Rational[], env: ExpressionEnv): Rational {
  if (!FUNCTIONS.has(name)) {
    fail("E_EXPR_UNKNOWN_NAME", `unknown function: ${name}`, `supported: ${EXPRESSION_FUNCTIONS.join(", ")}`);
  }
  if (name === "floor" || name === "ceil" || name === "round" || name === "abs") {
    if (args.length !== 1) fail("E_EXPR_SYNTAX", `${name}() takes exactly one argument`);
    if (name === "floor") return rational(floorOf(args[0]), 1n);
    if (name === "ceil") return rational(ceilOf(args[0]), 1n);
    if (name === "round") return rational(roundOf(args[0]), 1n);
    return args[0].n < 0n ? ratNeg(args[0]) : args[0];
  }
  if (name === "min" || name === "max") {
    if (args.length < 1) fail("E_EXPR_SYNTAX", `${name}() takes at least one argument`);
    let best = args[0];
    for (const arg of args.slice(1)) {
      const cmp = ratCmp(arg, best);
      if (name === "min" ? cmp < 0 : cmp > 0) best = arg;
    }
    return best;
  }
  if (name === "rol" || name === "ror") {
    if (args.length !== 2) fail("E_EXPR_SYNTAX", `${name}() takes exactly two arguments: ${name}(word, bits)`);
    const word = wordOf(args[0], env, name);
    const k = intOf(args[1], `${name} shift`);
    return rational(rotateWordLeft(word, name === "rol" ? k : -k, env.width), 1n);
  }
  if (name === "conj") {
    if (args.length !== 1) fail("E_EXPR_SYNTAX", "conj() takes exactly one argument");
    const count = nibbleCountOf(env, "conj");
    const nibs = wordToNibbles(wordOf(args[0], env, "conj"), count);
    nibs.reverse();
    return rational(nibblesToWord(nibs), 1n);
  }
  if (name === "anti") {
    if (args.length !== 1) fail("E_EXPR_SYNTAX", "anti() takes exactly one argument");
    const count = nibbleCountOf(env, "anti");
    const nibs = wordToNibbles(wordOf(args[0], env, "anti"), count);
    for (let j = 0; j < count; j += 1) nibs[j] = (16 - nibs[j]) & 0xf;
    return rational(nibblesToWord(nibs), 1n);
  }
  if (name === "tent") {
    if (args.length !== 1) fail("E_EXPR_SYNTAX", "tent() takes exactly one argument");
    const count = nibbleCountOf(env, "tent");
    const nibs = wordToNibbles(wordOf(args[0], env, "tent"), count);
    for (let j = 0; j < count; j += 1) {
      const v = nibs[j];
      nibs[j] = v < 8 ? (v << 1) : 31 - (v << 1);
    }
    return rational(nibblesToWord(nibs), 1n);
  }
  if (name === "fold") {
    if (args.length !== 1) fail("E_EXPR_SYNTAX", "fold() takes exactly one argument");
    const count = nibbleCountOf(env, "fold");
    const nibs = wordToNibbles(wordOf(args[0], env, "fold"), count);
    for (let j = 0; j < count; j += 1) nibs[j] = nibs[j] ^ (j & 15);
    return rational(nibblesToWord(nibs), 1n);
  }
  if (name === "lerp" || name === "attract") {
    if (args.length !== 3) fail("E_EXPR_SYNTAX", `${name}() takes three arguments: ${name}(a, b, u)`);
    const count = nibbleCountOf(env, name);
    const aWord = wordOf(args[0], env, name);
    const bWord = wordOf(args[1], env, name);
    return rational(lerpWords(aWord, bWord, args[2], count), 1n);
  }
  if (name === "collapse") {
    if (args.length !== 2) fail("E_EXPR_SYNTAX", "collapse() takes two arguments: collapse(word, lambda)");
    const count = nibbleCountOf(env, "collapse");
    const word = wordOf(args[0], env, "collapse");
    const voidWord = nibblesToWord(new Array<number>(count).fill(8));
    return rational(lerpWords(word, voidWord, args[1], count), 1n);
  }
  if (name === "cavity") {
    if (args.length !== 2) fail("E_EXPR_SYNTAX", "cavity() takes two arguments: cavity(word, eta)");
    const count = nibbleCountOf(env, "cavity");
    const nibs = wordToNibbles(wordOf(args[0], env, "cavity"), count);
    const eta = clampUnitRational(args[1]);
    const threshold = 8n * eta.n;
    const denom = eta.d;
    for (let j = 0; j < count; j += 1) {
      const dist = BigInt(Math.abs(nibs[j] - 8)) * denom;
      if (dist > threshold) nibs[j] = 15 - nibs[j];
    }
    return rational(nibblesToWord(nibs), 1n);
  }
  if (name === "band") {
    if (args.length !== 3 && args.length !== 4) {
      fail(
        "E_EXPR_SYNTAX",
        "band() takes three or four arguments: band(word, start, end) or band(base, over, start, end)",
      );
    }
    const count = nibbleCountOf(env, "band");
    const isMerge = args.length === 4;
    const base = isMerge ? wordOf(args[0], env, "band") : 0n;
    const over = wordOf(args[isMerge ? 1 : 0], env, "band");
    const start = intOf(args[isMerge ? 2 : 1], "band start");
    const end = intOf(args[isMerge ? 3 : 2], "band end");
    const limit = BigInt(count);
    if (start < 0n || end > limit || start > end) {
      fail(
        "E_EXPR_DOMAIN",
        `band() needs 0 <= start <= end <= ${count} nibbles`,
        "indices are MSB-first nibble positions; use N / 4 for the whole word",
      );
    }
    if (start === end) return rational(base, 1n);
    const hiBits = (limit - start) * 4n;
    const loBits = (limit - end) * 4n;
    const spanMask = ((1n << (hiBits - loBits)) - 1n) << loBits;
    const fullMask = (1n << BigInt(env.width)) - 1n;
    const out = (base & (fullMask ^ spanMask)) | (over & spanMask);
    return rational(out, 1n);
  }
  if (name === "nib" || name === "tap" || name === "tapb") {
    if (args.length !== 2) fail("E_EXPR_SYNTAX", `${name}() takes two arguments: ${name}(word, index)`);
    const count = nibbleCountOf(env, name);
    const word = wordOf(args[0], env, name);
    const idx = intOf(args[1], `${name} index`);
    const v = cyclicNibble(word, idx, count);
    if (name === "nib") return rational(BigInt(v), 1n);
    if (name === "tap") return rational(BigInt(v), 15n);
    return rational(BigInt(v - 8), 8n);
  }
  if (name === "seed") {
    if (args.length > 1) fail("E_EXPR_SYNTAX", "seed() takes zero or one argument: seed() or seed(cycles)");
    nibbleCountOf(env, "seed");
    const cyclesBig = args.length === 1 ? intOf(args[0], "seed cycles") : 1n;
    if (absBig(cyclesBig) > BigInt(EXPRESSION_LIMITS.shift)) {
      fail("E_EXPR_TOO_LARGE", `seed cycles exceeds ${EXPRESSION_LIMITS.shift}`);
    }
    return rational(seedCarrierWord(env.width, Number(cyclesBig)), 1n);
  }
  if (name === "just") {
    if (args.length !== 2 && args.length !== 3) {
      fail("E_EXPR_SYNTAX", "just() takes two or three arguments: just(word, ratio) or just(word, num, den)");
    }
    const count = nibbleCountOf(env, "just");
    const nibs = wordToNibbles(wordOf(args[0], env, "just"), count);
    const ratio = args.length === 2 ? args[1] : ratDiv(args[1], args[2]);
    if (ratio.n < 0n) fail("E_EXPR_DOMAIN", "just() ratio must be non-negative");
    const out = new Array<number>(count);
    for (let j = 0; j < count; j += 1) {
      out[j] = clampNibbleBig(roundOf({ n: BigInt(nibs[j]) * ratio.n, d: ratio.d }));
    }
    return rational(nibblesToWord(out), 1n);
  }
  fail("E_EXPR_UNKNOWN_NAME", `unknown function: ${name}`);
}

function evalNode(node: ExprNode, env: ExpressionEnv): Rational {
  switch (node.kind) {
    case "number":
      return node.value;
    case "name":
      return lookupName(node.name, env);
    case "unary": {
      const operand = evalNode(node.operand, env);
      if (node.op === "+") return operand;
      if (node.op === "-") return ratNeg(operand);
      return rational(wordOf(operand, env, "~") ^ ((1n << BigInt(env.width)) - 1n), 1n);
    }
    case "binary": {
      const left = evalNode(node.left, env);
      const right = evalNode(node.right, env);
      switch (node.op) {
        case "+": return ratAdd(left, right);
        case "-": return ratSub(left, right);
        case "*": return ratMul(left, right);
        case "/": return ratDiv(left, right);
        case "%": {
          const divisor = intOf(right, "%");
          if (divisor === 0n) fail("E_EXPR_DIV_ZERO", "modulo by zero");
          return rational(intOf(left, "%") % divisor, 1n);
        }
        case "&":
          return rational(wordOf(left, env, "&") & wordOf(right, env, "&"), 1n);
        case "|":
          return rational(wordOf(left, env, "|") | wordOf(right, env, "|"), 1n);
        case "^":
          return rational(wordOf(left, env, "^") ^ wordOf(right, env, "^"), 1n);
        case "<<": {
          const count = shiftCount(right);
          const mask = (1n << BigInt(env.width)) - 1n;
          return rational((wordOf(left, env, "<<") << count) & mask, 1n);
        }
        case ">>":
          return rational(wordOf(left, env, ">>") >> shiftCount(right), 1n);
        default:
          fail("E_EXPR_SYNTAX", `unknown operator: ${node.op}`);
      }
      break;
    }
    case "call": {
      const args = node.args.map((arg) => evalNode(arg, env));
      return callFunction(node.name, args, env);
    }
    default:
      fail("E_EXPR_SYNTAX", "invalid expression node");
  }
}

function normalizeEnv(env: ExpressionEnv): ExpressionEnv {
  if (!Number.isInteger(env.width) || env.width < 1 || env.width > EXPRESSION_LIMITS.width) {
    fail("E_EXPR_RANGE", `width must be an integer in [1, ${EXPRESSION_LIMITS.width}]`);
  }
  return env;
}

/** Parse once; throws ExpressionError on invalid text. */
export function compileExpression(source: string): CompiledExpression {
  if (typeof source !== "string") fail("E_EXPR_SYNTAX", "expression must be a string");
  if (source.trim() === "") fail("E_EXPR_SYNTAX", "expression is empty");
  if (source.length > EXPRESSION_LIMITS.source) {
    fail("E_EXPR_TOO_LARGE", `expression exceeds ${EXPRESSION_LIMITS.source} characters`);
  }
  const tokens = tokenize(source);
  const ast = new Parser(tokens).parse();
  return { source, ast };
}

/** Evaluate a compiled expression to an unsigned N-bit word. */
export function evaluateCompiled(compiled: CompiledExpression, env: ExpressionEnv): bigint {
  normalizeEnv(env);
  const value = evalNode(compiled.ast, env);
  if (value.d !== 1n) {
    fail(
      "E_EXPR_TYPE",
      "expression must return an integer",
      "wrap the result in round(), floor() or ceil()",
    );
  }
  const modulus = 1n << BigInt(env.width);
  return ((value.n % modulus) + modulus) % modulus;
}

/** Compile and evaluate in one call (the convenience path used by tests/tools). */
export function evaluateExpression(source: string, env: ExpressionEnv): bigint {
  return evaluateCompiled(compileExpression(source), env);
}

function collectNodeNames(node: ExprNode, out: Set<string>): void {
  switch (node.kind) {
    case "number":
      return;
    case "name":
      if (
        node.name !== "N" &&
        node.name !== "t" &&
        !node.name.startsWith("log.") &&
        !node.name.startsWith("chime.")
      ) {
        out.add(node.name);
      }
      return;
    case "unary":
      collectNodeNames(node.operand, out);
      return;
    case "binary":
      collectNodeNames(node.left, out);
      collectNodeNames(node.right, out);
      return;
    case "call":
      for (const arg of node.args) collectNodeNames(arg, out);
      return;
  }
}

/**
 * Extract sorted unique current-frame names referenced by an expression.
 * Ignores `N`, `t`, `log.*`, and `chime.*`; returns `[]` for invalid syntax so
 * callers (such as topological ordering) never throw.
 */
export function expressionDependencies(source: string): string[] {
  if (typeof source !== "string" || source.trim() === "") return [];
  try {
    const compiled = compileExpression(source);
    const names = new Set<string>();
    collectNodeNames(compiled.ast, names);
    return [...names].sort();
  } catch {
    return [];
  }
}
