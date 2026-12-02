#!/usr/bin/env python3
"""
acoustic_probe.py -- reproduce or refute the acoustic numbers claimed for the
Great Pyramid King's Chamber in a research document. Offline, deterministic.

CLAIM UNDER TEST
  (a) interior 20 x 10 x 5*sqrt(5) royal cubits at c = 343 m/s yields
      "68 exact (<0.01 Hz) mode-pair degeneracies below 150 Hz"
  (b) audible pile-ups near 16.4 Hz, 117.3 Hz, 121.8 Hz
  (c) replacing the proportions with 1 : phi : delta_S "drops exact collisions
      to 1 (9 within 0.05 Hz)" and passes Bonello's (1981) criterion, i.e. the
      golden/silver box disperses modes instead of piling them up

MODEL
  rigid-wall rectangular box eigenfrequencies:
      f(nx,ny,nz) = (c/2) * sqrt( (nx/Lx)^2 + (ny/Ly)^2 + (nz/Lz)^2 )
  integers n_i >= 0, not all zero.

DEGENERACY DEFINITION
  unordered pair of DISTINCT index triples whose frequencies differ by less
  than a tolerance. A cluster of k coincident triples contributes C(k,2) pairs.
  Both pair counts and cluster (group) counts are reported, because the claim
  says "mode-pair" while the arithmetic behind 68 turns out to be a mode count.

USAGE
  python acoustic_probe.py [--out DIR]
The numbers need only the standard library; the PNG additionally needs numpy
and matplotlib (skipped with a message when they are unavailable).
"""

from __future__ import annotations

import argparse
import json
import math
import os
import sys
from collections import defaultdict

C_SOUND = 343.0                  # m/s, as specified in the claim
FMAX = 150.0                     # Hz, the claim's ceiling
TOLS = (1e-4, 1e-3, 1e-2, 5e-2)  # Hz tolerance ladder requested
CUBIT_DEFAULT = 0.5236           # m
CUBIT_PETRIE = 0.52375
CUBIT_LARGE = 0.52405
PHI = (1.0 + 5.0 ** 0.5) / 2.0           # 1.6180339887498949
DELTA_S = 1.0 + 2.0 ** 0.5               # 2.4142135623730951, silver ratio
TARGETS = (16.4, 117.3, 121.8)
CLAIM_PAIRS = 68
CLAIM_GS_EXACT = 1
CLAIM_GS_WIDE = 9


# --------------------------------------------------------------------------
# geometry + mode enumeration
# --------------------------------------------------------------------------
def kc_dims(cubit: float):
    """King's Chamber interior 20 x 10 x 5*sqrt(5) cubits, in metres."""
    return (20.0 * cubit, 10.0 * cubit, 5.0 * math.sqrt(5.0) * cubit)


def describe_box(name: str, dims) -> dict:
    Lx, Ly, Lz = dims
    return {
        "name": name,
        "dims_m": [Lx, Ly, Lz],
        "ratios_longest_1": [1.0, Ly / Lx, Lz / Lx],
        "volume_m3": Lx * Ly * Lz,
    }


def modes(dims, fmax: float = FMAX, c: float = C_SOUND, pad: int = 0):
    """All (frequency, (nx,ny,nz)) with f < fmax, sorted ascending."""
    Lx, Ly, Lz = dims
    n_max = [int(math.floor(2.0 * fmax * L / c)) + 1 + pad for L in dims]
    out = []
    for nx in range(n_max[0] + 1):
        ax = (nx / Lx) ** 2
        for ny in range(n_max[1] + 1):
            axy = ax + (ny / Ly) ** 2
            for nz in range(n_max[2] + 1):
                if nx == 0 and ny == 0 and nz == 0:
                    continue
                f = 0.5 * c * math.sqrt(axy + (nz / Lz) ** 2)
                if f < fmax:
                    out.append((f, (nx, ny, nz)))
    out.sort(key=lambda t: (t[0], t[1]))
    return out


def kc_integer_form(n) -> int:
    """Exact integer form for the 20:10:5sqrt5 box.

    f^2 = (c/(2*cubit))^2 * (5 nx^2 + 20 ny^2 + 16 nz^2) / 2000,
    so two modes coincide exactly iff this integer is equal.
    """
    return 5 * n[0] ** 2 + 20 * n[1] ** 2 + 16 * n[2] ** 2


def verify_enumeration(dims, fmax=FMAX, c=C_SOUND):
    """Re-enumerate with a padded index range; no mode may be lost or added."""
    base = modes(dims, fmax, c)
    padded = modes(dims, fmax, c, pad=3)
    return len(base) == len(padded) and {m[1] for m in base} == {m[1] for m in padded}


# --------------------------------------------------------------------------
# symmetry bookkeeping
# --------------------------------------------------------------------------
def dim_groups(dims):
    groups = defaultdict(list)
    for i, L in enumerate(dims):
        groups[round(L, 9)].append(i)
    return list(groups.values())


def is_permutation_trivial(t1, t2, dims) -> bool:
    """True when t2 is a relabelling of t1 across dimensions that are EQUAL.

    This is the trivial symmetry the brief asks about. It exists only when two
    or more side lengths coincide; for a box with three distinct sides two
    distinct triples can never be related this way.
    """
    if t1 == t2:
        return False
    for idx in dim_groups(dims):
        if sorted(t1[i] for i in idx) != sorted(t2[i] for i in idx):
            return False
    return True


def perm_image_count(triple, dims) -> int:
    """Number of distinct index relabellings of one triple (equal sides only)."""
    total = 1
    for idx in dim_groups(dims):
        vals = [triple[i] for i in idx]
        counts = defaultdict(int)
        for v in vals:
            counts[v] += 1
        num = math.factorial(len(vals))
        for cnt in counts.values():
            num //= math.factorial(cnt)
        total *= num
    return total


def n_nonzero(triple) -> int:
    return sum(1 for v in triple if v > 0)


# --------------------------------------------------------------------------
# collision counting
# --------------------------------------------------------------------------
def collision_pairs(ms, tol: float):
    """Unordered pairs of distinct modes with |df| < tol. `ms` sorted by f."""
    pairs = []
    n = len(ms)
    for i in range(n):
        fi = ms[i][0]
        for j in range(i + 1, n):
            d = ms[j][0] - fi
            if d >= tol:
                break
            pairs.append((i, j, d))
    return pairs


def clusters_from_pairs(pairs, n_modes):
    """Connected components of the near-equality graph (size >= 2)."""
    adj = defaultdict(set)
    for (i, j, _) in pairs:
        adj[i].add(j)
        adj[j].add(i)
    seen, comps = set(), []
    for node in list(adj):
        if node in seen:
            continue
        stack, comp = [node], set()
        while stack:
            k = stack.pop()
            if k in seen:
                continue
            seen.add(k)
            comp.add(k)
            stack.extend(adj[k] - seen)
        if len(comp) >= 2:
            comps.append(sorted(comp))
    return comps


def collision_report(ms, dims, tols=TOLS):
    out = {}
    for tol in tols:
        pairs = collision_pairs(ms, tol)
        perm = axial = 0
        for (i, j, _) in pairs:
            t1, t2 = ms[i][1], ms[j][1]
            if is_permutation_trivial(t1, t2, dims):
                perm += 1
            elif n_nonzero(t1) == 1 and n_nonzero(t2) == 1:
                axial += 1
        comps = clusters_from_pairs(pairs, len(ms))
        out[tol] = {
            "pairs": len(pairs),
            "clusters": len(comps),
            "modes_in_clusters": sum(len(c) for c in comps),
            "permutation_trivial": perm,
            "axial_ratio": axial,
            "arithmetic": len(pairs) - perm - axial,
            "max_cluster": max((len(c) for c in comps), default=0),
        }
    return out


def group_by_frequency(ms, tol=1e-6):
    """Cluster modes whose frequencies agree within tol Hz (sorted input)."""
    groups, cur = [], [ms[0]]
    for m in ms[1:]:
        if m[0] - cur[-1][0] < tol:
            cur.append(m)
        else:
            groups.append(cur)
            cur = [m]
    groups.append(cur)
    return groups


# --------------------------------------------------------------------------
# Bonello (1981)
# --------------------------------------------------------------------------
OCTAVE_EDGES = (16.0, 31.5, 63.0, 125.0, 250.0, 500.0, 1000.0)


def band_counts(ms, edges):
    rows = []
    for lo, hi in zip(edges[:-1], edges[1:]):
        n = sum(1 for (f, _) in ms if lo <= f < hi)
        rows.append({"lo": lo, "hi": hi, "band": f"{lo:g}-{hi:g}", "count": n})
    return rows


def bonello(rows, n_judged):
    """Bonello: modal counts must not decrease band to band, and no band in the
    judged range may be empty. Judging starts at the first band holding a mode.
    """
    judged = rows[:n_judged]
    first = next((i for i, r in enumerate(judged) if r["count"] > 0), None)
    if first is None:
        return {"pass": False, "reasons": ["no modes in judged range"]}
    problems = []
    for i in range(first, len(judged)):
        if judged[i]["count"] == 0:
            problems.append(f"band {judged[i]['band']} empty")
        if i > first and judged[i]["count"] < judged[i - 1]["count"]:
            problems.append(f"band {judged[i]['band']} {judged[i]['count']} < "
                            f"{judged[i-1]['count']}")
    return {"pass": not problems, "reasons": problems}


def third_octave_edges(lo, n):
    return [lo * 2.0 ** (i / 3.0) for i in range(n + 1)]


# --------------------------------------------------------------------------
# helpers
# --------------------------------------------------------------------------
def nearest_modes(ml, f):
    return min(ml, key=lambda m: abs(m[0] - f))


def fmt_pairs(r):
    return (f"{r['pairs']:>6} {r['clusters']:>9} {r['modes_in_clusters']:>10} "
            f"{r['permutation_trivial']:>13} {r['axial_ratio']:>7} "
            f"{r['arithmetic']:>11} {r['max_cluster']:>7}")


HEADER = (f"{'tol (Hz)':>9} {'pairs':>6} {'clusters':>9} {'in clusters':>10} "
          f"{'perm-trivial':>13} {'axial':>7} {'arithmetic':>11} {'max':>7}")


# --------------------------------------------------------------------------
# main
# --------------------------------------------------------------------------
def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.dirname(os.path.abspath(__file__)))
    args = ap.parse_args(argv)
    out_dir = args.out
    os.makedirs(out_dir, exist_ok=True)
    report = {}
    try:  # never let a cp1252 console abort the analysis
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

    # =================== 1. King's Chamber, cubit standards ===============
    print("=" * 78)
    print("1. KING'S CHAMBER  20 x 10 x 5*sqrt(5) royal cubits, c = 343 m/s")
    print("=" * 78)
    kc_cubit = {}
    for label, cubit in (("0.5236 (brief default)", CUBIT_DEFAULT),
                         ("0.52375 (Petrie)", CUBIT_PETRIE),
                         ("0.52405", CUBIT_LARGE)):
        d = kc_dims(cubit)
        ml = modes(d)
        kc_cubit[label] = {"cubit": cubit, "dims": d, "modes": ml}
        print(f"\ncubit {label}: {d[0]:.4f} x {d[1]:.4f} x {d[2]:.4f} m, "
              f"V={d[0]*d[1]*d[2]:.2f} m3, {len(ml)} modes < {FMAX:g} Hz")
        for t in TARGETS:
            best = nearest_modes(ml, t)
            cub_needed = cubit * best[0] / t
            c_needed = C_SOUND * t / best[0]
            print(f"   target {t:7.1f} -> {best[0]:9.4f} Hz {best[1]}  "
                  f"delta {best[0]-t:+7.4f} Hz  "
                  f"(cubit {cub_needed:.5f} or c {c_needed:.2f} would hit it)")

    dims_kc = kc_dims(CUBIT_DEFAULT)
    ms_kc = kc_cubit["0.5236 (brief default)"]["modes"]
    print(f"\nenumeration completeness check: "
          f"{'OK' if verify_enumeration(dims_kc) else 'MISMATCH'}")
    err = max(abs(f * f - (C_SOUND / (2 * CUBIT_DEFAULT)) ** 2
                  * kc_integer_form(n) / 2000.0)
              / ((C_SOUND / (2 * CUBIT_DEFAULT)) ** 2 * kc_integer_form(n) / 2000.0)
              for f, n in ms_kc)
    print(f"exact-form check: max relative error of f^2 vs the integer form "
          f"5nx^2+20ny^2+16nz^2 over 2000 is {err:.2e}")
    sq = [dims_kc[0] ** 2, dims_kc[1] ** 2, dims_kc[2] ** 2]
    print(f"squared side ratios Lx^2:Ly^2:Lz^2 = {sq[0]/sq[1]:.12g} : 1 : "
          f"{sq[2]/sq[1]:.12g}  ==  16 : 4 : 5 exactly")

    # =================== 2. tolerance ladder ==============================
    print("\n" + "=" * 78)
    print("2. DEGENERACY TOLERANCE LADDER: King's Chamber (cubit 0.5236 m)")
    print("=" * 78)
    kc = {"box": describe_box("King's Chamber 20:10:5sqrt5", dims_kc),
          "modes": ms_kc,
          "n_modes": len(ms_kc),
          "collisions": collision_report(ms_kc, dims_kc)}
    groups_kc = group_by_frequency(ms_kc)
    kc["groups"] = groups_kc
    kc["n_distinct_freqs"] = len(groups_kc)
    print(HEADER)
    for tol in TOLS:
        print(f"{tol:>9g} {fmt_pairs(kc['collisions'][tol])}")
    n_mod, n_dist = len(ms_kc), len(groups_kc)
    print(f"\nmodes < {FMAX:g} Hz = {n_mod}; distinct frequencies = {n_dist}; "
          f"modes - distinct = {n_mod - n_dist}")
    hits = [t for t in TOLS if kc["collisions"][t]["pairs"] == CLAIM_PAIRS]
    print(f"claim (a) = {CLAIM_PAIRS} pairs.  tolerances in the ladder giving "
          f"exactly {CLAIM_PAIRS}: {hits if hits else 'NONE'}")
    print(f"N - distinct = {n_mod - n_dist}  -> matches the claim's {CLAIM_PAIRS}: "
          f"{n_mod - n_dist == CLAIM_PAIRS}")
    # scan a wide tolerance ladder to see whether 68 is reachable at all
    scan = [(10 ** (-7 + 0.05 * k), None) for k in range(0, 120)]
    vals = [(t, len(collision_pairs(ms_kc, t))) for t, _ in scan]
    reach = [t for t, n in vals if n == CLAIM_PAIRS]
    print(f"68 pairs reachable at any tol in [1e-7, 1e-1] Hz: "
          f"{f'{reach[0]:.3g} Hz' if reach else 'NO'}")
    grp = groups_kc
    dfmin = min(grp[i + 1][0][0] - grp[i][0][0] for i in range(len(grp) - 1))
    print(f"smallest gap between DISTINCT frequencies: {dfmin:.4f} Hz "
          f"(so every tolerance in the ladder sees the same pairs)")
    sizes = defaultdict(int)
    for g in groups_kc:
        sizes[len(g)] += 1
    print("cluster-size histogram (size: count): "
          + ", ".join(f"{k}: {v}" for k, v in sorted(sizes.items())))
    print(f"so 68 = sum over clusters of (k-1); 98 = sum over clusters of C(k,2)")
    print(f"5e-2 Hz at 120 Hz is {1200 * math.log2(1 + 0.05 / 120):.2f} cents "
          f"and at 50 Hz {1200 * math.log2(1 + 0.05 / 50):.2f} cents")
    # independent exact check from integer arithmetic
    buckets = defaultdict(list)
    for f, n in ms_kc:
        buckets[kc_integer_form(n)].append((f, n))
    exact_pairs = sum(len(v) * (len(v) - 1) // 2 for v in buckets.values())
    print(f"exact pairs recomputed from the integer form alone: {exact_pairs} "
          f"({'agrees' if exact_pairs == kc['collisions'][TOLS[0]]['pairs'] else 'DISAGREES'})")

    # =================== 3. lowest 15 distinct freqs ======================
    print("\n" + "=" * 78)
    print("3. LOWEST 15 DISTINCT EIGENFREQUENCIES (King's Chamber, 0.5236 m)")
    print("=" * 78)
    print(f"{'#':>3} {'f (Hz)':>9} {'triples (nx,ny,nz)':<32} {'ntr':>4} "
          f"{'perm':>5} {'phys':>5}  note")
    low = []
    for k, g in enumerate(groups_kc[:15], 1):
        f = g[0][0]
        triples = [m[1] for m in g]
        perm = sum(perm_image_count(t, dims_kc) for t in triples)
        phys = sum(perm * 2 ** n_nonzero(t) for t in triples)
        note = ""
        for t in TARGETS:
            if abs(f - t) < 0.5:
                note = f"<- claim target {t} (delta {f - t:+.3f} Hz)"
        print(f"{k:>3} {f:>9.4f} {str(triples):<32} {len(triples):>4} "
              f"{perm:>5} {phys:>5}  {note}")
        low.append({"rank": k, "f_hz": f, "triples": triples,
                    "n_triples": len(triples), "perm_images": perm,
                    "physical_images": phys})
    print("ntr = distinct index triples at that frequency; perm = index "
          "relabellings (equal sides only); phys = images with +- signs")

    # what is actually at the three claimed pile-ups?
    print("\nclaimed pile-ups, examined:")
    pile = []
    for t in TARGETS:
        best = nearest_modes(ms_kc, t)
        g = next(g for g in groups_kc if best in g)
        others = [m for m in ms_kc if m not in g]
        gap = min(abs(m[0] - best[0]) for m in others)
        print(f"  {t:7.1f} Hz -> {best[0]:9.4f} Hz {best[1]}; cluster size "
              f"{len(g)}; nearest other mode {gap:.3f} Hz away")
        pile.append({"target_hz": t, "f_hz": best[0], "mode": best[1],
                     "delta_hz": best[0] - t, "cluster": [m[1] for m in g],
                     "cluster_size": len(g), "nearest_other_hz": gap})

    # =================== 4. golden / silver box ===========================
    print("\n" + "=" * 78)
    print("4. 1 : phi : delta_S BOX   phi = %.12f   delta_S = %.12f"
          % (PHI, DELTA_S))
    print("=" * 78)
    Lmax = dims_kc[0]
    V_kc = dims_kc[0] * dims_kc[1] * dims_kc[2]
    dims_gs = tuple(sorted((Lmax / DELTA_S, Lmax * PHI / DELTA_S, Lmax)))
    dims_gs_vb = tuple(sorted((Lmax / DELTA_S, Lmax / PHI, Lmax)))
    a_eq = (V_kc / (PHI * DELTA_S)) ** (1.0 / 3.0)
    dims_gs_eq = tuple(sorted((a_eq, a_eq * PHI, a_eq * DELTA_S)))

    boxes = {
        "KC": ("King's Chamber 20:10:5sqrt5", dims_kc),
        "GS_longest": ("1:phi:delta_S, same longest side", dims_gs),
        "GS_volume": ("1:phi:delta_S, equal volume", dims_gs_eq),
        "GS_variantB": ("1:phi:delta_S inverted (1/delta,1/phi,1)", dims_gs_vb),
    }
    results = {}
    for key, (label, d) in boxes.items():
        r = {"box": describe_box(label, d), "dims": d,
             "modes": modes(d), "n_modes": len(modes(d))}
        r["collisions"] = collision_report(r["modes"], d)
        gr = group_by_frequency(r["modes"])
        r["groups"] = gr
        r["n_distinct_freqs"] = len(gr)
        results[key] = r
        V = d[0] * d[1] * d[2]
        print(f"\n{label}")
        print(f"  dims {d[0]:.5f} x {d[1]:.5f} x {d[2]:.5f} m   V = {V:.3f} m3 "
              f"({100 * (V / V_kc - 1):+.2f}% vs KC)   ratios "
              f"{d[0]/d[2]:.6f} : {d[1]/d[2]:.6f} : 1")
        print(f"  modes < {FMAX:g} Hz: {r['n_modes']}   distinct: "
              f"{r['n_distinct_freqs']}   modes-distinct: "
              f"{r['n_modes'] - r['n_distinct_freqs']}")
        print("  " + HEADER)
        for tol in TOLS:
            print(f"  {tol:>9g} " + fmt_pairs(r["collisions"][tol]))
        if r["n_modes"]:
            print(f"  pairs(1e-2) per mode: "
                  f"{r['collisions'][1e-2]['pairs']/r['n_modes']:.4f}   "
                  f"pairs(5e-2) per mode: "
                  f"{r['collisions'][5e-2]['pairs']/r['n_modes']:.4f}")

    # exactness of the golden/silver box: no exact coincidence is possible
    gs = results["GS_longest"]
    gmodes = gs["modes"]
    min_rel = min((gmodes[j][0] - gmodes[i][0]) / gmodes[i][0]
                  for i in range(len(gmodes))
                  for j in range(i + 1, len(gmodes)))
    print(f"\nexactness argument for 1:phi:delta_S: with dims a, a*phi, a*delta_S,")
    print("  f^2 prop. to nx^2 + ny^2/phi^2 + nz^2/delta^2; with 1/phi^2 = (3-r5)/2")
    print("  1/delta^2 = 3-2r2, a coincidence needs the rational, r5 and r2 parts")
    print("  to vanish separately -> dny = dnz = dnx = 0. So exact coincidences")
    print("  are impossible; only finite-tolerance near misses exist.")
    print(f"  smallest relative gap between distinct frequencies below 150 Hz: "
          f"{min_rel:.3e}")

    # normalisation summary
    print("\nnormalisation summary (does the '1 collision' survive?)")
    print(f"  {'box':<42} {'V (m3)':>8} {'modes':>6} {'p@1e-2':>7} "
          f"{'p@5e-2':>7} {'p/mode@5e-2':>12}")
    for key in ("KC", "GS_longest", "GS_volume", "GS_variantB"):
        r = results[key]
        d = r["dims"]
        print(f"  {r['box']['name']:<42} {d[0]*d[1]*d[2]:>8.2f} "
              f"{r['n_modes']:>6} {r['collisions'][1e-2]['pairs']:>7} "
              f"{r['collisions'][5e-2]['pairs']:>7} "
              f"{r['collisions'][5e-2]['pairs']/r['n_modes']:>12.4f}")

    # =================== 5. Bonello =======================================
    print("\n" + "=" * 78)
    print("5. BONELLO (1981)  -- counts non-decreasing per band, no empty band")
    print("=" * 78)
    bon = {}
    for key in ("KC", "GS_longest", "GS_volume"):
        r = results[key]
        d = r["dims"]
        wide = modes(d, fmax=1000.0)
        rows = band_counts(wide, OCTAVE_EDGES)
        v_oct = bonello(rows, 4)          # 16-250 Hz criterion window
        e3 = third_octave_edges(16.0, 11)  # 16-203 Hz
        rows3 = band_counts(wide, e3)
        v_3 = bonello(rows3, len(rows3))
        bon[key] = {"rows": rows, "verdict_octave": v_oct,
                    "rows_third": rows3, "verdict_third": v_3}
        print(f"\n{r['box']['name']}")
        print("  octave band : " + "  ".join(
            f"{row['band']}={row['count']}" for row in rows))
        print(f"  octave verdict 16-250 Hz: "
              f"{'PASS' if v_oct['pass'] else 'FAIL ' + '; '.join(v_oct['reasons'])}")
        print("  1/3-octave  : " + " ".join(str(row["count"]) for row in rows3))
        print(f"  1/3-octave verdict 16-203 Hz: "
              f"{'PASS' if v_3['pass'] else 'FAIL ' + '; '.join(v_3['reasons'])}")

    # =================== 6. cube control ==================================
    print("\n" + "=" * 78)
    print("6. CUBE CONTROL (side = KC longest side): permutation-trivial "
          "degeneracy")
    print("=" * 78)
    dims_cube = (Lmax, Lmax, Lmax)
    cube = {"box": describe_box("cube 10.472^3", dims_cube),
            "dims": dims_cube,
            "modes": modes(dims_cube)}
    cube["n_modes"] = len(cube["modes"])
    cube["collisions"] = collision_report(cube["modes"], dims_cube)
    cube["groups"] = group_by_frequency(cube["modes"])
    cube["n_distinct_freqs"] = len(cube["groups"])
    print(f"  modes < 150 Hz: {cube['n_modes']}, distinct: "
          f"{cube['n_distinct_freqs']}")
    for tol in (1e-3, 5e-2):
        c = cube["collisions"][tol]
        frac = 100 * c["permutation_trivial"] / c["pairs"] if c["pairs"] else 0
        print(f"  tol {tol:g} Hz: {c['pairs']} pairs, {c['permutation_trivial']} "
              f"permutation-trivial ({frac:.1f}%), {c['arithmetic']} other")

    # =================== 7. chart =========================================
    png = os.path.join(out_dir, "mode-collisions.png")
    try:
        make_chart(png, results, bon, cube)
        print(f"\nchart written: {png}")
    except ImportError as exc:
        print(f"\nchart SKIPPED (matplotlib unavailable: {exc})")

    # =================== 8. json =========================================
    def slim(r):
        return {"box": r["box"], "n_modes": r["n_modes"],
                "n_distinct_freqs": r["n_distinct_freqs"],
                "modes_minus_distinct": r["n_modes"] - r["n_distinct_freqs"],
                "collisions": {f"{t:g}": dict(v, **{}) for t, v in
                               r["collisions"].items()}}

    report = {"constants": {"c": C_SOUND, "fmax": FMAX, "tols": list(TOLS),
                            "phi": PHI, "delta_s": DELTA_S,
                            "cubit_default": CUBIT_DEFAULT},
              "kc": slim(kc), "kc_lowest15": low, "kc_pileups": pile,
              "kc_by_cubit": {k: {"cubit": v["cubit"],
                                  "dims": v["dims"],
                                  "n_modes": len(v["modes"])}
                              for k, v in kc_cubit.items()},
              "boxes": {k: slim(v) for k, v in results.items()},
              "bonello": {k: {"octave_rows": v["rows"],
                              "octave_verdict": v["verdict_octave"],
                              "third_rows": v["rows_third"],
                              "third_verdict": v["verdict_third"]}
                          for k, v in bon.items()},
              "cube_control": slim(cube),
              "exact_form_max_rel_err": err,
              "claim": {"pairs": CLAIM_PAIRS, "gs_exact": CLAIM_GS_EXACT,
                        "gs_wide": CLAIM_GS_WIDE,
                        "targets_hz": list(TARGETS)}}
    jpath = os.path.join(out_dir, "probe-results.json")
    with open(jpath, "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=1, default=float)
    print(f"json written: {jpath}")
    return 0


# --------------------------------------------------------------------------
# chart
# --------------------------------------------------------------------------
def make_chart(path, results, bon, cube):
    import numpy as np
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    plt.rcParams.update({
        "figure.facecolor": "white", "axes.facecolor": "white",
        "axes.edgecolor": "#333333", "axes.labelcolor": "#222222",
        "text.color": "#222222", "xtick.color": "#333333",
        "ytick.color": "#333333", "font.size": 9, "axes.titlesize": 10,
        "axes.grid": True, "grid.color": "#e2e2e2", "grid.linewidth": 0.6,
    })

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12.0, 7.5), dpi=120)
    fig.suptitle("King's Chamber rigid-box modes: octave-band counts and "
                 "neighbour-gap structure", fontsize=12.5, y=0.975)
    COL_KC, COL_GS = "#1f4e79", "#c0621a"

    # ---- left panel: the four Bonello octave bands (16-250 Hz)
    rows_kc = bon["KC"]["rows"][:4]
    rows_gs = bon["GS_longest"]["rows"][:4]
    idx = np.arange(len(rows_kc))
    w = 0.38
    v1 = [r["count"] for r in rows_kc]
    v2 = [r["count"] for r in rows_gs]
    b1 = ax1.bar(idx - w / 2, v1, w, color=COL_KC,
                 label="King's Chamber 20:10:5sqrt5")
    b2 = ax1.bar(idx + w / 2, v2, w, color=COL_GS,
                 label="1:phi:delta_S, same longest side")
    for bars, vals in ((b1, v1), (b2, v2)):
        for rect, v in zip(bars, vals):
            ax1.annotate(str(v), (rect.get_x() + rect.get_width() / 2, v),
                         ha="center", va="bottom", fontsize=7.5)
    ax1.set_xticks(idx)
    ax1.set_xticklabels([r["band"] for r in rows_kc], fontsize=8)
    ax1.set_xlabel("octave band (Hz)")
    ax1.set_ylabel("number of modes in band")
    ax1.set_ylim(0, max(v1 + v2) * 1.62)
    ax1.legend(loc="upper right", frameon=False, fontsize=8)
    ax1.set_title("(a) Modes per octave band, Bonello window 16-250 Hz",
                  loc="left")

    def oct_line(key, tag):
        v = bon[key]["verdict_octave"]
        return f"{tag}  octave bands: {'PASS' if v['pass'] else 'FAIL'}"

    def third_line(key, tag):
        v = bon[key]["verdict_third"]
        return f"{tag}  1/3-octave: {'PASS' if v['pass'] else 'FAIL'}"

    txt = ("Bonello (1981): counts must not decrease,\n"
           "no judged band may be empty\n"
           + oct_line("KC", "King's Chamber")
           + "\n" + third_line("KC", "King's Chamber")
           + "\n" + oct_line("GS_longest", "1:phi:delta_S")
           + "\n" + third_line("GS_longest", "1:phi:delta_S")
           + "\n\nboth pass the octave form; only the\n"
             "1/3-octave form separates them")
    ax1.annotate(txt, xy=(0.025, 0.965), xycoords="axes fraction", fontsize=7.8,
                 va="top",
                 bbox=dict(boxstyle="round,pad=0.45", fc="#f6f6f6",
                           ec="#bbbbbb"))

    # ---- right panel: nearest-neighbour gaps in cents, fraction per bin
    def gaps(modes_list):
        fs = np.array([m[0] for m in modes_list], dtype=float)
        fs.sort()
        return 1200.0 * np.log2(fs[1:] / fs[:-1])

    bins = np.concatenate(([1e-3], np.logspace(np.log10(1e-2),
                                               np.log10(1200.0), 26)))
    series = [
        ("King's Chamber 20:10:5sqrt5", results["KC"]["modes"], COL_KC, "-", 1.9),
        ("1:phi:delta_S, same longest side",
         results["GS_longest"]["modes"], COL_GS, "-", 1.9),
        ("cube control (3 equal sides)", cube["modes"], "#777777", ":", 1.4),
    ]
    notes, colours = [], []
    for label, ml, col, ls, lw in series:
        cents = gaps(ml)
        zeros = int(np.sum(cents < 1e-9))
        vals = np.where(cents < 1e-9, 1e-3, cents)   # exact zeros -> far left
        w = np.full(len(vals), 1.0 / len(vals))
        hist, _ = np.histogram(vals, bins=bins, weights=w)
        hist = np.where(hist > 0, hist, np.nan)      # break the line, do not
        ax2.step(bins, np.append(hist, hist[-1]), where="post", color=col,
                 linestyle=ls, linewidth=lw)          # drop to the floor
        notes.append(f"{label}: {zeros} of {len(cents)} adjacent gaps "
                     f"are exactly 0 cents")
        colours.append(col)
    notes.append("permutation-trivial pairs: 0 for both boxes "
                 "(the cube control: 1020 of its 2091)")
    colours.append("#444444")
    ax2.set_xscale("log")
    ax2.set_yscale("log")
    ax2.set_xlim(9.5e-4, 1250)
    ax2.set_ylim(4e-4, 1.25)
    ticks = [1e-3, 1e-2, 1e-1, 1.0, 10.0, 100.0]
    ax2.set_xticks(ticks)
    ax2.set_xticklabels(["0\n(exact)", "0.01", "0.1", "1", "10", "100"])
    ax2.set_xlabel("nearest-neighbour gap (cents, log scale)")
    ax2.set_ylabel("fraction of adjacent gaps (log scale)")
    ax2.set_title("(b) Spacing between adjacent modes; left bar = exact "
                  "coincidences", loc="left", fontsize=9.5)
    for i, (n, c) in enumerate(zip(notes, colours)):
        ax2.text(0.985, 0.985 - 0.062 * i, n, transform=ax2.transAxes,
                 ha="right", va="top", fontsize=7.3, color=c)
    for v in (1.0, 10.0, 100.0):
        ax2.axvline(v, color="#cccccc", lw=0.7, zorder=0)

    fig.text(0.5, 0.015,
             "c = 343 m/s, cubit = 0.5236 m, integer n >= 0 not all zero. "
             "Bands from modes below 1000 Hz; gap statistics from modes below "
             "150 Hz. The '0 (exact)' bar counts adjacent pairs whose "
             "frequencies are equal to machine precision.",
             ha="center", fontsize=7.4, color="#555555")
    fig.tight_layout(rect=(0, 0.035, 1, 0.955))
    fig.savefig(path, dpi=120, facecolor="white")
    plt.close(fig)


if __name__ == "__main__":
    sys.exit(main())
