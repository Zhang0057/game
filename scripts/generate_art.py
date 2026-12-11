#!/usr/bin/env python3
import json
import math
import struct
import subprocess
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "assets" / "art"
PREVIEW = ROOT / "preview"
SOURCES = ROOT / "assets" / "source_photos"
OUT.mkdir(parents=True, exist_ok=True)
PREVIEW.mkdir(parents=True, exist_ok=True)


def rgba(value):
    if isinstance(value, tuple):
        return value if len(value) == 4 else (*value, 255)
    value = value.lstrip("#")
    return (int(value[0:2], 16), int(value[2:4], 16), int(value[4:6], 16), 255)


TRANSPARENT = (0, 0, 0, 0)
C = {name: rgba(value) for name, value in {
    "outline": "#2C2333", "soft_outline": "#493441", "white": "#FFF7E9",
    "male_hair": "#24232B", "male_hair_hi": "#46444F", "male_hair_shadow": "#14161F",
    "female_hair": "#38272D", "female_hair_hi": "#68464B", "female_hair_shadow": "#221B24",
    "male_skin": "#E8B995", "male_skin_hi": "#F6D3B2", "male_skin_shadow": "#C98F70",
    "female_skin": "#F0C3A6", "female_skin_hi": "#FAD9BD", "female_skin_shadow": "#D5987D",
    "male_blush": "#D99182", "female_blush": "#E99B9A", "eye": "#292331",
    "coat": "#8B8583", "coat_hi": "#AAA19A", "coat_shadow": "#625E63",
    "black_cloth": "#24242B", "black_hi": "#3B3943", "shirt": "#F4EEE3",
    "shirt_shadow": "#D8D0C8", "navy": "#52627A", "navy_shadow": "#35465F",
    "wine": "#8E515C", "pink": "#C78F99", "skirt": "#738BA3",
    "skirt_shadow": "#52677F", "dress": "#292A38", "dress_hi": "#444454",
    "floral": "#B8B8C6", "sock": "#F0E9DE", "shoe": "#282833",
    "shoe_hi": "#4B4651", "heart": "#E98394", "heart_hi": "#FFC1C7",
    "gold": "#F4C87A", "cream": "#F7E9D0", "brown": "#77534B",
}.items()}


class Canvas:
    def __init__(self, width, height, color=TRANSPARENT):
        self.width = width
        self.height = height
        self.data = bytearray(width * height * 4)
        if color != TRANSPARENT:
            self.rect(0, 0, width, height, color)

    def set(self, x, y, color):
        x, y = int(x), int(y)
        if 0 <= x < self.width and 0 <= y < self.height:
            color = rgba(color)
            offset = (y * self.width + x) * 4
            self.data[offset:offset + 4] = bytes(color)

    def get(self, x, y):
        if not (0 <= x < self.width and 0 <= y < self.height):
            return TRANSPARENT
        offset = (y * self.width + x) * 4
        return tuple(self.data[offset:offset + 4])

    def rect(self, x, y, width, height, color):
        for yy in range(max(0, int(y)), min(self.height, int(y + height))):
            for xx in range(max(0, int(x)), min(self.width, int(x + width))):
                self.set(xx, yy, color)

    def line(self, x0, y0, x1, y1, color):
        x0, y0, x1, y1 = map(int, (x0, y0, x1, y1))
        dx, sx = abs(x1 - x0), 1 if x0 < x1 else -1
        dy, sy = -abs(y1 - y0), 1 if y0 < y1 else -1
        error = dx + dy
        while True:
            self.set(x0, y0, color)
            if x0 == x1 and y0 == y1:
                break
            twice = 2 * error
            if twice >= dy:
                error += dy
                x0 += sx
            if twice <= dx:
                error += dx
                y0 += sy

    def poly(self, points, color):
        min_y = max(0, math.floor(min(y for _, y in points)))
        max_y = min(self.height - 1, math.ceil(max(y for _, y in points)))
        for y in range(min_y, max_y + 1):
            intersections = []
            for index, (x1, y1) in enumerate(points):
                x2, y2 = points[(index + 1) % len(points)]
                if y1 == y2:
                    continue
                if min(y1, y2) <= y + 0.5 < max(y1, y2):
                    intersections.append(x1 + (y + 0.5 - y1) * (x2 - x1) / (y2 - y1))
            intersections.sort()
            for index in range(0, len(intersections) - 1, 2):
                self.rect(math.ceil(intersections[index] - 0.5), y,
                          math.floor(intersections[index + 1] + 0.5) - math.ceil(intersections[index] - 0.5) + 1,
                          1, color)

    def ellipse(self, cx, cy, rx, ry, color):
        for y in range(math.floor(cy - ry), math.ceil(cy + ry) + 1):
            for x in range(math.floor(cx - rx), math.ceil(cx + rx) + 1):
                if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1:
                    self.set(x, y, color)

    def paste(self, other, x, y, scale=1):
        for sy in range(other.height):
            for sx in range(other.width):
                color = other.get(sx, sy)
                if color[3]:
                    if scale == 1:
                        self.set(x + sx, y + sy, color)
                    else:
                        self.rect(x + sx * scale, y + sy * scale, scale, scale, color)

    def checker(self, x, y, width, height, size=8):
        for yy in range(y, y + height):
            for xx in range(x, x + width):
                color = "#F3ECE2" if ((xx - x) // size + (yy - y) // size) % 2 == 0 else "#DCD5D2"
                self.set(xx, yy, color)

    def save(self, path):
        path = Path(path)
        path.parent.mkdir(parents=True, exist_ok=True)
        raw = b"".join(b"\x00" + bytes(self.data[y * self.width * 4:(y + 1) * self.width * 4])
                       for y in range(self.height))
        def chunk(kind, payload):
            return struct.pack(">I", len(payload)) + kind + payload + struct.pack(">I", zlib.crc32(kind + payload) & 0xffffffff)
        png = b"\x89PNG\r\n\x1a\n"
        png += chunk(b"IHDR", struct.pack(">IIBBBBB", self.width, self.height, 8, 6, 0, 0, 0))
        png += chunk(b"IDAT", zlib.compress(raw, 9))
        png += chunk(b"IEND", b"")
        path.write_bytes(png)


def load_png(path):
    data = Path(path).read_bytes()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError(f"Not a PNG: {path}")
    position, compressed, width, height, color_type = 8, bytearray(), 0, 0, 0
    while position < len(data):
        length = struct.unpack(">I", data[position:position + 4])[0]
        kind = data[position + 4:position + 8]
        payload = data[position + 8:position + 8 + length]
        if kind == b"IHDR":
            width, height, depth, color_type, _, _, interlace = struct.unpack(">IIBBBBB", payload)
            if depth != 8 or interlace != 0 or color_type not in (2, 6):
                raise ValueError(f"Unsupported PNG layout in {path}: depth={depth}, color={color_type}, interlace={interlace}")
        elif kind == b"IDAT":
            compressed.extend(payload)
        position += 12 + length
    channels = 3 if color_type == 2 else 4
    stride = width * channels
    decoded = zlib.decompress(compressed)
    rows, previous, offset = [], bytearray(stride), 0
    for _ in range(height):
        filter_type = decoded[offset]
        source = decoded[offset + 1:offset + 1 + stride]
        row = bytearray(stride)
        for x, value in enumerate(source):
            left = row[x - channels] if x >= channels else 0
            up = previous[x]
            upper_left = previous[x - channels] if x >= channels else 0
            if filter_type == 0:
                predictor = 0
            elif filter_type == 1:
                predictor = left
            elif filter_type == 2:
                predictor = up
            elif filter_type == 3:
                predictor = (left + up) // 2
            elif filter_type == 4:
                estimate = left + up - upper_left
                distances = (abs(estimate - left), abs(estimate - up), abs(estimate - upper_left))
                predictor = (left, up, upper_left)[distances.index(min(distances))]
            else:
                raise ValueError(f"Unsupported PNG filter {filter_type}")
            row[x] = (value + predictor) & 255
        rows.append(row)
        previous = row
        offset += stride + 1
    image = Canvas(width, height)
    for y, row in enumerate(rows):
        for x in range(width):
            base = x * channels
            image.set(x, y, (row[base], row[base + 1], row[base + 2], row[base + 3] if channels == 4 else 255))
    return image


def resample(source, box, size):
    left, top, right, bottom = box
    left, top = int(left * source.width), int(top * source.height)
    right, bottom = int(right * source.width), int(bottom * source.height)
    result = Canvas(size, size)
    for y in range(size):
        for x in range(size):
            x0 = left + (right - left) * x // size
            x1 = max(x0 + 1, left + (right - left) * (x + 1) // size)
            y0 = top + (bottom - top) * y // size
            y1 = max(y0 + 1, top + (bottom - top) * (y + 1) // size)
            totals = [0, 0, 0]
            count = 0
            for sy in range(y0, min(y1, source.height)):
                for sx in range(x0, min(x1, source.width)):
                    pixel = source.get(sx, sy)
                    for channel in range(3):
                        totals[channel] += pixel[channel]
                    count += 1
            result.set(x, y, tuple(value // max(1, count) for value in totals))
    return result


PHOTO_PALETTE = [rgba(value) for value in [
    "#211D28", "#302732", "#41333B", "#533F43", "#654B4A", "#785852", "#8D695B", "#A17A65",
    "#B38C72", "#C49D7E", "#D3AE8D", "#E0BE9B", "#EBCEAB", "#F4DDBC", "#F9E9CF", "#FFF4DF",
    "#252C3B", "#303B4B", "#414C5C", "#566271", "#6D7984", "#879099", "#A4AAA9", "#C2C3B9",
    "#583A45", "#704A54", "#895D64", "#A47177", "#BD8888", "#D2A09B", "#E4B8AD", "#F0CEC0",
    "#5B4540", "#72574A", "#8B6B53", "#A48061", "#BE966F", "#D3AC81", "#E3C39A", "#F0D7B1",
    "#C98883", "#E7A09A"
]]


def photo_polaroid(character, source_name, crop):
    source = load_png(SOURCES / source_name)
    small = resample(source, crop, 64)
    bayer = ((-0.5, 0.25), (0.5, -0.25), (-0.25, 0.5), (0.25, -0.5))
    quantized = Canvas(64, 64)
    for y in range(64):
        for x in range(64):
            pixel = small.get(x, y)
            adjustment = bayer[y % 2][x % 2] * 22
            target = tuple(max(0, min(255, int(pixel[channel] * (0.98, 0.94, 0.88)[channel] + 8 + adjustment))) for channel in range(3))
            nearest = min(PHOTO_PALETTE, key=lambda color: sum((target[index] - color[index]) ** 2 for index in range(3)))
            quantized.set(x, y, nearest)
    card = Canvas(80, 90, C["cream"])
    card.rect(0, 0, 80, 2, "#D7BFA7")
    card.rect(0, 88, 80, 2, "#D7BFA7")
    card.paste(quantized, 8, 6)
    card.rect(8, 70, 64, 1, "#D7BFA7")
    draw_heart(card, 34, 76, C["heart"])
    draw_text(card, "08.04", 51, 77, C["brown"], 1)
    card.save(OUT / f"{character}_photo_polaroid.png")
    quantized.save(OUT / f"{character}_photo_avatar.png")


def draw_heart(image, x, y, color):
    image.rect(x + 1, y, 2, 1, color)
    image.rect(x + 5, y, 2, 1, color)
    image.rect(x, y + 1, 8, 2, color)
    image.rect(x + 1, y + 3, 6, 1, color)
    image.rect(x + 2, y + 4, 4, 1, color)
    image.rect(x + 3, y + 5, 2, 1, color)


FONT = {
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    "C": ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    "G": ["01111", "10000", "10000", "10111", "10001", "10001", "01111"],
    "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    "I": ["111", "010", "010", "010", "010", "010", "111"],
    "J": ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
    "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "Q": ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    "W": ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
    "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    "1": ["010", "110", "010", "010", "010", "010", "111"],
    "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "5": ["11111", "10000", "10000", "11110", "00001", "00001", "11110"],
    "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
    ".": ["0", "0", "0", "0", "0", "1", "1"],
    "+": ["000", "010", "010", "111", "010", "010", "000"],
    "-": ["000", "000", "000", "111", "000", "000", "000"],
    "/": ["00001", "00001", "00010", "00100", "01000", "10000", "10000"],
    " ": ["000"] * 7,
}


def draw_text(image, text, x, y, color, scale=1):
    cursor = x
    for char in text.upper():
        glyph = FONT.get(char, FONT[" "])
        for row, pattern in enumerate(glyph):
            for col, value in enumerate(pattern):
                if value == "1":
                    image.rect(cursor + col * scale, y + row * scale, scale, scale, color)
        cursor += (len(glyph[0]) + 1) * scale


def skin_colors(character):
    prefix = "female" if character == "xiaoyang" else "male"
    return C[f"{prefix}_skin_shadow"], C[f"{prefix}_skin"], C[f"{prefix}_skin_hi"]


def hair_colors(character):
    prefix = "female" if character == "xiaoyang" else "male"
    return C[f"{prefix}_hair_shadow"], C[f"{prefix}_hair"], C[f"{prefix}_hair_hi"]


def _draw_walk_v1(character, outfit, direction, frame):
    image = Canvas(24, 32)
    female = character == "xiaoyang"
    bob = (0, -1, 0, 0)[frame]
    step = (-1, 0, 1, 0)[frame]
    top = 2 if female else 0
    top += bob
    shadow, skin, skin_hi = skin_colors(character)
    hair_shadow, hair, hair_hi = hair_colors(character)
    image.ellipse(12, 29 if female else 30, 7, 2, (69, 51, 63, 70))

    if direction == "up":
        leg_y = 24 if female else 25
        pants = C["skirt_shadow"] if female and outfit == "campus" else C["black_cloth"]
        image.rect(7 + step, leg_y, 4, 5, C["outline"])
        image.rect(13 - step, leg_y, 4, 5, C["outline"])
        image.rect(8 + step, leg_y, 2, 4, pants)
        image.rect(14 - step, leg_y, 2, 4, pants)
    else:
        leg_y = 23 if female else 24
        pants = skin if female and outfit == "daily" else C["skirt_shadow"] if female else C["navy_shadow"] if outfit == "campus" else C["black_cloth"]
        for x, offset in ((7, step), (13, -step)):
            image.rect(x + offset, leg_y, 4, 6, C["outline"])
            image.rect(x + 1 + offset, leg_y, 2, 4, pants)
            if female:
                image.rect(x + 1 + offset, leg_y + 3, 2, 2, C["sock"])
            image.rect(x + offset, leg_y + 5, 4, 2, C["shoe"])
            image.set(x + 1 + offset, leg_y + 5, C["shoe_hi"])

    body_top = 15 + top // 2
    if female:
        image.poly([(7, body_top + 1), (17, body_top + 1), (19, body_top + 10), (5, body_top + 10)], C["outline"])
        dress = C["skirt"] if outfit == "campus" else C["dress"]
        image.poly([(8, body_top + 1), (16, body_top + 1), (17, body_top + 8), (7, body_top + 8)], dress)
        if outfit == "daily":
            image.poly([(9, body_top + 6), (16, body_top + 5), (18, body_top + 9), (6, body_top + 9)], C["dress"])
            for px, py in ((9, body_top + 5), (14, body_top + 7), (11, body_top + 9), (16, body_top + 3)):
                image.set(px, py, C["floral"])
            image.rect(6, body_top + 1, 3, 7, C["shirt"])
            image.rect(16, body_top + 1, 3, 7, C["shirt"])
            image.rect(6, body_top + 7, 3, 2, C["shirt_shadow"])
            image.rect(16, body_top + 7, 3, 2, C["shirt_shadow"])
        else:
            image.rect(7, body_top + 1, 10, 5, C["shirt"])
            image.rect(10, body_top + 2, 4, 2, C["pink"])
            for x in (8, 11, 14):
                image.line(x, body_top + 6, x - 1, body_top + 9, C["skirt_shadow"])
    else:
        coat = C["coat"] if outfit == "daily" else C["navy"]
        image.poly([(6, body_top + 1), (18, body_top + 1), (19, body_top + 10), (5, body_top + 10)], C["outline"])
        image.rect(7, body_top + 1, 10, 8, coat)
        if outfit == "daily":
            image.poly([(9, body_top + 1), (15, body_top + 1), (14, body_top + 7), (10, body_top + 7)], C["black_cloth"])
            image.line(8, body_top + 1, 10, body_top + 5, C["coat_hi"])
            image.line(16, body_top + 1, 14, body_top + 5, C["coat_shadow"])
            image.set(15, body_top + 7, C["outline"])
        else:
            image.rect(9, body_top + 1, 6, 3, C["shirt"])
            image.rect(11, body_top + 2, 2, 5, C["wine"])
            image.line(8, body_top + 7, 16, body_top + 7, C["navy_shadow"])
        arm_shift = step if direction != "up" else -step
        image.rect(5, body_top + 2 + arm_shift, 2, 6, coat)
        image.rect(17, body_top + 2 - arm_shift, 2, 6, coat)
        image.rect(5, body_top + 7 + arm_shift, 2, 2, skin)
        image.rect(17, body_top + 7 - arm_shift, 2, 2, skin)

    if female:
        image.poly([(5, top + 5), (8, top + 2), (16, top + 2), (20, top + 7),
                    (20, top + 19), (17, top + 22), (15, top + 17), (8, top + 18),
                    (7, top + 22), (4, top + 18)], C["outline"])
        image.poly([(6, top + 5), (9, top + 3), (16, top + 3), (19, top + 7),
                    (18, top + 19), (16, top + 20), (15, top + 14), (8, top + 15),
                    (7, top + 20), (5, top + 17)], hair)
        image.line(7, top + 7, 6, top + 16, hair_hi)
        image.line(18, top + 8, 18, top + 16, hair_shadow)

    face_y = top + (6 if female else 4)
    image.poly([(7, face_y + 2), (9, face_y), (16, face_y), (18, face_y + 3),
                (17, face_y + 11), (14, face_y + 14), (10, face_y + 14), (7, face_y + 10)], C["outline"])
    image.poly([(8, face_y + 3), (10, face_y + 1), (15, face_y + 1), (17, face_y + 3),
                (16, face_y + 10), (14, face_y + 12), (10, face_y + 12), (8, face_y + 9)], skin)
    image.rect(9, face_y + 9, 7, 3, skin)
    image.line(9, face_y + 3, 9, face_y + 8, skin_hi)
    image.rect(10, face_y + 12, 5, 2, shadow)

    if direction == "up":
        if female:
            image.poly([(6, face_y + 2), (8, face_y), (17, face_y), (18, face_y + 8),
                        (16, face_y + 14), (8, face_y + 14), (6, face_y + 9)], hair)
            image.line(8, face_y + 3, 16, face_y + 2, hair_hi)
            image.line(9, face_y + 10, 15, face_y + 12, hair_shadow)
        else:
            image.poly([(5, face_y + 4), (6, face_y), (9, face_y - 3), (15, face_y - 3),
                        (19, face_y + 1), (19, face_y + 9), (16, face_y + 12), (8, face_y + 12), (5, face_y + 8)], C["outline"])
            image.poly([(6, face_y + 4), (7, face_y + 1), (10, face_y - 2), (15, face_y - 2),
                        (18, face_y + 1), (18, face_y + 9), (7, face_y + 10)], hair)
            image.line(8, face_y + 1, 15, face_y, hair_hi)
        return image

    if not female:
        image.poly([(5, face_y + 3), (5, face_y), (7, face_y - 3), (10, face_y - 5),
                    (16, face_y - 4), (19, face_y - 1), (20, face_y + 4), (18, face_y + 8),
                    (16, face_y + 4), (15, face_y + 1), (13, face_y + 5), (11, face_y + 1),
                    (10, face_y + 6), (8, face_y + 3), (7, face_y + 8)], C["outline"])
        image.poly([(6, face_y + 2), (7, face_y - 1), (10, face_y - 4), (16, face_y - 3),
                    (18, face_y), (18, face_y + 4), (16, face_y + 2), (15, face_y),
                    (13, face_y + 3), (11, face_y), (10, face_y + 4), (8, face_y + 2), (7, face_y + 5)], hair)
        image.line(8, face_y - 1, 12, face_y - 3, hair_hi)
        image.line(13, face_y - 3, 17, face_y - 1, hair_hi)
        image.line(6, face_y + 2, 7, face_y + 5, hair_shadow)
    else:
        image.poly([(6, face_y + 3), (7, face_y - 1), (11, face_y - 3), (16, face_y - 2),
                    (18, face_y + 1), (18, face_y + 7), (16, face_y + 4), (15, face_y + 1),
                    (12, face_y + 3), (10, face_y + 1), (8, face_y + 6), (7, face_y + 9)], hair)
        image.line(9, face_y - 1, 14, face_y - 2, hair_hi)
        image.line(7, face_y + 3, 7, face_y + 8, hair_shadow)

    if direction in ("left", "right"):
        eye_x = 9 if direction == "left" else 14
        image.rect(eye_x, face_y + 7, 2, 2, C["eye"])
        image.set(eye_x + (1 if direction == "right" else 0), face_y + 7, C["white"])
        image.set(eye_x + (0 if direction == "left" else 2), face_y + 11, shadow)
    else:
        image.rect(9, face_y + 7, 2, 2, C["eye"])
        image.rect(14, face_y + 7, 2, 2, C["eye"])
        image.set(9, face_y + 7, C["white"])
        image.set(14, face_y + 7, C["white"])
        image.set(12, face_y + 10, shadow)
        image.rect(11, face_y + 11, 3, 1, "#A86168")
        if female:
            image.set(8, face_y + 9, C["female_blush"])
            image.set(16, face_y + 9, C["female_blush"])
    return image


def _draw_portrait_v1(character, expression):
    image = Canvas(64, 64)
    female = character == "xiaoyang"
    shadow, skin, skin_hi = skin_colors(character)
    hair_shadow, hair, hair_hi = hair_colors(character)
    blush = C["female_blush"] if female else C["male_blush"]

    if female:
        image.poly([(10, 17), (13, 8), (22, 3), (39, 3), (49, 9), (54, 20),
                    (53, 48), (49, 58), (43, 55), (39, 47), (23, 48), (18, 58),
                    (12, 55), (9, 43)], C["outline"])
        image.poly([(12, 18), (15, 10), (23, 5), (39, 5), (47, 10), (51, 21),
                    (50, 46), (47, 54), (43, 51), (42, 38), (20, 39), (19, 53),
                    (14, 51), (12, 41)], hair)
        image.line(16, 15, 13, 40, hair_hi)
        image.line(18, 43, 17, 51, hair_hi)
        image.line(48, 19, 49, 43, hair_shadow)
        image.line(46, 45, 47, 51, hair_hi)

    image.rect(27, 39, 11, 12, C["outline"])
    image.rect(29, 39, 7, 11, shadow)
    image.rect(29, 40, 7, 7, skin)

    if female:
        image.poly([(5, 64), (8, 52), (19, 46), (28, 45), (37, 45), (47, 47), (56, 54), (59, 64)], C["outline"])
        image.poly([(8, 64), (10, 53), (20, 48), (28, 47), (37, 47), (46, 49), (54, 55), (56, 64)], C["shirt"])
        image.poly([(21, 47), (31, 53), (42, 47), (48, 64), (16, 64)], C["dress"])
        image.line(20, 48, 16, 63, C["shirt_shadow"])
        image.line(44, 49, 49, 63, C["shirt_shadow"])
        for x, y in ((23, 55), (37, 56), (29, 61), (43, 61), (19, 62)):
            image.set(x, y, C["floral"])
            if x % 2:
                image.set(x + 1, y, C["floral"])
    else:
        image.poly([(3, 64), (7, 52), (19, 46), (28, 44), (37, 44), (48, 47), (57, 53), (61, 64)], C["outline"])
        image.poly([(6, 64), (9, 54), (20, 48), (28, 47), (37, 47), (46, 49), (55, 55), (58, 64)], C["coat"])
        image.poly([(24, 47), (31, 52), (40, 47), (45, 64), (18, 64)], C["black_cloth"])
        image.poly([(20, 48), (27, 47), (24, 57), (18, 53)], C["coat_hi"])
        image.poly([(38, 47), (45, 49), (47, 54), (40, 57)], C["coat_shadow"])
        image.line(13, 54, 10, 63, C["coat_hi"])
        image.rect(46, 59, 2, 2, C["outline"])

    image.poly([(15, 20), (20, 12), (29, 8), (40, 10), (48, 17), (49, 31),
                (45, 41), (38, 47), (29, 48), (21, 44), (16, 37), (14, 28)], C["outline"])
    image.poly([(17, 21), (21, 14), (29, 10), (39, 11), (46, 18), (47, 31),
                (43, 40), (37, 45), (29, 46), (22, 42), (18, 36), (16, 28)], skin)
    image.poly([(18, 22), (22, 15), (29, 12), (31, 13), (26, 18), (22, 29),
                (23, 38), (28, 44), (23, 41), (19, 35), (17, 28)], skin_hi)
    image.poly([(40, 15), (45, 20), (46, 31), (42, 40), (37, 44), (40, 36), (41, 25)], shadow)
    image.rect(26, 43, 10, 2, skin)

    if female:
        image.poly([(13, 24), (14, 14), (20, 7), (29, 3), (40, 5), (48, 11),
                    (51, 20), (49, 31), (45, 24), (43, 17), (37, 13), (30, 15),
                    (25, 19), (22, 27), (19, 36), (15, 34)], C["outline"])
        image.poly([(15, 23), (16, 15), (21, 9), (29, 5), (39, 7), (46, 12),
                    (49, 20), (48, 26), (45, 20), (42, 14), (37, 11), (30, 13),
                    (24, 18), (21, 27), (18, 33), (16, 31)], hair)
        image.poly([(20, 11), (29, 6), (37, 8), (31, 10), (25, 15), (20, 23), (18, 28), (18, 20)], hair_hi)
        image.line(42, 12, 47, 20, hair_shadow)
        image.line(17, 29, 15, 43, hair_hi)
        image.line(48, 31, 48, 44, hair_hi)
    else:
        image.poly([(12, 24), (12, 15), (16, 8), (23, 3), (34, 1), (44, 4),
                    (51, 10), (53, 20), (50, 30), (46, 26), (44, 18), (40, 21),
                    (38, 15), (34, 23), (31, 16), (27, 24), (24, 17), (20, 25),
                    (17, 31), (14, 29)], C["outline"])
        image.poly([(14, 23), (14, 16), (18, 10), (24, 5), (34, 3), (43, 6),
                    (49, 11), (51, 20), (49, 26), (47, 22), (44, 15), (40, 18),
                    (38, 12), (34, 20), (31, 13), (27, 21), (24, 14), (20, 22),
                    (17, 27), (15, 26)], hair)
        image.poly([(18, 12), (24, 6), (34, 4), (42, 7), (35, 7), (28, 9), (23, 14), (19, 20)], hair_hi)
        image.line(16, 17, 15, 24, hair_shadow)
        image.line(45, 10, 49, 17, hair_hi)

    brow_y = 27
    image.line(21, brow_y, 26, brow_y - 1, hair_shadow)
    image.line(37, brow_y - 1, 42, brow_y, hair_shadow)
    if expression == "happy":
        for x in (22, 38):
            image.line(x, 32, x + 1, 31, C["eye"])
            image.line(x + 1, 31, x + 3, 31, C["eye"])
            image.line(x + 3, 31, x + 4, 32, C["eye"])
        image.rect(28, 39, 8, 2, "#9E5962")
        image.rect(30, 41, 4, 1, "#9E5962")
        image.rect(29, 39, 6, 1, C["white"])
    elif expression == "love":
        star = ("00100", "01110", "11111", "01110", "01010")
        for x in (21, 37):
            for row, pattern in enumerate(star):
                for col, value in enumerate(pattern):
                    if value == "1":
                        image.set(x + col, 29 + row, C["gold"])
            image.set(x + 2, 30, C["white"])
        image.rect(29, 39, 7, 2, "#9E5962")
        image.rect(30, 41, 5, 1, "#9E5962")
        draw_heart(image, 49, 28, C["heart"])
        draw_heart(image, 9, 24, C["heart_hi"])
    else:
        eye_h = 5 if expression == "surprised" else 4
        for x in (22, 38):
            image.rect(x, 30, 4, eye_h, C["eye"])
            image.rect(x + 1, 30, 2, 1, "#514552")
            image.set(x + 1, 30, C["white"])
            if expression == "surprised":
                image.set(x + 3, 34, C["white"])
        if expression == "miss":
            image.rect(22, 34, 4, 1, shadow)
            image.rect(38, 34, 4, 1, shadow)
            image.line(28, 40, 34, 40, "#A36368")
            image.set(35, 39, shadow)
        elif expression == "surprised":
            image.rect(30, 39, 4, 4, "#A05E66")
            image.rect(31, 40, 2, 2, "#613D4A")
        elif expression == "blush":
            image.line(29, 40, 35, 40, "#A05E66")
            image.set(35, 39, "#A05E66")
        else:
            image.line(28, 39, 34, 40, "#A05E66")
            image.set(35, 39, "#A05E66")
    if expression in ("blush", "love"):
        image.rect(18, 36, 7, 3, blush)
        image.rect(40, 36, 7, 3, blush)
        image.set(20, 35, skin_hi)
        image.set(44, 35, skin_hi)
    elif female or expression == "happy":
        image.rect(19, 36, 4, 2, blush)
        image.rect(42, 36, 4, 2, blush)
    image.line(32, 33, 31, 36, shadow)
    image.set(33, 36, skin_hi)
    return image


def draw_walk(character, outfit, direction, frame):
    female = character == "xiaoyang"
    image = Canvas(24, 32)
    bob = (0, -1, 0, 0)[frame]
    step = (-1, 0, 1, 0)[frame]
    top = (1 if female else 0) + bob
    shadow, skin, skin_hi = skin_colors(character)
    hair_shadow, hair, hair_hi = hair_colors(character)
    blush = C["female_blush"] if female else C["male_blush"]
    image.ellipse(12, 29 if female else 30, 6, 1.5, (69, 51, 63, 55))

    leg_y = 24 + (1 if female else 0)
    for x, swing in ((7, step), (13, -step)):
        image.rect(x + swing, leg_y, 4, 5, C["soft_outline"])
        leg_color = skin if female else C["navy_shadow"] if outfit == "campus" else C["black_cloth"]
        image.rect(x + 1 + swing, leg_y, 2, 3, leg_color)
        if female:
            image.rect(x + 1 + swing, leg_y + 2, 2, 2, C["sock"])
        image.rect(x + swing, leg_y + 4, 4, 2, C["shoe"])
        image.set(x + 1 + swing, leg_y + 4, C["shoe_hi"])

    if female:
        image.poly([(5, top + 6), (8, top + 3), (16, top + 3), (19, top + 7),
                    (20, top + 13), (18, top + 16), (19, top + 20), (16, top + 22),
                    (14, top + 18), (9, top + 18), (8, top + 22), (5, top + 20),
                    (6, top + 16), (4, top + 12)], C["soft_outline"])
        image.poly([(6, top + 7), (9, top + 4), (15, top + 4), (18, top + 7),
                    (18, top + 13), (16, top + 15), (18, top + 19), (16, top + 20),
                    (14, top + 16), (9, top + 16), (8, top + 20), (6, top + 19),
                    (7, top + 15), (5, top + 12)], hair)
        image.line(7, top + 9, 6, top + 13, hair_hi)
        image.line(17, top + 14, 17, top + 18, hair_hi)

    body_y = 16 + bob + (1 if female else 0)
    if female:
        image.poly([(7, body_y), (17, body_y), (18, body_y + 8), (6, body_y + 8)], C["soft_outline"])
        image.poly([(8, body_y + 1), (16, body_y + 1), (17, body_y + 7), (7, body_y + 7)],
                   C["dress"] if outfit == "daily" else C["skirt"])
        if outfit == "daily":
            image.rect(6, body_y + 1, 3, 6, C["shirt"])
            image.rect(16, body_y + 1, 3, 6, C["shirt"])
            image.line(10, body_y + 1, 12, body_y + 3, C["shirt_shadow"])
            image.line(14, body_y + 1, 12, body_y + 3, C["shirt_shadow"])
            for px, py in ((10, body_y + 5), (15, body_y + 6), (12, body_y + 7)):
                image.set(px, py, C["floral"])
        else:
            image.rect(8, body_y + 1, 8, 3, C["shirt"])
            image.rect(10, body_y + 2, 4, 2, C["pink"])
            image.line(9, body_y + 5, 8, body_y + 7, C["skirt_shadow"])
            image.line(14, body_y + 5, 15, body_y + 7, C["skirt_shadow"])
    else:
        outer = C["coat"] if outfit == "daily" else C["navy"]
        image.poly([(6, body_y + 1), (9, body_y), (15, body_y), (18, body_y + 1),
                    (18, body_y + 9), (6, body_y + 9)], C["soft_outline"])
        image.rect(7, body_y + 1, 10, 7, outer)
        if outfit == "daily":
            image.poly([(10, body_y + 1), (14, body_y + 1), (15, body_y + 7), (9, body_y + 7)], C["black_cloth"])
            image.line(8, body_y + 2, 10, body_y + 5, C["coat_hi"])
            image.line(16, body_y + 2, 14, body_y + 5, C["coat_shadow"])
        else:
            image.rect(10, body_y + 1, 4, 3, C["shirt"])
            image.rect(11, body_y + 2, 2, 4, C["wine"])
        image.rect(5, body_y + 2 + step, 2, 5, outer)
        image.rect(17, body_y + 2 - step, 2, 5, outer)
        image.rect(5, body_y + 6 + step, 2, 2, skin)
        image.rect(17, body_y + 6 - step, 2, 2, skin)

    face_y = top + 5
    if direction == "up":
        if female:
            image.poly([(5, face_y + 1), (8, face_y - 3), (16, face_y - 3), (19, face_y + 1),
                        (18, face_y + 10), (16, face_y + 13), (8, face_y + 13), (6, face_y + 10)], C["soft_outline"])
            image.poly([(6, face_y + 1), (9, face_y - 2), (15, face_y - 2), (18, face_y + 1),
                        (17, face_y + 9), (15, face_y + 12), (9, face_y + 12), (7, face_y + 9)], hair)
            image.line(8, face_y + 1, 15, face_y, hair_hi)
            image.line(8, face_y + 8, 15, face_y + 10, hair_shadow)
        else:
            image.poly([(5, face_y + 1), (6, face_y - 3), (9, face_y - 5), (15, face_y - 5),
                        (19, face_y - 2), (19, face_y + 8), (16, face_y + 11), (8, face_y + 11), (5, face_y + 8)], C["soft_outline"])
            image.poly([(6, face_y + 1), (7, face_y - 2), (10, face_y - 4), (15, face_y - 4),
                        (18, face_y - 1), (18, face_y + 8), (7, face_y + 9)], hair)
            image.line(8, face_y - 1, 14, face_y - 3, hair_hi)
        return image

    if female:
        image.poly([(8, face_y + 1), (10, face_y), (14, face_y), (16, face_y + 2),
                    (16, face_y + 7), (14, face_y + 11), (11, face_y + 11), (8, face_y + 8)], C["soft_outline"])
        image.poly([(9, face_y + 2), (10, face_y + 1), (14, face_y + 1), (15, face_y + 2),
                    (15, face_y + 7), (13, face_y + 10), (11, face_y + 10), (9, face_y + 7)], skin)
        image.rect(9, face_y + 3, 1, 5, skin_hi)
        image.set(14, face_y + 8, shadow)
    else:
        image.poly([(7, face_y + 1), (9, face_y - 1), (15, face_y - 1), (17, face_y + 2),
                    (17, face_y + 8), (15, face_y + 12), (10, face_y + 12), (7, face_y + 8)], C["soft_outline"])
        image.poly([(8, face_y + 2), (10, face_y), (14, face_y), (16, face_y + 2),
                    (16, face_y + 8), (14, face_y + 11), (10, face_y + 11), (8, face_y + 8)], skin)
        image.rect(9, face_y + 2, 2, 6, skin_hi)
        image.rect(14, face_y + 8, 2, 2, shadow)

    if female:
        image.poly([(5, face_y + 3), (6, face_y - 2), (10, face_y - 5), (15, face_y - 4),
                    (19, face_y), (19, face_y + 7), (17, face_y + 9), (16, face_y + 4),
                    (14, face_y + 1), (11, face_y + 2), (9, face_y + 5), (8, face_y + 10), (6, face_y + 8)], C["soft_outline"])
        image.poly([(6, face_y + 2), (7, face_y - 1), (10, face_y - 4), (15, face_y - 3),
                    (18, face_y), (18, face_y + 5), (17, face_y + 6), (16, face_y + 2),
                    (13, face_y), (10, face_y + 1), (8, face_y + 5), (7, face_y + 7)], hair)
        image.line(9, face_y - 1, 14, face_y - 2, hair_hi)
        image.line(8, face_y + 2, 7, face_y + 6, hair_hi)
        image.poly([(8, face_y + 1), (10, face_y), (13, face_y - 1), (16, face_y + 1),
                    (15, face_y + 3), (12, face_y + 2), (10, face_y + 4)], hair)
        image.line(12, face_y, 12, face_y + 2, hair_shadow)
    else:
        image.poly([(5, face_y + 3), (5, face_y - 1), (8, face_y - 5), (12, face_y - 6),
                    (17, face_y - 4), (20, face_y), (19, face_y + 7), (17, face_y + 8),
                    (16, face_y + 3), (14, face_y + 1), (11, face_y + 2), (9, face_y + 1),
                    (8, face_y + 6), (7, face_y + 8), (6, face_y + 6)], C["soft_outline"])
        image.poly([(6, face_y + 2), (6, face_y - 1), (9, face_y - 4), (12, face_y - 5),
                    (16, face_y - 3), (18, face_y), (18, face_y + 4), (17, face_y + 5),
                    (16, face_y + 1), (13, face_y), (10, face_y + 1), (8, face_y + 4), (7, face_y + 5)], hair)
        image.line(8, face_y - 1, 12, face_y - 4, hair_hi)
        image.line(13, face_y - 4, 16, face_y - 2, hair_hi)
        for x, y, length in ((9, face_y + 1, 3), (11, face_y, 4), (14, face_y, 3), (16, face_y + 1, 3)):
            image.line(x, y, x, y + length, hair_shadow)

    if direction in ("left", "right"):
        eye_x = 9 if direction == "left" else 13
        image.rect(eye_x, face_y + 6, 3, 2, C["white"])
        pupil_x = eye_x if direction == "left" else eye_x + 1
        image.rect(pupil_x, face_y + 6, 2, 2, C["eye"])
        image.set(pupil_x, face_y + 6, C["white"])
        image.set(eye_x + (0 if direction == "left" else 3), face_y + 9, blush)
    else:
        for eye_x in ((9, 13) if female else (9, 14)):
            image.rect(eye_x, face_y + 6, 2 if not female else 3, 2, C["white"])
            image.rect(eye_x + (0 if not female else 1), face_y + 6, 2, 2, C["eye"])
            image.set(eye_x + (0 if not female else 1), face_y + 6, C["white"])
        image.set(9 if female else 8, face_y + 9, blush)
        image.set(15 if female else 16, face_y + 9, blush)
        image.rect(11, face_y + 10, 3, 1, "#B87578")
        image.set(12, face_y + 9, skin_hi)
    return image


def draw_open_eye(image, x, y, female, expression):
    eye = C["eye"]
    white = "#FFF9EE"
    if female:
        image.rect(x + 1, y, 5, 1, C["soft_outline"])
        image.rect(x, y + 1, 7, 3, white)
        image.rect(x + 1, y + 4, 5, 1, "#D79C91")
        image.rect(x + 2, y, 3, 1, eye)
        image.rect(x + 1, y + 1, 5, 3, eye)
        image.rect(x + 2, y + 4, 3, 1, eye)
        image.rect(x + 3, y + 2, 2, 2, "#66505A")
        image.set(x + 2, y + 1, white)
        image.set(x + 3, y + 1, white)
        image.set(x + 4, y + 3, white)
        image.set(x - 1, y + 1, C["soft_outline"])
        image.set(x + 7, y + 1, C["soft_outline"])
    else:
        image.rect(x + 1, y, 4, 1, C["soft_outline"])
        image.rect(x, y + 1, 6, 3, white)
        image.set(x + 5, y + 3, "#D79C91")
        image.rect(x + 2, y, 2, 1, eye)
        image.rect(x + 1, y + 1, 4, 3, eye)
        image.rect(x + 2, y + 4, 2, 1, eye)
        image.rect(x + 3, y + 2, 2, 1, "#66505A")
        image.set(x + 2, y + 1, white)
        image.set(x + 4, y + 2, white)
    if expression == "miss":
        image.line(x, y, x + (6 if female else 5), y + 1, C["soft_outline"])
    if expression == "love":
        image.set(x + 3, y + 2, C["gold"])
        image.set(x + 2, y + 2, C["gold"])
        image.set(x + 4, y + 2, C["gold"])
        image.set(x + 3, y + 1, C["heart_hi"])
        image.set(x + 3, y + 3, C["gold"])


def draw_portrait(character, expression, outfit="daily"):
    female = character == "xiaoyang"
    image = Canvas(64, 64)
    shadow, skin, skin_hi = skin_colors(character)
    hair_shadow, hair, hair_hi = hair_colors(character)
    blush = C["female_blush"] if female else C["male_blush"]

    if female:
        image.poly([(11, 20), (12, 12), (18, 5), (28, 2), (40, 4), (48, 9),
                    (52, 18), (51, 26), (54, 32), (51, 38), (54, 44), (52, 53),
                    (48, 59), (43, 56), (41, 47), (22, 47), (20, 57), (15, 59),
                    (11, 53), (13, 46), (9, 40), (12, 34), (9, 28)], C["soft_outline"])
        image.poly([(13, 20), (14, 13), (20, 7), (29, 4), (39, 6), (46, 10),
                    (50, 18), (49, 27), (52, 32), (49, 38), (52, 44), (50, 52),
                    (47, 56), (44, 53), (43, 42), (21, 42), (19, 54), (16, 56),
                    (13, 52), (15, 45), (11, 40), (14, 34), (11, 28)], hair)
        image.line(15, 18, 13, 29, hair_hi)
        image.line(13, 35, 15, 39, hair_hi)
        image.line(14, 46, 15, 52, hair_hi)
        image.line(49, 29, 51, 33, hair_hi)
        image.line(49, 43, 50, 48, hair_hi)
    else:
        image.poly([(12, 25), (11, 17), (15, 9), (22, 3), (31, 1), (41, 3),
                    (49, 8), (53, 16), (52, 26), (48, 32), (16, 32)], C["soft_outline"])
        image.poly([(14, 24), (13, 17), (17, 10), (23, 5), (31, 3), (40, 5),
                    (47, 9), (51, 16), (50, 25), (47, 29), (17, 29)], hair)

    if female:
        image.rect(28, 42, 8, 10, C["soft_outline"])
        image.rect(30, 43, 4, 8, shadow)
        image.rect(30, 43, 4, 5, skin)
    else:
        image.rect(27, 41, 11, 11, C["soft_outline"])
        image.rect(29, 41, 7, 10, shadow)
        image.rect(29, 41, 7, 7, skin)
    if female:
        image.poly([(7, 64), (9, 54), (19, 48), (28, 46), (37, 46), (47, 49), (55, 55), (58, 64)], C["soft_outline"])
        image.poly([(9, 64), (11, 55), (20, 50), (28, 48), (37, 48), (46, 51), (53, 56), (56, 64)], C["shirt"])
        if outfit == "campus":
            image.poly([(22, 49), (32, 55), (42, 49), (46, 64), (18, 64)], C["skirt"])
            image.poly([(24, 48), (32, 53), (28, 56), (21, 51)], C["shirt_shadow"])
            image.poly([(40, 48), (32, 53), (36, 56), (43, 51)], C["white"])
            image.poly([(31, 53), (34, 53), (35, 58), (32, 60), (30, 58)], C["pink"])
            image.line(24, 60, 22, 64, C["skirt_shadow"])
            image.line(39, 59, 41, 64, C["skirt_shadow"])
        else:
            image.poly([(22, 48), (32, 55), (42, 48), (47, 64), (17, 64)], C["dress"])
            image.line(20, 51, 17, 63, C["shirt_shadow"])
            image.line(45, 52, 48, 63, C["shirt_shadow"])
            for x, y in ((23, 57), (39, 56), (31, 61), (43, 62), (20, 62)):
                image.set(x, y, C["floral"])
    else:
        image.poly([(5, 64), (8, 55), (19, 48), (28, 46), (37, 46), (47, 49), (56, 55), (59, 64)], C["soft_outline"])
        outer = C["navy"] if outfit == "campus" else C["coat"]
        image.poly([(8, 64), (10, 56), (20, 50), (28, 48), (37, 48), (46, 51), (54, 56), (57, 64)], outer)
        image.poly([(24, 48), (32, 53), (40, 48), (44, 64), (20, 64)], C["shirt"] if outfit == "campus" else C["black_cloth"])
        if outfit == "campus":
            image.poly([(20, 50), (27, 48), (24, 57), (18, 54)], C["navy_shadow"])
            image.poly([(38, 48), (45, 51), (47, 55), (41, 57)], C["navy_shadow"])
            image.poly([(31, 53), (34, 53), (35, 62), (32, 64), (30, 62)], C["wine"])
        else:
            image.poly([(20, 50), (27, 48), (24, 57), (18, 54)], C["coat_hi"])
            image.poly([(38, 48), (45, 51), (47, 55), (41, 57)], C["coat_shadow"])

    if female:
        image.ellipse(17, 30, 2, 4, C["soft_outline"])
        image.ellipse(46, 30, 2, 4, C["soft_outline"])
        image.rect(16, 28, 2, 4, skin)
        image.rect(45, 28, 2, 4, skin)
        image.set(17, 30, shadow)
        image.set(45, 30, shadow)
        image.poly([(23, 15), (29, 13), (36, 13), (42, 16), (45, 22), (45, 31),
                    (42, 39), (37, 44), (32, 46), (27, 44), (22, 40), (19, 34), (18, 26), (19, 20)], C["soft_outline"])
        image.poly([(24, 16), (29, 14), (36, 14), (41, 17), (43, 23), (43, 31),
                    (40, 38), (36, 42), (32, 44), (27, 42), (23, 38), (20, 32), (20, 25), (21, 20)], skin)
        image.poly([(22, 22), (25, 17), (28, 15), (26, 23), (24, 31), (26, 38), (30, 43),
                    (25, 40), (22, 35), (20, 27)], skin_hi)
        image.poly([(39, 18), (42, 23), (42, 31), (39, 38), (36, 42), (38, 35), (38, 27)], shadow)
        image.rect(28, 42, 7, 2, skin)
    else:
        image.ellipse(16, 30, 3, 5, C["soft_outline"])
        image.ellipse(48, 30, 3, 5, C["soft_outline"])
        image.rect(14, 28, 3, 5, skin)
        image.rect(47, 28, 3, 5, skin)
        image.set(15, 30, shadow)
        image.set(48, 30, shadow)
        image.poly([(20, 14), (28, 10), (38, 11), (45, 16), (48, 24), (47, 34),
                    (43, 42), (37, 47), (29, 48), (22, 44), (17, 37), (15, 27), (16, 20)], C["soft_outline"])
        image.poly([(21, 15), (28, 12), (37, 13), (43, 17), (46, 24), (45, 34),
                    (41, 41), (36, 45), (29, 46), (23, 42), (19, 36), (17, 27), (18, 21)], skin)
        image.poly([(20, 21), (23, 17), (27, 15), (25, 22), (23, 31), (25, 39), (29, 44),
                    (24, 41), (20, 35), (18, 27)], skin_hi)
        image.poly([(42, 19), (45, 25), (44, 34), (40, 41), (36, 44), (39, 37), (40, 28)], shadow)
        image.rect(27, 43, 9, 2, skin)

    if female:
        image.poly([(13, 25), (14, 15), (20, 8), (29, 4), (34, 5), (32, 12),
                    (27, 16), (23, 21), (20, 29), (18, 38), (15, 35)], C["soft_outline"])
        image.poly([(15, 24), (16, 16), (21, 10), (29, 6), (32, 7), (30, 12),
                    (25, 16), (21, 22), (19, 30), (17, 34), (16, 31)], hair)
        image.poly([(34, 5), (41, 7), (48, 13), (51, 21), (49, 31), (46, 37),
                    (44, 29), (44, 21), (40, 15), (34, 12)], C["soft_outline"])
        image.poly([(36, 7), (41, 9), (46, 14), (49, 21), (47, 29), (46, 31),
                    (46, 21), (41, 14), (36, 11)], hair)
        image.line(29, 7, 23, 12, hair_hi)
        image.line(22, 13, 18, 22, hair_hi)
        image.line(38, 8, 44, 13, hair_hi)
        image.poly([(22, 20), (28, 15), (33, 13), (33, 18), (29, 20),
                    (25, 24), (22, 28), (20, 26)], hair)
        image.poly([(35, 14), (40, 17), (43, 21), (42, 26), (39, 22),
                    (35, 20), (33, 18), (34, 15)], hair)
        image.line(33, 13, 33, 18, hair_shadow)
        image.line(27, 17, 24, 21, hair_hi)
        image.poly([(16, 28), (20, 34), (18, 40), (21, 45), (19, 54), (16, 57), (14, 52),
                    (16, 45), (13, 40), (15, 34)], hair)
        image.poly([(46, 28), (44, 35), (47, 40), (44, 46), (46, 54), (49, 55), (51, 49),
                    (48, 43), (51, 37), (48, 32)], hair)
        image.line(17, 36, 18, 40, hair_hi)
        image.line(47, 43, 46, 49, hair_hi)
    else:
        image.poly([(13, 24), (13, 16), (18, 9), (25, 4), (33, 3), (42, 5),
                    (49, 11), (51, 19), (48, 26), (45, 21), (41, 17), (36, 15),
                    (31, 15), (25, 17), (21, 21), (18, 28), (15, 26)], C["soft_outline"])
        image.poly([(15, 23), (15, 16), (20, 10), (26, 6), (33, 5), (41, 7),
                    (47, 12), (49, 19), (47, 23), (44, 18), (40, 14), (35, 12),
                    (30, 13), (25, 15), (20, 20), (17, 25)], hair)
        image.poly([(19, 12), (25, 7), (32, 5), (38, 7), (30, 8), (25, 11), (21, 17)], hair_hi)
        image.line(32, 8, 31, 13, hair_shadow)
        locks = [
            ([(19, 17), (23, 14), (25, 15), (24, 22), (22, 26), (20, 22)], hair),
            ([(25, 14), (29, 13), (30, 16), (29, 23), (27, 25), (27, 19)], hair_shadow),
            ([(31, 14), (34, 13), (36, 16), (35, 23), (33, 26), (33, 19)], hair),
            ([(37, 14), (41, 16), (43, 20), (42, 25), (40, 27), (40, 20)], hair_shadow),
            ([(43, 17), (46, 19), (47, 24), (45, 27), (44, 22)], hair),
        ]
        for points, color in locks:
            image.poly(points, color)
        image.line(22, 16, 22, 21, hair_hi)
        image.line(33, 15, 34, 20, hair_hi)
        image.line(41, 17, 42, 21, hair_hi)

    brow = hair_shadow
    if female:
        image.line(22, 27, 26, 26, brow)
        image.line(37, 26, 41, 27, brow)
    else:
        image.line(21, 27, 27, 27, brow)
        image.line(37, 27, 43, 27, brow)
    eye_y = 30 if female else 31
    eye_positions = (22, 37) if female else (21, 38)
    if expression == "happy":
        for x in eye_positions:
            image.line(x, 32, x + 1, 31, C["eye"])
            image.line(x + 1, 31, x + 3, 31, C["eye"])
            image.line(x + 3, 31, x + 4, 32, C["eye"])
            image.set(x - 1, 31, C["soft_outline"])
    elif expression == "surprised":
        draw_open_eye(image, 21 if female else 20, eye_y - 1, True, expression)
        draw_open_eye(image, 36 if female else 37, eye_y - 1, True, expression)
    else:
        draw_open_eye(image, 21, eye_y, female, expression)
        draw_open_eye(image, 36 if female else 37, eye_y, female, expression)

    image.set(32, 35, shadow)
    image.set(31, 34, skin_hi)
    image.set(33, 36, shadow)
    if expression == "happy":
        image.rect(28, 39, 8, 3, "#A86168")
        image.rect(29, 39, 6, 1, C["white"])
        image.rect(30, 42, 4, 1, "#C77C81")
    elif expression == "surprised":
        image.rect(30, 39, 4, 4, "#A86168")
        image.rect(31, 40, 2, 2, "#744652")
    elif expression == "miss":
        image.line(29, 40, 34, 40, "#A86D72")
        image.set(35, 39, "#A86D72")
    else:
        image.set(29, 39, "#A86D72")
        image.line(30, 40, 34, 40, "#A86D72")
        image.set(35, 39, "#A86D72")
        image.line(31, 41, 33, 41, "#D78F91")

    if expression in ("blush", "love", "happy"):
        left_blush = 21 if female else 19
        right_blush = 38 if female else 40
        image.rect(left_blush, 36, 5 if female else 6, 2, blush)
        image.rect(right_blush, 36, 5 if female else 6, 2, blush)
        image.set(left_blush + 1, 36, "#F8B4AC")
        image.set(right_blush + 1, 36, "#F8B4AC")
        image.set(left_blush + 3, 38, blush)
        image.set(right_blush + 3, 38, blush)
    elif female:
        image.rect(22, 36, 3, 1, "#E9A49D")
        image.rect(39, 36, 3, 1, "#E9A49D")
    if expression == "love":
        draw_heart(image, 50, 26, C["heart"])
        draw_heart(image, 7, 24, C["heart_hi"])
    return image


def make_actions(character, outfit):
    female = character == "xiaoyang"
    skin = skin_colors(character)[1]
    sheet = Canvas(24 * 8, 32)
    idle = draw_walk(character, outfit, "down", 0)
    sheet.paste(idle, 0, 0)
    sheet.paste(draw_walk(character, outfit, "down", 1), 24, 0)
    sheet.paste(draw_walk(character, outfit, "left", 1), 48, 0)
    sheet.paste(draw_walk(character, outfit, "right", 1), 72, 0)
    sit = draw_walk(character, outfit, "down", 0)
    sit.rect(4, 22, 16, 10, TRANSPARENT)
    sit.rect(6, 22, 12, 4, C["outline"])
    sit.rect(7, 23, 10, 2, C["skirt"] if female and outfit == "campus" else C["dress"] if female else C["navy_shadow"] if outfit == "campus" else C["black_cloth"])
    sit.rect(7, 25, 4, 4, skin if female else C["navy_shadow"])
    sit.rect(14, 25, 4, 4, skin if female else C["navy_shadow"])
    sit.rect(7, 28, 4, 2, C["shoe"])
    sit.rect(14, 28, 4, 2, C["shoe"])
    sheet.paste(sit, 96, 0)
    gift = draw_walk(character, outfit, "down", 0)
    gift.rect(9, 20, 7, 5, C["heart"])
    gift.rect(11, 19, 3, 1, C["heart_hi"])
    sheet.paste(gift, 120, 0)
    camera = draw_walk(character, outfit, "down", 0)
    camera.rect(8, 19, 9, 6, C["outline"])
    camera.rect(10, 20, 5, 4, C["black_hi"])
    camera.rect(11, 21, 3, 3, "#7892A4")
    camera.rect(10, 18, 3, 1, C["outline"])
    sheet.paste(camera, 144, 0)
    heart = draw_walk(character, outfit, "down", 0)
    draw_heart(heart, 8, 18, C["heart"])
    sheet.paste(heart, 168, 0)
    sheet.save(OUT / f"{character}_{outfit}_actions.png")


def make_tile(theme, index):
    image = Canvas(16, 16)
    palettes = {
        "campus": ("#91AF7D", "#A9C18B", "#D9B89C", "#B6675F"),
        "station": ("#C8A47F", "#E1C39B", "#7A6670", "#D88365"),
        "qingdao": ("#78B7BD", "#A6D4CA", "#E6C99F", "#B98869"),
        "beijing": ("#A8564F", "#C47462", "#C6B29C", "#7D4347"),
        "tianjin": ("#637D9C", "#8CA6B4", "#C2A297", "#4B537B"),
        "xian": ("#73757A", "#969187", "#BA8C65", "#42465C"),
        "starlight": ("#303B5B", "#414C6D", "#71647A", "#E5B875"),
    }
    base, light, accent, dark = palettes[theme]
    image.rect(0, 0, 16, 16, base)
    kind = index % 8
    if kind == 0:
        for x, y in ((2, 3), (11, 2), (6, 9), (13, 12), (3, 14)):
            image.set(x, y, light)
            image.set(x + 1, y, dark)
    elif kind == 1:
        image.rect(0, 0, 16, 16, accent)
        for y in (3, 11):
            image.line(0, y, 15, y, light)
        for x in (4, 12):
            image.line(x, 0, x, 15, dark)
    elif kind == 2:
        image.rect(0, 0, 16, 16, dark)
        image.rect(2, 2, 12, 12, accent)
        image.rect(4, 4, 8, 8, light)
        image.line(8, 4, 8, 11, dark)
        image.line(4, 8, 11, 8, dark)
    elif kind == 3:
        for y in range(0, 16, 4):
            image.rect(0, y, 16, 2, light)
            for x in range((y // 4) % 2 * 4, 16, 8):
                image.rect(x, y, 1, 4, dark)
    elif kind == 4:
        image.rect(0, 6, 16, 10, accent)
        image.line(0, 7, 15, 7, light)
        image.line(0, 14, 15, 14, dark)
        for x in (2, 7, 12):
            image.rect(x, 9, 2, 3, dark)
    elif kind == 5:
        image.rect(0, 0, 16, 16, dark)
        for y in (3, 8, 13):
            image.line(0, y, 15, y - 2, light)
            image.line(5, y + 1, 12, y, accent)
    elif kind == 6:
        image.rect(2, 3, 12, 10, dark)
        image.rect(3, 4, 10, 7, accent)
        image.rect(4, 5, 8, 2, light)
        image.rect(4, 13, 2, 3, dark)
        image.rect(10, 13, 2, 3, dark)
    else:
        for x, y in ((3, 3), (12, 4), (7, 7), (2, 12), (13, 13)):
            draw_heart(image, x - 2, y - 2, light if theme != "starlight" else C["gold"])
    return image


def make_tiles():
    preview = Canvas(600, 1180, "#2C2333")
    for row, theme in enumerate(("campus", "beijing", "tianjin", "qingdao", "xian", "station", "starlight")):
        sheet = Canvas(128, 32)
        for index in range(16):
            tile = make_tile(theme, index)
            sheet.paste(tile, (index % 8) * 16, (index // 8) * 16)
        sheet.save(OUT / f"tiles_{theme}.png")
        draw_text(preview, theme.upper(), 24, 24 + row * 164, C["cream"], 2)
        preview.paste(sheet, 24, 44 + row * 164, 4)
    preview.save(PREVIEW / "tiles_preview.png")


def character_preview():
    preview = Canvas(1664, 1936, "#2C2333")
    draw_text(preview, "08.04 CHARACTER ART REVIEW", 32, 22, C["cream"], 3)
    draw_text(preview, "4 DIRECTIONS X 4 FRAMES / CAMPUS + DAILY", 32, 52, "#CDB9B4", 2)
    blocks = (("xiaotao", "campus"), ("xiaotao", "daily"), ("xiaoyang", "campus"), ("xiaoyang", "daily"))
    for block, (character, outfit) in enumerate(blocks):
        x = 32 + block * 400
        draw_text(preview, f"{character} {outfit}", x, 82, C["gold"], 2)
        preview.checker(x, 106, 384, 512, 8)
        for row, direction in enumerate(("down", "left", "right", "up")):
            for frame in range(4):
                sprite = draw_walk(character, outfit, direction, frame)
                preview.paste(sprite, x + frame * 96, 106 + row * 128, 4)
    draw_text(preview, "64 X 64 PORTRAITS / SIX EXPRESSIONS", 32, 644, C["cream"], 3)
    expressions = ("normal", "happy", "blush", "surprised", "love", "miss")
    for row, (character, outfit) in enumerate((("xiaotao", "daily"), ("xiaoyang", "daily"), ("xiaotao", "campus"), ("xiaoyang", "campus"))):
        y = 692 + row * 306
        draw_text(preview, f"{character} {outfit}", 32, y, C["gold"], 2)
        for column, expression in enumerate(expressions):
            x = 32 + column * 256
            draw_text(preview, expression, x, y + 22, "#CDB9B4", 1)
            preview.checker(x, y + 36, 256, 256, 8)
            preview.paste(draw_portrait(character, expression, outfit), x, y + 36, 4)
    preview.save(PREVIEW / "characters_preview.png")


def main():
    for character in ("xiaotao", "xiaoyang"):
        sheet = Canvas(384, 64)
        for index, expression in enumerate(("normal", "happy", "blush", "surprised", "love", "miss")):
            sheet.paste(draw_portrait(character, expression), index * 64, 0)
        sheet.save(OUT / f"{character}_portraits.png")
        campus_sheet = Canvas(384, 64)
        for index, expression in enumerate(("normal", "happy", "blush", "surprised", "love", "miss")):
            campus_sheet.paste(draw_portrait(character, expression, "campus"), index * 64, 0)
        campus_sheet.save(OUT / f"{character}_campus_portraits.png")
        for outfit in ("campus", "daily"):
            sheet = Canvas(96, 128)
            for row, direction in enumerate(("down", "left", "right", "up")):
                for frame in range(4):
                    sheet.paste(draw_walk(character, outfit, direction, frame), frame * 24, row * 32)
            sheet.save(OUT / f"{character}_{outfit}_walk.png")
            make_actions(character, outfit)
    photo_polaroid("xiaotao", "xiaotao.png", (0.13, 0.0, 0.87, 0.78))
    photo_polaroid("xiaoyang", "xiaoyang.png", (0.28, 0.38, 0.65, 0.60))
    make_tiles()
    character_preview()
    manifest = {
        "overworld": {"frame": [24, 32], "columns": 4, "rows": ["down", "left", "right", "up"]},
        "portraits": {"frame": [64, 64], "columns": ["normal", "happy", "blush", "surprised", "love", "miss"]},
        "actions": {"frame": [24, 32], "columns": ["idle", "breathe", "run_left", "run_right", "sit", "gift", "camera", "heart"]},
        "photo_filter": {"avatar": [64, 64], "palette_colors": 40, "dither": "Bayer 2x2"},
        "tile": {"frame": [16, 16], "themes": ["campus", "beijing", "tianjin", "qingdao", "xian", "station", "starlight"]},
    }
    (OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Generated character art, photo filters, and tile atlases in {OUT}")
    print(f"Preview: {PREVIEW / 'characters_preview.png'}")


if __name__ == "__main__":
    main()
