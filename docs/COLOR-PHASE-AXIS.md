# Color as an Unwrapped Phase Axis — Evergreen Reference

**Status:** Evergreen concept / exploration reference (captured 2026-11-16; no shipped code, schema, or palette change).  
**Related:** [`DECISIONS.md`](../DECISIONS.md) D10 (*"Colour and intensity are a future mapping axis"*), [`docs/ROUTING-IO-MODEL.md`](ROUTING-IO-MODEL.md).

---

## 1. Core Idea: Phase Unwrapping / Domain Coloring for Fixed-Width Registers

In signal processing and complex analysis, **phase unwrapping** and **domain coloring** pair two visual dimensions:
1. A bounded magnitude/sample on the spatial axis.
2. A **circular hue angle** on a color wheel that wraps smoothly without hitting a ceiling.

Applied to BitWave's fixed-width registers (`8`–`256` bits):
- **The Y-axis (waveform height `0..15`)** renders the **modular nibble state** ($\bmod\, 16$ per nibble, within a word $\bmod\, 2^N$).
- **The Color axis (circular hue wheel)** renders the **unwrapped phase / carry-overflow state** that fixed-width modular arithmetic otherwise discards.

The single-sentence summary: **Y is the modular sample (`0..F`), and the color wheel is the unwrapped phase / overflow axis.**

---

## 2. What the Register Hides (and Why Color Restores It)

Consider taking two identical 256-bit registers whose MSB is `1` and summing them (`A + A`):

* **In pure integer arithmetic ($\mathbb{Z}$):** The true sum doubles and crosses $2^{256}$ ($2A \in [2^{256},\, 2^{257}-2]$).
* **In a 256-bit register ($\bmod\, 2^{256}$):** The $2^{256}$ overflow bit falls off the top. The remaining bits wrap back down, so the Y-axis (`0..15` nibbles) can look *smaller* than `A` even though the underlying quantity just grew past the register's ceiling.

Because **Y** only shows the remainder ($\bmod\, 16$ per nibble inside $\bmod\, 2^N$), it hides:
1. How much **carry-chain propagation** rippled across nibbles during `ADD` / Myers' bit-parallel steps.
2. How many times the underlying integer has **wrapped / wound past $2^N$** (its winding number).

A **circular color wheel** solves this because, unlike `0..15` on Y, **hue wraps smoothly forever with no top clamp**.

---

## 3. The `0 = Blue`, `1 = Yellow`, `50/50 = Green` Law

Since an unbiased register has equal probability of `0`s and `1`s (no structural or identity bias), **Green** serves as BitWave's natural neutral baseline:

| Bit balance / state | Color wheel position | Meaning |
|---|---|---|
| `0` (`0000…`) | **Blue** ($240^\circ$) | Zero-dominant / negative bias / borrow underflow |
| `50/50` (`p = 0.5`) | **Green** ($150^\circ$) | Unbiased, unwound default register state |
| `1` (`1111…`) | **Yellow** ($60^\circ$) | One-saturated / approaching carry saturation |
| Overflow / carry winding | **Yellow → Orange → Red** ($\to 0^\circ$) | Active carry propagation or integer winding past $2^N$ |
| Full-word wraparound | **Red → Magenta → Blue** ($\to 300^\circ \to 240^\circ$) | Completed $+2^N$ lap (higher winding number) |

This defines a clean **base hue** for any local bit density $p \in [0, 1]$ (fraction of `1` bits in a nibble or sliding window):

$$\theta_{\text{base}}(p) = 240^\circ - 180^\circ \cdot p$$

* All `0`s ($p = 0$) $\rightarrow 240^\circ$ (**Blue**)
* Unbiased 50/50 ($p = 0.5$) $\rightarrow 150^\circ$ (**Emerald Green**, right beside BitWave's `#34d399` accent)
* All `1`s ($p = 1$) $\rightarrow 60^\circ$ (**Yellow**)

When carry pressure or overflow winds past saturation, instead of clamping at Yellow (`60°`), the angle continues rotating around the circle:

$$\theta = \Big(\theta_{\text{base}}(p) - \Delta\theta(\text{winding})\Big) \bmod 360^\circ$$

* **Green** = neutral, unbiased, zero carry overflow.
* **Cyan → Blue** = `0`-dominant / negative borrow (`SUB` underflow).
* **Yellow → Orange → Red** = `1`-saturated / active carry overflow pushing past the register ceiling.
* **Red → Magenta → Blue** = full-word wraparound ($+2^N$ lap completed).

---

## 4. Spatial & Polar Correspondence (LSB Rim vs. MSB Singularity)

Two geometric properties align directly with hardware carry physics and binary place value:

1. **Right-tail warming matches LSB → MSB carry propagation:**  
   In BitWave's nibble layout ([`src/core/registers.ts`](../src/core/registers.ts)), **left = MSB** (`j = 0`) and **right = LSB** (`j = n - 1`). During `ADD` (`A + B`), carries originate on the **right (LSB)** and ripple **leftward toward the MSB**. Coloring by local carry density / overflow pressure naturally warms the right tail (**Green → Yellow → Orange → Red**) where a carry ripple begins, washing further left the deeper the carry chain propagates.

2. **`BW MSB` at the wheel center vs. `BW LSB` on the outer rim:**  
   In polar color coordinates `(radius, angle)` on a color disc:
   * Near the **outer rim (`BW LSB`)**, single-bit increments ($2^0, 2^1, \dots$) step along a **smooth, continuous perimeter** (fine-grained dyadic fractions $2^{-N}$).
   * Near the **center (`BW MSB`)**, all hues meet at a **singularity** — flipping the single highest bit ($2^{N-1}$) swings the state across half the global range in one jump, just as flipping the MSB jumps halfway across $[0, 2^N)$.

---

## 5. Connections to Bit-Parallel Algorithms & Biology

This axis stays cleanly orthogonal to the shipped `src/core/` register engine (consistent with D10):

* **`ADD` & Myers' bit-parallel alignment:** Y shows the current bit-vector state, while **color** reveals **where carries are actively propagating** across the 64-bit / 256-bit word — making the hidden carry ripple doing the alignment work visible along the wave.
* **RNA / protein contact & energy scoring:** Y shows the local residue or contact score (`0..15`), while **color** stays **Green** at neutral balance, warms **Yellow → Orange → Red** in high-energy / clash / overflow regions, and cools toward **Blue** in low-density or solvent-exposed regions.

---

## 6. Non-Destructive Filter Architecture (`Bypass` Model)

Rather than mutating raw register data or allocating extra lanes to store formulaic constants, transforms and phase/color mapping act as a **pure, bypassable Filter Chain** (analogous to an audio insert chain such as FabFilter Volcano / Pro-MB, and consistent with BitWave's `parked`-base restore in [`src/core/routing.ts`](../src/core/routing.ts) and the nibble-band prototype in [`spike/multiband-expressor.html`](../spike/multiband-expressor.html)):

$$\text{Raw } X \;\xrightarrow{\text{Band Filters } F_k \text{ (bypassable)}}\; (Y,\, \text{Carry/Overflow } C) \;\xrightarrow{\text{Color-Wheel Filter (bypassable)}}\; \text{2D BitWave or 3D Sphere}$$

* **Immutable source ($X$):** Raw input (`A`, `B`, CSV row, biological profile, `FLOAT32` word) is never overwritten.
* **Auditable filter constants ($F_k$):** Each filter band carries only deterministic parameters (`span: [start, end)`, `op / formula`, `mix`, `bypass`) — data-independent, compact in `.bitwave` / `#bw=` payloads, and reproducible across any dataset. (Only temporal feedback / `Delay` requires 1 previous word of state.)
* **Two independent bypasses:**
  * Bypassing $F_k$ restores the raw nibble geometry $X$.
  * Bypassing the Color-Wheel filter sets $\theta_j \equiv \theta_{\text{default}}$ (`#34d399` emerald green), restoring BitWave's standard visual without changing any register bits.

---

## 7. Finalized Carry-Overflow & Color-Wheel Equations

### 7.1 Nibble Coordinates
From [`src/core/registers.ts`](../src/core/registers.ts), for width $N \in \{8, 16, 32, 64, 128, 256\}$ and nibble count $n = N / 4$, index $j \in \{0, \dots, n - 1\}$ runs **left-to-right** ($j = 0$ is **MSB**, $j = n - 1$ is **LSB**), with operand nibbles $a_j, b_j \in \{0, \dots, 15\}$.

### 7.2 Stage 1 — Local Carry-Chain Ripple & Signed Borrow
Walking **right-to-left** from $j = n - 1$ down to $0$ (starting at $c_n = 0$, $k_n = 0$):

* **For `ADD` ($A + B$):**
  $$s_j = a_j + b_j + c_{j+1}, \qquad z_j = s_j \bmod 16, \qquad c_j = \left\lfloor \frac{s_j}{16} \right\rfloor \in \{0, 1\}$$
  $$r_j = \begin{cases} r_{j+1} + 1 & \text{if } c_j = 1 \\ 0 & \text{if } c_j = 0 \end{cases} \qquad (r_n = 0)$$
* **For `SUB` ($A - B$):**
  $$d_j = a_j - b_j + k_{j+1}, \qquad z_j = (d_j \bmod 16 + 16) \bmod 16, \qquad k_j = \begin{cases} -1 & \text{if } d_j < 0 \\ 0 & \text{if } d_j \ge 0 \end{cases}$$
  $$r_j = \begin{cases} r_{j+1} - 1 & \text{if } k_j = -1 \\ 0 & \text{if } k_j = 0 \end{cases}$$
* **Normalized local ripple pressure:**
  $$\tilde{r}_j = \frac{r_j}{n} \in [-1, +1]$$

### 7.3 Stage 1 — Global Unwrapped Overflow ("Octave Winding")
In [`src/core/expression.ts`](../src/core/expression.ts), an expression evaluates to an exact arbitrary-precision integer $U \in \mathbb{Z}$ before wrapping to $Y = U \bmod 2^N$. The unwrapped winding ratio $W = U / 2^N$ feeds a **logarithmic octave winding** $\Omega(U)$ so each doubling past $2^N$ rotates by one equal step:

$$\Omega(U) = \begin{cases} \max\!\left(0,\, \log_2\!\left(\dfrac{U}{2^N}\right)\right) & \text{if } U \ge 2^N \\ -\max\!\left(0,\, \log_2\!\left(1 + \dfrac{|U|}{2^N}\right)\right) & \text{if } U < 0 \\ 0 & \text{if } 0 \le U < 2^N \end{cases}$$

### 7.4 Stage 2 — Circular Color-Wheel Rotation Filter
1. **Smoothed local `1`-bit density $p_j \in [0, 1]$** using nibble popcount $\text{pop}(z_j) \in \{0, 1, 2, 3, 4\}$ (with boundary indices clamped to $[0, n - 1]$):
   $$p_j = \frac{1}{4}\left(\frac{1}{4}\,\text{pop}(z_{j-1}) + \frac{1}{2}\,\text{pop}(z_j) + \frac{1}{4}\,\text{pop}(z_{j+1})\right)$$
2. **Base hue:**
   $$\theta_{\text{base}}(p_j) = 240^\circ - 180^\circ \cdot p_j$$
3. **Unwrapped rotation** with local carry sensitivity $\alpha$ (e.g. $150^\circ$) and global octave step $\beta$ (e.g. $30^\circ$ or $60^\circ$ per doubling):
   $$\Delta\theta_j = \alpha \cdot \tilde{r}_j + \beta \cdot \Omega(U)$$
   $$\theta_j = \Big(\theta_{\text{base}}(p_j) - \Delta\theta_j\Big) \bmod 360^\circ$$
   *(When `bypass = true`, $\theta_j \equiv \theta_{\text{default}}$.)*

### 7.5 Polar Disc & Ramanujan Sphere Coordinates
Using the same $(j,\, \theta_j,\, \Omega)$ tuple:
* **Polar Color Disc (`BW MSB` center vs. `BW LSB` rim):**
  $$\text{angle} = \theta_j, \qquad \text{radius} = \rho_j = \frac{j}{n - 1} \in [0, 1] \quad (0 = \text{MSB center},\; 1 = \text{LSB rim})$$
* **Ramanujan Sphere Vessel (`r..R` shell vs. `> R` overflow):**
  * **Slice height:** modular nibble $z_j \in \{0, \dots, 15\}$.
  * **Shell radius:** inside $[r, R]$ (**Green** shell) when $\Omega = 0$; extending past $R$ by $\Omega$ into **Yellow → Orange → Red** on positive overflow, or dipping inside `< r` on borrow underflow.
  * **Helix phase angle:** $\theta_j$.

---

## 8. Remaining Calibration & D10 Guardrails

1. **Perceptual wheel calibration (OKLCH):** Standard HSL gives Yellow (`60°`) higher apparent luminance than Blue (`240°`); mapping the final `(Blue, Green, Yellow, Red)` anchors into perceptually uniform OKLCH (`oklch(L C <hue>)`) keeps stroke brightness constant as hue rotates.
2. **D10 & accessibility guardrails:** Keep the default emerald-green instrument untouched, gate any future color axis as an explicit opt-in filter mode, and always pair color cues with non-color readouts (`carry out`, `borrow out`, `pop Z`, explicit numeric overflow readouts) so meaning never depends on hue alone.
3. **Seed-Calculus & Just-Intonation Unification (2026-11-28):** [`docs/BITWAVE-SEED-CALCULUS.md`](BITWAVE-SEED-CALCULUS.md) §5.6 pairs this `150°` Emerald Green origin with Natural Just Intonation (`1 octave = 1200¢ = 360°`, `1¢ = 0.3°`, every pure octave multiple $2^{\sigma_2}R_W$ closing back onto Green as the projective point at infinity) alongside direct machine Hex-RGB nibble slices (`#RRGGBB` / `#RRGGBBAA`), implemented DOM-free in `src/core/seed-scale.ts`.
