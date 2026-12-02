# Research audit — two Ramanujan articles, and what BitWave can add

**Status:** audit note. No instrument change: nothing here alters the maths, the state
schema, the toolset or the UI. Two fixtures and two harnesses are additive.
**Input:** two published articles, reviewed in both their MDX sources and the built
`dist/writing/…/index.html` pages (the built pages carry the same text):

- *Binary Symmetries, Digit Stabilization, and Deep Arithmetic in Ramanujan's Mathematics*
  (`ramanujan-binary-symmetries`, 2026-11-27);
- *Binary Symmetry, Modular Fourier Series, and BitWave Wavetables in Ramanujan's 1914 π
  Formulas* (`ramanujan-constants-bitwave-harmonics`, 2026-11-29).

**Output:** two reproducible harnesses (195 checks), two runnable fixtures, and the
sentence-level corrections in §10. A prior session audited the Gemini report that preceded
these articles ([`RESEARCH-AUDIT-METALLIC-RATIOS.md`](RESEARCH-AUDIT-METALLIC-RATIOS.md));
this note reuses its method and records where the new articles repeat or fix its findings.

```powershell
node tools/verify-ramanujan-bitwave.mjs     # 79/79 claims, 9 findings
python tools/verify-ramanujan-series.py     # 116/116 claims
```

---

## 1. The short version

The arithmetic in both articles is, with four exceptions, exact. That is the headline: these
are careful documents, and almost every number they print reproduces from scratch.

- **116/116** series-and-number-theory claims hold: the 292 anatomy, the Gauss–Kuzmin
  baseline, the Manim frame reconstruction (every one of the 13 "stationary islands"), the
  1914 partial-sum table, the 1913 letter identity to 1.6 × 10⁻¹⁷, all 18 mod-`p³`
  supercongruences, the Dwork valuations, the base-5 freezing, partition parity, the
  taxicab/BCD statistics, and the elliptic-curve rank proof.
- **79/79** BitWave/DSP claims hold: every spectrum, every word identity in the four
  experiments, the four DFT/WHT theorems (with one precision caveat, §4), the
  convergence wall, and the period-4 cycle for the seed the article uses.

Four errors are real, and one is the same class of error the previous audit found:

1. **`1/292`'s binary block is wrong** (article 1, §1.2): the printed
   `0.00\overline{000001110}₂` is `1/146`. The correct block is `000000111`.
2. **A sign in the `1103` derivation** (article 2, §1): `4g₅₈^{-12}` should be
   `4g₅₈^{12}`. With the minus the expression is ≈ 37 321, not 2206√2; with the plus it
   matches to 5 × 10⁻¹⁵.
3. **"Seven decimal places"** (article 2, intro) is six: `e^{π√58} − (396⁴ − 104) =
   −1.778 × 10⁻⁷`. Article 1 states the same fact correctly.
4. **"strict period-4"** (article 2, §5) is true for the example but not in general: the
   nibble-local ROL4 cycle is period 4 when every nibble has even Hamming weight and
   period 8 otherwise. The article's own frame-3 explanation gives the condition; the
   summary sentence drops it. This is exactly the correction the previous audit made to the
   "Parity Bifurcation Law".

Two further issues are worth a sentence each:

- **Theorem 1's "if and only if"** is generic, not universal. `0x3F986641` varies all four
  bit-planes yet admits `M = 0x2`; 440 of 19 118 rank-4 random signals did. The 0/F rule and
  the static-plane `2^{r+1}` expansion are exact.
- **The Wikipedia erratum** in article 2 does not reproduce: the current revision
  (`oldid=1376360006`) gives `32√2`, not `32/√2`.

And the BitWave-specific gap is the same one as last time: **the experiments are
numerically right but not executable as written.** Six instructions need translating
(§5). The brief's premise — that Gemini could not interact with the tool — is exactly
where the value is: the numbers could be checked, but the *recipes* were never run.

---

## 2. What reproduces

### Article 1 — binary symmetries

| claim | verdict |
|---|---|
| `292 = 4×73 = 100100100₂`; `73 = 1001001₂`; only 4/256 nine-bit words are `abcabcabc` | exact |
| Gauss–Kuzmin: strict 60.95 %, odd-part 94.40 % vs 60.72 / 94.01, `z = +0.21 / +0.73` | exact |
| `P(a ≥ 292) = 0.4932 %`; 1.958 % over four positions; `355/113` error 2.668 × 10⁻⁷ | exact |
| 7.982541 decimal digits and 26.517426 bits per term | exact |
| `π_M` errors and locked digits for M = 0, 1, 15, 16, 17 | exact, all five rows |
| M = 2 locks 74 binary bits with a 3.22-bit carry lag | exact |
| digit 142 is `3` in π₁₆, π₁₇ and π; row-5 glyphs `6829993` / `2317253` | exact |
| the 13 stationary islands, column for column | exact |
| Ramanujan 1913 letter identity to 1.62 × 10⁻¹⁷ | exact |
| `1/9801 = 0.\overline{000102…9799}` (98 skipped) | exact |
| `e^{π√58} = 396⁴ − 104 − 1.777867585 × 10⁻⁷`; first correction `−4372q`; second harmonic | exact |
| `g₅₈¹² = 9801 + 1820√29`; `9801² − 29·1820² = 1`; `u₅₈ − u₅₈⁻¹ = 198`; `396 = 2(…)` | exact |
| `k₅₈ = 2.5508 × 10⁻⁵`; `α(58) = 0.3183098886`; `α/(x(1+k²)) − √58/(4g₅₈¹²) = 2206√2` | exact (with `g₅₈¹²`) |
| `S(p−1) ≡ 1103p(−2/p) mod p³`, all 18 primes 5–73 except 11; `p⁵` lift at 5 | exact, 18/18 |
| Dwork `S(p²−1) ≡ p(−2/p)S(p−1) mod p⁶`; valuations 6, and 7 at p = 5 | exact |
| base-5 freezing: low digits `3403`, `23403`, `23403`; `1103 = 13403₅` | exact |
| partition parity: 5 003 odd to 10 000 (50.03 %); zero constant-parity progressions mod ≤ 12 | exact |
| `p(5k+4) ≡ 0 (5)`, `p(7k+5) ≡ 0 (7)`, `p(11k+6) ≡ 0 (11)` to 10 000 | exact |
| 1729 BCD: 7 ones, `7+9 = 16`, weight-7/9; four `digitsum × reverse` numbers | exact |
| 4-digit BCD baselines 73.32 / 21.91 / 15.59 % | exact |
| Ta(1)–Ta(6) BCD table; pooled 19/66 = 28.79 % | exact |
| E₁₇₂₉ points `P`, `Q`, `P±Q`, `2P`, `2Q`; all four rational cube sums | exact |
| rank ≥ 2: `ord(P mod 37) = ord(Q) = 9`, `|<P,Q>| = 27` with order profile (18, 8) | exact |

### Article 2 — constants and BitWave harmonics

| claim | verdict |
|---|---|
| BCD vs true hex: `0x396 = 918`, `0x18C = 396`, `0x9801`, `0x1103`, `0x26390`, `0x58` | exact |
| `99 = 1100011₂`; `85 = 1010101₂`; `255 = 11111111₂`; bit-1 plane of `0x18C` is 0 | exact |
| `396⁴ = 0x5B9C0D100 = 24 591 257 856`, 35 bits; `396^{4k}` ends in exactly `8k` zero bits | exact |
| `396^{4k}` Hamming density 27.1–40.4 %; no palindrome in any base 2–16 | exact |
| `j₂A = q⁻¹ + 104 + 4372q + 96256q²`; Fricke `4096/h₂`; `j₂A(i√58/2) = 396⁴` | exact |
| `k₅₈`, `α(58)`, `x₅₈ = 1/9801`, `396 = 2(u₅₈ − u₅₈⁻¹)` | exact |
| 1/π frames `S₀…S₃` (16 nibbles); residual leading zeros 0, 6, 13, 16; energies 722, 503, 443, 0 | exact |
| Experiment 1: every DC and `|X|` for the four BCD/hex words | exact |
| Experiment 2: `021A021A`, `0184FC61`, `039EFE7B`, DCs 5.88 + 9.13 = 15, identical AC bands | exact |
| Experiment 2 step 5: `062CE8C2` / `01437634`, DC 7.0 / 3.5, even bins zero | exact (with the mask idiom) |
| Experiment 3: linear-phase DFT, Nyquist null, odd-sequency WHT kills | exact |
| Experiment 4: `01725427` fixed point; `0396FC69 → 05AA05AA → 09C3F63C → 0` | exact |
| `0x396C69` zero-phase, pure-odd, `|X| = [45, 6, 0, 15, 0, 6]` | exact |
| `0396FC69` / `018CFE73` `|X₁|/|X₃|` = 1.27 / 7.91 | exact |
| the killed sequencies `{0,3,4,7}` (N=8) and `{0,3,4,7,8,11,12,15}` (N=16) | exact |
| the "sign changes ≡ 0 or 3 mod 4" parenthetical, for m = 3…8 | exact |
| Theorem 3 random closure: XOR doubling, De Morgan AC twins, pure-odd | exact, 500/500 |

---

## 3. The four corrections

### 3.1 The `1/292` block (article 1, §1.2)

The factorisation `1/292 = 7/(4·511)` is right; the binary numeral is not.

```
1/73  = 0.\overline{000000111}₂          (7/511)
1/292 = 0.00\overline{000000111}₂        = 7/2044
0.00\overline{000001110}₂                = 14/2044 = 1/146
```

The printed block is the same nine-bit cycle shifted two places, which doubles the value.
One-character fix: `000001110` → `000000111`.

### 3.2 The `1103` denominator (article 2, §1)

The text evaluates

```
α(58)/(x₅₈(1+k₅₈²)) − √58/(4 g₅₈^{−12}) = 2206√2
```

With the minus, `√58/(4g₅₈^{−12}) = √58·g₅₈¹²/4 ≈ 37 321`, so the left side is ≈ −34 201.
With `4g₅₈^{12}` the correction is ≈ 9.7 × 10⁻⁵ and the identity holds to 5 × 10⁻¹⁵:

```
α/(x(1+k²))              = 3119.755215725…
√58/(4g₅₈¹²)             = 0.000097130…
difference               = 3119.755118595… = 2206√2
```

The article uses `g₅₈^{−12}` correctly elsewhere (as the conjugate); only this denominator
needs the sign flipped.

### 3.3 "Seven decimal places" (article 2, intro)

`e^{π√58} = 24 591 257 751.999999822…`; `396⁴ − 104 = 24 591 257 752`. The gap is
`1.778 × 10⁻⁷`, so the two agree to **six** decimal places (the seventh digit differs).
Article 1 prints the same fact correctly as `−1.777868 × 10⁻⁷`, and §1 of article 2 gives
the correct residual chain `−1.59 × 10⁻¹⁶` after the first correction. Only the intro's
"seven" is off.

### 3.4 "Strict period-4" (article 2, §5)

For `A = 0x0396FC69` the walk is indeed

```
0396FC69 → 05AA05AA → 09C3F63C → 00000000 → 0396FC69
```

because every nibble has even Hamming weight, so `(I ⊕ R ⊕ R² ⊕ R³)A` broadcasts a zero
parity mask. Change one nibble's parity and the cycle doubles:

| seed | nibble parities | period |
|---|---|---|
| `0396FC69` | 0 0 0 0 0 0 0 0 | 4 |
| `0396FC6B` | 0 0 0 0 0 0 0 1 | 8 |
| `9E3761C8` | 0 1 0 1 0 1 0 1 | 8 |
| `84217BDE` | 1 1 1 1 1 1 1 1 | 8 |
| `FFFFFFFF` | 0 0 0 0 0 0 0 0 | 2 |

The general law is the previous audit's: **period ≤ 4 iff every nibble has even Hamming
weight; otherwise 8**. "Never freezes; strict period-4" should become "period 4 when every
nibble has even Hamming weight, otherwise 8" — or, if the sentence is meant only for
`0x0396FC69`, say "for this seed". The article's own frame-3 note already gives the reason,
which makes the summary sentence the only place the condition is missing.

---

## 4. Theorem 1's "if and only if"

Theorem 1 is right in its two exact parts:

- `M = 0x0` is the identity; `M = 0xF` is the centred negation, so both preserve every AC
  magnitude for **any** signal;
- if `r` bit-planes are constant across the samples, flipping any subset of them adds only a
  DC shift, so the invariant group has `2^{r+1}` masks. `0x018C` has one static plane
  (bit 1) and exactly `{0, 2, D, F}`.

The middle sentence — "for any generic signal where all four bit-planes vary … preserved if
and only if `M ∈ {0, 0xF}`" — is not true of every all-plane-varying signal. `0x3F986641`
varies all four planes and admits `M = 0x2`:

```
x       = 3 F 9 8 6 6 4 1
x ^ 2   = 1 D B A 4 4 6 3
|X[k]|  = 16.39 12.65 7.70 8.00 7.70 12.65 16.39   (both words)
```

Over 19 118 rank-4 random eight-nibble signals, 440 (2.3 %) had an extra mask — and 32 of
2 891 merely all-plane-varying signals did. The condition
needed is stronger than "all four planes vary": the four bit-plane DFT vectors must be in
general position, with no signed combination having the same norm as the all-positive one.
For an article whose selling point is exactness, "generically" should carry that caveat, or
the sentence should be stated as "the two universal masks are 0 and F; additional masks
require a static plane (or a rare spectral coincidence)".

---

## 5. The BitWave execution gap

Every number in the four experiments is right. The *instructions* are not BitWave
instructions, in the same way the previous report's were not. The pattern is consistent
enough to be a checklist.

| as written | what BitWave computes | what to write / do |
|---|---|---|
| `(x << 1) & 0xF` | `00000002` — a 32-bit shift, then a one-nibble mask | `(x & 0x77777777) << 1` → `062CE8C2` |
| `A >> 1` | `01CB7E34` — carries across nibbles | `(A >> 1) & 0x77777777` → `01437634` |
| `((x << 1) & 0xF) \| (x >> 3)` | `0072DF8F` | `((x & 0x77777777) << 1) \| ((x & 0x88888888) >> 3)` → `063CF9C3` |
| `expr: Z = A ^ log.(k-1)` | `Z` is derived; it cannot carry an expression, and `log.(k-1)` is a syntax error | put the expression on `B`, set the lane op to `xor`; name the previous row `log.A` / `log.Z1` |
| "the DFT monitor", "the FFT magnitude readout", "EvMax / OddMax" | there is no spectral readout | compute offline (the harness does) or add a readout |
| "the 4-bit wavetable engine" | the nibble is the unit; the register is 8/16/32/64/128/256 bits | say "4-bit nibbles"; the experiments use 16-bit and 32-bit registers |

Two of these are worth spelling out because they change what a reader sees.

**The per-nibble idiom.** The article's `((x << 1) & 0xF) | (x >> 3)` is the standard
portable rotate of a four-bit value. In a 32-bit register it is not that: `x << 1` shifts
the whole word, and `x >> 3` pulls high nibbles down. The mask form above is the same
transform, nibble by nibble, and it is one expression — no loop, no special primitive.

**The recurrence.** `Z` is the lane's derived output; the writable operands are `A` and `B`.
The article's `Z[t] = A ^ ROL4(log.(t-1))` becomes: lane op `xor`, `B` expression
`((log.Z1 & 0x77777777) << 1) | ((log.Z1 & 0x88888888) >> 3)`, with **Record** armed so
`log.Z1` exists. For the static fixtures below, `B = ROL4(A)` reproduces frame 1 directly;
the full cycle is shown as four free frames.

The absence of a spectrum readout is not a defect of the article's mathematics — it is a
gap between the article's vocabulary and the instrument's surface. The article says
"verify on the DFT monitor"; the honest instruction is "recompute the DFT offline, or read
the wavetable". The harness is the offline half.

---

## 6. What the instrument cannot show, and the article gets right anyway

This is the part worth keeping. The four theorems are correct, and the numbers behind them
are not guesses:

- **Theorem 2** (linear palindrome ⇒ linear phase and a Nyquist null for even N) is the
  standard Type I/II FIR argument; the three named words satisfy it, and the WHT half
  (`x[n] = x[N−1−n]` ⇔ every odd-popcount Hadamard coefficient vanishes) is exact.
- **Theorem 3** (half-wave NOT ⇒ odd harmonics, MSB-locked WHT, De Morgan twins) is exact;
  the random-pair closure passes 500/500. The `0x396C69` double symmetry
  (`|X| = [45, 6, 0, 15, 0, 6]`, zero imaginary part) is a genuinely pretty object.
- **The sequency claim** — the MSB-locked rows have sign changes ≡ 0 or 3 mod 4 — is not
  just an N = 8/16 coincidence; it holds for every m = 3…8 tested. The article states it as
  a parenthetical; it is a small theorem.
- **The Manim forensics** is the strongest single piece of work in either article. Every
  visual artifact in the frame — the yellow prefix ending mid-row-5, the green wave, the
  frozen `3` at digit 142, all 13 crisp islands — is reproduced from π₁₆, π₁₇ and π alone,
  and none of the islands matches true π. That is a complete explanation of a picture, not
  a coincidence.
- **The p-adic section** is exact including the parts that are easy to get wrong: 18/18
  primes, the `p⁵` lift at 5, the Dwork valuations (6, and 7 at 5), and the right-to-left
  base-5 freezing. The real-vs-p-adic duality is the article's best idea.
- **The rank proof** is valid: `P` and `Q` reduce to order 9, their mod-37 subgroup has 27
  elements with 18 of order 9 and 8 of order 3 (so `Z/9 × Z/3`, non-cyclic), and a cyclic
  rank-1 group cannot surject onto it.

---

## 7. The 43-constant audit

The negative conclusion ("nibble palindromes do not explain Ramanujan") is almost certainly
right, and the six raw binary palindromes it names (`15, 27, 33, 85, 99, 255`) are genuine.
Two things prevent independent reproduction:

1. **The list is not published.** The audit says "43 nontrivial constants" spanning the
   core Equation (44) constants, `396^{4k}` for k = 1…6, the sixteen rational 1914 series
   and Chudnovsky; the exact 43 are not enumerated, so `p = 0.829` (hex) and `p = 0.071`
   (BCD), and the expected counts `4.88` and `6.02`, cannot be recomputed.
2. **"Palindrome" means two different things.** The table's "palindromic nibbles" are the
   four 4-bit palindromes `{0x0, 0x6, 0x9, 0xF}`. The six named "hex nibble palindromes"
   (`0xA, 0xB, 0xC, 0xF, 0x55, 0xFF`) only work if "palindrome" means the whole hex string,
   in which case every single digit counts — and `0xB = 1011` and `0xC = 1100` are *not*
   4-bit palindromes. So the 43-constant list and the table are using two definitions under
   one phrase.

Neither point changes the conclusion; both would be removed by publishing the 43-row list
and fixing the definition to "4-bit palindromic nibble" throughout. The claim that "none of
`396`, `9801`, `1103`, `26390`, `58`, `396⁴` is palindromic in bases 2–16" is exact, and is
the part that carries the argument.

---

## 8. The Wikipedia erratum

Article 2's reference box says some tables, "including Wikipedia's Ramanujan–Sato article",
misprint the level-2 prefactor as `32/√2`. The current revision
([oldid 1376360006](https://en.wikipedia.org/w/index.php?title=Ramanujan%E2%80%93Sato_series&oldid=1376360006))
gives

```
1/π = 32√2 Σ s₂A(k) (58·455k + 1103) / (396⁴)^{k+1/2}
```

which is correct (`2√2/9801 · 396² = 32√2`). The misprint may have been fixed between the
article's writing and this audit, or the attribution may be wrong; either way the sentence
does not reproduce against the live page and should be dropped or pinned to a revision.
The article's own factor-of-two check is right.

Smaller: `e^{π√28} ≈ 255³ − 744` is only a two-decimal near-miss (0.0119 off), unlike the
six-decimal `e^{π√58}`; "happens to land on" is looser than the rest of the article's
language.

---

## 9. What is genuinely left to explore

The brief is right that there is more here than the article used. Four directions, in
descending order of how much they would add.

### 9.1 BitWave's native rotate is a different, longer sequencer

The article's `ROL4` is a nibble-local operation, expressible only through the mask idiom.
BitWave's own `rol(x, 4)` rotates the **whole register** by four bits — a different
operator with a different law. For `A = 0x0396FC69`:

```
0396FC69 → 3AF93AF9 → AC0553FA → C3C3C3C3 → 3FAAC055 → F93AF93A → 90396FC6 → 00000000 → 0396FC69
```

Period 8, not 4, and the words are new. The law is bit-plane parity: the recurrence
`Z_{t+1} = A ⊕ rol(Z_t, 4)` returns to `A` by `t = 8` iff every bit-plane of `A` has even
parity, and always by `t = 16` (because `Σ_{j<16} R^j = 0` in characteristic 2). Over 300
random seeds: 0 violations. The period can be 2 (`FFFFFFFF`), 8 (`0396FC69`), or 16
(`00000001`).

This is a genuinely BitWave-native theorem the article did not reach: the nibble-local
construction has period 4/8; the register-native one has period 2/8/16. A figure with the
two walks side by side would make the distinction visible.

### 9.2 The half-wave registers are one `band()` call

`0x0396FC69 = 0x0396 ‖ ~0x0396` and `0x018CFE73 = 0x018C ‖ ~0x018C`, so

```
A = 0x03960396   →  band(A, ~A, 4, 8) = 0x0396FC69
A = 0x018C018C   →  band(A, ~A, 4, 8) = 0x018CFE73
```

One expression, and it shows the construction is seed-independent: the "pure odd, EvMax
0.00" signature is a property of the transform, not of 396 or of BCD. The article is
explicit that it is constructing the register, so this is a simplification rather than a
correction — but it is the shortest proof that the contrast in §"Musical Contrasts" is
between two seeds, not two constants. It is also the same `band(A, ~A, 4, 8)` the previous
audit used for the φ/δS "half-wave" registers, which is a useful cross-reference.

### 9.3 `conj()` is the FFT bit-reversal the article discusses

Article 2 §3 explains the order-4 Fourier endomorphism and the fact that bitwise XOR is
diagonalised by the Walsh–Hadamard transform, not the DFT. BitWave already ships the
discrete object: `conj(x)` reverses the nibble order, and the **Bit-Reversal Prism** preset
reverses the full index (bit order inside each nibble, then the nibble mirror) — the
decimation-in-time permutation itself. The article never mentions it. A sentence connecting
§3's "order-4 endomorphism" to `conj` would turn a prose analogy into a preset the reader
can open.

### 9.4 The dual-radix framing already exists

The BCD-vs-hex distinction is the same "Base-16 (Y) × 4-bit (X) dual radix" that
[`BITWAVE-SEED-CALCULUS.md`](BITWAVE-SEED-CALCULUS.md) formalises. Citing it would give the
article's §2 a native vocabulary (`V → R` collapse, the two derivative ladders) instead of
inventing one. This is a framing win, not a correction.

---

## 10. Applied edits

These ten edits were applied to the two MDX sources on 2026-12-01 and the site was rebuilt;
the built pages now carry them, plus the two BitWave figures. One item is only partially
applied: the 43-row list is still not enumerated (that needs the author's original set), so
only the definition was clarified.

1. `000001110` → `000000111` in the `1/292` display (article 1, §1.2).
2. `4g₅₈^{−12}` → `4g₅₈^{12}` in the `1103` derivation (article 2, §1).
3. "to seven decimal places" → "to six decimal places" (or "to 1.8 × 10⁻⁷") in the intro.
4. "the register never freezes; instead, it locks into a strict period-4 harmonic
   sequencer" → "for this seed — whose nibbles all have even Hamming weight — the walk is
   period 4; an odd-weight nibble gives period 8" (article 2, §5).
5. Theorem 1: "if and only if `M ∈ {0x0, 0xF}`" → "the two universal masks are `0x0` and
   `0xF`; a static bit-plane expands the group to `2^{r+1}`, and a rare spectral coincidence
   can add a mask even when all four planes vary (`0x3F986641` with `0x2`)".
6. Replace the Wikipedia erratum with the verified `2√2/9801 · 396² = 32√2` check, or pin it
   to a revision where the misprint exists.
7. In the 43-constant audit, publish the list and use one definition: "4-bit palindromic
   nibble" = `{0,6,9,F}`.
8. In the experiment playbook, replace `(x << 1) & 0xF` with `(x & 0x77777777) << 1`,
   `x >> 3` with `(x & 0x88888888) >> 3`, `Z = …` with "put the expression on B, op xor",
   and `log.(k-1)` with `log.A`/`log.Z1`. The numbers stay exactly as printed.
9. Say "4-bit nibbles" rather than "4-bit wavetable engine" where the width matters.
10. Where the text says "verify on the DFT monitor", say "recompute the DFT offline" (or
    point at the harness); BitWave has no spectrum readout.

Nothing in this list changes a computed number. That is the point: the arithmetic survives,
and the corrections are about what the numbers are attached to.

---

## 11. Files

| path | what |
|---|---|
| [`tools/verify-ramanujan-bitwave.mjs`](../tools/verify-ramanujan-bitwave.mjs) | 79 BitWave/DSP checks + 9 findings; imports the shipped core and expression evaluator |
| [`tools/verify-ramanujan-series.py`](../tools/verify-ramanujan-series.py) | 116 series/number-theory checks; stdlib only |
| [`examples/ramanujan-convergence-wall.bitwave.json`](../examples/ramanujan-convergence-wall.bitwave.json) | the four 1/π frames and the XOR residual wall, 336-char link |
| [`examples/ramanujan-sequencer.bitwave.json`](../examples/ramanujan-sequencer.bitwave.json) | the corrected mask idiom on lane 1, the octave doubler on lane 2, the four cycle states as free frames, 426-char link |

The fixtures are canonical links of the files, built with
`node agent/cli.mjs deeplink --project <fixture> --base "file:///…/bitwave-v2.html"`.
The state behind them was read back through the core and the expression evaluator, not from
pixels. Both payloads are inside the 2 000-character budget with no dataset or expression
drop. Article 2 now uses the same two fixtures as its Figures 01 and 02.

![The corrected sequencer fixture in the instrument](research/ramanujan-sequencer.png)

> `examples/ramanujan-sequencer.bitwave.json` · 426-character link · width 32, free frame
> F1 (`0396FC69`) on the stage, the four cycle states in the legend. The headless state
> builder confirms lane 1 `B = 063CF9C3` (from the mask expression) and `Z1 = 05AA05AA`,
> lane 2 `Z2 = 021A021A`.

```powershell
node tools/verify-ramanujan-bitwave.mjs          # 79/79
python tools/verify-ramanujan-series.py          # 116/116
```
