"""Membuat ikon aplikasi (PNG) tanpa dependensi selain Pillow.
Jalankan: python3 scripts/make-icons.py
Ikon bawaan hanya penanda sementara (lambang centang di atas latar indigo); ganti dengan desain final.
"""
import os
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), "..", "assets")
INDIGO = (58, 63, 207, 255)
WHITE = (255, 255, 255, 255)


def check(draw, size, scale, width_ratio=0.085):
    # Lambang centang dalam kotak berukuran `scale` x size, di tengah kanvas.
    s = size * scale
    ox = (size - s) / 2
    oy = (size - s) / 2
    pts = [(ox + 0.18 * s, oy + 0.54 * s), (ox + 0.42 * s, oy + 0.76 * s), (ox + 0.84 * s, oy + 0.26 * s)]
    w = int(size * width_ratio)
    draw.line(pts, fill=WHITE, width=w, joint="curve")
    for x, y in (pts[0], pts[-1]):
        draw.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=WHITE)


def make(name, size, background, scale):
    img = Image.new("RGBA", (size, size), background)
    check(ImageDraw.Draw(img), size, scale)
    img.save(os.path.join(OUT, name))


os.makedirs(OUT, exist_ok=True)
make("icon.png", 1024, INDIGO, 0.62)                 # ikon aplikasi
make("adaptive-icon.png", 1024, (0, 0, 0, 0), 0.45)  # foreground Android (zona aman)
make("splash-icon.png", 1024, (0, 0, 0, 0), 0.62)    # splash di atas latar indigo (diatur di app.json)
make("favicon.png", 96, INDIGO, 0.62)
print("Ikon dibuat di", os.path.abspath(OUT))
