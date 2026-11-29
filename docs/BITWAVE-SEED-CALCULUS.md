# The BitWave Seed Calculus

### Permanent Base-16 / 4-Bit Radix Geometry, $V \to R$ Dimensional Collapse, and the Dual 4-Rung Derivative Ladder

> **Thesis.** In **The Ramanujan Chime** (`VESSEL-CALCULUS.md`), the 3D hollow sphere descends from one volumetric seed $V(R, r) = \frac{4}{3}\pi(R^3 - r^3)$, whose spatial derivatives terminate cleanly at order 4 ($\partial^4 V \equiv 0$) and whose Sentinel radius octaves scale naturally in **base-8** ($2^3 = 8$).
>
> When **Harmor Void Collapse** ($\lambda \to 1$) and **Resonant Attraction** ($\kappa \to 1$) flatten that 3D vessel into a 2D BitWave register, the seed reframes directly from volumetric $V$ into the **circular radial carrier $R_W$** — embodied by BitWave's `Sine` preset on a permanent **Base-16 (Y) $\times$ 4-Bit Nibble (X)** lattice:
>
> $$R_W[j] \;=\; \operatorname{clamp}_{0..15}\!\left(\operatorname{round}\!\left(7.5 + 7.5\sin\!\left(\frac{2\pi\,(j \bmod M)}{M}\right)\right)\right) \;\in\; \mathbb{Z}_{16}, \qquad M \;=\; \frac{W}{4}$$
>
> Everything that happens in BitWave — binary lane algebra (`Z = A <op> B`), cyclic quadrature, the Klein four-group twins (`P / −P / P̄ / ~P`), discrete edge detection, and the **Natural Fold** sawtooth shock across `∞` (`W/2`) — descends cleanly from this collapsed seed on a fixed dual-radix frame.

---

## 0. Notation and Conventions

| Symbol | Definition | Implementation in BitWave |
| :--- | :--- | :--- |
| $W$ (or $N$) | Register width in bits: $W \in \{8, 16, 32, 64, 128, 256\}$ | `S.N` / expression variable `N` |
| $M$ | Sample count in nibbles: $M = W / 4 \in \{2, 4, 8, 16, 32, 64\}$ | `nibCount(N)` ([`src/core/registers.ts`](../src/core/registers.ts)) |
| $h_j$ | $j$-th 4-bit sample ($j = 0$ MSB … $M-1$ LSB), $h_j \in \mathbb{Z}_{16}$ | `nibAt(bits, N, j)` / `nib(H, j)` |
| $H$ | Whole unsigned $W$-bit register word in $[0, 2^W)$ | `regToBig(bits, N)` |
| `0x8` | Bipolar midpoint / void baseline (`1000₂` $\equiv 0.0$) | `8888…` target of `collapse(H, λ)` |
| `∞` | Central seam between nibbles $M/2 - 1$ and $M/2$ (bit $W/2$) | Axis of `remapNibbles` (`resizeRegister`) |
| $\Lambda_{\text{obs}}$ | Discrete spatial Nyquist horizon: $M / 2 = W / 8$ cycles | Matches Chime's `max_observable_cycles` |
| $\lambda, \kappa, \eta$ | Collapse, Resonant Attraction, and Cavity ratio in $[0, 1]$ | `collapse()`, `attract()`, `cavity()`, `chime.lambda`, `chime.kappa` |
| $f(h), \lambda(h)$ | Natural Just Intonation nibble pitch ($h/8$) and wavelength ($8/h$) | Zero-bias Y-axis ratio pivoted at `0x8 = 1/1` (§5) |
| $\sigma_2, \sigma_{16}, \rho$ | Bit-octave ($2^{\sigma_2}$), nibble-clef ($16^{\sigma_{16}}$), and fine ratio $\rho \in [1, 2)$ | Proportional factoring $X = (2^{\sigma_2}\rho)R_W = qR_W + r$ (§5.4) |

All numeric vectors below are verified directly against BitWave's DOM-free core ([`src/core/ops.ts`](../src/core/ops.ts), [`src/core/registers.ts`](../src/core/registers.ts), [`src/core/expression.ts`](../src/core/expression.ts)).

---

## 1. The Permanent Base-16 (Y) $\times$ 4-Bit Nibble (X) Dual Radix

Why does BitWave keep the same visual and arithmetic grammar across every width from `8` bits to `256` bits? Because **the same integer `4` locks both axes in dual ways**:

1. **Vertical Axis (Y — Permanent Base-16 Identity Space):**
   Every sample column lives in the unchanging 16-symbol alphabet $\mathbb{Z}_{16} = \{\texttt{0}, \texttt{1}, \dots, \texttt{F}\}$ ($2^4 = 16$ vertical levels), pivoted around `0x8` (`1000₂`). Stretching `WIDTH` never rescales the vertical alphabet — the 16 hex identities are permanent coordinates.
2. **Horizontal Axis (X — Permanent 4-Bit Nibble Quantum):**
   Every horizontal sample is an indivisible 4-bit bundle `{2³, 2², 2¹, 2⁰}` = `{1000, 0100, 0010, 0001}` — matching the four orthogonal basis vectors of The Ramanujan Chime's **Four-Bit Orbit / Quadray Tetrahedron**. Total bit width grows strictly in 4-bit multiples ($W = 4M$).

Consequently, any BitWave register $H$ is **two isomorphic objects at once**:

- **A single base-16 positional integer** of length $M = W/4$:
  $$H \;=\; \sum_{j=0}^{M-1} h_j \cdot 16^{(M - 1 - j)} \;\in\; \mathbb{Z}_{2^W}$$
- **A discrete waveform fiber** over the cyclic phase ring $\mathbb{Z}_M$:
  $$h : \mathbb{Z}_M \;\longrightarrow\; \mathbb{Z}_{16}, \qquad j \;\longmapsto\; h_j$$

### Radix Comparison Across the Chime $\rightleftharpoons$ BitWave Bridge

| Instrument / Dimension | Native Geometric Scaling | Sample / Shell Radix | Width / Octave Step (`×2`) |
| :--- | :--- | :--- | :--- |
| **Chime 3D ($d = 3$)** | $V_3 = \frac{4}{3}\pi(R^3 - r^3)$ | **Base-8 (octal)** Sentinel shells ($2^3 = 8$) | Radius $\times 2 \implies$ volume $\times 8$ |
| **Chime 2D Floor ($d = 2$)** | $V_2 = \pi(R^2 - r^2)$ | **Base-4 (quartic)** area scaling ($2^2 = 4$) | Radius $\times 2 \implies$ area $\times 4$ |
| **BitWave ($d = 1$ vector)** | $V_1 = 2(R - r) \to R_W$ | **Base-16 (Y) $\times$ 4-bit (X)** ($2^4 = 16$) | Width `×2b` ($M \mapsto 2M$) doubles Nyquist $\Lambda_{\text{obs}}$ and squares state space ($16^M \to 16^{2M}$) |

---

## 2. Dimensional Descent: From Chime Volume $V$ to BitWave Carrier $R_W$

In `VESSEL-CALCULUS.md` §5.6, the $d$-dimensional hollow vessel obeys:

$$V_d(R, r) \;=\; c_d\,(R^d - r^d) \;=\; c_d\,R^d\,(1 - \eta^d), \qquad \frac{\dot{V}_d}{V_d} \;=\; d\,\frac{\dot{R}}{R} \;-\; \frac{d\,\eta^{d-1}}{1 - \eta^d}\,\dot{\eta}$$

Descending from $d = 3 \to 2 \to 1$ under Collapse ($\lambda \to 1$, $\Delta(\lambda) = (1 - \lambda)(R - r) \to 0$) and Resonant Attraction ($\kappa \to 1$):

1. **$d = 1$ Linear Shell Law:** $V_1(R, r) = 2(R - r)$ reduces volumetric shell subtraction straight to **linear signed waveform difference** — and when the inner cavity collapses ($r \to 0$), to the carrier radius **$R$ itself** (*"the radius of the sphere is the sine wave"*).
2. **Two Modular Boundaries Governed by Width $W$:**
   - **Phase Wrapping ($\bmod\,M$):** Sample positions wrap cyclically modulo $M = W / 4$ around the circle (`rol`, `ror`, `nib`, `tap`).
   - **Register Wrapping ($\bmod\,2^W$):** Whole-word lane arithmetic (`+`, `−`, `*`) wraps modulo $2^W$, while bitwise/SWAR operators (`^`, `&`, `|`, `~`, `anti`, `collapse`, `attract`, `cavity`) preserve nibble boundaries inside $\mathbb{Z}_{16}$.
3. **Exact Lane Mapping (`Z = A <op> B`):**
   - **Operand `A` (or Free Frame `F1`):** Outer carrier radius $R_W$ (boot default: `TABLES.sine`).
   - **Operand `B`:** Inner cavity / target waveform $r_W$.
   - **Derived `Z`:** Surviving shell residual (`A − B`, `A ⊕ B`, or `cavity(A, η)`).

---

## 3. The Dual 4-Rung Derivative Ladders

The Chime's spatial derivative ladder (`VESSEL-CALCULUS.md` §1) and BitWave's cyclic phase ladder are **dual 4-step closures** — one *nilpotent* (polynomial in radius $R$), the other *cyclic* (trigonometric in phase $\theta$, isomorphic to multiplication by $i$ on $e^{i\theta}$ where $i^4 = +1$):

| Rung | Chime Radial Ladder ($\partial^k V$) | BitWave Phase Ladder ($\partial_\theta^k R_W$) | Exact BitWave Expression | 64-Bit Vector (`R = Sine`) |
| :--- | :--- | :--- | :--- | :--- |
| **0th** | $V = \frac{4}{3}\pi(R^3 - r^3)$ | $+\sin\theta$ (Carrier `P`) | `F1` | `8ADEFEDA85210125` |
| **1st** | $\pm 4\pi R^2,\,-4\pi r^2$ (Flux / $\eta^2$) | $+\cos\theta$ (`+90°` Quadrature) | `rol(F1, N / 4)` | `FEDA852101258ADE` |
| **2nd** | $\pm 8\pi R,\,-8\pi r$ (Triad $1/R:1/r:1/\Delta$) | $-\sin\theta$ (`180°` Phase Inverse) | `rol(F1, N / 2)` | `852101258ADEFEDA` |
| **3rd** | $+8\pi,\,-8\pi$ (Pure $\pi$ Null, sum $= 0$) | $-\cos\theta$ (`−90°` Anti-Quadrature) | `ror(F1, N / 4)` | `01258ADEFEDA8521` |
| **4th** | **$\partial^4 V \equiv 0$** (Nilpotent closure) | **$+\sin\theta = R_W$** ($\mathbb{Z}_4$ cyclic closure) | `rol(F1, N) === F1` | `8ADEFEDA85210125` |

### 3.1 Why `rol` Advances Phase (`+cos`) and `ror` Delays Phase (`−cos`)

Because BitWave stores nibbles **MSB-first** ($j = 0$ on the left at $\theta = 0$, $j = M-1$ on the right):
- Advancing phase $\theta \mapsto \theta + \frac{\pi}{2}$ reads sample $(j + M/4) \bmod M$ into slot $j$, shifting nibbles **left** by $W/4$ bits: **`rol(H, N / 4)`** $\equiv +\cos\theta$.
- Delaying phase $\theta \mapsto \theta - \frac{\pi}{2}$ reads sample $(j - M/4) \bmod M$ into slot $j$, shifting nibbles **right** by $W/4$ bits: **`ror(H, N / 4)`** $\equiv -\cos\theta$.

*(Bonus precision detail: `rol(sine, N / 4)` gives `FEDA852101258ADE` with exact `0x8` symmetry at both zero crossings, whereas direct `Math.cos(3π/2)` in IEEE-754 float64 evaluates to `-1.837e-16` and rounds nibble 12 down to `7` (`FEDA852101257ADE`). Pure cyclic rotation is lossless and bit-exact at every width $W \ge 8$.)*

### 3.2 Exact Nodal Masks & The `+1` Bridge Between `~P` and `−P`

Pairing opposite rungs of the ladder immediately exposes BitWave's zero-crossing geometry:

| Pairing | Expression | 64-Bit Result (`R = Sine`) | Geometric Meaning |
| :--- | :--- | :--- | :--- |
| **0th $\oplus$ 2nd** | `F1 ^ rol(F1, N / 2)` | `0FFFFFFF0FFFFFFF` | Two crisp `0` nodes at `0°` and `∞` (`180°`) framing solid `F` (`1111₂`) half-wave domes. |
| **1st $\oplus$ 3rd** | `rol(F1, N / 4) ^ ror(F1, N / 4)` | `FFFF0FFFFFFF0FFF` | Exact `90°`-shifted dual nodal mask (`0` nodes at `90°` and `270°`). |
| **Complement sum** | `F1 + (~F1)` | `FFFFFFFFFFFFFFFF` | Exact outer-vessel saturation ($2^W - 1$: $P + (\sim P) = \texttt{FFFF…}$). |
| **Whole-word null** | `F1 + ((~F1) + 1)` | `0000000000000000` | Exact modular two's-complement null — separated from `~P` by the single `+1` quantum (`VESSEL-CALCULUS.md` §5.3). |
| **SWAR per-nibble null** | `F1 + anti(F1)` | `1111111111101110` | Per-nibble two's-complement `anti(v) = (16 − v) mod 16`: every non-zero nibble wraps to `16` and ripples a `+1` carry into the next nibble; `0` appears only at the `270°` trough (`0 + 0 = 0`) and LSB. |

### 3.3 The Klein Four-Group ($V_4$) Alongside $\mathbb{Z}_4$

Alongside the cyclic phase group $\mathbb{Z}_4 = \langle \texttt{rol}(\cdot, N/4) \rangle$, BitWave's expression engine implements the Chime's full perspective group (`chime-twins` preset):
- **`P`** (`F1`): carrier.
- **`~P`** (`~F1`): bitwise cavity complement (`15 − v`, symmetric around `7.5`).
- **`−P`** (`anti(F1)`): per-nibble bipolar mirror (`(16 − v) mod 16`, fixes `0x8` and `0x0`).
- **`P̄`** (`conj(F1)`): nibble-order palindrome reversal (`h_j ↦ h_{M-1-j}`, isolates even cosine vs. odd sine).

---

## 4. The Three Discrete Register Derivatives ($\Delta_x$, $\Delta_t$, $\Delta_W$)

Beyond smooth quarter-turn phase differentiation, a discrete 4-bit register exposes **three structural finite differences**:

### 4.1 Spatial Nibble Derivative ($\Delta_x$ — Bitwise Gray / Edge Spike)

$$\Delta_x H \;=\; H \;\oplus\; \operatorname{rol}(H, 4)$$

- On a **flat plateau** (`h_j = h_{j+1}`), $\Delta_x = \texttt{0}$.
- On the 64-bit `Sine` (`8ADEFEDA85210125`), $\Delta_x = \texttt{27311372D731137D}$ — quiet (`1..3`) at the rounded crest and trough, peaking (`7, D`) right at the steepest zero crossings (`0°` and `∞`).
- On a **full-scale polarity cliff** (`F | 0`), $\Delta_x$ spikes to **`F` (`1111₂`)** — acting as a zero-lag discontinuity detector.

### 4.2 Temporal Clocked Derivative ($\Delta_t$ — Live `Record` Delta)

$$\Delta_t H \;=\; H \;\oplus\; \texttt{log.}H \qquad \text{or} \qquad H \;-\; \texttt{log.}H \pmod{2^W}$$

When **Record** is armed, `log.<frame>` holds the settled previous tick, turning any lane into an exact per-clock velocity or cellular-automaton step analyzer.

### 4.3 Width Derivative ($\Delta_W$ — Centre-Excision "Natural Fold" vs. Continuous Resampling)

BitWave's `WIDTH` slider ([`remapNibbles`](../src/core/registers.ts#L138-L148)) is **centre-pinned around `∞` ($W/2$)**:
- Growing `W` inserts zeros at `∞` while pinning the outer MSB and LSB shells.
- Halving `W` **excises the middle half** $[M/4, 3M/4)$ across `∞` and stitches the outer MSB quarter $[0, M/4)$ flush against the outer LSB quarter $[3M/4, M)$.

Applied to a full `Sine` cycle (`0°..360°`), halving `W` removes the entire **negative-slope core** (`[90°, 270°)`, where $\cos\theta < 0$) and sutures the `90°` crest (`F = 1111₂`) directly against the `270°` trough (`0 = 0000₂`) right across `∞`:

| Transform | 64-Bit / 128-Bit Verified Hex | Geometry Across `∞` ($W/2$) |
| :--- | :--- | :--- |
| **Sine 128 → Natural Fold 64** | `89ACDEEF00112356` | Both halves slope upward; maximal **`F \| 0` shock** at `∞` (arcsine-bowed sawtooth). |
| **Fresh Sine 64** | `8ADEFEDA85210125` | Smooth full-frequency cycle (`8 → F → 8 → 0 → 8`). |
| **$\Delta_W$ XOR (`Fold64 ⊕ Sine64`)** | `0372203585302273` | Inter-octave boundary interference ($f/2$ shell vs. $f$ fundamental). |
| **$\Delta_W$ SUB (`Fold64 − Sine64`)** | `FECDE0147AF02231` | Wrapping modular residual + borrow ripple out of the `∞` seam. |
| **$\Delta_x$ on Fold64 (`Fold ^ rol(Fold, 4)`)** | `1361301F0103163E` | Quiet `0..3` ramp punctuated by a single **`F` spike at nibble 7 (`∞`)**. |
| **Cosine 256 → Natural Fold 128** | `FFFFEEEDDCCBAA98789AABCCDDEEEFFF` | **Quadrature duality:** excising `[90°, 270°)` drops the negative lobe and stitches **`8 \| 7`** seamlessly at `∞` — zero cliff, pure V-cusp! |

Three structural consequences follow immediately:
1. **Exact scale invariance:** Halving `256 → 128` (`889AABCCDDEEEFFF0000111223345567`) and `128 → 64` (`89ACDEEF00112356`) retain the exact same angular domain $[0, \pi/2) \cup [3\pi/2, 2\pi)$ — identical macro silhouette at half the horizontal resolution.
2. **Small-angle linear asymptote:** Repeatedly shrinking *without* re-seeding `Sine` (`256 → 128 → 64 → 32 → 16`) zooms into $[0, \pi/2^k) \cup [2\pi - \pi/2^k, 2\pi)$ where $\sin\theta \approx \theta$, flattening the curved shoulders into a linear ramp while shrinking the `∞` cliff toward `8 | 8`.
3. **Resampling contrast with the Chime (`×2b`):** BitWave's `WIDTH` slider performs **pinned-shell cavity excision/dilation at `∞`**, whereas the Chime's `×2b` stepping ($S_k \to S_{k+1}$) **continuously resamples** the full circle `[0, 2π)` onto twice as many nibbles. Comparing the two inside a BitWave lane visualizes the exact delta between boundary-pinned truncation and harmonic resolution doubling.

---

## 5. Natural Just Intonation on the Base-16 Y-Axis & Proportional Seed Scaling

A natural question arises when linking BitWave's fixed-width register to **The Ramanujan Chime**'s Sentinel octaves ($8^\sigma V_0$), multitudes ($(N+1)V$), and Floor Time-Zoom ($\Xi = 2^\sigma T$): *if we give the 16 vertical hex identities (`0x0`–`0xF`) a musical pitch and wavelength — and scale massive integers proportionately against $R_{\sin(W)}$ — which tuning preserves BitWave's physical and mathematical truth without biasing it?*

### 5.1 Guiding Principle (Chime Law $\to$ BitWave Law): Why Just Intonation Is Zero-Bias

In The Ramanujan Chime (`VESSEL-CALCULUS.md` §1.1, `Engine.tunerReadout`), **exact rational Just Intonation** ($\alpha = R/r = p/q$) is the physical law, while logarithmic cents ($1200\log_2$) and 12-TET note names serve strictly as an **observer measurement ruler**. Testing the three candidate Y-axis pitch mappings against BitWave's actual 4-bit physics leads to the exact same separation:

| Candidate Y-Axis Map | Frequency Law $f(h) / f_0$ | Bit Shift `<< 1` ($h \mapsto 2h$) | `0x0` (`0000₂`) | Exact Core Compatibility |
| :--- | :---: | :---: | :---: | :--- |
| **Natural Just Intonation (Truth)** | $\dfrac{h}{8}$ *(wavelength $\lambda(h)/\lambda_0 = \dfrac{8}{h}$)* | **Exact $+1$ octave (`+1200¢`)** everywhere | **True silence (`0`, $-\infty\text{¢}$)** | **Exact rational** (`BigInt` / $\mathbb{Q}$, zero irrational bias) |
| **Dyadic 16-EDO (Visual Ruler)** | $2^{(h - 8)/16}$ (`75¢/step`) | Breaks octave (`1→2` is `+75¢`, `4→8` is `+300¢`) | Non-zero pitch (`-600¢`) | Irrational ($2^{1/16}$); useful only as a visual log-ruler |
| **Chromatic 12-TET (Visual Ruler)** | $2^{(h - 8)/12}$ (`100¢/step`) | Breaks octave (`1→2` is `+100¢`, `4→8` is `+400¢`) | Non-zero pitch (`-800¢`) | Irrational ($2^{1/12}$); useful only as a keyboard overlay |

Four structural proofs uniquely force **Natural Just Intonation ($f(h)/f_0 = h/8$)** as the analytical model:

1. **The Four Basis Bits Are Pure Octaves:** In every 4-bit nibble, the physical bit weights `{1000, 0100, 0010, 0001}` = `{8, 4, 2, 1}` evaluate under $h/8$ to **`1/1` (`0¢`), `1/2` (`−1200¢`), `1/4` (`−2400¢`), and `1/8` (`−3600¢`)** — four exact octaves. Binary bit shifts (`<< 1`, `>> 1`) are lossless musical octaves without any lookup table or approximation.
2. **The Upper Half `0x8`–`0xF` Is the Complete 4th Harmonic Octave:** Above BitWave's `0x8` midpoint, the eight hex symbols literally spell the exact Just Intonation harmonic octave `8:9:10:11:12:13:14:15`, with nibble carry `0x10` closing the exact octave `16/8 = 2/1`.
3. **Otonal Frequency $\leftrightarrow$ Utonal Wavelength Duality (15-Limit Tonality Diamond):** Pairing frequency $f(h) = f_0\cdot\frac{h}{8}$ (Otonal harmonic series) with wavelength $\lambda(h) = \lambda_0\cdot\frac{8}{h}$ (Utonal subharmonic reciprocal) turns every non-zero nibble pair $(h_A, h_B)$ across a BitWave lane (`A` vs. `B`) into an exact **15-limit Just Intonation interval** $h_A : h_B$ — the discrete mirror of Chime's Dual-Sphere ratio $\alpha = R / r$.
4. **Hex Waveform and Base-10 Integer Obey the Same Law:** Because the leading nibble $h_0$ scales the entire $W$-bit base-10 integer linearly ($H \approx h_0 \cdot 16^{M-1}$), stepping `0x8000… → 0x9000… → 0xA000… → 0xC000… → 0xF000…` multiplies the whole integer by `9/8`, `5/4`, `3/2`, `15/8` — identical to a single nibble's Y-axis ratio! Equal temperament (`12-TET` / `16-EDO`) remains welcome strictly as an optional **visual projection** when equal vertical spacing is wanted for a piano-roll overlay, never as a distortion of core register arithmetic.

### 5.2 Complete Base-16 Y-Axis Just Intonation & Wavelength Table

| Hex | Dec | Bits | Otonal Freq $f/f_0$ | Utonal Wavelength $\lambda/\lambda_0$ | Just Cents ($\log_2$) | Interval Role (Pivot `0x8 = 1/1`) | `anti(h)` Sum $f(h)+f(\operatorname{anti}(h))$ |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- | :---: |
| **`0`** | `0` | `0000` | `0/8 = 0` | $\infty$ | $-\infty\text{¢}$ | True void / silence | `0` (fixed) |
| **`1`** | `1` | `0001` | `1/8` | `8/1` | `-3600.00¢` | **$-3$ Octaves** (LSB basis bit) | `16/8 = 2` (`1 + F`) |
| **`2`** | `2` | `0010` | `2/8 = 1/4` | `4/1` | `-2400.00¢` | **$-2$ Octaves** ($2^1$ basis bit) | `16/8 = 2` (`2 + E`) |
| **`3`** | `3` | `0011` | `3/8` | `8/3` | `-1698.04¢` | Sub-octave Perfect 5th (`3/2 × 1/4`) | `16/8 = 2` (`3 + D`) |
| **`4`** | `4` | `0100` | `4/8 = 1/2` | `2/1` | `-1200.00¢` | **$-1$ Octave** ($2^2$ basis bit) | `16/8 = 2` (`4 + C`) |
| **`5`** | `5` | `0101` | `5/8` | `8/5` | `-813.69¢` | Lower Just Major 3rd (`5/4 × 1/2`) | `16/8 = 2` (`5 + B`) |
| **`6`** | `6` | `0110` | `6/8 = 3/4` | `4/3` | `-498.04¢` | Just Perfect 4th below unison (`3/2 × 1/2`) | `16/8 = 2` (`6 + A`) |
| **`7`** | `7` | `0111` | `7/8` | `8/7` | `-231.17¢` | Septimal Whole Tone below (`7/4 × 1/2`) | `16/8 = 2` (`7 + 9`) |
| **`8`** | `8` | `1000` | **`8/8 = 1/1`** | **`1/1`** | **`0.00¢`** | **Unison / Void Pivot** (MSB basis bit) | `16/8 = 2` (`8 + 8`, fixed) |
| **`9`** | `9` | `1001` | `9/8` | `8/9` | `+203.91¢` | Just Major 2nd (Pythagorean whole tone) | `16/8 = 2` (`9 + 7`) |
| **`A`** | `10` | `1010` | `10/8 = 5/4` | `4/5` | `+386.31¢` | Just Major 3rd | `16/8 = 2` (`A + 6`) |
| **`B`** | `11` | `1011` | `11/8` | `8/11` | `+551.32¢` | 11th Harmonic (Undecimal tritone) | `16/8 = 2` (`B + 5`) |
| **`C`** | `12` | `1100` | `12/8 = 3/2` | `2/3` | `+701.96¢` | Just Perfect 5th | `16/8 = 2` (`C + 4`) |
| **`D`** | `13` | `1101` | `13/8` | `8/13` | `+840.53¢` | 13th Harmonic (Tridecimal neutral 6th) | `16/8 = 2` (`D + 3`) |
| **`E`** | `14` | `1110` | `14/8 = 7/4` | `4/7` | `+968.83¢` | Harmonic 7th (Septimal minor 7th) | `16/8 = 2` (`E + 2`) |
| **`F`** | `15` | `1111` | `15/8` | `8/15` | `+1088.27¢` | Just Major 7th *(carry `0x10` = `2/1`, `+1200¢`)* | `16/8 = 2` (`F + 1`) |

Notice the exact conservation law under `anti(h) = (16 - h) mod 16`: for every non-zero nibble, $f(h) + f(\operatorname{anti}(h)) \equiv 2$ (exact octave frequency conservation), while the geometric product $f(h)\cdot f(\operatorname{anti}(h)) = \frac{h(16-h)}{64}$ peaks symmetrically at `1.000` on the `0x8` pivot.

### 5.3 Hex Positional Fine-Tuning & The Exact `8/15` Seed Asymptote

Evaluating $\log_2 H$ on any whole $W$-bit register word $H = \sum_{j=0}^{M-1} h_j 16^{M-1-j}$ reveals that **positional hex digits are already a built-in coarse-to-microtonal tuning ladder**:

$$\log_2 H \;=\; \underbrace{4\,(M - 1 - j_{\text{lead}})}_{\text{Exact } 4\text{-Octave Nibble Clef}} \;+\; \underbrace{\log_2\!\left(h_{j_{\text{lead}}} + \frac{h_{j_{\text{lead}}+1}}{16} + \frac{h_{j_{\text{lead}}+2}}{256} + \dots\right)}_{\text{Just Interval (MSB) } + \text{ Progressive Fine Cents (Trailing Nibbles)}}$$

- The **leading nibble** $h_{j_{\text{lead}}} \in \{1..15\}$ selects the coarse Just Intonation interval.
- The **2nd nibble** tunes in **$\approx 6\text{–}12\text{¢}$ steps**; the **3rd nibble** tunes in **$\approx 0.4\text{–}0.8\text{¢}$ steps**; the **4th nibble** tunes in **sub-millicent** steps.

Even more strikingly, BitWave's void baseline $\text{Void}_W = \texttt{8888…}_W$ satisfies the **exact identity** $\text{Void}_W = \frac{8}{15}(2^W - 1)$ at every width $W$. Because the leading nibbles of $R_{\sin(W)}$ approach `8888…` as $W$ grows (while $R_{\cos(W)} = \operatorname{rol}(R_{\sin(W)}, W/4)$ starts with `FFFF…`), the whole-word seed ratios lock onto the exact Just octave closure $\frac{16}{15} \times \frac{15}{8} = \frac{2}{1}$:

| Width $W$ | Verified $R_{\sin(W)}$ Prefix | $R_{\sin(W)} / \text{Void}_W$ | Detune from `Void` | $R_{\cos(W)} / \text{Void}_W$ | Detune from `15/8` (`1088.269¢`) |
| :---: | :--- | :---: | :---: | :---: | :---: |
| `16` | `8F80` | `1.051041` | `+86.183¢` | `1.816634` | `-54.747¢` |
| `32` | `8DFD8202` | `1.039968` | `+67.847¢` | `1.856747` | `-16.936¢` |
| `64` | `8ADEFEDA85210125` | `1.017122` | `+29.392¢` | `1.866603` | `-7.770¢` |
| `128` | `89ACDEEFFFEEDCA9…` | `1.008364` | `+14.420¢` | `1.874510` | `-0.453¢` |
| **`256`** | **`889AABCCDDEEEFFF…`** | **`1.000519`** | **`+0.898¢`** | **`1.874998`** | **`-0.002¢`** |
| $\infty$ | `88888888…` ($0.\overline{8}_{16}$) | **$1/1$ (`8/15` of $2^W$)** | **`0.000¢`** | **$15/8$ (Just Maj 7th)** | **`0.000¢`** |

Thus at $W = 256$, $R_{\sin(256)}$ sits within **`0.90¢` of `16/15` above $2^{255}$** (exact Just Diatonic Semitone, `+111.731¢`), while $2^{256} - 1$ (and $R_{\cos(256)}$) sits at **`15/8` above $R_{\sin(256)}$** (exact Just Major 7th, `+1088.269¢`) — summing to `111.731¢ + 1088.269¢ = 1200.000¢` (**exact 2:1 Octave**).

### 5.4 Proportional Seed Factoring & Multitudes (`1 R`, `2 R`, `(N+1) R`, Sentinel $\sigma$)

Just as Chime factors arbitrarily huge integers in units of $V_0$ and Base-8 Sentinel shells ($8^\sigma V_0$), BitWave factors any arbitrary unsigned integer $X \in \mathbb{Z}_{\ge 0}$ — inside or far beyond $2^W$ — proportionately against the fixed-width seed $1\,R_W \equiv R_{\sin(W)}$ in two exact, lossless coordinates:

1. **Exact Euclidean Multitude (Lossless Additive Factoring):**
   $$X \;=\; q \cdot R_W \;+\; r, \qquad q = \left\lfloor \frac{X}{R_W} \right\rfloor \in \mathbb{Z}_{\ge 0}, \qquad 0 \le r < R_W$$
   Here $q$ is the exact `(N+1) R` multitude count and $r$ is a $W$-bit residual register that fits back inside BitWave untouched.
2. **Sentinel Bit/Nibble Octave + Just Ratio (Lossless Multiplicative Factoring):**
   $$X \;=\; \big(2^{\sigma_2} \cdot \rho\big)\,R_W \;=\; \big(16^{\sigma_{16}} \cdot \rho_{16}\big)\,R_W, \qquad \rho \in [1, 2), \quad \delta_{\text{¢}} = 1200\log_2 \rho$$
   - Stepping **$\sigma_2 \mapsto \sigma_2 + 1$** doubles the integer (`×2`, `+1200¢`, matching Chime's `2^σ` frequency octave).
   - Stepping **$\sigma_{16} \mapsto \sigma_{16} + 1$** multiplies by $16$ (`×16`, `+4800¢`, shifting by one whole nibble without bit-bleed across nibble boundaries).

**Verified Fixed-Width & Super-Width Vectors (`W = 64` and `W = 256`):**

| Target Integer $X$ | Width $W$ | Multitude $q$ / Sentinel $(\sigma_2, \rho, \text{¢})$ | Exact Residual / Modular Register $r$ | Structural Meaning |
| :--- | :---: | :--- | :--- | :--- |
| $1 \cdot R_{\sin(64)}$ | `64` | `q = 1` · $\sigma_2 = 0$, $\rho = 1.000$ (`0.00¢`) | `8ADEFEDA85210125` | Canonical 64-bit unit carrier (`1 R`). |
| $2 \cdot R_{\sin(64)} \pmod{2^{64}}$ | `64` | overflow carry `q_W = 1` (`1·2^64 + r`) | `15BDFDB50A42024A` | Whole-word `<< 1`: bit-coupled wavefold (MSB carry exits top). |
| $3 \cdot R_{\sin(64)} \pmod{2^{64}}$ | `64` | overflow carry `q_W = 1` (`1·2^64 + r`) | `A09CFC8F8F63036F` | Modular odd-multitude carry interference (`2R + R`). |
| $p_{\text{secp256k1}}$ | `256` | `q = 1` · $\sigma_2 = 0$, $\rho = 1.874028$ (**`+1087.37¢`**) | `77655433…ECDCCBA6C8` | Within `0.90¢` of **`15/8`**; residual is `~R_sin(256) − (2^32 + 976)`! |
| $p_{\text{secp256k1}}^2$ (512-bit!) | `256` | $\sigma_2 = 256$, $\rho = 1.874028$ (`+1087.37¢`) | `309DAFA0…1A3719A0` *(fits in 256b)* | Exact 512-bit factorization $q_{65\text{-hex}}\cdot R_{256} + r_{256}$ at fixed $W=256$. |

### 5.5 Per-Nibble Fine-Tuning Residuals ($\delta_j$ in Cents)

When a continuous Chime signal or an exact rational scaled value $y_j \in [0, 15]$ is crystallized onto BitWave's 4-bit nibble lattice $h_j = \operatorname{round}(y_j)$, the lost sub-nibble detail is an **exact per-nibble Just Intonation cent residual**:

$$\delta_j \;=\; 1200\log_2\!\left(\frac{y_j}{h_j}\right) \qquad (y_j > 0,\; h_j > 0)$$

Verified on 64-bit `Sine` ($y_j = 7.5 + 7.5\sin(2\pi j / 16)$, $R_{\sin(64)} = \texttt{8ADEFEDA85210125}$):
- **Zero-error locks:** Crest $j = 4$ (`90°`, `0xF`, `15.0000`) and trough $j = 12$ (`270°`, `0x0`, `0.0000`) lock at **`0.00¢`**.
- **Zero-crossing midpoint:** $j = 0, 8$ (`0°/180°`, `7.5000 → 0x8`) carry **`−111.73¢`** (`7.5 / 8 = 15/16`, the exact Just Diatonic Semitone shift inherent in rounding `7.5 → 8`).
- **Upper harmonic dome (`0x8`–`0xF`, $j = 1..7$):** Smooth microtonal residuals (`+62.92¢`, `−26.39¢`, `+52.26¢`, `0.00¢`) matching Chime's guitar-tuner scale, where adjacent nibbles step through exact 15-limit Just intervals (`8→A = 5:4`, `A→D = 13:10`, `D→E = 14:13`, `E→F = 15:14`).
- **Lower sub-octaves (`0x1`–`0x7`, $j = 9..15$):** Because pitch is logarithmic in $h$, constant linear rounding error ($\pm 0.5$) widens sharply in cents as $h \to 0$ (`0.5709 → 0x1` is `−970.42¢`) — exposing a genuine physical asymmetry rather than hiding it behind equal-tempered cosmetics.

### 5.6 Machine Hex-RGB Nibble Windows & Rotational Pitch-Chroma Color Wheel (Green as Point at Infinity)

This Just Intonation & Sentinel scaling model unifies directly with BitWave's evergreen color-axis specification ([`docs/COLOR-PHASE-AXIS.md`](COLOR-PHASE-AXIS.md), D10 — strictly opt-in, leaving the default emerald-green instrument untouched) in **two zero-invention ways**:

1. **Intrinsic Machine Hex-RGB Slices (`#RRGGBB` / `#RRGGBBAA`):**
   Any contiguous 6-nibble (`24-bit`) or 8-nibble (`32-bit`) interval of a BitWave register *already* encodes a literal machine color without inventing any custom lookup table. For example, the 32-bit nibble window `FAED5E32` directly resolves to `#FAED5E` (`R=250, G=237, B=94`, exact HSL hue `55.0°` golden yellow, `S=94.0%`, `L=67.5%`) with alpha `0x32` (`50/255 ≈ 19.6%`).
2. **Rotational Pitch-Chroma Wheel Anchored at Default Green ($\theta_{\text{green}} = 150^\circ$ as Octave Return / Point at Infinity):**
   In [`docs/COLOR-PHASE-AXIS.md`](COLOR-PHASE-AXIS.md) §3, BitWave's default emerald green (`150°`, `#34d399`) is the unbiased `50/50` / zero-overflow origin. Mapping one full musical **octave (`1200¢`, `×2`)** to **one full `360°` wheel rotation** turns pitch ratios and microtonal cents into exact hue rotations around Green:
   $$\theta_{\text{chroma}}(X) \;=\; \Big(150^\circ - 360^\circ\log_2\!\left(\frac{X}{R_W}\right)\Big) \bmod 360^\circ \;=\; \Big(150^\circ - 0.3^\circ \cdot \delta_{\text{¢}}\Big) \bmod 360^\circ$$
   - **`1 octave` (`1200¢`) = `360°`:** Every pure octave multiple ($2^{\sigma_2} R_W$, `0¢ mod 1200¢`) wraps cleanly back onto **Default Emerald Green (`150°`)** — acting as the projective **point at infinity** where full Sentinel octave laps close, while the integer bit-octave $\sigma_2$ records the radial winding number.
   - **`1 semitone` (`100¢`) = `30°`** (the 12 spokes of the color wheel), and **`1 cent` (`1¢`) = `0.3°`** — so Just Intonation intervals (`9/8 → 88.8°`, `5/4 → 34.1°`, `3/2 → 299.4°`, `15/8 → 183.5°`) and per-nibble microtonal fine-tuning rotate smoothly around Green on a fine vernier scale.
   - **D10 guardrail:** Default BitWave remains emerald green (`bypass = true`); the machine Hex-RGB slice readout and rotational chroma angle live purely in `src/core/seed-scale.ts` as deterministic metadata until an explicit opt-in view layer is requested.

---

## 6. Architecture Map

```mermaid
flowchart LR
    CHIME["THE RAMANUJAN CHIME (3D)\nV = (4/3)*pi*(R^3 - r^3)\nBase-8 Sentinel Shells (8^sigma)\nRadial Ladder: d^4 V = 0"]
    CHIME -->|"Collapse lambda -> 1\nAttract kappa -> 1\nBroadcastChannel bitwave-feed"| SEED["BITWAVE COLLAPSED SEED (F1)\nR_W[j] in Z_16, M = W/4\nPermanent Base-16 (Y) x 4-Bit (X)"]
    SEED --> Z4["CYCLIC PHASE LADDER (Z_4)\n0th: F1 (+sin)\n1st: rol(F1, N/4) (+cos)\n2nd: rol(F1, N/2) (-sin)\n3rd: ror(F1, N/4) (-cos)\n4th: returns to F1"]
    SEED --> DISC["DISCRETE DERIVATIVES\nSpatial d_x: F1 ^ rol(F1, 4)\nTemporal d_t: F1 ^ log.F1\nWidth d_W: Natural Fold vs Sine"]
    SEED --> V4["KLEIN TWINS & HOMOTOPY\n~P | anti(P) | conj(P)\ncollapse(F1, lambda) | attract() | cavity()"]
    SEED --> JI["JUST INTONATION & SEED SCALE\nY-Axis: f(h)=h/8, lambda(h)=8/h\nUpper 8..F = 4th Harmonic Octave\nX = q*R_W + r = (2^sigma * rho) * R_W\nVoid = (8/15)*(2^W-1), 16/15 * 15/8 = 2/1"]
    Z4 --> LANES["LANES (Z = A op B)\nLane 1: 0th xor 2nd = 0FFFFFFF0FFFFFFF\nLane 2: 1st xor 3rd = FFFF0FFFFFFF0FFF\nLane 3: 0th xor 1st (Quadrature beat)"]
```

---

## 7. Honest Mathematical Boundaries

Following the same rigor as `VESSEL-CALCULUS.md` §7:

1. **4-Bit Quantization vs. Smooth Differentiation:**
   In continuous calculus, $\frac{d}{d\theta}\sin\theta = \cos\theta$ identically. On a 4-bit register ($h_j \in \{0..15\}$), **quarter-turn rotation** `rol(H, N / 4)` is lossless and exact (zero quantization drift), whereas a raw nibble finite difference $h_{j+1} - h_j$ sees `0` across flat quantization plateaus (`FFFF` at 256 bits) and jumps at stair-step edges. Treat `rol(H, N / 4)` as the exact phase derivative and `H ^ rol(H, 4)` as the discrete transition/edge detector.
2. **Three Distinct "Inversions" in $\mathbb{Z}_{16}^M$:**
   Because 16 is even, the midpoint `7.5` sits *between* `7` and `8`:
   - `~H` (`15 − v`) mirrors symmetrically around `7.5` (`0↔F`, `7↔8`, `H + ~H = FFFF…`).
   - `anti(H)` (`(16 − v) mod 16`) is exact per-nibble two's-complement negation (`1↔F`, `7↔9`, fixing both `0x8` and `0x0`, and conserving Just frequency sum $f(h) + f(\operatorname{anti}(h)) = 2$).
   - `rol(H, N / 2)` is exact `180°` half-period shift (`−sin θ`), matching `~H` at every non-zero-crossing nibble while keeping `0x8` fixed at both `0°` and `∞`.
3. **Whole-Word Modular Scaling vs. External Sentinel Scaling (`2 R` Is Two Distinct Operations):**
   Inside a fixed $W$-bit register, multiplying the whole base-10 integer by $2$ (`(2 * R_W) mod 2^W`, i.e. `R_W << 1`) pushes each nibble's MSB into its left neighbor's LSB — producing a **carry-coupled wavefold** (`15BDFDB50A42024A` at 64b) rather than a clean sine. Preserving the sine's nibble shape while doubling its scale requires either **external Sentinel factoring** ($2 \cdot R_W$ via $\sigma_2 \mapsto \sigma_2 + 1$, mirroring Chime's $8^\sigma V_0$) or **harmonic phase resampling** ($\sin(2\theta)$). Never conflate the two.
4. **Just Intonation Precision Near `0x0` vs. `0x8`–`0xF`:**
   Under zero-bias Just Intonation ($f(h) = h/8$), pitch is logarithmic in $h$: the upper positive half (`0x8`–`0xF`) spans one dense octave (`0¢..+1088¢`, 8 exact harmonic partials with small cent residuals), whereas the lower half (`0x1`–`0x7`) spans three full sub-octaves (`−3600¢..−231¢`) down into the `0x0` silence pole ($-\infty\text{¢}$). Equal-tempered rulers (`12-TET`/`16-EDO`) hide that singularity at the cost of breaking `<< 1 = +1 octave` and injecting irrational roots.
5. **Exact Rational Core vs. `float32` Chime:**
   BitWave's expression evaluator ([`src/core/expression.ts`](../src/core/expression.ts)) runs entirely in exact `BigInt` rationals (with `chime.lambda` / `chime.kappa` quantized to exact thousandths at the bridge boundary), whereas the Chime evaluates curves in IEEE-754 `float32`. Crossing `BroadcastChannel('bitwave-feed')` crystallizes the continuous Chime into exact 4-bit nibbles — deterministic across browser, CLI and MCP.
6. **Width Quantization at `8` Bits:**
   At $W = 8$ bits ($M = 2$ nibbles), `N / 4 = 2` bits is a half-nibble bit shift rather than a full nibble shift. The cyclic 4-nibble quadrature ladder holds cleanly as a whole-nibble shift for all $W \ge 16$ (`16, 32, 64, 128, 256` bits).

---

## 8. Play It Live

- **One-click preset:** Open **`presets…`** in the top bar (between the brand and the width slider) and choose **`Seed Derivative Ladder`** (`seed-derivative-ladder` in [`src/core/presets.ts`](../src/core/presets.ts)). It boots at `64b` in split 3-D with `F1` (`chime`) driving `F2` (`+cos`), `F3` (`−sin`), `F4` (`−cos`), and `F5` (`Δx · Gray`), showing `Z1 = 0FFFFFFF0FFFFFFF` and `Z2 = FFFF0FFFFFFF0FFF` rotating in exact 90° lockstep.
- **Live Chime loop:** Open **`chime`** in `01 // SOURCE`, enable **`listen`**, and hit **`Bow→BW`** or **`×2b`** in The Ramanujan Chime (served on the same origin). The crystallized Chime drops directly into `F1`, steps `W` if **`×2b width`** is on, and drives all four derivative rungs plus the Gray edge detector live.
- **Inspect the Natural Fold $\Delta_W$:** Load `Sine` at `256b` into Lane 1 `A`, pull `WIDTH` down to `128b`, load `Sine` into `B`, and view `Z1` under `XOR` and `SUB` (or repeat with `Cosine` to watch the `∞` shock turn into an `8 | 7` V-cusp).
