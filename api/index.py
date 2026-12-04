"""Vercel entry point: serves the FastAPI backend in backend/ as a Python function.

vercel.json rewrites /api/* (and /health) here; FastAPI sees the original path,
so the existing /api/... routes match unchanged.
"""
import os
import sys

_BACKEND = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "backend")
sys.path.insert(0, _BACKEND)

# Writable scratch dir on Vercel (the bundle itself is read-only). Avatars stored
# here are ephemeral: they survive only while a function instance stays warm.
os.environ.setdefault("AVATARS_DIR", "/tmp/avatars")

from main import app  # noqa: E402,F401
