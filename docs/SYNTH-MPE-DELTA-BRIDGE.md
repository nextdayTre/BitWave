# BitWave → Synth Pipeline, Delta Impact Dipoles & MPE Base-10 Decoder

**Status:** Evergreen concept & visual math reference (captured 2026-11-17; no shipped code, schema, or GUI change).  
**Related in BitWave:** [`COLOR-PHASE-AXIS.md`](COLOR-PHASE-AXIS.md) (§7 carry-chain & $\Omega(U)$ octave winding), [`ROUTING-IO-MODEL.md`](ROUTING-IO-MODEL.md), [`DATASET-LIFECYCLE.md`](DATASET-LIFECYCLE.md), [`spike/multiband-expressor.html`](../spike/multiband-expressor.html).  
**Related in `Harmor_research`:** [`docs/research/mp3_lab/SESSION_NOTES.md`](../../Mr_Professional_Esq/Harmor_research/docs/research/mp3_lab/SESSION_NOTES.md), [`workbench/planes.py`](../../Mr_Professional_Esq/Harmor_research/workbench/planes.py), [`workbench/reaper_plane.py`](../../Mr_Professional_Esq/Harmor_research/workbench/reaper_plane.py), [`instrument/mpe.py`](../../Mr_Professional_Esq/Harmor_research/instrument/mpe.py), [`instrument/clip.py`](../../Mr_Professional_Esq/Harmor_research/instrument/clip.py).

---

## 0. The One-Minute Visual Summary

A single BitWave transition (from frame $A$ to $Z = A \oplus B$, $A + B$, $A - B$, or a rational expression step $U \bmod 2^N$) produces **four separate, non-colliding streams of information**. Instead of squeezing everything onto one axis, each stream maps cleanly onto its own audio or MIDI/MPE dimension:

| BitWave Signal | What It Measures | Synth Pipeline Target (`Harmor_research` / `mp3_lab`) | MPE Piano-Roll Target (`instrument/mpe.py` + `clip.py`) |
|---|---|---|---|
| **Modular nibbles ($Y$)** | Visible wave `0..15` ($U \bmod 2^N$) | Partial amplitude `amps[P, C]` or audio spectrogram `Y` | Base pattern / spectral timbre of the voice |
| **Unwrapped winding ($\Omega(U)$)** | How many doublings past $2^N$ ($\log_2(U / 2^N)$) | Partial pitch plane `pitch_oct[P, C]` | **MIDI Note + MPE Pitch Bend** (Semitone/Cents & Base-10 ruler) |
| **Color-phase angle ($\theta_j$)** | `0`-Blue / `50/50`-Green / carry-Red hue | `APIC` Cover-Art Color-by-Number (`cover_codec.py`) | **Note Color + MPE CC74 (`slide`)** |
| **Delta impact dipole ($\Delta = Z - A$)** | Paired min/max transition poles + `DFT(Δ)` resonance | Slot attack/accent envelope or `conditioning.py` modulation | **MIDI `velocity` + MPE `pressure`** (Aftertouch) |

![BitWave to Synth Pipeline and MPE Decoder Architecture](diagrams/bitwave-synth-mpe-bridge.svg)

---

## 1. Visual Math Reference (Computed From Real 64-Bit Vectors)

All four charts below were computed directly from BitWave's 64-bit boot sine wave (`A = 0x8ADEFEDA85210125`, `n = 16` nibbles, left = MSB `j = 0`, right = LSB `j = 15`).

![BitWave Visual Math Reference: Carry Dipoles, Delta Resonances and Octave-Decade Decoder](diagrams/delta-impact-resonance.png)

---

## 2. BitWave Frames as Synth Pipeline Inputs (Without Changing BitWave's GUI)

BitWave already exposes headless state via `window.bitwave.getState()`, `window.bitwave.getDataset()`, `window.bitwave.getLog()`, and `node agent/cli.mjs state --json` ([`AGENTS.md`](../AGENTS.md)). That means an external Python script in `Harmor_research` can consume BitWave frames as a deterministic source without modifying BitWave's UI.

### Mode 1 — Spectral Bank (`BitWave → workbench/planes.py → JSFX / PartialsRTSynth`)
In `Harmor_research`, `workbench/reaper_plane.py` exports 32-bit IEEE float stereo dual-planes (`DEFAULT_PARTIALS = 516`, `DEFAULT_COLS = 512`): **Channel 0 = `amps[P, C]`**, **Channel 1 = `pitch_oct[P, C]`**.
* **Dimensional alignment:** At `256`-bit width (`64` nibbles/frame), stacking all `8` BitWave lanes (`Z1`–`Z8` or `A`–`P`) gives **`8 × 64 = 512` nibbles** — fitting straight inside Harmor's `516`-partial grid (or `2 × 256 = 512` individual bits). Time columns `C` come directly from `getDataset()` rows or `getLog()` recorded ticks.
* **Orientation rule (MSB = Bass, LSB = Air):** Mapping `j = 0` (MSB) to low partial `p = 0` and `j = n - 1` (LSB) to upper partials mirrors the polar geometry in [`COLOR-PHASE-AXIS.md`](COLOR-PHASE-AXIS.md#L75-L78): flipping high bits shifts fundamental weight, while LSB motion adds high-frequency shimmer.
* **Pitch plane from carry & overflow:** Feeding local carry ripple $\tilde{r}_j$ and octave winding $\Omega(U)$ into `pitch_oct[P, C]` causes bitwise carries and overflows to detune the exact partials where carries rippled.
* **Operators as spectral DSP:** `A & B` acts as a harmonic gate, `A ^ B` as a bitwise comb filter, and `A + B` as a carry-swept partial morph.

### Mode 2 — Spectrogram Archive (`BitWave → docs/research/mp3_lab/`)
In `mp3_lab` (`synth_grid.py` + `cover_codec.py` + `archive_backend.py`), each state or dataset step becomes an equidistant $\Delta T$ time slot on a master WAV/MP3 timeline with ID3 `CHAP` chapters (aligning directly with the step-process vision in [`DATASET-LIFECYCLE.md`](DATASET-LIFECYCLE.md)):
* **Audio spectrogram (`Y`):** Plots the `0..15` nibble wave (or monotone spline from `src/core/spline.ts`) across time so any spectrogram viewer (RX11, Wave Candy, Audacity) shows the readable trace directly.
* **Cover art (`APIC` via `cover_codec.py`):** Stores the unwrapped Color-Phase hue wheel $\theta_j$ in JPEG-resilient `8×8` macro-blocks — so the audio keeps the modular $\bmod\, 2^N$ shape while the cover art preserves the unwrapped carry and overflow state that modular truncation discards.

### Mode 3 — Nibble-Band Expressor as a Spectral Filter
As noted in [`ROUTING-IO-MODEL.md`](ROUTING-IO-MODEL.md#L186-L205) and prototyped in [`spike/multiband-expressor.html`](../spike/multiband-expressor.html), a contiguous nibble span `[start, end)` operates identically to a spectral partial band `[f_lo, f_hi]` in `conditioning.py`, allowing deterministic BitWave expressions and sidechains to sculpt sub-bands prior to synthesis.

---

## 3. Carry-Chain Dipoles: Why Overflow Produces Two Min/Max Impact Points

### Intuitive Picture First
Imagine a row of 16 vertical sliders (`j = 0` MSB on the left, `j = 15` LSB on the right), each reading `0..15`. When you add $B$ to $A$ (`Z = (A + B) mod 2^N`):
1. Wherever $a_j + b_j + c_{j+1}$ stays below `16`, the slider simply moves **up** by $b_j$.
2. The moment a nibble crosses `16`, it **wraps around (`-16`)** and kicks **`+1`** to its neighbor on the left.
3. If that neighbor is also near `15`, the `+1` triggers a domino chain moving leftward (`carries = 1, 1, 1...`). Inside that chain, every slider gets knocked **down** relative to where it was (by `-16 + 1 = -15` compared to a raw non-wrapping add), while the slider just to the **right** of ignition sits at a **high positive crest** and the terminal nibble on the **left** lands at a **deep negative trough**.

### Exact Conservation Identity
Walking right-to-left ($j = n - 1$ down to $0$, starting with $c_n = 0$), every nibble satisfies:

$$z_j = a_j + b_j + c_{j+1} - 16\,c_j \qquad (c_j \in \{0, 1\})$$

Subtracting the preceding frame $a_j$ gives the **frame delta** $\Delta_j = z_j - a_j$:

$$\Delta_j = b_j + \big(c_{j+1} - 16\,c_j\big)$$

Summing across all $n$ nibbles reveals the exact proportional redistribution law:

$$\sum_{j=0}^{n-1} \Delta_j = \sum_{j=0}^{n-1} b_j - 15 \sum_{j=1}^{n-1} c_j - 16\,c_0$$

* **Internal carries ($c_1 \dots c_{n-1}$):** Every carried nibble subtracts `15` from the total delta (`-16` locally, `+1` passed left) — splitting the wave into a **positive pre-carry crest ($\Delta_{\max}$)** and a **negative carry-trough ($\Delta_{\min}$)** (Panels A & B above).
* **Global overflow ($c_0 = 1$, i.e., $A + B \ge 2^N$):** The final `+1` falls off the top of the register, leaving an extra `-16` wrap cliff at the MSB end (`j = 0`).
* **Undercarry / Borrow (`SUB`, $A - B$):** Exact sign-flipped dual (`COLOR-PHASE-AXIS.md` §7.2):

$$\Delta_j = -b_j + \big(k_{j+1} + 16\,|k_j|\big) \qquad (k_j \in \{0, -1\})$$

  Every borrow rebounds **upward (`+16`, $\Delta_{\max}$)** locally while draining **`-1` leftward ($\Delta_{\min}$)**.

### Verified 64-Bit Examples
Using BitWave's 64-bit boot sine `A = [8, 10, 13, 14, 15, 14, 13, 10, 8, 5, 2, 1, 0, 1, 2, 5]` (`0x8ADEFEDA85210125`):
* **`A + Triangle` (`B = [0, 2, 4, 6, 8, 9, 11, 13, 15, 13, 11, 9, 8, 6, 4, 2]`, carries active on `j = 2..9`, `c_0 = 0`):**
  * `Delta = [0, 3, -11, -9, -7, -6, -4, -2, 0, -3, 11, 9, 8, 6, 4, 2]`
  * **Min impact = `-11`** at `j = 2` (carry termination); **Max impact = `+11`** at `j = 10` (pre-carry crest); $\sum \Delta = +1$.
* **Harmonic scaling `round(1.2599210498948732 * C)` at overflow (`step 2`, $\Omega = 0.1176$):**
  * `Delta = [-12, -7, 4, 12, 4, 13, 11, -7, -7, 8, 4, -10, -1, -8, 0, 0]`
  * **Min impact = `-12`** right on the MSB (`j = 0`); **Max impact = `+13`** at mid-word (`j = 5`).

---

## 4. Spectral Resonances in the Delta ($\text{DFT}(\Delta)$) → Velocity & Pressure

Because a carry chain creates a sharp bipolar step between $\Delta_{\min}$ and $\Delta_{\max}$, taking the **Discrete Fourier Transform (DFT)** of $\Delta_j$ turns arithmetic dispersion into a measurable **harmonic spectrum** (Panel C above):

* **Internal carry dipole (`A + Triangle`, no global `2^64` wrap):**
  * Odd spatial harmonics dominate (`k = 1, 3, 5, 7`: magnitudes `63.23, 20.54, 19.55, 19.22`), while **every even harmonic sits flat at `1.0`**.
* **Global overflow wrap (`A + A`, `c_0 = 1`, `sum = -15`):**
  * Wrapping past $2^{64}$ injects the `-15` step discontinuity across the word: **every even harmonic jumps from `1.0` to `15.0`**, and the dominant resonance shifts from `k = 1` to **`k = 3`** (`22.63`).
* **Undercarry (`A - Triangle`, borrow):**
  * Inverts the polarity (`min = -12, max = +12, span = 24, sum = -1`).

### Driving MIDI Velocity & MPE Pressure
In `instrument/clip.py`, each `NoteEvent` carries `(velocity, bend, pressure, slide)`:
* **MIDI `velocity` (`1..127`):** Driven by the **impact span** $(\Delta_{\max} - \Delta_{\min})$ or **peak delta resonance** $\max_k |\text{DFT}(\Delta)[k]|$. Static/smooth frames trigger softly; carry ignitions and overflow snaps strike hard.
* **MPE `pressure` (Aftertouch `0..1`):** Tracks the **downward wrap pole $|\Delta_{\min}|$** (or the **even/odd DFT ratio**), letting an automated voice distinguish an *internal carry ripple* from a true *$2^N$ overflow wrap* even when velocity is high in both.

---

## 5. Octave Winding $\Omega(U)$ & the MPE Base-10 Decoder

### The Pitch–Radix Bridge
From [`COLOR-PHASE-AXIS.md`](COLOR-PHASE-AXIS.md#L123-L125), for an unwrapped integer $U \in \mathbb{Z}$ before $\bmod\, 2^N$ wrap:

$$\Omega(U) = \begin{cases} \max\!\left(0,\, \log_2\!\left(\dfrac{U}{2^N}\right)\right) & \text{if } U \ge 2^N \\[6pt] -\max\!\left(0,\, \log_2\!\left(1 + \dfrac{|U|}{2^N}\right)\right) & \text{if } U < 0 \\[6pt] 0 & \text{if } 0 \le U < 2^N \end{cases}$$

In pitch space (`1 octave = 12 semitones = 1200 cents`), **every $\times 2$ overflow bit adds `+1.0` octave = `+12 st` = `+1200¢`**. Meanwhile, **Base-10 powers** sit at exact irrational intervals inside the same octave ruler:

$$\log_2(10) \approx 3.321928095\text{ octaves} \quad\Longrightarrow\quad 12 \cdot \log_2(10) \approx +39.863137\text{ semitones}$$

* **One Base-10 decade ($\times 10$):** `+3 octaves + 3 semitones + 86.31 cents` (`+39.8631 st`) — which fits cleanly inside MPE's default **`±48 st` pitch bend range** (`MPE_DEFAULT_BEND_RANGE = 48.0` in `instrument/mpe.py`)!
* **Three Base-10 decades ($\times 1000$ vs $\times 1024$):** `10^3 / 2^10 = 125/128`, which is **`10 octaves − 41.06 cents`** (less than half a semitone shy of an exact 10-octave jump).

### Precision Check & Two Working MPE Modes
Because a single 14-bit MPE Pitch Bend message (`0xE0`, `16,384` steps) holds ~14 bits (~4.2 decimal digits) and 32-bit float DAW automation holds ~24 bits (~7.2 decimal digits), one knob alone acts like a floating-point mantissa rather than a lossless 64-bit integer. You solve both use cases with two complementary modes:

1. **Single-Voice Log-Float Monitor (Musical & Analytical):**
   * **MIDI Note (`0..127`):** Coarse bit/octave tier $\lfloor \log_2 U \rfloor$ (anchored around $2^N$ at Middle C `60` so overflow rises above `C4` and borrow drops below).
   * **MPE Pitch Bend (Semitone + Cents):** Fractional octave $\text{frac}(\log_2 U) \cdot 1200\text{¢} + \Omega(U)$ ramp.
   * **Base-10 readback:** At playhead $t$, $\hat{U}(t) = 2^{\text{anchor} + \text{note}/12 + \text{cents}/1200}$ yields an immediate floating-point Base-10 estimate.

2. **Polyphonic MPE Radix Chord (Lossless 64-bit across 4 Member Channels):**
   * `instrument/mpe.py` already supports **15 independent member channels** (Ch 2–16).
   * Split a **64-bit word** into **4 × 16-bit voices**. Each voice carries **4 bits (1 nibble) in its MIDI Note** (`16` pitches, e.g., `C2..D#3`) and **12 bits (3 nibbles) in its 14-bit Pitch Bend** (quantized onto `4096` exact steps).
   * Result: `4 voices × 16 bits = 64 exact bits` — a 4-note MPE chord encodes and recovers the **exact 20-digit Base-10 value** losslessly.

### Automation Curves as an Active "Decoder Lens"
Flipping the direction turns DAW **Semitone** + **Cents** rotary knobs into a non-destructive **decoder lens** layered *above* a frozen register $X$ (following the bypassable filter rule in [`COLOR-PHASE-AXIS.md`](COLOR-PHASE-AXIS.md#L91-L102)):
* Convert the knob pair into an exact rational multiplier once at the boundary (matching [`src/core/expression.ts`](../src/core/expression.ts)):
  $$r(\text{semi}, \text{cents}) = 2^{(\text{semi} + \text{cents}/100) / 12}$$
* Sweeping the automation curve evaluates $U = \text{round}(r \cdot X)$, showing where `U mod 2^N` wraps, where $\Omega(U)$ crosses integer octave boundaries (`+1200¢`), and where Base-10 decade intervals (`+39.8631 st`) align the binary register with decimal milestones (`10^d`) — without ever mutating the underlying source bits $X$.

---

## 6. Clean Build Blueprint (First Headless Prototype)

When you are ready to build and hear this, keep **BitWave's GUI untouched** and start with one small standalone Python prototype in `Harmor_research`:

1. **Ingest:** Read a BitWave sequence (`node agent/cli.mjs state --json`, a `.bitwave` project JSON, or an exported `getLog()`/`getDataset()` JSON snapshot).
2. **Analyze Transitions:** For consecutive frames $(A_t, Z_t)$, compute:
   * Nibbles `a_j, z_j` (`0..15`), carries `c_j`, and unwrapped $U_t$ / $\Omega(U_t)$,
   * Delta dipole $\Delta_j = z_j - a_j$, `(delta_min, delta_max)`, `span = delta_max - delta_min`, and 16-point `DFT(Delta)` magnitudes (`odd_energy`, `even_energy`, `peak_k`).
3. **Dual Outputs (Using Existing Modules):**
   * **To Audio / Spectrogram:** Pack `[amps, pitch_oct]` into `SpectralBank` and export via `workbench/reaper_plane.py` (`32`-bit float stereo) or render equidistant slots via `mp3_lab/synth_grid.py` + `cover_codec.py`.
   * **To MPE Piano Roll:** Emit `NoteEvent(tick, step, length, velocity, bend, pressure, slide)` sequences into `instrument/clip.py` + `instrument/mpe.py` and plot/audition how velocity and pressure snap right at the overflow transitions.
