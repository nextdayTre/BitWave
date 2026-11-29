#!/usr/bin/env python3
"""Emit the stage table for a Bitcoin P2PKH (compressed) handoff.

This is the *external* half of the pipeline contract in
`docs/PIPELINE-HANDOFF.md`: the curve and the hashes run here, in a normal
program, and BitWave only ever receives the settled registers as a CSV.

    python tools/p2pkh_chain.py                 # writes examples/btc-p2pkh.csv
    python tools/p2pkh_chain.py --keys 1,2,4    # choose the toy private keys
    python tools/p2pkh_chain.py --out -        # print the CSV instead

Stdlib only (RIPEMD-160 is used through hashlib/OpenSSL). The default keys are
the toy keys 1, 2 and 3 so every stage is independently reproducible and the
first row can be checked against the published compressed-key address:

    k = 1 -> hash160 751e76e8199196d454941c45d1b3a323f1433bd6
           -> address 1BgGZ9tcN4rm9KBzDn7KprQz87SZ26SAMH

Columns: key, x, y, sha256, hash160, b58_payload. `b58_payload` is the full
25-byte Base58Check pre-image (version || hash160 || checksum), 200 bits, so the
Base58 encoding step stays a pure display transform outside BitWave.
"""

from __future__ import annotations

import argparse
import hashlib
import sys

P = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEFFFFFC2F
GX = 0x79BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798
GY = 0x483ADA7726A3C4655DA4FBFC0E1108A8FD17B448A68554199C47D08FFB10D4B8

B58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"

# Published check vector for the compressed public key of k = 1.
EXPECTED_HASH160 = "751e76e8199196d454941c45d1b3a323f1433bd6"
EXPECTED_ADDRESS = "1BgGZ9tcN4rm9KBzDn7KprQz87SZ26SAMH"


def invert(a: int, m: int = P) -> int:
    return pow(a, m - 2, m)


def point_add(p1, p2):
    if p1 is None:
        return p2
    if p2 is None:
        return p1
    x1, y1 = p1
    x2, y2 = p2
    if x1 == x2 and (y1 + y2) % P == 0:
        return None
    if p1 == p2:
        lam = 3 * x1 * x1 * invert(2 * y1) % P
    else:
        lam = (y2 - y1) * invert(x2 - x1) % P
    x3 = (lam * lam - x1 - x2) % P
    y3 = (lam * (x1 - x3) - y1) % P
    return (x3, y3)


def multiply(k: int):
    out = None
    addend = (GX, GY)
    while k:
        if k & 1:
            out = point_add(out, addend)
        addend = point_add(addend, addend)
        k >>= 1
    return out


def base58check(payload: bytes) -> str:
    body = payload + hashlib.sha256(hashlib.sha256(payload).digest()).digest()[:4]
    num = int.from_bytes(body, "big")
    out = ""
    while num:
        num, rem = divmod(num, 58)
        out = B58_ALPHABET[rem] + out
    for byte in body:
        if byte != 0:
            break
        out = "1" + out
    return out


def stage_row(k: int) -> dict[str, str]:
    x, y = multiply(k)
    compressed = bytes([2 + (y & 1)]) + x.to_bytes(32, "big")
    sha = hashlib.sha256(compressed).digest()
    h160 = hashlib.new("ripemd160", sha).digest()
    checksum = hashlib.sha256(hashlib.sha256(h160).digest()).digest()[:4]
    payload = b"\x00" + h160 + checksum
    return {
        "key": f"{k:064x}",
        "x": f"{x:064x}",
        "y": f"{y:064x}",
        "sha256": sha.hex(),
        "hash160": h160.hex(),
        "b58_payload": payload.hex(),
        "address": base58check(b"\x00" + h160),
        "compressed_pubkey": compressed.hex(),
    }


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description="Emit a P2PKH stage table for BitWave")
    parser.add_argument("--keys", default="1,2,3", help="comma-separated toy private keys (default 1,2,3)")
    parser.add_argument("--out", default="examples/btc-p2pkh.csv", help="output CSV path, or - for stdout")
    parser.add_argument("--verify", action="store_true", help="assert the published k=1 check vector")
    args = parser.parse_args(argv)

    try:
        keys = [int(part, 0) for part in args.keys.split(",") if part.strip() != ""]
    except ValueError:
        print("error: --keys expects comma-separated integers", file=sys.stderr)
        return 2
    if not keys or any(k <= 0 for k in keys):
        print("error: keys must be positive integers", file=sys.stderr)
        return 2

    rows = [stage_row(k) for k in keys]

    if args.verify:
        first = rows[0]
        if first["hash160"] != EXPECTED_HASH160 or first["address"] != EXPECTED_ADDRESS:
            print(
                f"error: k={keys[0]} produced {first['hash160']} / {first['address']}, "
                f"expected {EXPECTED_HASH160} / {EXPECTED_ADDRESS}",
                file=sys.stderr,
            )
            return 1
        print(f"verified k={keys[0]} -> {EXPECTED_ADDRESS}", file=sys.stderr)

    columns = ["key", "x", "y", "sha256", "hash160", "b58_payload"]
    lines = [",".join(columns)]
    lines += [",".join(row[column] for column in columns) for row in rows]
    text = "\n".join(lines) + "\n"

    if args.out == "-":
        sys.stdout.write(text)
    else:
        with open(args.out, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(text)
        print(f"wrote {args.out} ({len(rows)} rows)", file=sys.stderr)

    for row in rows:
        print(f"k={int(row['key'], 16)}  {row['address']}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
