#!/usr/bin/env python3
from pathlib import Path
from generate_art import C, Canvas, draw_heart, draw_portrait, draw_text

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public"
icon = Canvas(512, 512, "#2C2333")
for y in range(0, 512, 8):
    ratio = y / 512
    color = (int(48 + ratio * 120), int(59 + ratio * 40), int(91 + ratio * 20), 255)
    icon.rect(0, y, 512, 8, color)
for index in range(48):
    x = (index * 83) % 480 + 16
    y = (index * 47) % 190 + 16
    icon.rect(x, y, 4 if index % 3 else 8, 4 if index % 3 else 8, C["gold"] if index % 4 == 0 else C["white"])
icon.paste(draw_portrait("xiaotao", "happy"), 42, 144, 3)
icon.paste(draw_portrait("xiaoyang", "happy"), 278, 144, 3)
draw_heart(icon, 232, 184, C["heart"])
draw_text(icon, "08.04", 104, 384, C["cream"], 8)
icon.rect(24, 24, 464, 4, C["gold"])
icon.rect(24, 484, 464, 4, C["gold"])
icon.save(OUT / "icon-512.png")
small = Canvas(180, 180)
for y in range(180):
    for x in range(180):
        small.set(x, y, icon.get(x * 512 // 180, y * 512 // 180))
small.save(OUT / "apple-touch-icon.png")
print("Generated PWA icons")
