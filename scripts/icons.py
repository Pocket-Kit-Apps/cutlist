#!/usr/bin/env python3
"""Draw the Cut List icon. No third-party image libraries."""

import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "public"


def chunk(tag: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)


def write_png(path: Path, size: int, pixels: bytes) -> None:
    raw = b"".join(b"\x00" + pixels[y * size * 4 : (y + 1) * size * 4] for y in range(size))
    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw, 9))
    png += chunk(b"IEND", b"")
    path.write_bytes(png)


def inside_round_rect(px: float, py: float, x: float, y: float, w: float, h: float, r: float) -> bool:
    if px < x or py < y or px >= x + w or py >= y + h:
        return False
    dx = 0.0
    dy = 0.0
    if px < x + r:
        dx = x + r - px
    elif px >= x + w - r:
        dx = px - (x + w - r)
    if py < y + r:
        dy = y + r - py
    elif py >= y + h - r:
        dy = py - (y + h - r)
    if dx == 0.0 and dy == 0.0:
        return True
    return dx * dx + dy * dy <= r * r


def draw(size: int, maskable: bool) -> bytes:
    bg = (36, 28, 23, 255) if not maskable else (36, 28, 23, 255)
    birch = (230, 211, 176, 255)
    kerf = (198, 90, 46, 255)
    edge = (90, 58, 36, 255)
    buf = bytearray(size * size * 4)
    margin = 0.16 if maskable else 0.08
    outer = size * margin
    radius = size * (0.18 if maskable else 0.22)
    sheet = size * (0.22 if maskable else 0.16)
    sheet_r = size * 0.04
    for y in range(size):
        for x in range(size):
            i = (y * size + x) * 4
            # Full-bleed background so maskable icons have no transparent corners.
            buf[i : i + 4] = bytes(bg)
            if not maskable and not inside_round_rect(x + 0.5, y + 0.5, outer, outer, size - 2 * outer, size - 2 * outer, radius):
                buf[i : i + 4] = b"\x00\x00\x00\x00"
            sx, sy = sheet, sheet
            sw, sh = size - 2 * sheet, size - 2 * sheet
            cx, cy = x + 0.5, y + 0.5
            if inside_round_rect(cx, cy, sx, sy, sw, sh, sheet_r):
                # Plywood edge, then a slightly lighter face.
                inset = size * 0.035
                color = birch
                if not inside_round_rect(cx, cy, sx + inset, sy + inset, sw - 2 * inset, sh - 2 * inset, sheet_r * 0.6):
                    color = edge
                buf[i : i + 4] = bytes(color)
            # Saw kerf: a horizontal gap through the sheet.
            mid = size * 0.52
            gap = max(2, int(size * 0.035))
            if sy < cy < sy + sh and abs(cy - mid) <= gap / 2 and sx + size * 0.06 < cx < sx + sw - size * 0.06:
                # Leave a small uncut tab in the middle so it reads as a cut in progress.
                tab = size * 0.06
                if abs(cx - size / 2) > tab:
                    buf[i : i + 4] = bytes(kerf)
    return bytes(buf)


def main() -> None:
    ROOT.mkdir(parents=True, exist_ok=True)
    jobs = {
        "pwa-192.png": (192, False),
        "pwa-512.png": (512, False),
        "maskable-512.png": (512, True),
        "apple-touch-icon.png": (180, False),
    }
    for name, (size, maskable) in jobs.items():
        write_png(ROOT / name, size, draw(size, maskable))
        print(name, size)


if __name__ == "__main__":
    main()
