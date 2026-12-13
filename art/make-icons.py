# アイコンを作り直す: 元の絵（icon-source.jpg）のネコを黒いシルエットにして、各サイズを public/ に書き出す
# 使い方: python art/make-icons.py   （Pillow と numpy が要る）
# ネコ（体・顔・しっぽ・ひげ、ゲーム機の画面の中の小さいネコ）は黒一色にする。背景・ゲーム機・きらめきの印はそのまま。
import os
import numpy as np
from PIL import Image, ImageDraw

here = os.path.dirname(os.path.abspath(__file__))
pub = os.path.join(here, '..', 'public')
src = Image.open(os.path.join(here, 'icon-source.jpg')).convert('RGB')
W, H = src.size
a = np.array(src).astype(int)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
lum = (r * 299 + g * 587 + b * 114) // 1000
dark = lum < 75
bluish = (b > r + 45) & (b > 150)
# 暖かい色（オレンジ・クリーム・茶）。ゲーム機の灰色・画面の黄緑・ボタンの赤紫は入らない
warm = (r > b + 25) & (g > b - 5) & (g <= r + 10)

# 1. アイコンの外（角の黒いところ）: 4 つの角から、暗い色をたどる
m = Image.fromarray(np.where(lum < 60, 255, 0).astype(np.uint8)).copy()
for xy in [(0, 0), (W - 1, 0), (0, H - 1), (W - 1, H - 1)]:
    if m.getpixel(xy) == 255:
        ImageDraw.floodfill(m, xy, 128)
outside = np.array(m) == 128

# 2. 背景: 青い所から、輪郭線（暗い色）にぶつかるまで広げる。残った所が、輪郭線で囲まれた中身（ネコとゲーム機）
m = Image.fromarray(np.where(dark | outside, 0, 255).astype(np.uint8)).copy()
for y in range(4, H, 12):
    for x in range(4, W, 12):
        if bluish[y, x] and m.getpixel((x, y)) == 255:
            ImageDraw.floodfill(m, (x, y), 128)
enclosed = (np.array(m) != 128) & ~outside

# 3. ゲーム機のあたり（四角形）。この中は、暖かい色（ネコの手、画面の中のネコ）だけを黒くして、ほかは元のまま
poly = Image.new('L', (W, H), 0)
ImageDraw.Draw(poly).polygon([(965, 415), (1245, 480), (1095, 925), (790, 805)], fill=255)
console = np.array(poly) == 255

black = enclosed & (~console | warm | dark)
out = np.array(src)
out[black] = (22, 22, 28)
art = Image.fromarray(out).convert('RGBA')
alpha = Image.fromarray(np.where(outside, 0, 255).astype(np.uint8)).copy()
art.putalpha(alpha)
art.save(os.path.join(here, 'icon-silhouette.png'))

BG = (0, 172, 254, 255)


def save(im, name, colors=128):
    im.quantize(colors, method=Image.Quantize.FASTOCTREE).save(os.path.join(pub, name), optimize=True)


def rounded(size):
    return art.resize((size, size), Image.LANCZOS)


def full(size, scale):
    base = Image.new('RGBA', (size, size), BG)
    s = round(size * scale)
    base.alpha_composite(art.resize((s, s), Image.LANCZOS), ((size - s) // 2, (size - s) // 2))
    return base


save(rounded(512), 'icon-512.png')
save(rounded(192), 'icon-192.png')
save(rounded(32), 'favicon-32.png', 64)
save(full(512, 0.8), 'icon-maskable-512.png')
save(full(180, 1.0), 'apple-touch-icon.png')
print('ok', {n: os.path.getsize(os.path.join(pub, n)) for n in ['icon-512.png', 'icon-192.png', 'favicon-32.png', 'icon-maskable-512.png', 'apple-touch-icon.png']})
