# Binary Symmetry, Metallic Ratios, and a 4,000-Year-Old Quantizer

*What survived a numerical audit of a deep-research report on Egyptian metrology and 4-bit DSP.*

> **Provenance.** This piece began as a Gemini Deep Research report, prompted by a blog post
> equating the Megalithic Yard with the Metonic cycle. The report's claims were checkable, so I
> checked them: every number that could be computed was recomputed — the spectra, the bit patterns
> and the room modes by independent enumeration, the words and operators by the instrument they are
> about. Where the report was right, it is kept; where its framing was wrong, it is replaced and
> the reason is given. `node tools/verify-research-claims.mjs` reproduces 61 of the checks and
> `python tools/acoustic-probe.py` the acoustic ones.

---

## The short version

Four claims, three of which hold and one of which turns out to be more interesting than advertised.

**The metrological coincidences are unit artifacts.** A Megalithic Yard of `19π/72` and a Royal
Cubit of `π/6` are not geometry, they are the 1791 metre and the 1959 inch showing through, and
the archaeological error bars swallow them several hundred times over.

**The binary expansions of φ and δ_S carry no structure at all** — across 4,096 nibbles they are
statistically indistinguishable from noise. That is *why* their leading words are used as hash
constants.

**The acoustic intuition is exactly backwards.** Proportions of simple integers concentrate room
modes; the golden and silver ratios disperse them. The Great Pyramid's King's Chamber is a
near-perfect mode-collision machine. This is the sharpest result in the report and it survives.

**And a correction.** The report's "pure odd-harmonic registers" for φ and δ_S are not the
constants' binary expansions. They are a *half-wave complement* — the first 16 bits of the
constant followed by its bitwise NOT — and the spectral signature belongs to that construction, not
to the ratio. Once you see this, the whole DSP section becomes cleaner and more teachable: the
signature is something you can build, in one expression, from any seed you like.

---

## 1. The metrological bridge

The Megalithic Yard (MY) is Alexander Thom's proposed Neolithic unit: 2.72 ft, 32.64 in, 0.829 m.
The blog post under discussion models it as one seventy-second of a circle 19 metres across —
19 for the Metonic cycle, in which 19 tropical years reconcile 235 synodic months and 254 sidereal
months, with 254 = 19 + 235 identically.

```
19π/72            = 0.829031 m      (32.639 in, within 0.025 mm of Thom's 0.829056)
235/19            = 12.36842105
10π/2.54          = 12.36847501     → 4.36 ppm apart
```

That 4.36 ppm is the whole trick. `2.54 cm/in` was fixed by the 1959 International Yard and Pound
Agreement; the metre came out of the French Revolution as one ten-millionth of the Paris meridian
quadrant, carrying about 0.2 mm/km of survey error against the modern WGS84 figure. Any formula
that mixes metres, inches and the Metonic integers 19, 235 and 254 recycles that one fluke.

The same trap catches the Royal Cubit. Popular claims give it as `π/6` (0.523599 m) or `φ²/5`
(0.523607 m). Those agree to 0.008 mm because `6φ²/5 = 3.1416408` misses π by 15.3 ppm — but
Lepsius's fourteen surviving cubit rods span 523.5 to 529.2 mm, a spread of 5.7 mm. The
archaeological spread is **713 times wider** than the gap between the two competing mystical
derivations, which is to say the two are indistinguishable by any object that has ever existed.

What the Egyptians actually left is the *seked* — a slope stated as horizontal run per one cubit of
rise, taught directly in Problems 56–60 of the Rhind Mathematical Papyrus. Khufu's pyramid at 440
cubits base and 280 cubits height gives a seked of 5.5 palms, an exact 14:11 rise-to-half-base
ratio, a slope of 51.8428°. Kepler's φ gives 51.8273°; `4/π` gives 51.8540°. Petrie's goniometer
readings span nine arcminutes of casing measurement, and all three models fit comfortably inside
it. Only one of them is on papyrus. No surviving Egyptian mathematical text mentions φ or the
Fibonacci sequence; Markowsky's 1992 error-propagation note is the relevant caution — a ±1%
uncertainty on two lengths widens their ratio by ±2%, which is more than enough to conjure φ out
of any building.

None of this makes the measurements uninteresting. Dash's 2015 survey put Khufu's casing base at
230.363 m, rotated 3′54″ from true north with diagonals meeting at 89°59′48″ — an extraordinary
piece of work whose achievement is precision, not numerology.

---

## 2. Do the binary digits of φ carry anything?

The tempting move is to look for pattern in `0.9E3779B97F4A7C15…`. The report did this properly,
at scale: expand φ and δ_S to 4,096 nibbles (16,384 bits) and test three signatures against their
uniform nulls — nibbles that are binary palindromes (`0000`, `0110`, `1001`, `1111`, expected 25%),
adjacent nibble pairs that are bitwise complements (expected 6.25%), and mean bit density.

| constant, 4,096 nibbles | palindromic nibbles (null 25.00 %) | complement pairs (null 6.25 %) | bit density (null 50.00 %) |
|---|---|---|---|
| φ | 24.49 % | 6.30 % | 50.10 % |
| δ_S | 24.80 % | 6.30 % | 50.23 % |

Every deviation sits inside the binomial noise — p ≥ 0.4 in both constants, on both tests.

The small-sample version of the same test is the instructive one. At 256 nibbles δ_S reads
**31.25 % palindromic — 80 nibbles out of 256**, a bump at p ≈ 0.02: exactly the kind of blip that
launches a thousand blog posts, and exactly why the report's insistence on showing both scales is
the best thing in it. At 4,096 nibbles it is gone.

**A conjecture, and what of it survives.**

*(The author's reading.)* A palindromic nibble feels like a polarity flip that closes on itself
instead of propagating: if the golden ratio's expansion is a winding that cycles outward from the
origin, the palindromes might be where it crosses an axis, leaving a locally symmetric code behind.

The geometry supports that reading exactly. Read a nibble as a 2 × 2 tile — `b3 b2 / b1 b0` — and
bit reversal becomes a half-turn of the tile. The tiles a half-turn cannot move are precisely the
four palindromes: all off, all on, and the two diagonals. A diagonal *is* an axis crossing. There is
a second coincidence worth noting: all four have even Hamming weight, so the palindrome set is the
even-parity class that is *also* reversal-invariant — the parity mask of §6 intersected with the
axis flip.

![The sixteen nibbles as 2x2 tiles](quadrature-tiles.png)

What the geometry will not support is a claim about the winding. Bit reversal is an involution on
sixteen states with four fixed points, so **25.00 % exactly** is what comes out of any stream that
is blind to it — a coin, a cipher, or a spiral. The rate cannot discriminate between those; only the
*placement* of the crossings can. A quarter-turn lock would put every crossing in one position class
with autocorrelation 1.000 at lag 4. Over 4,096 nibbles φ is flat across the four classes
(25.6 / 23.9 / 24.7 / 23.7 %), its lag-1…8 autocorrelation stays inside ±0.03, and its spectrum is
indistinguishable from an i.i.d. control; δ_S is the same story.

So the crossings are real objects — one expression wide, since `A & F0000F0F0F000000` is the gate for
φ's sixteen nibbles — but they are uniformly spread rather than phase-locked. If the winding writes
itself down anywhere, it is not in this statistic.

![The crossings isolated in the instrument](palindrome-sites.png)

*φ = `9E3779B97F4A7C15` gated by its own palindrome mask: `Z1 = 900009090F000000`, popcount 10.
Four of the sixteen nibbles open the gate.*

**The flip test.** The other half of the intuition — that a polarity flip *doesn't propagate* — can be
tested directly. Encode it as `d[i] = nibble[i] ⊕ nibble[i+1]`, so `|d| = 0` is a repeat and `|d| = 4`
(`d = F`) is a full polarity flip. Two behaviours would leave fingerprints. A flip that closes
immediately makes `d = F` repeat: the lag-1 autocorrelation of `|d|` spikes to 0.29 and a third of all
transitions sit at `|d| = 4`, with nothing at longer lags. A flip that propagates holds the complement:
`|d|` decays geometrically across lags (0.36 → 0.27 → 0.17 → 0.12 → 0.08). Both controls behave
exactly as predicted, so the test has teeth. φ and δ_S do neither: the magnitude distribution is
within a third of a point of binomial everywhere (6.25 / 24.86 / 37.26 / 25.32 / 6.30 %), full flips run at 6.30 % against a
6.25 % null, nothing follows a flip (5.0 % another flip, 8.5 % a repeat — both inside one standard
error of chance), and the longest run of equal nibbles is 3, the same as a coin.

![Would a flip leave a fingerprint?](flip-fingerprints.png)

**What does close: the set.** Complementing a palindromic nibble always gives another palindrome —
`0 ↔ F`, `6 ↔ 9` — so the palindrome set is the union of two of the eight complement orbits, and it is
at the same time the fixed set of the half-turn. A polarity flip cannot leave it. That is the precise
form of "a flip that doesn't propagate": true of the set, not of the stream.

**A caution the same battery earns.** The whole run produces one bump above 2σ: a lag-3
anticorrelation of 0.050 for φ, about 3.2σ. Across eleven constants φ ranks first — but √5 shares it,
because `frac(√5)` is φ's bit stream shifted by one, so that is one observation, not two. Over eighty
constant-by-lag comparisons the largest is expected to sit near 2.5–3σ, and 3.2σ turns up about once
in nine such batteries. This is the 256-nibble blip again, one level up.

The information-theoretic punchline is that this *randomness is the feature*.
`⌊2³²/φ⌋ = 0x9E3779B9` is Knuth's Fibonacci hashing constant and a TEA round constant;
`⌊2³²·frac(√2)⌋ = 0x6A09E667` is SHA-256's first initial hash value. Nobody chose them for
resemblance to anything. They are chosen precisely because their bits behave like unbiased
noise, and their real mathematical power lives in their continued fractions, not their digits.
Any argument that starts from the digits is starting from the part that is deliberately
featureless.

---

## 3. The acoustic paradox

Here the report earns its keep, because it inverts the intuition that "sacred ratios" are resonant.

In a rigid box, eigenfrequencies sit at `f = (c/2)·√((nx/Lx)² + (ny/Ly)² + (nz/Lz)²)`. If the sides
are in whole-number ratios, the squared terms are commensurable and different mode indices can
land on the same frequency — a pile-up. If the ratios are irrational, that happens far less often.
Hurwitz's theorem (1891) and KAM theory put φ and δ_S at the badly-approximable extreme: they are
the proportions that *maximally suppress* resonance.

![King's Chamber mode structure vs a 1:φ:δ_S box](mode-collisions.png)

The King's Chamber of the Great Pyramid measures 20 × 10 × 5√5 cubits. Enumerating its modes below
150 Hz at c = 343 m/s:

- **160 modes land on 92 distinct frequencies.** That is 68 modes with a partner and 98 colliding
  pairs in 45 clusters — about 10× the collision rate per mode of a 1 : φ : δ_S box of the same
  longest dimension, which has **zero** exact collisions.
- The lowest axial mode is 16.377 Hz, and the resonances the archaeoacoustic literature likes to
  cite land at 117.184 and 121.676 Hz. Only 121.8 is a genuine cluster (four modes, six pairs);
  16.4 and 117.3 are single isolated modes.
- The 2:1 floor ratio is exactly why: `(2k,0,0)` and `(0,k,0)` coincide by construction, and the
  rest follows from `Lx²:Ly²:Lz² = 16:4:5`.
- Bonello's octave-band criterion passes both boxes, so it cannot separate them. The third-octave
  form fails the King's Chamber on one empty band (20.2–25.4 Hz) and passes the metallic box —
  and that is by one mode-width, so treat it as a flake rather than a proof.

The honest reading is narrower than "the Egyptians built a resonance chamber" and stronger than
"acoustics is irrelevant": rational proportions really do throw modes together, and this chamber
really is full of them. What that meant to anyone in 2500 BCE is unknowable from a mode count.

---

## 4. A 4,000-year-old quantizer

The report's most charming section concerns arithmetic rather than architecture.

Scribal multiplication was repeated doubling. To multiply *a* by *b*, halve *b* while doubling *a*
and add the rows where the halving is odd — `O(log n)` shift-and-add with no multiplication table
to memorize. Khufu's base times height, 440 × 280, becomes 8 doublings and 2 additions instead of
279 additions: a 27.9× saving on the scribe's afternoon.

Better still is the grain metrology. The hekat was divided by six binary fractions — 1/2 down to
1/64 of a hekat in capacity signs — and the Middle Kingdom Akhmim Wooden Tablet (c. 1950 BCE) works
five exact divisions of one hekat using them. Vymazalová's 2002 decoding shows a two-channel scheme
in every case: a six-bit dyadic coarse word, plus an exact residual in *ro* (1 ro = 1/320 hekat)
that closes the sum to unity.

| hekat ÷ n | coarse word (of 64) | 6-bit | residual | closes |
|---|---|---|---|---|
| 1/3 | 21/64 | `010101` | 5/3 ro | 63/64 + 1/64 = 1 |
| 1/7 | 9/64 | `001001` | 5/7 ro | 63/64 + 1/64 = 1 |
| 1/10 | 6/64 | `000110` | 2 ro | 60/64 + 4/64 = 1 |
| 1/11 | 5/64 | `000101` | 45/11 ro | 55/64 + 9/64 = 1 |
| 1/13 | 4/64 | `000100` | 60/13 ro | 52/64 + 12/64 = 1 |

Read as signal processing, that is a six-bit PCM quantizer with an exact lossless error channel, and
the theoretical signal-to-quantization-noise ratio of a six-bit quantizer is 37.88 dB. Nobody is
claiming the scribes derived it from acoustics — the report is clear that there is no textual
evidence for that and the practice is administrative — but the structure is the same structure, and
it is four thousand years old.

---

## 5. What the metallic registers actually are

Here is where the report needed rewriting, and where the interesting result turned out to live.

The report's DSP section builds five registers and reports their spectra: `9E3761C8` for φ,
`6A0995F6` for δ_S, `001CFFE3` and `0028FFD7` for the Royal Cubit's 28 digits written in hex and
in decimal (BCD) notation,
`84217BDE` for the Horus-Eye sum. Each one is reported as "pure odd harmonics, EvMax = 0.00", and
each one is labelled as the constant's word.

None of them is. All five are the same object:

```
9E3761C8  =  9E37 ‖ ~9E37
6A0995F6  =  6A09 ‖ ~6A09
001CFFE3  =  001C ‖ ~001C
0028FFD7  =  0028 ‖ ~0028
84217BDE  =  8421 ‖ ~8421
```

`9E37` and `6A09` really are the leading 16 bits of φ and δ_S — the report starts from the right
digits — and then it appends their complement, and the complement does all the work:

> **If `x[n+4] = 15 − x[n]` for the eight nibbles, then `X[2] = X[4] = X[6] = 0` identically.**
> `X[4] = (x₀+x₂+x₄+x₆) − (x₁+x₃+x₅+x₇)`, and substituting the complement gives `30 − 30 = 0`;
> `X[2]`'s real and imaginary parts cancel the same way.

That is a half-wave symmetry — the same property that keeps a square or triangle wave's spectrum
purely odd. It is
also completely indifferent to the seed: `DEAD ‖ ~DEAD` has it, `DEAD4110` does not.

![The signature belongs to the construction](halfwave-figure.png)

The constants' own words do not have it. φ's first eight nibbles, `9E3779B9`, have EvMax 9.00; δ_S's
`6A09E667` has 14.00. The report's own §"binary symmetry" reached the right conclusion — the digits
are noise — and then its DSP section quietly replaced the words with constructed ones and credited
the construction to the ratio.

So what does the metallic ratio contribute? Sixteen bits and a parity pattern. Which is still
enough to make something worth looking at, provided you say what it is.

### The instrument idiom

BitWave renders a register as a wavetable, one nibble per sample, so the half-wave complement is
one expression wide. Set `A = s ‖ s` and

```
B = band(A, ~A, 4, 8)
```

and `B` is exactly `[s, ~s]`. For every seed, `A ⊕ B = 0000FFFF`: the transform has a constant
signature because it is the same transform every time.

![s ‖ s XOR its half-wave complement](halfwave.png)

*`A = 9E379E37`, `B = 9E3761C8`, `Z1 = 0000FFFF`, popcount 16. The nibble strip reads `9 E 3 7 ‖ 6 1 C 8`;
the complement is visible by eye.*

---

## 6. The parity bifurcation (the one dynamical theorem)

Feed a register into circular four-bit rotate feedback:

```
Z[t] = A ⊕ ROL4(Z[t−1]),    Z[−1] = 0
```

Since `ROL4` is a four-cycle permutation `R` with `R⁴ = I`, the running value after four steps is

```
P(A) = (I ⊕ R ⊕ R² ⊕ R³) A
```

which sums each nibble's four bits onto every one of its bits — in other words it **broadcasts the
nibble's Hamming parity**. Even-weight nibbles become `0`, odd-weight nibbles become `F`. Eight
steps later `P(A) ⊕ P(A) = 0` and the register is silent.

So the period always divides eight, and it divides four exactly when every nibble of the seed has
even weight. For half-wave complements, complementing preserves nibble parity (`popcount(~n) = 4 −
popcount(n)`, and 4 is even), so the parity pattern of the word is the parity pattern of its 16-bit
seed, twice. That is the whole "bifurcation":

| seed | nibble parities | `P(A)` | period | what you hear |
|---|---|---|---|---|
| `9E37` (φ) | even, odd, even, odd | `0F0F0F0F` | 8 | a full-scale Nyquist burst at step 3 |
| `6A09` (δ_S) | all even | `00000000` | 4 | a crisp four-frame loop, then silence |
| `8421` (Horus) | all odd | `FFFFFFFF` | 8 | a DC rail, then the polarity-inverted mirror |

![Four frames of the golden walk](parity-cycle.png)

*The eight-frame walk of `9E3761C8`, sampled at four points: the seed, the `0F0F0F0F` burst, the
step-4 mirror (whose fundamental and third harmonic swap magnitudes, 12.91/18.80 → 18.80/12.91),
and the silence.*

This is a real result and it is worth stating as one: **the period of circular-nibble rotate
feedback is decided by the parity of the seed's nibbles**, and `8421`'s all-odd pattern is the
one-bit-per-nibble mask by construction. What it is not is a property of the golden ratio — φ's
alternating pattern is a one-in-eight accident of its first four nibbles. The theorem is true; the
attribution is a coin flip.

---

## 7. The octave doubler, and a warning about twins

The report's cleanest patch needs no correction at all. XOR the two registers:

```
9E3761C8 ⊕ 6A0995F6 = F43EF43E
```

`F43EF43E` is `15 4 3 14` repeated twice, i.e. a two-cycle waveform: every odd harmonic cancels,
and because `15 − 4 + 3 − 14 = 0` the Nyquist bin cancels too, leaving `|X[2]| = 31.24` alone in the
spectrum. A spectrally pure octave-up tone, from one XOR.

![A, B and A XOR B in one pane](octave-doubler.png)

*`A` and `B` (dashed) are both jagged; `Z1` (solid) is the smooth double-hump. The truth table
underneath reads 6 / 10 / 10 / 6 — not the 8 / 8 / 8 / 8 an independent pair would give, because
these two registers are related.*

A caution, though, about the report's "De Morgan twins". AND and OR of the same pair give
`0A0101C0` (DC 3.00) and `FE3FF5FE` (DC 12.00), and their AC magnitudes are *identical* — a striking
result, and true. It is also a coincidence of this particular pair: over 20,000 random pairs it
never happens again. Worth keeping as a curiosity, not as a law.

---

## 8. Convergence: why φ resists locking

A last experiment worth keeping, because it is about continued fractions and therefore about the
part of φ that is actually special.

Take the partial sums of Ramanujan's 1914 golden-ratio series for 1/π and feed them through
`Z = A ⊕ (previous A)`. The leading nibbles that are still free shrink each term:

| series | locked-nibble wall |
|---|---|
| Ramanujan's golden series | 3 → 5 → 8 → 11 → 14 → 16 |
| Ramanujan's silver series | 3 → 6 → 9 → 13 → 16 |

![The locked-zero wall growing](ramanujan-wall.png)

*Six consecutive differences, as six overlays. The flat prefix is the wall; the final frame is
totally silent.*

The driver underneath is the continued fraction. Walking raw convergent ratios toward the same two
words, φ's series takes roughly **twice as many terms** as δ_S's to lock all sixteen nibbles — the
slowest locking of anything in the family, which is Hurwitz's bound showing up as a picture.

There is a real curiosity buried in this section: `δ_S⁶ = 99 + 70√2`, and `99² = 9801` is the
denominator of Ramanujan's 1914 `1/π` series, with `396 = 4 × 99` as its summation factor. The
silver ratio's sixth power does contain two of that series' constants. Whether that is *why* the
series works is a much larger claim than the arithmetic supports.

---

## What I take from it

Three things, none of them about pyramids.

**A construction can wear a constant's name for a long time.** The `not8` registers were built by a
perfectly sensible rule — take the constant's leading bits, complement them into the second half —
and then the spectrum that the rule guarantees got read back as evidence about the constant. The
check is cheap: change the seed. If the property survives `DEAD`, it was never about φ.

**Base-change audits work, and they work both ways.** The report is at its best attacking metric
coincidences by asking what the units are doing. The same instrument demolishes its own claims as
soon as the words are written down honestly.

**An instrument turns a coincidence into an experiment.** Everything above is a claim about what a
particular 32-bit word does. BitWave exists so that you can put the word in, watch the wave, flip
one nibble and see what the spectrum does — which is the only way to tell a law from a fluke, and
much more fun than a table of p-values.

---

## Reproduce it

```powershell
node tools/verify-research-claims.mjs             # 61 checks, exit 1 on a mismatch
node tools/verify-research-claims.mjs --tables    # the per-frame spectra
python tools/acoustic-probe.py --out .tmp-acoustic # room modes + Bonello accounting
node tools/research-figure.mjs figure.svg         # the first figure, deterministic
node tools/quadrature-figure.mjs tiles.svg        # the palindrome-tile figure
node tools/flip-figure.mjs flips.svg              # the flip fingerprints
```

The instrument states behind the screenshots are `.bitwave` fixtures —
[`metallic-halfwave`](../examples/metallic-halfwave.bitwave.json),
[`metallic-octave-doubler`](../examples/metallic-octave-doubler.bitwave.json),
[`metallic-parity-cycle`](../examples/metallic-parity-cycle.bitwave.json),
[`metallic-ramanujan-wall`](../examples/metallic-ramanujan-wall.bitwave.json),
[`metallic-palindrome-mask`](../examples/metallic-palindrome-mask.bitwave.json) — each a canonical
link of under 450 characters, reproduced with
`node agent/cli.mjs deeplink --project <fixture> --base "file:///…/bitwave-v2.html"`.

*Sources: the Megalithic Yard and Metonic material follows the blog post under discussion (Nov 2025)
and its citations — Thom, Broadbent (1955), Kendall (1974), Freeman (1976), Chamberlain & Parker
Pearson (2007), Bath (2021), Heath & Michell (2006). The cubit material follows Lepsius (1865),
Petrie (1883), Dash (2015), Rossi (2004), Livio (2003), Markowsky (1992). The Egyptian arithmetic
follows Imhausen (2016), Gillings (1972), Clagett (1999), Ritter (2002) and Vymazalová (2002). The
acoustic argument follows Hurwitz (1891) and Bonello (1981). The arithmetic, spectra, bit patterns
and room modes above were recomputed independently; no source was consulted for any number that
could be calculated.*


