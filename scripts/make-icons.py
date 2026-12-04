"""Membuat ikon peluncur Si-Loker (PNG) ke resources/android/mipmap-*.
Dijalankan sekali oleh pengembang (butuh Pillow); hasilnya di-commit supaya CI tidak perlu Python.
Desain asli: latar gradasi biru, pin peta putih dengan tas kerja di dalamnya."""
import os
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), '..', 'resources', 'android')
S = 1024  # kanvas kerja


def gradient(size):
    top, bot = (58, 168, 255), (10, 108, 255)
    img = Image.new('RGB', (size, size))
    px = img.load()
    for y in range(size):
        for x in range(size):
            t = (x * .35 + y * .65) / size
            px[x, y] = tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3))
    return img


def pin(size, scale):
    """Pin putih + tas kerja biru, transparan di sekelilingnya. scale = lebar pin relatif kanvas."""
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx, cy = size / 2, size * .45
    r = size * scale / 2
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill='white')
    # ujung runcing ke bawah
    tip = (cx, cy + r * 1.95)
    d.polygon([(cx - r * .86, cy + r * .5), (cx + r * .86, cy + r * .5), tip], fill='white')
    # tas kerja
    w, h = r * 1.0, r * .72
    x0, y0 = cx - w / 2, cy - h / 2 + r * .08
    blue = (10, 108, 255, 255)
    d.rounded_rectangle([x0, y0, x0 + w, y0 + h], radius=r * .12, fill=blue)
    hw = w * .36
    d.rounded_rectangle([cx - hw / 2, y0 - r * .2, cx + hw / 2, y0 + r * .06], radius=r * .06, outline=blue, width=int(r * .09))
    d.rectangle([x0, y0 + h * .46, x0 + w, y0 + h * .52], fill=(255, 255, 255, 255))
    return img


def full_icon():
    bg = gradient(S).convert('RGBA')
    bg.alpha_composite(pin(S, .5))
    return bg


def foreground():
    return pin(S, .4)  # pin dalam zona aman 66% untuk ikon adaptif


def rounded(img, radius_frac):
    mask = Image.new('L', img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, img.size[0] - 1, img.size[1] - 1], radius=int(img.size[0] * radius_frac), fill=255)
    out = Image.new('RGBA', img.size, (0, 0, 0, 0))
    out.paste(img, (0, 0), mask)
    return out


def circle(img):
    mask = Image.new('L', img.size, 0)
    ImageDraw.Draw(mask).ellipse([0, 0, img.size[0] - 1, img.size[1] - 1], fill=255)
    out = Image.new('RGBA', img.size, (0, 0, 0, 0))
    out.paste(img, (0, 0), mask)
    return out


DENS = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
full, fg = full_icon(), foreground()
for name, k in DENS.items():
    d = os.path.join(OUT, 'mipmap-' + name)
    os.makedirs(d, exist_ok=True)
    legacy, adaptive = int(48 * k), int(108 * k)
    rounded(full, .22).resize((legacy, legacy), Image.LANCZOS).save(os.path.join(d, 'ic_launcher.png'))
    circle(full).resize((legacy, legacy), Image.LANCZOS).save(os.path.join(d, 'ic_launcher_round.png'))
    fg.resize((adaptive, adaptive), Image.LANCZOS).save(os.path.join(d, 'ic_launcher_foreground.png'))
print('ikon dibuat di', os.path.abspath(OUT))
