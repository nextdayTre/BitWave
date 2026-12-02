// Emit a deterministic SVG figure for the research audit: the "pure odd harmonics" tell.
// No external deps; rasterise with headless Chrome.
import { writeFileSync } from "node:fs";

const V = (w, n) => Array.from({ length: n }, (_, i) => Number((w >> BigInt((n - 1 - i) * 4)) & 0xfn));
function dft(x) {
  const N = x.length, out = [];
  for (let k = 0; k < N; k++) {
    let re = 0, im = 0;
    for (let n = 0; n < N; n++) { const th = (-2 * Math.PI * k * n) / N; re += x[n] * Math.cos(th); im += x[n] * Math.sin(th); }
    out.push(Math.hypot(re, im));
  }
  return out;
}
const evMax = (w) => Math.max(...dft(V(w, 8)).filter((_, k) => k > 0 && k % 2 === 0));

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GROUPS = [
  { label: "9E3779B9", sub: "phi, the real word", w: 0x9e3779b9n, real: true },
  { label: "9E3761C8", sub: "the report's phi register", w: 0x9e3761c8n, real: false },
  { label: "6A09E667", sub: "deltaS, the real word", w: 0x6a09e667n, real: true },
  { label: "6A0995F6", sub: "the report's deltaS register", w: 0x6a0995f6n, real: false },
];

const W = 1440, H = 830;
const BG = "#0c0f0e", LINE = "#1e2724", TEXT = "#c8d3ce", MUTED = "#7c8b86";
const REAL = "#d08a5a", BUILT = "#35d08a", GRID = "#19211e", MONO = "ui-monospace,Consolas,monospace";

const out = [];
const push = (s) => out.push(s);

// ---------------- panel A ----------------
const A = { x0: 82, x1: 800, y0: 152, y1: 520 };
const maxY = 24;
const yOf = (v) => A.y1 - (v / maxY) * (A.y1 - A.y0);
const groupW = (A.x1 - A.x0) / GROUPS.length;
const bw = 14, bgap = 6;
const span = 7 * (bw + bgap) - bgap;
const kLabels = [];
GROUPS.forEach((g, gi) => {
  const m = dft(V(g.w, 8));
  const gx = A.x0 + gi * groupW + (groupW - span) / 2;
  for (let k = 1; k <= 7; k++) {
    const x = gx + (k - 1) * (bw + bgap);
    const y = yOf(m[k]);
    const even = k % 2 === 0;
    push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw}" height="${Math.max(0.8, A.y1 - y).toFixed(1)}" fill="${g.real ? REAL : BUILT}" opacity="${even ? 1 : 0.32}"/>`);
    if (even) {
      push(`<text x="${(x + bw / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" font-size="9.5" fill="${g.real ? REAL : BUILT}" text-anchor="middle" font-family="${MONO}">${m[k].toFixed(2)}</text>`);
      kLabels.push(`<text x="${(x + bw / 2).toFixed(1)}" y="${A.y1 + 13}" font-size="9" fill="${MUTED}" text-anchor="middle" font-family="${MONO}">${k}</text>`);
    }
  }
  const cx = (A.x0 + gi * groupW + groupW / 2).toFixed(1);
  push(`<text x="${cx}" y="${A.y1 + 40}" font-size="13" fill="${TEXT}" text-anchor="middle" font-family="${MONO}">${g.label}</text>`);
  push(`<text x="${cx}" y="${A.y1 + 58}" font-size="11" fill="${MUTED}" text-anchor="middle">${g.sub}</text>`);
  push(`<text x="${cx}" y="${A.y1 + 80}" font-size="12.5" fill="${g.real ? REAL : BUILT}" text-anchor="middle" font-weight="600">EvMax ${evMax(g.w).toFixed(2)}</text>`);
});
for (let v = 0; v <= maxY; v += 6) {
  push(`<line x1="${A.x0}" x2="${A.x1}" y1="${yOf(v).toFixed(1)}" y2="${yOf(v).toFixed(1)}" stroke="${GRID}"/>`);
  push(`<text x="${A.x0 - 10}" y="${(yOf(v) + 4).toFixed(1)}" font-size="10" fill="${MUTED}" text-anchor="end" font-family="${MONO}">${v}</text>`);
}

// ---------------- panel B ----------------
const N = 20000;
const rand = rng(20261201);
const distRandom = new Array(31).fill(0);
let builtAtZero = 0, builtElsewhere = 0;
for (let i = 0; i < N; i++) {
  const w = BigInt(Math.floor(rand() * 0x100000000));
  distRandom[Math.min(30, Math.round(evMax(w)))]++;
  const s = Math.floor(rand() * 0x10000);
  const nibs = [];
  for (let j = 0; j < 4; j++) nibs.push((s >> (12 - 4 * j)) & 0xf);
  const w2 = nibs.concat(nibs.map((v) => 15 - v)).reduce((acc, v) => (acc << 4n) | BigInt(v), 0n);
  if (evMax(w2) < 1e-9) builtAtZero++; else builtElsewhere++;
}
const B = { x0: 1005, x1: 1360, y0: 152, y1: 520 };
const bwx = (B.x1 - B.x0) / 31;
const yB = (pct) => B.y1 - (pct / 100) * (B.y1 - B.y0);
for (let v = 0; v <= 30; v++) {
  const pct = (100 * distRandom[v]) / N;
  if (pct <= 0) continue;
  push(`<rect x="${(B.x0 + v * bwx + 0.8).toFixed(1)}" y="${yB(pct).toFixed(1)}" width="${(bwx - 1.6).toFixed(1)}" height="${Math.max(0.8, B.y1 - yB(pct)).toFixed(1)}" fill="${MUTED}" opacity="0.55"/>`);
}
push(`<rect x="${(B.x0 + 0.8).toFixed(1)}" y="${yB(100).toFixed(1)}" width="${(bwx - 1.6).toFixed(1)}" height="${(B.y1 - yB(100)).toFixed(1)}" fill="${BUILT}"/>`);
for (let p = 0; p <= 100; p += 25) {
  push(`<line x1="${B.x0}" x2="${B.x1}" y1="${yB(p).toFixed(1)}" y2="${yB(p).toFixed(1)}" stroke="${GRID}"/>`);
  push(`<text x="${B.x0 - 10}" y="${(yB(p) + 4).toFixed(1)}" font-size="10" fill="${MUTED}" text-anchor="end" font-family="${MONO}">${p}%</text>`);
}
for (let v = 0; v <= 30; v += 10) {
  push(`<text x="${(B.x0 + v * bwx + bwx / 2).toFixed(1)}" y="${B.y1 + 15}" font-size="10" fill="${MUTED}" text-anchor="middle" font-family="${MONO}">${v}</text>`);
}
push(`<text x="${((B.x0 + B.x1) / 2).toFixed(1)}" y="${B.y1 + 34}" font-size="10.5" fill="${MUTED}" text-anchor="middle">EvMax of 20 000 words</text>`);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI,Inter,system-ui,sans-serif">
<rect width="${W}" height="${H}" fill="${BG}"/>
<text x="60" y="54" font-size="22" fill="${TEXT}" font-weight="600">The "pure odd harmonics" signature belongs to the construction, not to phi or deltaS</text>
<text x="60" y="80" font-size="13" fill="${MUTED}">Unnormalised 8-point DFT of the eight nibbles. Bins k = 2, 4, 6 (solid bars) vanish identically iff the word is a half-wave complement: x[n+4] = 15 - x[n].</text>
<line x1="60" x2="1380" y1="100" y2="100" stroke="${LINE}"/>
<text x="60" y="132" font-size="12.5" fill="${TEXT}" font-weight="600">A. |X[k]| for k = 1..7: the real constant words beside the registers the report attributes to them</text>
<push/>
<text x="1005" y="132" font-size="12.5" fill="${TEXT}" font-weight="600">B. The same test over 20 000 words of each kind</text>
${out.join("")}
${kLabels.join("")}
<g font-size="11.5" fill="${MUTED}"><rect x="60" y="640" width="10" height="10" fill="${REAL}"/><text x="78" y="649">the constant's own word: even bins present</text>
<rect x="400" y="640" width="10" height="10" fill="${BUILT}"/><text x="418" y="649">the report's register: even bins exactly 0.00</text>
<rect x="1005" y="576" width="10" height="10" fill="${MUTED}" opacity="0.55"/><text x="1023" y="585">random 8-nibble words</text>
<rect x="1005" y="598" width="10" height="10" fill="${BUILT}"/><text x="1023" y="607">[s, ~s] complements: ${builtAtZero.toLocaleString("en-US")} of ${N.toLocaleString("en-US")} at exactly 0.00</text></g>
<line x1="60" x2="1380" y1="678" y2="678" stroke="${LINE}"/>
<text x="60" y="704" font-size="12.5" fill="${TEXT}" font-weight="600">Why the report's registers look special</text>
<text x="60" y="728" font-size="12.5" fill="${MUTED}">9E3761C8 = 9E37 || ~9E37  ·  6A0995F6 = 6A09 || ~6A09  ·  001CFFE3 = 001C || ~001C  ·  0028FFD7 = 0028 || ~0028  ·  84217BDE = 8421 || ~8421</text>
<text x="60" y="750" font-size="12.5" fill="${MUTED}">All five are one construction: the first 16 bits of the constant, then their bitwise complement. In the instrument that is <tspan fill="${BUILT}" font-family="${MONO}">band(A, ~A, 4, 8)</tspan> with <tspan font-family="${MONO}">A = s || s</tspan>, and <tspan font-family="${MONO}">Z1 = 0000FFFF</tspan> for every seed.</text>
<text x="60" y="772" font-size="12.5" fill="${MUTED}">So the metallic ratio supplies 16 bits and a parity pattern, not a spectral law.</text>
<text x="60" y="800" font-size="10.5" fill="${MUTED}" opacity="0.65">Deterministic figure: 20 000-word samples from mulberry32(20261201); spectra from the same 8-point DFT the audit reports.</text>
</svg>`.replace("<push/>", "");

writeFileSync(process.argv[2], svg, "utf8");
console.log("wrote", process.argv[2], svg.length, "bytes | builtAtZero", builtAtZero, "miss", builtElsewhere);
