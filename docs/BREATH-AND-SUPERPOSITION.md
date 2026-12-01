# The Breath & The Superposition

### Composing wavetable shape from an always-achievable register state — and the pair that lets you see 1 and 0 at once

**Status:** author conjecture + verified arithmetic reference (captured 2026-11-30; updated 2026-12-01 for D60–D62). Companion to [`BITWAVE-SEED-CALCULUS.md`](BITWAVE-SEED-CALCULUS.md). The conjecture and §5.1–§5.10 remain design notes with no schema or toolset change; the playable pieces that landed from this line are the `Complement Pair` preset (D60), consolidated in-place `band()` (D61), and transient strip band selection (D62).

**Scope.** §1 quotes the author verbatim — it is the idea, and it should not be paraphrased away. §2–§4 are facts about the demonstration, verified against the DOM-free core and a 64-point DFT of the nibble table. §5 is the **superposition seed**: what already exists, and the questions a build would have to answer *before* it exists. §5 is deliberately left open.

---

## 0. How to read this

| section | kind | claim |
|---|---|---|
| §1 | conjecture | the author's words, preserved |
| §2 | verified | the 18/E7 demonstration, five operators |
| §3 | verified | the arithmetic and spectral consequences |
| §4 | verified + inferred | the two ends of one ladder |
| §5 | seed | superposition: open questions, not a spec |

Nothing in §5 is a commitment. Nothing in §2–§4 depends on the conjecture being true — those are properties of the register, and they hold whether or not the musical reading does.

**Tiers (D50).** §2–§4 are *invariant* consequences of the model (a nibble is a sample; `Z = A <op> B`). The four-state example, the face counts and the octave spans are *provisional* measurements of this build (`W ∈ 8…256`, `M = W/4`). Making an orbit a first-class object is **tier 2** — it changes what BitWave is — so it would need a decision entry and a migration. Nothing here is decided: this is a concept note in the same class as `SYNTH-MPE-DELTA-BRIDGE.md` and `BITWAVE-SEED-CALCULUS.md`, with no D-number.

**Vocabulary.** Terms this note uses that the repo names differently:

| here | repo | note |
|---|---|---|
| root | mode `k = 1` | one cycle per width; the `Sine` preset |
| top | mode `k = M/2` = `Λ_obs` | the Seed Calculus's spatial Nyquist horizon; the `18`s fill |
| face | — | one presentation of an orbit; not a repo term |
| orbit | — | the faces under a named symmetry. *Not* the `Vector Wavetable Orbit` preset, whose name is a patch title |
| seed | `R_W` | here: the one word a face set derives from. The Seed Calculus's seed is the analytic sine carrier — same word, different object |
| constellation | — | several seeds compared; not a repo term |
| routing table | the `routing` opener / source table | one row per written operand |
| frames view | the `frames` opener / card browser | one card per frame |

**Companion.** The breath/spectra half is also stated as a standalone, tool-independent recipe in [`BREATH-AS-CONSTANTS.md`](BREATH-AS-CONSTANTS.md): the constants, the offline measurement recipe at any interval, and the deferred audio direction. §2–§4 here remain the derivation record; the companion is the reusable half.

---

## 1. The conjecture, in the author's words

> Since the register width is dynamic it's like the sine wave of "18s" can be a geometric/harmonic constant.
>
> Instead of "decomposing" a complex shape/signal into sine/cosine waveforms like Fourier conjectured, I am thinking of both differentiating and composing shapes from this always-achievable register state.
>
> To use an example it's like a human lung or speaker cone expanding and contracting. Since Fourier proved you can de-compose a complex signal/shape, I'm approaching it from the perspective of a Sine/Cosine preset in a wavetable synthesizer being modulated iteratively - but cycling back to its initial state and recording the delta of that transformation as the modulation/expression/operation is carried out over time.
>
> The "Sine" button in our build is another vector of this idea but at a different scale. The reason the 18/E7 version is interesting is because of inner-nibble rotational deltas and polarity changes. The granular differentials that can be observed are very interesting to me especially considering the general breathing/amorphous concept I am intuiting. In general this idea is musical so as a musician it makes sense and its also just elegant/lovely.

The short form: **Fourier decomposes a shape into sines; this composes a shape from a state that is always reachable, and records what the composition does on the way round.** The rest of this note is what that sentence means arithmetically.

---

## 2. The demonstration

Lane 1, width 256, `A = 0x18` repeated 32×, `B = 0xE7` repeated 32×. Each nibble is one sample, so `A` is the level sequence `1, 8, 1, 8 …` and `B` is `14, 7, 14, 7 …` — **one period per byte**.

| op | `Z` | pop | nibble table | fate |
|---|---|---|---|---|
| `AND` | `0000…0` | 0 | all 0 | null — silence |
| `OR` | `FFFF…F` | 256 | all 15 | DC at full scale |
| `XOR` | `FFFF…F` | 256 | all 15 | same as `OR` |
| `ADD` | `FFFF…F` | 256 | all 15 | same as `OR` (0x18+0xE7 = 0xFF, no carry) |
| `SUB` | `3030…3031` | 65 | `3,0` ×31, then `3,1` | the only surviving wave |

Truth counts over the pair: `00:0, 01:192, 10:64, 11:0` (sums to 256). The `65` in the stage readout is the `SUB` popcount; it is also the first step of a much longer climb (§3.4).

---

## 3. What is operationally true

### 3.1 One identity, three outputs

`B` is not a second table — it is the bitwise complement of `A` (`0xE7 = 15 − 0x18` per nibble, docs' `~P`), so the five operators are closed forms:

```
A + ~A = 2^W − 1                    → OR = XOR = ADD = all ones, no carry
A − ~A = 2A + 1  (mod 2^W)          → SUB = 0x3030…3031
A & ~A = 0                          → AND
```

Five operators, three distinct words. The XOR ring-modulator is silent here for a reason: its carrier is the *exact* complement, so it produces DC, not sidebands.

### 3.2 The spectra

64-point DFT of the nibble table (`|X|` normalised by 64):

| table | k=0 | k=32 | other bins |
|---|---|---|---|
| `A` (18s) | 4.5 | 3.5 | exactly 0 |
| `AND` | — | — | all 0 |
| `OR`/`XOR`/`ADD` | 15.0 | — | exactly 0 |
| `SUB` | 97/64 | 95/64 | flat 1/64 everywhere |

Two things follow. `A` is **exactly a Nyquist cosine** — 4.5 DC, 3.5 amplitude, one period per byte — and it is loop-closed, so its spectrum is two bins and nothing else. `SUB` keeps the same shape but its AC amplitude *falls* to 95/64 (−7.4 dB) while the word value nominally doubled, and the identity's `+1` lands on the last sample: one LSB of non-periodicity at the loop point puts a flat `1/64` into **every** bin, 39.6 dB under the partial. That is a loop-point click in the textbook sense.

The −7.4 dB is the important one: at word level `2A+1` is a doubling; at sample level `0x18 → 0x30` folds the low nibble's overflow into the high nibble (`8→0`, carry `1`; `1→3`), so `(1,8)` becomes `(3,0)`. **Arithmetic does not respect the sample grid; bitwise operations do.** That is the "byte-gap" behaviour, stated exactly.

### 3.3 The Nyquist degeneracy

The `18`s fill is harmonic **32** of a 64-sample table (`M/2`, i.e. Nyquist — the Seed Calculus's `Λ_obs`) at every width — the ratio period:table is invariant, so width changes resolution and state space, not mode. At 8 bits the same literal is harmonic 1, the only width where the fundamental and Nyquist coincide.

Because 32 ≡ 0 (mod 4), the whole ℤ₄ quadrature ladder is the **identity** on this table:

```
rol(A, N/4) === A        rol(A, N/2) === A
```

So at Nyquist there is no phase left to differentiate — the sine is phase-blind. Everything still available is amplitude, DC and **bit position**. The author's attention landed on inner-nibble rotation because it is the only non-degenerate axis at that mode. That is degeneracy, not mysticism.

### 3.4 The breath: eight states, one byte per breath

`SUB` against `~A` is `x → 2x + 1` — a left shift with a `1` deposited at the LSB. (Operationally that means `B` must be re-derived as `~A` on every tick — an expression source — or the identity only holds for the first step.) At byte level the two-bit pair walks the byte:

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

Popcount is `2` in every state — air volume constant. The envelope is `7, 3, 6, 12` and then repeats **inverted** at rot 4: a four-count with a polarity mirror at the half, an eight-count to return the word. The two straddle states `(1,8)/(8,1)` are the only offset cones (DC ≠ span/2); the other six touch zero.

But the word does not return. Each eight-step breath deposits its `+1` and leaves one more byte saturated at the LSB end:

| step | low bytes | saturated bytes |
|---|---|---|
| 0 | `18 18 18 18` | 0 |
| 1 | `30 30 30 31` | 0 |
| 8 | `18 18 18 FF` | 1 |
| 16 | `18 18 FF FF` | 2 |
| 256 | `FF FF FF FF` | 32 |

So the **shape** is periodic at 8, the **state** is monotone to DC, and the recorded delta is the residue. `pop(T(x)) = pop(x) + 1 − top_bit`: popcount never decreases, 64 → 256, gaining one per step except when a `1` leaves the MSB. After exactly `W` steps the whole register is all ones, from any start.

Design consequence, available as one expression either way: `rol(x) + 1` deposits the quantum where it lands (a plateau grows); `rol(x + 1)` carries it along (a grain travels with the shape).

### 3.5 What the spectrum cannot see

`|DFT|` is invariant under rotation of the table, so `0x18…` and `0x81…` — the same pair, polarity swapped — have identical magnitude spectra. The inner-nibble rotational delta is therefore **exactly the information a magnitude spectrum throws away**. Recording the delta per step, rather than a spectrum, is not a preference: it is the only representation that keeps what is being looked at.

### 3.6 Four algebras in one operator menu

`AND/OR` are lattice operations on the bit-cube, `XOR` is group addition there (its characters are Walsh, not Fourier), `ADD/SUB` are ring operations, `rol/ror/conj` are permutations. Fourier's characters live on the value axis only, which is why it is the wrong sole frame: the menu is a cross-section of four algebras, and the conjecture composes *across* them.

---

## 4. The two ends of one ladder

| | `Sine` preset | `18`s fill |
|---|---|---|
| harmonic | 1 | 32 (Nyquist) |
| levels | 16 | 2 |
| DC / amplitude | 7.5 / 7.5 (centred on `0x8`) | 4.5 / 3.5 (off-pivot) |
| spectrum | bins ±1 | bins 0, 32 |
| ℤ₄ ladder | all four rungs distinct | identity |

They are the same seed family at opposite ends of the table's band. In a 64-sample table, the only loop-closed single modes with a *live* quadrature ladder are `k = 1` and `k = 2`; every other divisor is a multiple of 4 and phase-dead. **So the interesting middle is not reachable by one pure mode — it needs composed tables**, where the ladder has something to differentiate and carries still fire. That is the actual conjecture space: superpose, then differentiate the superposition.

---

## 5. The superposition seed

### 5.1 The author's words

> I have always thought "superposition" as it relates to The Bitwave tool could be very simple and useful as either a designated button/function. Since we have the lanes and frames system already configured it's basically like a shorthand way to copy a frame/lanestate and then invert it against the original for differential analysis that you can see simultaneously.
>
> Again it's like a plain-english and sound-designer mentality of "1 and 0 at the same time" being congruent to "Osc A Sine and Osc B Cosine playing at the same time".

> **Author correction (same session).** "When I said 'sine and cosine at the same time' it's me not literally thinking math. I should have said 'Sine and Inverted Sine at the same time'." Read §5 as *a wave and its inversion*, not as two independent tables.

### 5.2 The pair, in plain terms

A register is classical: one word, one value per nibble. "1 and 0 at the same time" cannot be a *state*. It can be a **pair** — and the complement pair makes the phrase literal, because at every bit position exactly one of the two frames is `1`:

```
A & ~A = 0          bit-for-bit disjoint
A ^ ~A = 2^W − 1    one is 1 wherever the other is 0
```

That is a *differential pair* in the audio sense:

```
A + ~A = 2^W − 1    the sum: all AC cancels, the pedestal remains
A − ~A = 2A + 1     the difference: the signal doubled, plus one LSB
```

Because the nibble is unsigned, "silence" is not `0` — it is a flat line, and a wave plus its inverse is exactly that: a constant at full scale, no AC. The difference is the doubled wave, and the `+1` is the quantum the complement identity leaves behind — the same identity your `3030…3031` came from, one table over.

One caution on the word "invert": upside-down (level complement, `~`) and half-a-cycle-shifted (`rol(A, N/2)`) are different partners. The first is the polarity flip on a level display, and it is the one the 18/E7 demo used. The second is a phase shift — the ℤ₄ ladder's 2nd rung — and it is the *identity* for any table whose period divides half its length, including the 18s.

### 5.3 Correlated vs independent — the fork

Two different things wear the same word:

1. **Correlated** — a wave and its inversion. This is §5.1: one table, a second presentation, a simultaneous view. It adds no entropy, so its value is the *comparison* (the flat sum, the doubled difference), not the derived frame.
2. **Independent** — two genuinely different tables. That is a real second dimension, and it is what `lerp` and two lanes already do — a neighbouring feature, not the one described in §5.1.

The correlated relation should be the first one built. It is the cheap one, it needs no mix law, and it is the one that makes "1 and 0 at the same time" literal. A button is one surface of it, not the thing itself.

### 5.4 "Invert" is not one operation

| partner | expression | with `A` | at k=32 (18s) | at k=1 (Sine) |
|---|---|---|---|---|
| value mirror | `~A` = `15 − h` | `A + ~A = 2^W − 1`, saturation | live | live |
| value negation | `anti(A)` = `(16 − h) mod 16` | per-nibble 16 with ripple carries (Seed Calculus §3.2) | live | live |
| phase inversion | `rol(A, N/2)` | ≈ `~A` except at the `7.5` rounding node (`F1 ^ rol(F1,N/2) = 0F…0F`) | **identity** | live |
| quadrature | `rol(A, N/4)` | +cos, the ℤ₄ rung | **identity** | live |
| time reversal | `conj(A)` | nibble palindrome; on a uniform table a one-nibble rotation | ≈ a rotation | live |

For a *sine + inverted sine* pair the answer is the value mirror `~`: it is the upside-down flip, it exists for every table, and it is the same operator the 18/E7 demo already used. The phase shift is a different partner (the ladder's 2nd rung), and for the 18s table it is the identity — so it cannot serve as the "inverted" view there.

### 5.5 What already exists

`lanes` (one `Z` per lane), `dup`/delete, the per-pane `copy to…` menu, the 3-D split pair, routes and free frames, expressions (`~`, `rol`, `anti`, `conj`, `lerp`) — so `~A` can drive a second lane's operand — and **Record**, which logs all `3L` frames per settled tick. That makes a *hierarchical* version of the pair expressible today: one frame literal, the other `~A`, both visible. What is not expressible is the peer version (§5.7) — a route is the only *stored* relation and it is directional; a loop can be closed only as a delayed read, one tick apart.

### 5.6 Open questions (pre-build)

1. Where is the pair declared — the frames view, the routing view, or a new relation row? (§5.7)
2. When either face is edited, which one is the seed — the one just edited, or a pinned one?
3. View only (split), or also a derived difference lane (`A − ~A`)?
4. Show the exact difference (`2A + 1`) or the ideal doubling (`2A`, quantum dropped)? The `+1` is real and visible.
5. What is recorded — both frames (already the case) — is that the score, or is the difference frame also wanted?
6. Does the view want the *pair* (two panes) or the *disjointness* (one pane, bits coloured by which frame owns them)?

### 5.7 Entanglement, not follow (author refinement, same session)

> "Follow" the first frame is the wrong term — the current Bitwave Lanes build doesn't facilitate proper "entanglement" where both positions are equal under the order of the expression/formula/operand. […] the split lanes view is an immediate demo of the functional concept but it's not necessarily the most powerful/evergreen one. Our routing and frames menus may just need a better/stronger communication layer.

The correction is structural, not verbal. A route has a direction — `from → to`, one side computed, one side written. That is a **derivation**, and any pair built from it has a master and a servant, which is exactly what "follow" names. A peer relation is not an edge; it is an **invariant shared by two positions**.

The engine is less one-directional than that sounds. A loop can already be closed: the closing edge is classified as delayed (`markDelays`) and the reading side takes the previous snapshot (`z⁻¹`, `log.<frame>` — [`FREE-FRAMES.md`](FREE-FRAMES.md#L74-L84)). So mutual coupling exists today, but **one tick apart** — one frame is always reading the other's past. What is missing is a *same-tick* symmetric relation: both faces computed from one seed, neither reading the other's history. That is the precise gap, and it is a model gap, not a view gap.

The test for a legitimate peer is algebraic: the partner map must be its own inverse.

```
T(T(A)) = A          (an involution, order 2 — and a bijection)
```

Then neither side is privileged, and the expression reads the same in either direction: `B = ~A` and `A = ~B` are one statement, not two. `entangled(A, B)` is symmetric; `B := ~A` is not. The involutions already in the expression layer:

| map | expression | `T²` |
|---|---|---|
| level mirror | `~A` | id |
| value negation | `anti(A)` | id |
| nibble palindrome | `conj(A)` | id |
| half-cycle shift | `rol(A, N/2)` | id |
| full bit reversal | Bit-Reversal Prism | id |

`rol(A, N/4)` is *not* one of them — it has order 4, so quadrature is the same idea with four faces rather than two. Worth keeping the distinction: **involutions give pairs whose expression reads the same from both ends; the ℤ₄ ladder gives quartets.** A pair can also fall out of a longer cycle when the seed's own symmetry makes the orbit size 2 — that is the `18/81` case, and it is why the relation and the expression have to be separated (§5.8).

Because `T² = id`, the pair has **one degree of freedom, not two**. There is a seed and an orbit: the seed is the frame you edit, the orbit is `{A, T(A)}`, and the two frames are two presentations of that orbit. That is the "bijective seed/state expression", and it is also the vessel of the Seed Calculus — `A` outer radius, `B` inner cavity, `Z` the surviving shell residual ([§2](BITWAVE-SEED-CALCULUS.md#L72-L75)). The pair is two surfaces of one vessel, not a source and a copy.

Two consequences for the communication layer:

1. **A copy is the wrong primitive.** `copy` makes two words; an entangled pair is one word with two faces. Duplicating a lane gives the demo (§5.5) but not the object.
2. **The model has no symmetric edge.** The routing note's ladder is `copy → reference → send` ([§3](ROUTING-IO-MODEL.md#L173-L185)), and its own open question is exactly "is a route a copy, a reference, or a send?" ([§5](ROUTING-IO-MODEL.md#L207-L214)). A pair is none of the three — it is an involution, and an involution has no direction to encode. The routing table has no notation for it because there is no record *type* for it: a model gap surfacing as a view gap (D50 Rule 1). The frames view has the same gap — one card per frame cannot say "these two are one thing" — which is evidence about the projection, not a request to the renderer.

Neither is a maths problem. The document already carries relations (routes); it just has no *symmetric* one.

### 5.8 Object-level: the constellation (author leaning, same session)

> I feel like object-level is better in the long run but not just because of the N Faces, but also because of the 18/81 or what I would playfully call the "Octal-Maximum" scaling of our sine wave shape for each register width. […] it seems like "pairing" is a limitation compared to what can be done. […] you could get entanglement/differentiation against multiple register-states (18 sine, and 81 sine, and preset sine, and inverse preset sine).

The 18/81 case is sharper than "a pair". The two words are one seed under a nibble-order swap, and the number of distinct faces turns out to be a property of the *seed*, not of the operator. Verified at 256 bits:

| seed | distinct nibble-rotations |
|---|---|
| `18`s fill | **2** — `1818…` and `8181…` |
| `Sine` preset | **64** — one per sample |

```
rol(18s, 4 bits) = 81s        rol(81s, 4 bits) = 18s
```

So "N faces" is not a parameter to choose; it is a symmetry fingerprint to discover. The extremal seed keeps exactly two faces at every width; the sine's count equals its sample count for `M ≥ 4`. (At 8 bits the preset degenerates — both samples round to `8`, so the root is a constant with one face. It is also the width where root and top coincide.) A pair hard-codes `N = 2` and throws that away.

**What the pair means (author, same session).** The `Sine` preset is the **root** — one cycle spans the whole width. The `18`s fill is the same sine at **maximum speed** — `M/2` cycles, two samples per cycle — the fastest cycle that still keeps a sine's identity, which is what "Octal-Maximum" names. So `18/81` are the top note's two phases, 0° and 180°.

The width sets the span between root and top: `log2(M/2) = log2(W/8)` octaves — **0 at 8 bits** (root and top are the same object, the only width where they meet) up to **5 at 256 bits**. And the number of distinct phase faces halves at each octave up:

| mode | period (samples) | distinct phases | relative |
|---|---|---|---|
| `k = 1` (root) | `M` | `M` | — |
| `k = 2` | `M/2` | `M/2` | 1 octave up |
| `k = 4` | `M/4` | `M/4` | 2 octaves up |
| … | … | … | … |
| `k = M/2` (top) | 2 | 2 | `log2(M/2)` octaves up |

So the octave ladder is also a ladder of face counts: `M, M/2, …, 2`. The higher the note, the fewer distinct phases it has — until the top note is just the pair `18/81`.

There is an exactness asymmetry too. The top note is *exactly* representable at every width — two samples, no approximation — so its shape is width-invariant. The root is a sampled sine: it improves as the width grows (the Seed Calculus's `W → ∞` convergence to `8888…`, §5.3). Same wave, different fidelity. A constellation holding both ends will therefore not scale uniformly: a width change rewrites the root face (centre-pinned `remapNibbles`) but leaves the top face's shape intact.

Two multiplicities must not be conflated:

- **Orbit** — many presentations of *one* seed (`18/81`; `sine/~sine`). No new information: the AC magnitudes are the same on every face — rotation leaves the spectrum untouched, and the level mirror negates the AC while moving DC to `15 − mean` (§3.5). It is a view.
- **Constellation** — several *different* seeds held together (`18s` and `sine`). That is where differential information lives, because the members are not related by symmetry.

The four states named above are a constellation of two two-face orbits; pairing is the degenerate case of one orbit with two faces.

One correction to §5.7: `18/81` is a pair whose generating map is *not* an involution. It has order 2 on this seed but order 64 on the state space, so the expression cannot be written the same way from both sides (`rol` one way, `ror` the other). The relation is symmetric even though the expression is not — which is the second argument for an object: an object stores the relation, an expression forces a direction.

A consequence: the object must carry the **group**, not just a list of faces. Four frames with a label are what exists today; seed + named symmetry is the thing that can derive faces and keep them from drifting. Seeds × faces in the frames view, membership in the routing table — presentation follows the noun.

**Decision (author, same session): derived, for now.** The face set is computed from the seed and the named symmetry; pinning a face is deferred. Two consequences are document questions, not maths. A derived face has no `F`-key, so it either stays ephemeral (a view) or is materialised on demand into `F1`–`F16`. And a width change rewrites the seed, so the derived faces change with it — the top face's *shape* survives, the root's does not (see the exactness asymmetry above).

### 5.9 Coherence with the existing notes

| note | what this note leans on | what it adds |
|---|---|---|
| [`CONSTRAINTS.md`](CONSTRAINTS.md) (D50) | the three tiers; Rule 1, model before view | tier tags in §0; the gap posed as a model question, notation as evidence |
| [`ROUTING-IO-MODEL.md`](ROUTING-IO-MODEL.md) | M0 copy / M1 reference / M2 port graph; §5.1 copy vs reference vs send | the ladder is entirely directional; a pair is a fourth kind — an involution — that the ladder does not list |
| [`FREE-FRAMES.md`](FREE-FRAMES.md) | `F1`–`F16` names, labels, unified ports, delayed cycles; Record captures every frame | free frames are the natural home for a seed; mutual reference already exists one tick apart; derived faces need a document rule |
| [`BITWAVE-SEED-CALCULUS.md`](BITWAVE-SEED-CALCULUS.md) | `Λ_obs = M/2`; the V→R vessel (`A` outer, `B` inner, `Z` shell); the ℤ₄ ladder | "top" is `Λ_obs`; face count is the period `M/k`; the octave span is `log2(Λ_obs)` |
| [`SYNTH-MPE-DELTA-BRIDGE.md`](SYNTH-MPE-DELTA-BRIDGE.md) | operators as spectral DSP; `DFT(Δ)` | the pair's sum is the constant reference; its difference is `2A + 1` |
| [`AGENTS.md`](../AGENTS.md) | one core; state is truth; Record is transient | nothing shipped — no schema, toolset or artifact change |

**Not decided here.** No D-number, no schema field, no agent surface. A build would need, in D50's order: (1) a **model** answer — a symmetric edge, or a seed/face object; (2) a **document** answer — are faces stored or derived, and does an older build ignore the new field or refuse the document; (3) a **view** answer — seeds × faces in the frames browser. The share budget (`SHARE_MAX_CHARS`), the agent state shape and the Record row set follow those three, not the other way round.

### 5.10 The unary row is the generator set (author observation, same session)

The `UNARY` row (`SHL`, `SHR`, `NOT`, `FOLD`, `BSWAP`) is a one-operand transform menu — the counterpart to `A <op> B`. The `amount` (1/2/4/8) is the step shared by those shifts and by the LFO, and the LFO does not accumulate: each tick rewrites the operand from the snapshot taken when it started, rotated by `t · amount` bits. So the amount *is* the orbit step, and the face count is `period / gcd(period, step)`:

| focused table | step 1 | step 2 | step 4 | step 8 |
|---|---|---|---|---|
| `18`s (period 8 bits) | 8 | 4 | 2 | **1** |
| `Sine` 256 (period 256 bits) | 256 | 128 | 64 | 32 |

At step 8 the `18`s rotates by exactly one byte and lands on itself. Nothing cancels; the word is a fixed point of the operation. Three different "stills" are now distinguishable:

| still | mechanism | invariant |
|---|---|---|
| word | the step is a multiple of the table's period | the word |
| pair | `NOT` swaps seed and partner | the set `{A, ~A}` |
| sum | `A + ~A = 2^W − 1` | the sum — the audio-cancellation case |

The orbit *type* follows the generator: `NOT`, `FOLD` and `BSWAP` are involutions (two faces); rotation is cyclic; `SHL`/`SHR` are lossy (a transient with no return). So the object should hold `(seed, generator, step)` and derive the faces — and a future `copy to…` action should offer a generator rather than hardcode `~`.

Workflow note: a manual unary click stops the LFO, rewinds the operand to its base snapshot and then transforms *that* — so the op applies to the seed, not to the rotated view. Stopping the LFO likewise restores the base in the rotate/slide modes; the sweep is non-destructive.

### 5.11 Proportional addressing: the generator is positional (author framing, same session)

> The major part of the open question and the generator is actually being able to reference the register-bit positions for proportional/band-limited expressions and operands. […] we'd benefit from adopting this perspective when it comes to the gestalt of The Bitwave tool vs one stage of an iterative design.

The generator is not another algebraic op on the whole word. It is a **position**: a span of bit positions addressed *proportionally*. Three pictures say the same thing:

- the golden section, `a : b = b : (a + b)` — a division of one length that is its own remainder;
- the means/extremes diagram, `a : b :: c : d` with `a·d = b·c` — the invariant a proportion keeps under scaling;
- the register pair, where the difference and the sum (`2A+1`, `2^W−1`) are the two-term version of the same question.

The Seed Calculus already writes the vessel as two radii of one length (`A` outer, `B` inner, `Z` the shell); the golden diagram is that picture with the shell as the remainder. And the golden section is a fixed point of divide-and-add — the remainder keeps the whole's proportion — which is why the proportional reading and the carry reading are the same question at different scales: in the register, ADD is where the remainder becomes a carry.

What already exists: `nib(A, j)` (one position), `fold` (XOR against a position ramp — the one primitive that already uses position as a value), `tap`/`tapb` (position → normalised value), the expressor's *nibble-span target region* ([`ROUTING-IO-MODEL.md`](ROUTING-IO-MODEL.md#L186-L205)), and the span-is-a-partial-band reading ([`SYNTH-MPE-DELTA-BRIDGE.md`](SYNTH-MPE-DELTA-BRIDGE.md#L48-L49)). In-place horizontal banding is shipped as **`band(word, start, end)` / `band(base, over, start, end)`** (D61, `0 ≤ start ≤ end ≤ N/4`, keeping every nibble in its physical X-axis slot and allowing empty endpoints for full-register sweeps), paired with transient `[start, end)` strip selection and local-to-the-band `03 // OPERATE` (D62).

What remains open is the **span operand** — a *writable* region — and the **ratio generator**, a split by a proportion of `M` rather than by a count.

The model question is D50-shaped. A span is *narrower* than `N`, so it is a value of a different width — the mirror of the open "a frame wider than `N`?" question in [`CONSTRAINTS.md`](CONSTRAINTS.md#L42-L52). That is the thing to settle before any object work, and it is a tier-2 question about the one-shared-width commitment.

`band` is the read half of that question and changes no state, schema or UI. The writable half is what would.

---

## 6. What would falsify this

- The breath's eight-count turning out musically inert once driven by a clock.
- The correlated pair adding nothing analytical over the single lane (i.e. the `+1` being the only content).
- The composed-table middle collapsing back to a single mode the same way `k = 32` does.
- The whole reading failing on a table whose values are not symmetric — the 18/E7 case is unusually legible because it is maximally degenerate.

---

## 7. References

- [`docs/BITWAVE-SEED-CALCULUS.md`](BITWAVE-SEED-CALCULUS.md) — ℤ₄ ladder and exact closure (§3), `~P` complement sum and the `+1` null quantum (§3.2), `Δ_t = H ⊕ log.H` (§4.2), otonal/utonal pitch duality (§5).
- [`docs/SYNTH-MPE-DELTA-BRIDGE.md`](SYNTH-MPE-DELTA-BRIDGE.md) — operators as spectral DSP (§2), `DFT(Δ)` as measurable spectrum (§4).
- [`AGENTS.md`](../AGENTS.md) — Record is transient, in memory only, not in the project or link.
- `src/core/expression.ts` — `rol`, `ror`, `conj`, `anti`, `lerp`.
- `src/core/presets.ts` — `tableHex`, `Vector Wavetable Orbit`, `Bit-Reversal Prism`.
