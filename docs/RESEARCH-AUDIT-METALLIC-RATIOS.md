# Research audit — "Binary Symmetry, Metallic Ratios, and Architectural Acoustics"

**Status:** audit note. No instrument change: nothing here alters the maths, the state schema,
the toolset or the UI.
**Input:** a Gemini Deep Research share page (captured 2026-12-01). Four of its sections make
claims about this instrument: the 4,096-nibble binary audit, the "acoustic paradox", the
Akhmim/hekat quantizer, and a "Theorem 4" plus four experimental BitWave patches.
**Postable revision of the note itself:** [`docs/research/metallic-ratios-note.md`](research/metallic-ratios-note.md)
(this file is the evidence; that one is the article, with the figures inline).
**Output:** [`tools/verify-research-claims.mjs`](../tools/verify-research-claims.mjs) (61
reproducible checks), [`tools/acoustic-probe.py`](../tools/acoustic-probe.py) (the room-mode
claim), four fixtures in [`examples/`](../examples/), the images in [`docs/research/`](research/).

```powershell
node tools/verify-research-claims.mjs            # 61/61, exit 1 on any mismatch
node tools/verify-research-claims.mjs --tables   # plus the per-frame spectra
python tools/acoustic-probe.py --out .tmp-acoustic
node tools/research-figure.mjs docs/research/halfwave-figure.svg
```

---

## 1. The short version

The note is unusually careful about *what* is true and unusually careless about *why*.

**Its arithmetic is real.** Every number it prints that is arithmetic alone reproduces exactly:

| area | what it prints | what it is |
|---|---|---|
| metrology (§1) | `19π/72 = 0.829031 m`, `235/19` within 4.36 ppm of `10π/2.54`, `6φ²/5` within 15.32 ppm of π, three slope models at 51.8428°/51.8273°/51.8540° | all exact |
| statistics (§3) | φ: 24.49 % palindromic nibbles, 6.30 % complement pairs, 50.10 % bit density; δS: 24.80 / 6.30 / 50.23 | exact to the printed digit |
| DSP (§5, §6) | every word identity, spectrum, ROL4 walk, zero-fill fixed point and convergence wall it prints | exact |
| hekat (§5) | 6-bit SQNR 37.88 dB, `63/64 + 1/64 = 1`, `1/64 hekat = 5 ro` | exact |

I have not checked its citations, its archaeology or its statistics of ancient building practice; I checked
what a computer can check. On that the note is clean, which matters: it means the errors below
are errors of *framing*, not of arithmetic, and you can use its numbers with confidence as long
as you re-read what they are attached to.

**Its attributions are wrong in one systematic way.** The registers it calls "the golden ratio"
and "the silver ratio" are not the constants' words. They are `[s, ~s]` — the first 16 bits of the
constant, followed by their bitwise complement — and every spectral signature it derives follows
from that transform for *any* 16-bit seed. The constants' own 8-nibble words are not pure-odd at
all. See §3.

**Its one dynamical theorem is right, and its own explanation is nearly right.** The Parity
Bifurcation of `Z = A ⊕ ROL4(Z)` is a real finite-field result; the period dichotomy it observes
is exactly "every nibble of `A` has even Hamming weight ⇒ period 4, else period 8". Its three
named regimes are the three parity patterns that two 16-bit prefixes happen to have. See §4.

**Its acoustic section is directionally right and numerically mislabelled.** The dyadic box really
is the degenerate one, by a factor of ~10 per mode, exact to machine precision — but "68 exact
mode-pair degeneracies" is 68 *excess modes* (160 modes collapsing to 92 frequencies, i.e. 98
pairs), two of the three "booming pile-ups" are single isolated modes, and the golden/silver box
has **zero** exact collisions, not one. See §7.

**And there is a mismatch of medium.** The note asks you to "verify on your FFT display" and to
"route `Z = A ^ log.(k-1)`". BitWave has no spectrum readout, and `Z` cannot carry an expression
(it is derived, not writable). Both are reproducible — offline and via an `A`/`B` expression
source — but not the way the note describes. See §6.

---

## 2. Method

For every BitWave-specific claim I rebuilt the object with the shipped implementation, never a
second copy of it:

- word identities (`⊕`, `&`, `|`) go through `computeZ` / `fromHex` / `toHex` in
  [`src/core`](../src/core);
- per-nibble transforms (`ROL4`, duplation, mediation, the half-wave merge) go through the real
  expression evaluator, because none of them is a core operator and the note's own notation for
  them does not compile — see §6;
- only the 8-point DFT and the binomial statistics are local code, because the instrument has no
  spectral readout and no statistics: there is nothing to delegate them to.

The DFT convention had to be recovered from the note's own tables, and it is the plain one
`X[k] = Σ x[n] e^{-2πikn/8}` with no normalisation and no window, on the eight nibbles as samples.
DC is then the nibble mean, which is how "DC 7.50" and "DC 9.00" appear. Every magnitude in the
note matches this convention, which is itself evidence the note computed rather than guessed.

---

## 3. The correction that changes the story: half-wave complement

All five registers the note fingerprints are the same construction:

```
9E3761C8 "φ register"    = 9E37 ‖ ~9E37
6A0995F6 "δS register"   = 6A09 ‖ ~6A09
001CFFE3 "RC28 hex"      = 001C ‖ ~001C
0028FFD7 "RC28 BCD"      = 0028 ‖ ~0028
84217BDE "Horus dyadic"  = 8421 ‖ ~8421
```

`9E37` and `6A09` are indeed the leading 16 bits of φ and δS (verified by the harness to 4,096 nibbles), so
the note is starting from the right digits — then it appends their complement, and the complement
does all the work:

> **If `x[n+4] = 15 − x[n]` for the eight nibbles, then `X[2] = X[4] = X[6] = 0` identically.**
> `X[4] = (x₀+x₂+x₄+x₆) − (x₁+x₃+x₅+x₇)`, and substituting `x₄ = 15−x₀` … `x₇ = 15−x₃` gives
> `X[4] = 30 − 30 = 0`; the `X[2]` real and imaginary parts collapse the same way.

So "pure odd harmonics, EvMax = 0.00" is not a property of φ or of δS. It is a property of the
construction, and it holds for a seed of `DEAD` as readily as for `9E37`.

The note's own variable names already say this much — `phi_HEX_not8`, `deltaS_HEX_not8`. Whatever
`not8` is meant to abbreviate, the label carries a NOT, and the construction is exactly a NOT of the
second half. The label is honest about the transform; the prose in §6 that reads the spectrum back as
a signature of the constant is not.

![Half-wave figure](research/halfwave-figure.png)

In the instrument that construction is one expression. With `A = s ‖ s` (the seed repeated in both
halves), `B = band(A, ~A, 4, 8)` is exactly `[s, ~s]`, and `Z1 = 0000FFFF` for every seed — a
constant, which is the cleanest possible statement that the transform, not the seed, is doing the
work:

![Half-wave law in the instrument](research/halfwave.png)

> fixture [`examples/metallic-halfwave.bitwave.json`](../examples/metallic-halfwave.bitwave.json) ·
> 195-character link · `A = 9E379E37`, `B = 9E3761C8`, `Z1 = 0000FFFF`, popcount 16

The numbers the note prints are all still true — `12.91 / 18.80`, `9.48 / 21.12`, `36.32 / 8.98`,
`33.60 / 3.85`, `25.68 / 4.52` — and the harness checks them. What is not true is the sentence they
are attached to. The note's own §3 reaches the opposite conclusion about the constants (they are
"empirically indistinguishable from uniform pseudorandom noise") and it is that section which is
right; §6 then quietly replaces the words with constructed ones and attributes the construction
to the constants.

---

## 4. What is genuinely about φ and δS

Not nothing — just less, and differently.

**The prefixes are right.** `frac(φ) = 0.9E3779B97F4A7C15…` and `frac(δS) = 0.6A09E667F3BCC908…`
reproduce from an exact integer square root to 4,096 nibbles, and `0x9E3779B9 = ⌊2³²/φ⌋` and
`0x6A09E667 = ⌊2³²·frac(√2)⌋` are the constants they are cited as. That is a real, checkable
bridge between the note and the tool.

**The continued-fraction claim is the honest version of "φ resists rational locking".** The two
convergence walls reproduce exactly as printed (Fibonacci: 3 → 5 → 8 → 11 → 14 → 16 locked nibbles;
Pell: 3 → 6 → 9 → 13 → 16). The derived *rates* are the note's own arithmetic and only one of them
lands: sixteen nibbles over 46 terms is 0.35 per term, but over 27 terms it is 0.59 where the note
prints 0.64 — the ordering it draws from them (Fibonacci locks a 64-bit register more slowly than
Pell) is nevertheless right. That claim is about continued fractions — where Hurwitz's bound really
does live — and it does not need the spectral story at all.

![Ramanujan prefix wall](research/ramanujan-wall.png)

> fixture [`examples/metallic-ramanujan-wall.bitwave.json`](../examples/metallic-ramanujan-wall.bitwave.json) ·
> 439-character link · six free frames labelled `3 locked` … `silent`, `F1 = 000D96E4E2F2CA23`

**The parity pattern is where the "bifurcation" comes from.** For `[s, ~s]`, `popcount(~n) = 4 −
popcount(n)`, so complementing preserves nibble parity: the parity pattern of the word is the
pattern of the 16-bit seed, repeated twice. The three seeds then give the three regimes —

| seed | nibble parities | `P(A)` | ROL4 walk period |
|---|---|---|---|
| `9E37` | even, odd, even, odd | `0F0F0F0F` | 8 — Nyquist burst at t=3 |
| `6A09` | even, even, even, even | `00000000` | 4 — silent rest at t=3 |
| `8421` | odd, odd, odd, odd | `FFFFFFFF` | 8 — DC rail at t=3 |

`8421` is the "one bit per nibble" mask, so its all-odd pattern is by construction; `9E37`'s strict
alternation is a 1-in-8 accident of φ's first four nibbles. That is the whole difference
between "the golden sequencer" and "the silver sequencer": two coin flips, not two number-theoretic
classes.

![Parity cycle](research/parity-cycle.png)

> fixture [`examples/metallic-parity-cycle.bitwave.json`](../examples/metallic-parity-cycle.bitwave.json) ·
> 428-character link · four free frames of the golden walk overlaid: `t0` seed, `t3` burst
> (`0F0F0F0F`, `|X[4]| = 60`), `t4` mirror (`91386EC7`, `|X1|/|X3|` swapped), `t7` rest

**Theorem 4 itself is correct**, including the part the note states loosely. `Z[t] = A ⊕ R(Z[t−1])`
accumulates to `Σ_{j≤t} R^j A`; with `R⁴ = I`, four steps give `P(A) = (I ⊕ R ⊕ R² ⊕ R³)A`,
which broadcasts each nibble's parity across all four of its bits, and eight steps give
`P(A) ⊕ P(A) = 0` identically. So the period always divides 8, and it divides 4 exactly when `P(A) = 0`, i.e. when
every nibble of `A` has even Hamming weight. All three walks, all three masks and all four
zero-fill fixed points (`26077352`, `4C0EE6A4`, `7A1D2F48`, `EB25418F`) reproduce.

**The Ramanujan arithmetic is a real curiosity, and no more than that.** `δS⁶ = 99 + 70√2` is exact,
`99² = 9801` is the denominator of Ramanujan's 1914 `1/π` series, and `396 = 4 × 99` is its
summation factor — so the silver ratio's sixth power does contain two of that series' constants.
Whether that is *why* the series converges is a different and much larger claim, and the note's
"provably true (modular domain)" label is doing unearned work for it.

---

## 5. Numbers reproduced (the short table)

| claim | verdict |
|---|---|
| 4,096-nibble audit: φ 24.49 % / 6.30 % / 50.10 %, δS 24.80 % / 6.30 % / 50.23 % | exact |
| Only `7`, `63`, `99` are binary palindromes in the corpus | exact over the sixteen integers the note lists |
| BCD mod-11 Nyquist nulls `0440`/`0220`/`0011` = 0.00 vs hex `01B8`/`00DC`/`000B` = 2.00/1.00/11.00 | exact |
| `14/11` in BCD = pure Nyquist (`27272727`, `|X[4]| = 20`); in hex `45D1745D` = `6.20 8.60 19.94 6.00` | exact |
| `A⊕B` doubler `F43EF43E`, DC 9.00, `OdMax 0.00`, `|X[2]| = 31.24`, Nyquist 0 | exact |
| `A&B` / `A\|B` = `0A0101C0` / `FE3FF5FE`, DC 3 + 12 = 15, **identical AC bands** | exact for this pair |
| the same AC equality as a law | **false** — 0 of 20 000 random pairs |
| per-nibble duplation / mediation words (`C4022AEC`, `2C6EC280`, `47133064`, `35044273`) | exact |
| the note's expression for them, `(B << 1) & 0xF` | **not a BitWave expression** — see §6 |
| ROL4 walks, periods, masks, fixed points | exact |
| "EvMax = 0.00" for the five named registers | exact — and automatic for any `[s, ~s]` |
| the constants' own words are pure-odd | **false** — EvMax 9.00 (φ), 14.00 (δS) |
| prefix walls 3→5→8→11→14→16 and 3→6→9→13→16 | exact |
| flip structure (`|d|` = bits changed between adjacent nibbles; full flips; what follows a flip) | binomial to 0.25 pp, full flips 6.30 % vs a 6.25 % null, no memory after a flip — see `docs/research/metallic-ratios-note.md` §2 |
| 6-bit SQNR 37.88 dB, `63/64 + 1/64`, `1/64 hekat = 5 ro` | exact |
| 440 × 280 duplation: 279 → 10 operations, 27.9× | exact |

The octave doubler is the note's cleanest patch, and it needs no correction: `A ⊕ B = F43EF43E` is
a two-cycle waveform whose odd bins all vanish and whose Nyquist bin cancels because
`15 − 4 + 3 − 14 = 0`, leaving `|X[2]| = 31.24` alone. Both operands and the result fit in one
pane, which is the picture the note was trying to describe:

![Octave doubler](research/octave-doubler.png)

> fixture [`examples/metallic-octave-doubler.bitwave.json`](../examples/metallic-octave-doubler.bitwave.json) ·
> 203-character link · `Z1 = F43EF43E`, popcount 20

---

## 6. Corrections for the note's BitWave expressions

The note writes four per-nibble transforms as if the register were four bits wide. In a 32-bit
register the literal readings are wrong, so a reader who types them gets different words and
concludes the note is broken. They are one small idiom apart:

| as written | what BitWave computes | what to write instead |
|---|---|---|
| `(B << 1) & 0xF` | `0000000C` — a register shift, then a mask that keeps one nibble | `(B & 0x77777777) << 1` |
| `B << 1` on its own | `D4132BEC` — carries across nibble boundaries | same idiom |
| `log.Z1 << 1` for ROL4 | carries across nibbles | `((A & 0x77777777) << 1) \| ((A & 0x88888888) >> 3)` |
| "route `Z = A ^ log.(k-1)`" | `Z` is derived and read-only; it cannot carry an expression | put the expression on `B` — `Z1 = A ⊕ B` then *is* the recurrence |
| "verify on your FFT display" | there is no FFT display | `node tools/verify-research-claims.mjs --tables` |

Two further conventions the note relies on without saying so:

- **Every spectral number assumes `N = 32`.** `9E3761C8` is an eight-sample wavetable only at
  32 bits. At the instrument's default 64 bits it is `000000009E3761C8` — sixteen samples, eight of
  them zero — and every magnitude changes. Three of the four fixtures therefore pin `N = 32`.
- **"4-bit wavetable engine" is a unit, not a width.** The nibble is four bits; the register is
  `8/16/32/64/128/256`. The note's "0–15 unsigned nibble steps centred on 7.5" is right.

---

## 7. The acoustic claim

`tools/acoustic-probe.py` enumerates the rigid-box modes of the King's Chamber at
20 : 10 : 5√5 cubits, `c = 343 m/s`, below 150 Hz (160 modes), and repeats for a 1 : φ : δ_S box.
The chart is [`mode-collisions.png`](research/mode-collisions.png); the probe is
[`tools/acoustic-probe.py`](../tools/acoustic-probe.py) (standard library only; the PNG additionally
wants numpy + matplotlib and is skipped with a message when they are absent).

| claim | measured |
|---|---|
| "68 exact (<0.01 Hz) mode-pair degeneracies below 150 Hz" | 160 modes collapse onto 92 distinct frequencies: **68 excess modes**, i.e. **98 pairs** in 45 clusters. No tolerance and no ceiling reproduces "68 pairs" (140 Hz → 77, 135 Hz → 66). The smallest gap between distinct KC frequencies is 0.182 Hz, so the whole tolerance ladder is the same number — "exact" and "<0.01 Hz" are indistinguishable here. |
| "booming resonances near 16.4, 117.3, 121.8 Hz" | 16.377, 117.184, 121.676 Hz at `c = 343` (0.02–0.12 Hz low; they land exactly on 343.34 m/s). **Two of the three are single isolated modes**, not pile-ups. Only 121.8 is a real cluster: four modes, six pairs. |
| "1 : φ : δ_S drops exact collisions to 1 (9 within 0.05 Hz)" | **0** exact pairs at every tolerance up to 1e-3 Hz; 1 appears only at 1e-2 Hz (0.14 cents at 120 Hz) and 10 at 5e-2 Hz. |
| "and passes Bonello" | octave bands 16–250 Hz: KC **2, 14, 84, 555 → passes**; φ/δ 3, 14, 81, 557 → also passes. The octave form does not discriminate. The 1/3-octave form fails the KC on one empty band (20.2–25.4 Hz) and passes φ/δ — *that* is the discriminating result, and it is a narrow one: one mode at 24.4 Hz flips it. |
| "golden/silver dispersion vs dyadic pile-up" | **the direction is right**: 98 vs 0 exact pairs, 68 vs 0 excess modes, ~9.9× more collisions per mode. It is exact to machine precision (integer recomputation, max relative error 5.7e-16), not a tolerance artefact. |
| permutation symmetry would make these "trivial" | **not here**: 0 of the KC's 98 pairs are index permutations, because all three sides are distinct. The coincidences are the arithmetic of rational squared proportions (`L² = 16 : 4 : 5`). A cube control shows the alternative: 2 091 pairs, 1 020 of them pure relabelling. |

So: the *inversion* the note is proud of is real — dyadic proportions do concentrate modes and
metallic proportions do not — and its headline counts are wrong in a way that flatters the claim
(68 pairs vs 68 excess modes; a "pile-up" that is a single mode; a "1 collision" that is 0).

---

## 8. What would make the note correct

Four sentence-level changes would turn it from impressive-but-wrong into simply right:

1. **"The φ register `9E3761C8` = `9E37 ‖ ~9E37` is a half-wave complement; that construction
   forces the even bins to zero for any seed, so the spectrum is a design choice, not a property
   of φ."** (Replace §6 Experiment 1's framing; keep every number.)
2. **"The ROL4 period is 4 when the seed's nibbles all have even Hamming weight and 8 otherwise,
   which is why the silver prefix cycles in four frames and the golden one in eight."** (Upgrade
   the mechanism from "parity bifurcation" to `P = I ⊕ R ⊕ R² ⊕ R³`.)
3. **"The De Morgan AC equality is a property of this pair, not a law."** (0/20 000 random pairs.)
4. **"68 excess modes / 98 mode pairs; the golden box has zero exact collisions; Bonello's
   third-octave form is the one that separates them."**

Everything else in the note can stand as written, including the whole of §1, §3 and §5, which are
the parts a reader is most likely to be suspicious of and least likely to need to be.

---

## 9. Files

| path | what |
|---|---|
| [`tools/verify-research-claims.mjs`](../tools/verify-research-claims.mjs) | the 61 checks; exit 1 on a mismatch, `--json` for an envelope |
| [`tools/acoustic-probe.py`](../tools/acoustic-probe.py) | the room-mode enumeration and the Bonello accounting |
| [`tools/research-figure.mjs`](../tools/research-figure.mjs) | generates `halfwave-figure.svg` (deterministic; rasterise with headless Chrome) |
| [`tools/quadrature-figure.mjs`](../tools/quadrature-figure.mjs) | the palindrome-tile figure and the quarter-turn phase controls |
| [`tools/flip-figure.mjs`](../tools/flip-figure.mjs) | the flip-magnitude and flip-autocorrelation figure, with both control processes |
| [`examples/metallic-palindrome-mask.bitwave.json`](../examples/metallic-palindrome-mask.bitwave.json) | φ gated by its own palindrome mask (the crossings isolated) |
| [`examples/metallic-halfwave.bitwave.json`](../examples/metallic-halfwave.bitwave.json) | the construction, `A = s‖s`, `B = 9E3761C8`, `Z1 = 0000FFFF` |
| [`examples/metallic-octave-doubler.bitwave.json`](../examples/metallic-octave-doubler.bitwave.json) | `A ⊕ B` with both operands in the same pane |
| [`examples/metallic-parity-cycle.bitwave.json`](../examples/metallic-parity-cycle.bitwave.json) | four frames of the golden ROL4 walk as free frames |
| [`examples/metallic-ramanujan-wall.bitwave.json`](../examples/metallic-ramanujan-wall.bitwave.json) | six convergent differences, the locked-zero wall growing |
| `docs/research/*.png` | the four screenshots plus the two figures |

Every screenshot is a canonical link of the fixture beside it, rebuilt as
`node agent/cli.mjs deeplink --project <fixture> --base "file:///…/bitwave-v2.html"`; the payloads
measure 195, 203, 428 and 439 characters. The state behind each was read back from
`#bitwave-state`, not from the pixels.

---

## Appendix — the odd-harmonic condition, formally

For eight samples and `x[n+4] = 15 − x[n]`, write `ω = e^{-2πi/8}` and split the sum at four
samples:

```
X[k] = Σ_{n<8} x[n] ω^{kn}
     = Σ_{m<4} x[m] ω^{km} (1 − ω^{4k})  +  15 ω^{4k} Σ_{m<4} ω^{km}
```

and `ω^{4k} = (−1)^k`. For even `k` the first factor `1 − (−1)^k` is 0, and the geometric sum
`Σ_{m<4} ω^{km}` is also 0 (`k = 2, 6`: a full turn four times; `k = 4`: 1 − 1 + 1 − 1). So both
terms vanish and `X[2] = X[4] = X[6] = 0` identically. For odd `k` neither term vanishes, which is
why the surviving bins are the odd ones. The hypothesis is *"the second half is the complement of
the first"*; it says nothing about what the first half is. `DEAD4110` (= `DEAD ‖ ~BEEF`) fails it;
`DEAD ‖ ~DEAD` does not.

The 4-bit detail that makes the parity story work is the same identity in miniature:
`popcount(~n) = 4 − popcount(n)`, and 4 is even, so `parity(~n) = parity(n)`.

