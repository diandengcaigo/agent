#!/usr/bin/env python3
import os

BASE = "/e/bitdance-agenthub/docs/v4-rfc"

def w(fname, html):
    path = os.path.join(BASE, fname)
    with open(path, "w", encoding="utf-8") as f:
        f.write(html)
    print(f"Created {path} ({len(html)} bytes)")

