#!/usr/bin/env python
"""Independent audit of the number-theory claims in the two Ramanujan articles.

Stdlib only (decimal + fractions). Every constant is recomputed from scratch:
pi by Chudnovsky, the 1914 series by exact rationals, the p-adic sums by exact
integer arithmetic, the partition numbers by Euler's recurrence, and the
elliptic-curve group by exact rationals.

Usage:
    python tools/verify-ramanujan-series.py          # table, exit 1 on mismatch
    python tools/verify-ramanujan-series.py --json   # envelope on stdout
"""
from __future__ import annotations

import json
import math
import sys
from decimal import Decimal, getcontext, localcontext
from fractions import Fraction

getcontext().prec = 900

ROWS = []


def record(label, got, want, ok, note=""):
    ROWS.append({"label": label, "got": str(got), "want": str(want), "ok": bool(ok), "note": note})


def check(label, got, want, note=""):
    record(label, got, want, str(got) == str(want), note)


def close(label, got, want, tol, note=""):
    ok = abs(float(got) - float(want)) <= tol
    record(label, f"{float(got):.10g}", f"{float(want):.10g}", ok, note)


def check_true(label, cond, note=""):
    record(label, "true" if cond else "false", "true", cond, note)


# ---------------------------------------------------------------------------
# pi and the 1914 series
# ---------------------------------------------------------------------------
def pi_chudnovsky(digits=600):
    with localcontext() as ctx:
        ctx.prec = digits + 40
        c = Decimal(426880) * Decimal(10005).sqrt()
        m, l, x, k, s = 1, 13591409, 1, 6, Decimal(13591409)
        for i in range(1, digits // 14 + 3):
            m = (k ** 3 - 16 * k) * m // i ** 3
            l += 545140134
            x *= -262537412640768000
            s += Decimal(m * l) / Decimal(x)
            k += 12
        return +(c / s)


PI = pi_chudnovsky(600)
INV_PI = Decimal(1) / PI
PI_CF = pi_chudnovsky(2200)  # the 2,000-term CF needs more than 600 digits


def frac_digits(value, count):
    s = format(value, "f")
    frac = s.split(".")[1] if "." in s else ""
    return (frac + "0" * count)[:count]


def ramanujan_series(m):
    total = Fraction(0)
    for k in range(m + 1):
        total += Fraction(math.factorial(4 * k) * (26390 * k + 1103), math.factorial(k) ** 4 * 396 ** (4 * k))
    with localcontext() as ctx:
        ctx.prec = 700
        pref = Decimal(2) * Decimal(2).sqrt() / Decimal(9801)
        return +(Decimal(total.numerator) / Decimal(total.denominator) * pref)


def ramanujan_partial(m):
    with localcontext() as ctx:
        ctx.prec = 700
        return +(Decimal(1) / ramanujan_series(m))


def frac_bits(value, count):
    f = value - int(value)
    out = []
    for _ in range(count):
        f *= 2
        out.append(int(f))
        f -= int(f)
    return out


def is_pal_bin(n):
    b = bin(n)[2:]
    return b == b[::-1]


def odd_part(n):
    while n % 2 == 0:
        n //= 2
    return n


# --- 1/292 -----------------------------------------------------------------
bits = []
x = Fraction(1, 292)
for _ in range(36):
    x *= 2
    bits.append(int(x))
    x -= int(x)
check("1/292 leading binary bits", "".join(map(str, bits[:18])), "000000001110000001")
check("0.00 overline 000000111 = 1/292", Fraction(7, 2044), Fraction(1, 292))
check("article's 0.00 overline 000001110 = 1/146", Fraction(14, 2044), Fraction(1, 146))

# --- Gauss-Kuzmin ----------------------------------------------------------
with localcontext() as ctx:
    ctx.prec = 2400
    x = PI_CF
    cf = []
    for _ in range(2001):
        a = int(x)
        cf.append(a)
        frac = x - a
        if frac == 0:
            break
        x = 1 / frac
part = cf[1:]
strict = sum(1 for v in part if is_pal_bin(v)) / len(part)
oddp = sum(1 for v in part if is_pal_bin(odd_part(v))) / len(part)
check("pi CF opening [3,7,15,1,292]", ",".join(map(str, cf[:5])), "3,7,15,1,292")
close("strict binary palindrome rate", 100 * strict, 60.95, 0.01)
close("odd-part palindrome rate", 100 * oddp, 94.40, 0.01)
GK = lambda k: math.log2(1 + 1 / (k * (k + 2)))
KMAX = 1_000_000
th_strict = sum(GK(k) for k in range(1, KMAX + 1) if is_pal_bin(k))
th_odd = sum(GK(k) for k in range(1, KMAX + 1) if is_pal_bin(odd_part(k)))
close("GK strict theoretical %", 100 * th_strict, 60.72, 0.01)
close("GK odd-part theoretical %", 100 * th_odd, 94.01, 0.01)
close("strict z-score", (strict - th_strict) / math.sqrt(th_strict * (1 - th_strict) / len(part)), 0.21, 0.02)
close("odd z-score", (oddp - th_odd) / math.sqrt(th_odd * (1 - th_odd) / len(part)), 0.73, 0.02)
close("P(a >= 292) %", 100 * math.log2(1 + 1 / 292), 0.4932, 0.0002)
close("4 positions any >= 292 %", 100 * (1 - (1 - math.log2(1 + 1 / 292)) ** 4), 1.958, 0.01)

# --- rate of convergence ---------------------------------------------------
close("decimal digits per term", math.log10(396 ** 4 / 256), 7.982541, 1e-6)
close("binary bits per term", math.log2(396 ** 4 / 256), 26.517426, 1e-6)

# --- partial sums ----------------------------------------------------------
print_pi = frac_digits(PI, 400)
for m, want_err, want_locked, want_lb in [
    (0, 7.642e-8, 6, 23.64),
    (1, 6.395e-16, 15, 50.47),
    (15, 4.464e-128, 127, 423.05),
    (16, 4.513e-136, 135, 449.61),
    (17, 4.570e-144, 142, 476.17),
]:
    pm = ramanujan_partial(m)
    err = pm - PI
    d = frac_digits(pm, 400)
    locked = 0
    for a, b in zip(d, print_pi):
        if a != b:
            break
        locked += 1
    close(f"M={m} error", float(err), want_err, max(abs(want_err) * 5e-4, 1e-30))
    check(f"M={m} locked digits", locked, want_locked)
    close(f"M={m} -log2(err)", float(-err.copy_abs().ln() / Decimal(2).ln()), want_lb, 0.01)

p2 = ramanujan_partial(2)
err2 = p2 - PI
lb2 = float(-err2.copy_abs().ln() / Decimal(2).ln())
b_a, b_b = frac_bits(p2, 200), frac_bits(PI, 200)
lock2 = 0
for u, v in zip(b_a, b_b):
    if u != v:
        break
    lock2 += 1
check("M=2 locked binary bits", lock2, 74)
close("M=2 carry lag", lb2 - lock2, 3.22, 0.01)

# --- Manim forensics -------------------------------------------------------
p16, p17 = ramanujan_partial(16), ramanujan_partial(17)
d16, d17 = frac_digits(p16, 400), frac_digits(p17, 400)
check("digit 142 in pi16/pi17/pi", d16[141] + d17[141] + print_pi[141], "333")
check("pi16 row 5 glyphs", d16[135:142], "6829993")
check("pi17 row 5 glyphs", d17[135:142], "2317253")
islands = [i + 1 for i in range(143, 360) if d16[i] == d17[i]]
check("stationary islands", ",".join(map(str, islands)), "162,163,165,174,202,215,218,242,260,266,291,299,340")
check("no island matches true pi", sum(1 for i in islands if d16[i - 1] == print_pi[i - 1]), 0)

# --- 1913 letter identity --------------------------------------------------
with localcontext() as ctx:
    ctx.prec = 400
    lhs = (PI * Decimal(1).exp() / 2).sqrt()
    series = Decimal(0)
    term = Decimal(1)
    for k in range(400):
        if k:
            term /= (2 * k + 1)
        series += term
    tail = Decimal(0)
    for n in range(400, 0, -1):
        tail = Decimal(n) / (1 + tail)
    rhs = series + 1 / (1 + tail)
    check("Ramanujan 1913 identity to 1.62e-17", f"{float(lhs - rhs):.2e}", "-1.62e-17")

# --- 1/9801 ----------------------------------------------------------------
with localcontext() as ctx:
    ctx.prec = 220
    v = str(Decimal(1) / Decimal(9801))
check("1/9801 opens 0001020304...", v[:16], "0.00010203040506")
expected_block = "".join(f"{i:02d}" for i in range(100) if i != 98)
check("1/9801 first block (skips 98)", v[2 : 2 + len(expected_block)], expected_block)

# ---------------------------------------------------------------------------
# modular algebra
# ---------------------------------------------------------------------------
s29 = Decimal(29).sqrt()
u = (Decimal(5) + s29) / 2
g12 = Decimal(9801) + Decimal(1820) * s29
u58 = Decimal(99) + Decimal(13) * Decimal(58).sqrt()
check("u58 - 1/u58 = 198", f"{float(u58 - 1 / u58):.12f}", "198.000000000000")
check("2(u58 - 1/u58) = 396", f"{float(2 * (u58 - 1 / u58)):.12f}", "396.000000000000")
close("g58^12 = u^6", float(g12), float(u ** 6), 1e-6)
check("9801^2 - 29*1820^2 = 1", 9801 ** 2 - 29 * 1820 ** 2, 1)
check("64(u^6+u^-6)^2 = 396^4", round(float(64 * (u ** 6 + u ** -6) ** 2)), 396 ** 4)
check("64u^12 + 128 + 64u^-12 = 396^4", round(float(64 * u ** 12 + 128 + 64 * u ** -12)), 396 ** 4)

e58 = (PI * Decimal(58).sqrt()).exp()
close("e^(pi sqrt58)", float(e58), 24591257751.9999998, 1e-6)
close("e^(pi sqrt58) - (396^4-104)", float(e58 - (396 ** 4 - 104)), -1.777867585e-7, 1e-15)
q = Decimal(1) / e58
close("first harmonic -4372 q", float(-4372 * q), -1.7778675837e-7, 1e-16)
close("residual after first correction", float(e58 - (396 ** 4 - 104) + 4372 * q), -1.59e-16, 1e-17)
close("residual after second harmonic", float(e58 - (396 ** 4 - 104) + 4372 * q + 96256 * q * q), -8.3e-26, 1e-26)

k58 = (Decimal(2).sqrt() - 1) ** 6 * (13 * Decimal(58).sqrt() - 99)
close("k58", float(k58), 2.5508e-5, 1e-9)
k2 = k58 * k58
K = (PI / 2) * (1 + k2 / 4 + 9 * k2 * k2 / 64)
E = (PI / 2) * (1 - k2 / 4 - 3 * k2 * k2 / 64)
alpha = PI / (4 * K * K) + Decimal(58).sqrt() * (1 - E / K)
close("alpha(58)", float(alpha), 0.3183098886, 1e-10)
x58 = Decimal(1) / 9801
lhs_a = alpha / (x58 * (1 + k2)) - Decimal(58).sqrt() / (4 * g12)
close("1103 identity with g58^12", float(lhs_a), float(2206 * Decimal(2).sqrt()), 1e-9)
rhs_bad = alpha / (x58 * (1 + k2)) - Decimal(58).sqrt() / (4 / g12)
check_true("article's g58^-12 denominator is wrong", abs(float(rhs_bad) - float(2206 * Decimal(2).sqrt())) > 1e3,
           note=f"with g58^-12 the expression is {float(rhs_bad):.1f}, not 2206 sqrt2")

# ---------------------------------------------------------------------------
# p-adic supercongruences
# ---------------------------------------------------------------------------
def vp(n, p):
    n = abs(n)
    if n == 0:
        return None
    e = 0
    while n % p == 0:
        n //= p
        e += 1
    return e


def ramanujan_sum(n):
    d = math.factorial(n) ** 4 * 396 ** (4 * n)
    num = 0
    for k in range(n + 1):
        num += math.factorial(4 * k) * (26390 * k + 1103) * (d // (math.factorial(k) ** 4 * 396 ** (4 * k)))
    return num, d


def legendre(a, p):
    a %= p
    return 0 if a == 0 else (1 if pow(a, (p - 1) // 2, p) == 1 else -1)


def padic(num, den, p, k):
    vn, vd = vp(num, p) or 0, vp(den, p) or 0
    if vn < vd:
        return None
    e = vn - vd
    if e >= k:
        return 0
    m = k - e
    u = (num // p ** vn) % p ** m
    w = (den // p ** vd) % p ** m
    return (p ** e) * (u * pow(w, -1, p ** m)) % p ** k


PRIMES = [p for p in range(5, 74) if p != 11 and all(p % q for q in range(2, int(p ** 0.5) + 1))]
ok3 = sum(1 for p in PRIMES if padic(*ramanujan_sum(p - 1), p, 3) == (1103 * p * legendre(-2, p)) % p ** 3)
check("mod p^3 supercongruence, 18 primes", ok3, 18)
check("p^5 lift at p=5", padic(*ramanujan_sum(4), 5, 5) == (1103 * 5 * legendre(-2, 5)) % 5 ** 5, True)
for p in [5, 7, 13, 17, 19, 23, 29]:
    n1, d1 = ramanujan_sum(p - 1)
    n2, d2 = ramanujan_sum(p * p - 1)
    numerator = n2 * d1 - legendre(-2, p) * p * n1 * d2
    denominator = d2 * d1
    v = (vp(numerator, p) or 999) - vp(denominator, p)
    check(f"Dwork valuation p={p}", v, 7 if p == 5 else 6)

# base-5 right-to-left freezing
def base5_digits(frac, count):
    out = []
    acc = frac
    for _ in range(count):
        n, d = acc.numerator, acc.denominator
        digit = (n * pow(d % 5, -1, 5)) % 5
        out.append(digit)
        acc = (acc - digit) / 5
    return out


want5 = {1: "3403", 2: "23403", 3: "23403"}
for r in (1, 2, 3):
    num, den = ramanujan_sum(5 ** r - 1)
    digits = base5_digits(Fraction(num, den * (-5) ** r), 12)
    low = "".join(str(d) for d in reversed(digits))[-len(want5[r]):]
    check(f"base-5 freeze r={r}", low, want5[r])
x = 1103
ds = []
while x:
    ds.append(x % 5)
    x //= 5
check("1103 in base 5", "".join(str(d) for d in reversed(ds)), "13403")

# ---------------------------------------------------------------------------
# partition parity
# ---------------------------------------------------------------------------
LIM = 10000
part = [0] * (LIM + 1)
part[0] = 1
for n in range(1, LIM + 1):
    total = 0
    k = 1
    while True:
        g1 = k * (3 * k - 1) // 2
        if g1 > n:
            break
        s = 1 if k % 2 else -1
        total += s * part[n - g1]
        g2 = k * (3 * k + 1) // 2
        if g2 <= n:
            total += s * part[n - g2]
        k += 1
    part[n] = total
odd = sum(1 for n in range(1, LIM + 1) if part[n] % 2)
check("odd p(n), 1..10000", odd, 5003)
close("odd density %", 100 * odd / LIM, 50.0300, 1e-4)
const_prog = sum(
    1
    for a in range(1, 13)
    for b in range(a)
    if len({part[n] % 2 for n in range(b, LIM + 1, a)}) == 1
)
check("constant-parity progressions", const_prog, 0)
for mod, res in ((5, 4), (7, 5), (11, 6)):
    bad = sum(1 for n in range(res, LIM + 1, mod) if part[n] % mod != 0)
    check(f"p({mod}k+{res}) = 0 mod {mod}", bad, 0)

# ---------------------------------------------------------------------------
# 1729 and taxicab
# ---------------------------------------------------------------------------
hits = [n for n in range(1, 10 ** 6) if (lambda s: s and n == s * int(str(s)[::-1]))(sum(map(int, str(n))))]
check("n = digitsum * reverse(digitsum)", ",".join(map(str, hits)), "1,81,1458,1729")
check("1729 Korselt", all((1729 - 1) % (f - 1) == 0 for f in (7, 13, 19)), True)
close("e^(pi sqrt28) vs 255^3-744", float((Decimal(28).sqrt() * PI).exp()), 255 ** 3 - 744, 0.02)

TA = [2, 1729, 87539319, 6963472309248, 48988659276962496, 24153319581254312065344]
pal = sum(1 for t in TA for c in str(t) if c in "069")
digits = sum(len(str(t)) for t in TA)
check("taxicab pooled palindromic BCD digits", f"{pal}/{digits}", "19/66")
close("taxicab pooled rate %", 100 * pal / digits, 28.79, 0.01)

cnt_pal = cnt_w = cnt_pair = 0
for n in range(1000, 10000):
    s = str(n)
    nib = [int(c) for c in s]
    if any(c in "069" for c in s):
        cnt_pal += 1
    if sum(bin(v).count("1") for v in nib) == 7:
        cnt_w += 1
    if any(nib[i] + nib[j] == 16 for i in range(4) for j in range(i + 1, 4)):
        cnt_pair += 1
close("4-digit palindromic digit %", 100 * cnt_pal / 9000, 73.32, 0.01)
close("4-digit weight-7 %", 100 * cnt_w / 9000, 21.91, 0.01)
close("4-digit complement-pair %", 100 * cnt_pair / 9000, 15.59, 0.01)

# ---------------------------------------------------------------------------
# elliptic curve E_1729
# ---------------------------------------------------------------------------
B = -432 * 1729 ** 2
P = (Fraction(1596), Fraction(-52668))
Q = (Fraction(1092), Fraction(-3276))


def ec_add(p1, p2):
    if p1 is None:
        return p2
    if p2 is None:
        return p1
    x1, y1 = p1
    x2, y2 = p2
    if x1 == x2 and y1 == -y2:
        return None
    lam = (3 * x1 * x1) / (2 * y1) if p1 == p2 else (y2 - y1) / (x2 - x1)
    x3 = lam * lam - x1 - x2
    return (x3, lam * (x1 - x3) - y1)


check("P and Q on E_1729", P[1] ** 2 == P[0] ** 3 + B and Q[1] ** 2 == Q[0] ** 3 + B, True)
for name, pt, (wx, wy) in [
    ("P+Q", ec_add(P, Q), (Fraction(46, 3), Fraction(-37, 3))),
    ("P-Q", ec_add(P, (Q[0], -Q[1])), (Fraction(453, 26), Fraction(-397, 26))),
    ("2P", ec_add(P, P), (Fraction(20760, 1727), Fraction(-3457, 1727))),
    ("2Q", ec_add(Q, Q), (Fraction(24580, 271), Fraction(-24561, 271))),
]:
    s = 12 * 1729 / pt[0]
    d = pt[1] * s / (36 * 1729)
    check(f"{name} cube sum", (s + d) / 2, wx)
    check(f"{name} cube sum y", (s - d) / 2, wy)

p = 37
bb = B % p
pm = (1596 % p, -52668 % p)
qm = (1092 % p, -3276 % p)


def ec_add_mod(p1, p2):
    if p1 is None:
        return p2
    if p2 is None:
        return p1
    x1, y1 = p1
    x2, y2 = p2
    if x1 == x2 and (y1 + y2) % p == 0:
        return None
    lam = (3 * x1 * x1) * pow(2 * y1, -1, p) % p if p1 == p2 else (y2 - y1) * pow(x2 - x1, -1, p) % p
    x3 = (lam * lam - x1 - x2) % p
    return (x3, (lam * (x1 - x3) - y1) % p)


def order(pt):
    cur, n = pt, 1
    while cur is not None:
        cur = ec_add_mod(cur, pt)
        n += 1
        if n > 300:
            return None
    return n


check("P mod 37 on curve", (pm[1] ** 2 - pm[0] ** 3 - bb) % p == 0, True)
check("Q mod 37 on curve", (qm[1] ** 2 - qm[0] ** 3 - bb) % p == 0, True)
check("ord(P mod 37)", order(pm), 9)
check("ord(Q mod 37)", order(qm), 9)
sub = set()
for i in range(9):
    for j in range(9):
        r = None
        for _ in range(i):
            r = ec_add_mod(r, pm)
        for _ in range(j):
            r = ec_add_mod(r, qm)
        sub.add(r)
check("|<P,Q>| mod 37", len(sub), 27)
orders = {}
for r in sub:
    o = order(r) if r is not None else 1
    orders[o] = orders.get(o, 0) + 1
check("subgroup order profile (Z9 x Z3 has 18 order-9, 8 order-3)", f"{orders.get(9, 0)},{orders.get(3, 0)}", "18,8")

# ---------------------------------------------------------------------------
# 1/pi hex frames
# ---------------------------------------------------------------------------
def to_hex16(value):
    with localcontext() as ctx:
        ctx.prec = 300
        return format(int(value * (Decimal(16) ** 16)), "016X")


frames = [to_hex16(ramanujan_series(m)) for m in range(4)]
check("1/pi frame 0", frames[0], "517CC195E5431201")
check("1/pi frame 1", frames[1], "517CC1B7272205E9")
check("1/pi frame 2", frames[2], "517CC1B727220A94")
check("1/pi frame 3", frames[3], "517CC1B727220A94")
prev = None
lead, energy = [], []
for h in frames:
    z = h if prev is None else format(int(h, 16) ^ int(prev, 16), "016X")
    lead.append(16 if z == "0" * 16 else len(z) - len(z.lstrip("0")))
    energy.append(sum(int(c, 16) ** 2 for c in z))
    prev = h
check("residual leading-zero nibbles", ",".join(map(str, lead)), "0,6,13,16")
check("residual energies", ",".join(map(str, energy)), "722,503,443,0")

# ---------------------------------------------------------------------------
# base sweep and 396^(4k)
# ---------------------------------------------------------------------------
def is_pal_base(n, b):
    ds = []
    while n:
        ds.append(n % b)
        n //= b
    return ds == ds[::-1]


for n in (396, 9801, 1103, 26390, 58, 396 ** 4):
    check(f"{n} palindromic in any base 2..16", [b for b in range(2, 17) if is_pal_base(n, b)], [])
dens = []
for k in range(1, 7):
    v = 396 ** (4 * k)
    bits = v.bit_length()
    w = bin(v).count("1")
    dens.append(100 * w / bits)
    check(f"396^({4 * k}) trailing zeros", (v & -v).bit_length() - 1, 8 * k)
close("396^(4k) min density %", min(dens), 27.1, 0.1)
close("396^(4k) max density %", max(dens), 40.4, 0.1)

# ---------------------------------------------------------------------------
# output
# ---------------------------------------------------------------------------
failed = [r for r in ROWS if not r["ok"]]
if "--json" in sys.argv:
    print(json.dumps({"ok": not failed, "checked": len(ROWS), "failed": len(failed), "rows": ROWS}, indent=2))
    sys.exit(0 if not failed else 3)

print(f"{'check':<46} {'got':>22}  {'want':>22}")
for r in ROWS:
    print(f"  {'ok  ' if r['ok'] else 'FAIL'} {r['label']:<46} {r['got']:>22}  {r['want']:>22}")
    if r["note"] and not r["ok"]:
        print(f"        {r['note']}")
print(f"\n{len(ROWS) - len(failed)}/{len(ROWS)} checks hold")
if failed:
    print("FAILED: " + "; ".join(r["label"] for r in failed))
    sys.exit(1)
