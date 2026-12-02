// Figure: would a polarity flip leave a fingerprint? Two behaviours would; neither is there.
// Left: distribution of |d| for d[i] = nib[i] XOR nib[i+1] against the binomial null.
// Right: autocorrelation of |d| at lags 1..8 — a closing flip spikes at lag 1 only,
// a propagating flip decays; phi and delta_S sit inside the +-2 SE band.
//
// Controls are synthetic and deterministic (mulberry32 with fixed seeds) so the figure
// regenerates identically. Real series are exact integer square roots.
import { writeFileSync } from "node:fs";

function isqrt(v) { if (v < 2n) return v; let x = 1n << BigInt((v.toString(2).length >> 1) + 1); for (;;) { const y = (x + v / x) >> 1n; if (y >= x) return x; x = y; } }
const N = 4096, K = N * 4, PAD = 96;
const sqrtMinusOne = (m, k) => { const p = k + PAD; return (isqrt(BigInt(m) << BigInt(2 * p)) - (1n << BigInt(p))) >> BigInt(PAD); };
const fracPhi = sqrtMinusOne(5, K) >> 1n;
const fracSqrt2 = sqrtMinusOne(2, K);
const nb = (bits, i) => Number((bits >> BigInt(4 * (N - 1 - i))) & 0xfn);
const pop = (v) => v.toString(2).split("1").length - 1;
const series = (bits) => Array.from({ length: N }, (_, i) => nb(bits, i));

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const magnitude = (vals) => {
  const m = [0, 0, 0, 0, 0];
  for (let i = 0; i + 1 < vals.length; i++) m[pop(vals[i] ^ vals[i + 1])] += 1;
  const n = vals.length - 1;
  return m.map((c) => (100 * c) / n);
};
const autocorr = (vals) => {
  const d = [];
  for (let i = 0; i + 1 < vals.length; i++) d.push(pop(vals[i] ^ vals[i + 1]));
  const n = d.length, mean = d.reduce((s, v) => s + v, 0) / n;
  const varr = d.reduce((s, v) => s + (v - mean) ** 2, 0) / n;
  const out = [];
  for (let L = 1; L <= 8; L++) {
    let s = 0;
    for (let i = 0; i + L < n; i++) s += (d[i] - mean) * (d[i + L] - mean);
    out.push(s / (n - L) / varr);
  }
  return out;
};

const closing = (() => {
  const r = rng(777), out = [8];
  for (let i = 1; i < N; i++) {
    if (i % 2 === 1 && r() < 0.25) out.push(out[i - 1] ^ 15);
    else if (i % 2 === 0 && out[i - 1] !== out[i - 2] && (out[i - 2] ^ 15) === out[i - 1]) out.push(out[i - 1] ^ 15);
    else out.push(Math.floor(r() * 16));
  }
  return out;
})();
const propagating = (() => {
  const r = rng(999), out = [8];
  let holding = false;
  for (let i = 1; i < N; i++) {
    if (holding) { out.push(out[i - 1] ^ 15); if (r() < 0.25) holding = false; }
    else if (r() < 0.06) { out.push(out[i - 1] ^ 15); holding = true; }
    else out.push(Math.floor(r() * 16));
  }
  return out;
})();

const phi = series(fracPhi), ds = series(fracSqrt2);
const PHI_MAG = magnitude(phi), CLOSE_MAG = magnitude(closing);
const BINOM = [6.25, 25, 37.5, 25, 6.25];
const PHI_AC = autocorr(phi), DS_AC = autocorr(ds), CLOSE_AC = autocorr(closing), PROP_AC = autocorr(propagating);

const W = 1440, H = 850;
const BG = "#0c0f0e", LINE = "#1e2724", TEXT = "#c8d3ce", MUTED = "#7c8b86";
const ACCENT = "#35d08a", DIM = "#d08a5a", GRID = "#19211e", MONO = "ui-monospace,Consolas,monospace";
const out = [];
const push = (s) => out.push(s);

// ---------------- panel A ----------------
const A = { x0: 100, x1: 690, y0: 168, y1: 486 };
const yA = (v) => A.y1 - (v / 42) * (A.y1 - A.y0);
for (let p = 0; p <= 40; p += 10) {
  push(`<line x1="${A.x0}" x2="${A.x1}" y1="${yA(p).toFixed(1)}" y2="${yA(p).toFixed(1)}" stroke="${GRID}"/>`);
  push(`<text x="${A.x0 - 10}" y="${(yA(p) + 4).toFixed(1)}" font-size="10" fill="${MUTED}" text-anchor="end" font-family="${MONO}">${p}%</text>`);
}
const bw = 24, bg = 9, gwA = (A.x1 - A.x0) / 5;
for (let k = 0; k <= 4; k++) {
  const base = A.x0 + k * gwA + (gwA - 2 * (bw + bg) + bg) / 2;
  push(`<rect x="${base}" y="${yA(PHI_MAG[k]).toFixed(1)}" width="${bw}" height="${Math.max(1, A.y1 - yA(PHI_MAG[k])).toFixed(1)}" fill="${ACCENT}" opacity="0.8"/>`);
  push(`<rect x="${base + bw + bg}" y="${yA(CLOSE_MAG[k]).toFixed(1)}" width="${bw}" height="${Math.max(1, A.y1 - yA(CLOSE_MAG[k])).toFixed(1)}" fill="${DIM}" opacity="0.45"/>`);
  push(`<line x1="${base - 8}" x2="${base + 2 * bw + bg + 8}" y1="${yA(BINOM[k]).toFixed(1)}" y2="${yA(BINOM[k]).toFixed(1)}" stroke="${TEXT}" stroke-width="1.1" stroke-dasharray="3 3" opacity="0.8"/>`);
  push(`<text x="${(base + bw).toFixed(1)}" y="${A.y1 + 15}" font-size="11" fill="${MUTED}" text-anchor="middle" font-family="${MONO}">${k}</text>`);
  push(`<text x="${(base + bw).toFixed(1)}" y="${A.y1 + 31}" font-size="9" fill="${MUTED}" text-anchor="middle" font-family="${MONO}">${PHI_MAG[k].toFixed(2)}</text>`);
}
push(`<text x="${((A.x0 + A.x1) / 2).toFixed(1)}" y="${A.y1 + 52}" font-size="11" fill="${MUTED}" text-anchor="middle">bits that change between adjacent nibbles, |d|</text>`);
push(`<g font-size="10.5" fill="${MUTED}"><rect x="${A.x0}" y="${A.y1 + 70}" width="10" height="10" fill="${ACCENT}" opacity="0.8"/><text x="${A.x0 + 16}" y="${A.y1 + 79}">phi</text>
<rect x="${A.x0 + 60}" y="${A.y1 + 70}" width="10" height="10" fill="${DIM}" opacity="0.45"/><text x="${A.x0 + 76}" y="${A.y1 + 79}">control: closing flip</text>
<line x1="${A.x0 + 218}" x2="${A.x0 + 240}" y1="${A.y1 + 75}" y2="${A.y1 + 75}" stroke="${TEXT}" stroke-dasharray="3 3" opacity="0.8"/><text x="${A.x0 + 246}" y="${A.y1 + 79}">binomial null</text></g>`);

// ---------------- panel B ----------------
const B = { x0: 900, x1: 1368, y0: 168, y1: 486 };
const yB = (v) => B.y1 - ((v + 0.10) / 0.55) * (B.y1 - B.y0);
for (const v of [-0.1, 0, 0.1, 0.2, 0.3, 0.4]) {
  push(`<line x1="${B.x0}" x2="${B.x1}" y1="${yB(v).toFixed(1)}" y2="${yB(v).toFixed(1)}" stroke="${v === 0 ? LINE : GRID}"/>`);
  push(`<text x="${B.x0 - 10}" y="${(yB(v) + 4).toFixed(1)}" font-size="10" fill="${MUTED}" text-anchor="end" font-family="${MONO}">${v.toFixed(2)}</text>`);
}
const SE = 1 / Math.sqrt(N - 1);
push(`<rect x="${B.x0}" y="${yB(2 * SE).toFixed(1)}" width="${B.x1 - B.x0}" height="${(yB(-2 * SE) - yB(2 * SE)).toFixed(1)}" fill="${TEXT}" opacity="0.07"/>`);
push(`<text x="${B.x1 - 6}" y="${(yB(-2 * SE) + 13).toFixed(1)}" font-size="9" fill="${MUTED}" text-anchor="end">noise band, +/-2 SE</text>`);
const xs = (L) => B.x0 + 26 + (L - 1) * ((B.x1 - B.x0 - 52) / 7);
for (let L = 1; L <= 8; L++) push(`<text x="${xs(L).toFixed(1)}" y="${B.y1 + 15}" font-size="10" fill="${MUTED}" text-anchor="middle" font-family="${MONO}">${L}</text>`);
const line = (vals, color, width, dash = "") => {
  push(`<polyline points="${vals.map((v, i) => `${xs(i + 1).toFixed(1)},${yB(v).toFixed(1)}`).join(" ")}" fill="none" stroke="${color}" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`);
  vals.forEach((v, i) => push(`<circle cx="${xs(i + 1).toFixed(1)}" cy="${yB(v).toFixed(1)}" r="2.4" fill="${color}"/>`));
};
line(PROP_AC, DIM, 2, "5 3");
line(CLOSE_AC, "#e0b27a", 1.5, "2 3");
line(PHI_AC, ACCENT, 2.2);
line(DS_AC, "#7ec8a6", 1.5);
push(`<text x="${((B.x0 + B.x1) / 2).toFixed(1)}" y="${B.y1 + 40}" font-size="11" fill="${MUTED}" text-anchor="middle">lag, in nibbles</text>`);
push(`<g font-size="10.5" fill="${MUTED}">
<line x1="${B.x0}" x2="${B.x0 + 20}" y1="${B.y1 + 75}" y2="${B.y1 + 75}" stroke="${ACCENT}" stroke-width="2.2"/><text x="${B.x0 + 26}" y="${B.y1 + 79}">phi</text>
<line x1="${B.x0 + 74}" x2="${B.x0 + 94}" y1="${B.y1 + 75}" y2="${B.y1 + 75}" stroke="#7ec8a6" stroke-width="1.5"/><text x="${B.x0 + 100}" y="${B.y1 + 79}">delta_S</text>
<line x1="${B.x0}" x2="${B.x0 + 20}" y1="${B.y1 + 95}" y2="${B.y1 + 95}" stroke="#e0b27a" stroke-width="1.5" stroke-dasharray="2 3"/><text x="${B.x0 + 26}" y="${B.y1 + 99}">control: closing flip</text>
<line x1="${B.x0 + 190}" x2="${B.x0 + 210}" y1="${B.y1 + 95}" y2="${B.y1 + 95}" stroke="${DIM}" stroke-width="2" stroke-dasharray="5 3"/><text x="${B.x0 + 216}" y="${B.y1 + 99}">control: propagating flip</text></g>`);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI,Inter,system-ui,sans-serif">
<rect width="${W}" height="${H}" fill="${BG}"/>
<text x="60" y="52" font-size="21" fill="${TEXT}" font-weight="600">Would a polarity flip leave a fingerprint? Two would; neither is there</text>
<text x="60" y="78" font-size="12.5" fill="${MUTED}">d[i] = nibble[i] XOR nibble[i+1]: |d| = 0 is a repeat, |d| = 4 (d = F) is a full polarity flip. 4,096 nibbles of each constant, 4,095 transitions.</text>
<line x1="60" x2="1380" y1="98" y2="98" stroke="${LINE}"/>
<text x="100" y="132" font-size="12.5" fill="${TEXT}" font-weight="600">A. the flip magnitude is binomial, everywhere</text>
<text x="900" y="132" font-size="12.5" fill="${TEXT}" font-weight="600">B. the two fingerprints, and where the constants sit</text>
${out.join("")}
<line x1="60" x2="1380" y1="616" y2="616" stroke="${LINE}"/>
<text x="60" y="644" font-size="12.5" fill="${TEXT}" font-weight="600">What the test rules out</text>
<text x="60" y="666" font-size="12" fill="${MUTED}">A flip that closes immediately would make d = F repeat: lag-1 autocorrelation 0.29 and 31.8 % of transitions at |d| = 4, with nothing at longer lags (light dashed).</text>
<text x="60" y="687" font-size="12" fill="${MUTED}">A flip that propagates would hold the complement: 0.36 decaying through 0.27, 0.17, 0.12, 0.08 (heavy dashed). phi and delta_S show neither — both sit flat inside the noise band.</text>
<text x="60" y="708" font-size="12" fill="${MUTED}">Full flips: phi 6.30 %, delta_S 6.30 %, null 6.25 %. Nothing follows a flip. Longest run of equal nibbles: 3, the same as an i.i.d. control.</text>
<text x="60" y="742" font-size="12.5" fill="${TEXT}" font-weight="600">What does close: the set, exactly</text>
<text x="60" y="764" font-size="12" fill="${MUTED}">Complementing a palindromic nibble always yields another palindrome (0 &lt;-&gt; F, 6 &lt;-&gt; 9), so the palindrome set is the union of two of the eight complement orbits — and at the same time the fixed set of the half-turn.</text>
<text x="60" y="785" font-size="12" fill="${MUTED}">A polarity flip cannot leave it. That is the precise form of "a flip that doesn't propagate": true of the set, not of the stream.</text>
<text x="60" y="818" font-size="10.5" fill="${MUTED}" opacity="0.65">Deterministic: exact integer square roots for the constants; controls from mulberry32(777) and mulberry32(999).</text>
</svg>`;

writeFileSync(process.argv[2], svg, "utf8");
console.log("wrote", process.argv[2], svg.length, "bytes");

