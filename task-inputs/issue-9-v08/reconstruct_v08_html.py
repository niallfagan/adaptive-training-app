#!/usr/bin/env python3
from pathlib import Path
import base64
import hashlib

ROOT = Path(__file__).resolve().parent
parts = sorted(ROOT.glob("structured-protocols-static-mockups-v0.8.html.b64.part*"))
if not parts:
    raise SystemExit("No HTML parts found.")
encoded = "".join(path.read_text(encoding="ascii").strip() for path in parts)
data = base64.b64decode(encoded, validate=True)
expected = "552356cf1a05376b2f61f0abecc6ea185127f5ad79e8ccd36b6368f6bfac8c27"
actual = hashlib.sha256(data).hexdigest()
if actual != expected:
    raise SystemExit(f"SHA-256 mismatch: expected {expected}, got {actual}")
output = ROOT / "structured-protocols-static-mockups-v0.8.html"
output.write_bytes(data)
print(f"Wrote {output} ({len(data)} bytes, SHA-256 {actual})")
