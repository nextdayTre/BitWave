# The Breath as Constants

### Spectra, deltas and the offline recipe — the instrument holds the constant, not the animation

**Status:** author note (2026-11-30). Concept reference; no shipped change, no schema, toolset or GUI work. Companion to [`BREATH-AND-SUPERPOSITION.md`](BREATH-AND-SUPERPOSITION.md) (the derivation record and the object question) and [`BITWAVE-SEED-CALCULUS.md`](BITWAVE-SEED-CALCULUS.md).

> The beauty of the fixed-width and waveform system is that you have these constants as constants so it's like instead of the tool/GUI doing the delta breathing it's just a simple post-processing measure that anyone can do using the preset identities and whatever time/periodicity interval they desire.

**Thesis.** The breath is not a feature. A fixed width and a fixed 16-level alphabet make every preset a *known word with a known nibble table*, so the delta, the spectrum and the eight-count can be measured **outside** the instrument, from the identities, at whatever interval the analyst chooses. BitWave's job is to hold the constant — not to animate it.

---

## 1. Why this is a constant and not a computation

- A preset is a pure function of `(tableName, N)`: `TABLES.sine(n, j) = round(7.5 + 7.5·sin(2πj/n))` ([`src/core/ops.ts`](../src/core/ops.ts#L82-L102)). No state, no time, no randomness.
- The width is one of six values, so a preset family is at most six words. Every one can be written down and checked once.
- Therefore any derived measure — `Δ`, `|DFT|`, popcount, which step of the breath you are on — is a function of **two known words and an integer interval**. It is post-processing.

The corollary is the point of this note: **do not put the breath in the GUI.** A spectrum pane, a delta meter and a breathing animation would each re-implement something the constants already answer. If a number is needed it can be produced outside; if it must be *seen*, that is a report surface, not a control.

---

## 2. The constant sheet (256-bit demonstration pair)

`A = 0x18`×32, `B = 0xE7`×32 = `~A`. One period per byte: `1, 8, 1, 8 …` against `14, 7, 14, 7 …`.

### 2.1 The five operators

| op | `Z` | pop |
|---|---|---|
| `AND` | `0000…0` | 0 |
| `OR` | `FFFF…F` | 256 |
| `XOR` | `FFFF…F` | 256 |
| `ADD` | `FFFF…F` | 256 |
| `SUB` | `3030…3031` | 65 |

Truth counts `[00, 01, 10, 11] = [0, 192, 64, 0]`. Three distinct outputs from five operators, because `B = ~A`:

```
A + ~A = 2^W − 1          (and OR = XOR = ADD = all ones, no carry)
A − ~A = 2A + 1  mod 2^W  (the +1 is real; it lands on the last sample)
A & ~A = 0
```

### 2.2 The spectra (`|X|` normalised by `M = 64`)

| table | `k = 0` | `k = 32` | all other bins |
|---|---|---|---|
| `A` | `4.5` = 288/64 | `3.5` = 224/64 | exactly 0 |
| `AND` | — | — | all 0 |
| `OR` / `XOR` / `ADD` | `15` | — | exactly 0 |
| `SUB` | 97/64 | 95/64 | **1/64, flat** |

`A` is a Nyquist cosine — one period per byte, loop-closed, two bins and nothing else. `SUB` keeps the shape but its AC amplitude falls to 95/64 (**−7.4 dB**) while the word looks like a doubling; the `+1` puts a flat 1/64 into every bin (**39.6 dB** under the partial). That is a loop-point click, not a rounding error.

### 2.3 The eight-state byte family

`x → 2x + 1` rotates the two-bit pair through the byte. Popcount is 2 in every state.

| rot | byte | (hi,lo) | DC / span |
|---|---|---|---|
| 0 | `18` | (1,8) | 4.5 / 7 |
| 1 | `30` | (3,0) | 1.5 / 3 |
| 2 | `60` | (6,0) | 3.0 / 6 |
| 3 | `C0` | (12,0) | 6.0 / 12 |
| 4 | `81` | (8,1) | 4.5 / 7 |
| 5 | `03` | (0,3) | 1.5 / 3 |
| 6 | `06` | (0,6) | 3.0 / 6 |
| 7 | `0C` | (0,12) | 6.0 / 12 |

Envelope `7, 3, 6, 12`, then the same magnitudes with the polarity mirrored. Two-straddle states are the only offset cones (DC ≠ span/2).

### 2.4 The ratchet

| step | low bytes | saturated bytes |
|---|---|---|
| 0 | `18 18 18 18` | 0 |
| 1 | `30 30 30 31` | 0 |
| 8 | `18 18 18 FF` | 1 |
| 16 | `18 18 FF FF` | 2 |
| 256 | `FF FF FF FF` | 32 |

`pop(T(x)) = pop(x) + 1 − top_bit`: popcount never decreases, 64 → 256, and after exactly `W` steps every start is all ones.

### 2.5 The harmonic family and the gap coefficient

One width holds a **family** of sines, not one: `k = 1, 2, 4, 8, 16` cycles per table (periods 64 … 4 samples). The top rung `k = 32` is *not* producible by the preset formula — `sin(2π·32j/64) = sin(πj) = 0`, so it aliases to DC (all `8`s). The max-octane has to be written, not generated; that is why `18` is typed rather than chosen.

Doubling a table shifts every nibble one bit left, and the bit that leaves a nibble is its MSB. So the carries inside `A − ~A = 2A + 1` are the **sign plane** — `c_j = 1` iff `v_j ≥ 8`. Count them and you have the gap coefficient:

| table | samples ≥ 8 | runs | coefficient |
|---|---|---|---|
| `k = 1` | 33 | 1 | one lobe per cycle |
| `k = 2` | 33 | 2 | |
| `k = 4` | 33 | 4 | |
| `k = 8` | 32 | 8 | |
| `k = 16` | 30 | 16 | |
| `18`s (`k = 32`) | 32 | 32 | **1 per byte, every byte** |

Two things are exact: the **run count equals `k`** (one positive lobe per cycle), and the **ones count is `M/2` up to rounding** — 30 to 33, drifting because a sine sampled at different phases rounds against `7.5` differently. The max-octane is the unique row where the coefficient is *flat*: exactly one carry in every byte, all 32 of them.

The vertical axis is coupled to this. For `1, 8` the headroom is `−1 … +7`: at `+7` both samples cross `8` and the coefficient doubles to 2 per byte; at `+8` the `8` wraps to `0` and carries into the left neighbour — the offset stops being vertical and becomes a horizontal event. That is "you cannot move up the Y axis without augmenting the distribution", exactly.

The vector, then: fix the width, take each `k` in the family, and record the sign plane (or its per-byte popcount) per tick. That matrix is the data vector — integer, exact, and dependent on the 4-bit grid, so nothing outside this representation has it. It is also the square-wave shadow of the sine: a sign plane at `k` carries the odd-`1/k` Fourier series, which is why it reads as a separate algebra beside the value spectrum.

### 2.6 Place-value ratios and the `16 : 1` byte-gap leverage

Any repeating-byte register `BB…B` of width `W = 8k` factors into its byte times a geometric repunit:

```
0xBB…B = B × (2^W − 1) / 255
```

When comparing two repeating-byte waves, the width-dependent repunit `(2^W − 1) / 255` cancels completely — so their integer ratio is **exact and invariant at every width** (`8, 16, 32, 64, 128, 256` bits) and inside any byte-aligned band:

| pair | exact reduced ratio | decimal | bits (`log₂`) | base-10 (`log₁₀`) | share of `FF…F` |
|---|---|---|---|---|---|
| `E7… : 18…` | **`77 : 8`** | **`9.625×`** | `+3.27` bits | `+0.983` digits | `77/85` vs `8/85` (`90.6%` vs `9.4%`) |
| `81… : 18…` | **`43 : 8`** | **`5.375×`** | `+2.43` bits | `+0.730` digits | `43/85` vs `8/85` (`50.6%` vs `9.4%`) |
| `Sine : 18…` (`W → ∞`) | **`17 : 3`** | **`5.667×`** | `+2.50` bits | `+0.753` digits | `8/15` vs `8/85` (`53.3%` vs `9.4%`) |

Because `log₁₀(9.625) ≈ +0.983`, `E7…` is almost literally **one full base-10 order of magnitude (`+1` decimal digit)** larger than `18…` at every width (2 vs 3 digits at 8b, 19 vs 20 at 64b, 77 vs 78 at 256b).

This exposes the exact divergence between BitWave's **linear wavetable axis** and **exponential place-value axis**. On the canvas, `18` (`1, 8`, mean `4.5`) and `E7` (`14, 7`, mean `10.5`) have identical AC swing (`3.5`) and a `7 : 3` (`2.33×`) vertical mean ratio. Numerically, the high nibble inside each byte carries **`16×` the weight** of the low nibble (`16·1 + 8 = 24` vs `16·14 + 7 = 231`), stretching a `2.33×` mean shift into a `9.625×` integer jump. Rotating the same two-bit pair across the byte flips that leverage completely:

| rot | byte | `~` complement | waveform mean ratio (`~A / A`) | exact integer ratio (`~A : A`) | numeric jump |
|---|---|---|---|---|---|
| 0 | `18` (`1, 8`) | `E7` (`14, 7`) | `2.33×` | **`77 : 8`** | **`9.625×`** (`+0.983` dec digits) |
| 1 | `30` (`3, 0`) | `CF` (`12, 15`) | `9.00×` | **`69 : 16`** | **`4.3125×`** (`+0.635` dec digits) |
| 2 | `60` (`6, 0`) | `9F` (`9, 15`) | `4.00×` | **`53 : 32`** | **`1.6563×`** (`+0.219` dec digits) |
| 3 | `C0` (`12, 0`) | `3F` (`3, 15`) | `1.50×` | **`21 : 64`** | **`0.3281×`** (`−0.484` dec digits) |
| 4 | `81` (`8, 1`) | `7E` (`7, 14`) | `2.33×` | **`42 : 43`** | **`0.9767×`** (almost **1 : 1**, slightly *smaller*) |
| 5 | `03` (`0, 3`) | `FC` (`15, 12`) | `9.00×` | **`84 : 1`** | **`84.000×`** (`+1.924` dec digits) |
| 6 | `06` (`0, 6`) | `F9` (`15, 9`) | `4.00×` | **`83 : 2`** | **`41.500×`** (`+1.618` dec digits) |
| 7 | `0C` (`0, 12`) | `F3` (`15, 3`) | `1.50×` | **`81 : 4`** | **`20.250×`** (`+1.306` dec digits) |

`81` and `18` are the same Nyquist sine shifted by one nibble, yet inverting `18` multiplies the integer by `9.625×` while inverting `81` *shrinks* it (`42 : 43`) — purely because of which side of the `16 : 1` intra-byte boundary the `8` occupies. Similarly, on a 256-bit word, the leftmost byte alone carries `255/256 ≈ 99.61%` of the whole integer's magnitude. Factoring any contiguous band `[start, end)` as `V_local × 2^lo` (with `lo = 4(M − end)`, as surfaced by the strip band readout, D62) strips off that exponential rail position and recovers these exact width-independent local ratios anywhere along the register.

---

## 3. The recipe

1. **Choose the span.** A whole word, one byte, or any nibble span. The breath is a property of the span you pick; its period is `M/k` samples.
2. **Read the nibbles, MSB first.** That sequence is the waveform and the score at once ([`nibAt`](../src/core/registers.ts)).
3. **Measure per window.** DC = mean; AC = DFT magnitudes; for a pair, the sum and the difference; popcount; `Δ = Z − A` sample by sample.
4. **Repeat at the interval you want** — per tick, per bar, per edit. Nothing is stored and nothing drifts: the numbers are exact rationals with denominator `M`.
5. **Reproduce headlessly.** No browser, no pixels:

```powershell
node agent/cli.mjs compare_operands `
  --a 1818181818181818181818181818181818181818181818181818181818181818 `
  --b E7E7E7E7E7E7E7E7E7E7E7E7E7E7E7E7E7E7E7E7E7E7E7E7E7E7E7E7E7E7E7E7 `
  --width 256
```

`--width` defaults to 64; a 256-bit word needs it stated. For live states, `window.bitwave.getState()` / `getLog()` / `getDataset()` expose the same words, so a script never has to read the canvas.

---

## 4. Deferred: vectors to audio

The undeveloped downstream is additive synthesis: a table is one period, nibbles become partial amplitudes (or samples), and the operators become spectral transforms — `A & B` a harmonic gate, `A ^ B` a comb, `A + B` a carry-swept morph ([`SYNTH-MPE-DELTA-BRIDGE.md`](SYNTH-MPE-DELTA-BRIDGE.md#L41)).

It is worth stating, and **not worth building now**:

- It is a **projection**, not a control — the same category as the canvas and the strip. The word stays the truth (D50 Rule 1).
- It needs its own questions answered first: sample rate, partial count, phase convention, render path, and whether it is an export or a live preview.
- Prototypes belong outside the single file — the same pattern as [`PIPELINE-HANDOFF.md`](PIPELINE-HANDOFF.md) and the Harmor pipeline — precisely so the instrument's surface does not grow while the idea is still moving.

### What this note does not claim

The spectra above are of the **level sequence**. Audio spectra depend on how nibbles are mapped to partials and are a different projection; nothing in §2 predicts an audio result.

---

## 5. Non-goals (explicit)

- No spectrum view, no delta meter, no breathing animation in the GUI.
- No audio engine, no transport, no new schema, no toolset change.
- No "breath" state in the document. The constants are the interface.
- Any of the above, if wanted, gets its own note and its own decision — it does not ride along with this one.

---

## 6. References

- [`BREATH-AND-SUPERPOSITION.md`](BREATH-AND-SUPERPOSITION.md) — the derivation record, the author's words, the superposition/object question.
- [`BITWAVE-SEED-CALCULUS.md`](BITWAVE-SEED-CALCULUS.md) — `Λ_obs = M/2`, the ℤ₄ ladder, the `+1` null quantum.
- [`SYNTH-MPE-DELTA-BRIDGE.md`](SYNTH-MPE-DELTA-BRIDGE.md) — operators as spectral DSP, `DFT(Δ)`.
- [`CONSTRAINTS.md`](CONSTRAINTS.md) — model before view (D50); a projection is not the model.
- `src/core/ops.ts` (`TABLES`), `src/core/registers.ts` (`nibAt`), `agent/cli.mjs`.
