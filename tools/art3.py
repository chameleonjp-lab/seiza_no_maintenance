"""絵のない3つの星座の絵を、同じ作者の絵から作る（tools/data.py から使う）。
へび座・ほ座・とも座は、Stellarium では独立した絵がなく、へびつかい座の絵の「へび」と、りゅうこつ座の絵（アルゴ船）の「帆」「船尾」として描かれている。
その部分を切り出し、へびは人の体と手で隠れた胴をかき足す。座標は、元の絵の幅と高さを 1000 とした時の位置。"""
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import numpy as np
SRC = {'ser': 'oph', 'vel': 'car', 'pup': 'car'}
Z = 1000

def spline(P, n=40):
    P = np.array(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); o = []
    for i in range(1, len(Q) - 2):
        t = np.linspace(0, 1, n, endpoint=False)[:, None]; a, b, c, d = Q[i - 1:i + 3]
        o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack(o + [P[-1:]])

def body(img, P):
    """胴を、元の絵と同じ明るさで描く。P は [x, y, 太さの半分]。下がわに影の帯、ふちに黒い線"""
    C = spline(P, 60); yy, xx = np.mgrid[0:Z, 0:Z]; a = np.array(img, float); T = np.gradient(C[:, :2], axis=0); T /= np.hypot(*T.T)[:, None]
    for (x, y, r), (tx, ty) in zip(C, T):  # 奥から手前へ、短い輪切りを重ねる
        R = int(r + 10); x0, x1, y0, y1 = max(0, int(x) - R), min(Z, int(x) + R), max(0, int(y) - R), min(Z, int(y) + R)
        X, Y = xx[y0:y1, x0:x1] - x, yy[y0:y1, x0:x1] - y; D = np.abs(X * -ty + Y * tx); m = (D < r + 6) & (np.abs(X * tx + Y * ty) < 2.2)
        k = (X * -ty + Y * tx) / r * (-1 if tx < 0 else 1); e = np.clip((1 - np.abs(k)) / .36, 0, 1) ** .7; band = np.clip((k - .34) / .10, 0, 1) * min(1, abs(tx) * 1.8)
        a[y0:y1, x0:x1][m] = np.where(D > r, 0, (93 - 27 * band) * (.52 + .48 * e))[m]
    return Image.fromarray(a.astype('uint8'))

def mask(poly, blur=1.2):
    m = Image.new('L', (Z, Z)); ImageDraw.Draw(m).polygon([tuple(p) for p in poly], fill=255); return m.filter(ImageFilter.GaussianBlur(blur))

def fade(a, b):
    """a から b へ向かって消えていく濃さ"""
    a, b = np.array(a, float), np.array(b, float); yy, xx = np.mgrid[0:Z, 0:Z]; d = b - a; k = ((xx - a[0]) * d[0] + (yy - a[1]) * d[1]) / (d @ d); return Image.fromarray((255 * (1 - np.clip(k, 0, 1))).astype('uint8'))

def make(k, src):
    """k の絵と、元の絵の中での範囲 (左, 上, 右, 下: 0〜1) を返す"""
    im = Image.open(src).convert('L'); n = im.size[0]; big = im.resize((Z, Z), Image.LANCZOS)
    if k == 'ser':
        o = Image.new('L', (Z, Z))
        o = body(o, [(286, 470, 18), (287, 510, 20), (284, 550, 23), (288, 598, 26), (318, 640, 29), (375, 666, 31), (440, 688, 33), (520, 690, 35), (600, 655, 37), (640, 590, 38), (612, 530, 38), (545, 506, 38), (482, 545, 38), (462, 605, 38), (494, 655, 38), (565, 677, 38), (640, 645, 39), (697, 580, 39), (750, 529, 35), (800, 508, 32), (828, 480, 30)])
        o.paste(big, (0, 0), mask([(0, 330), (120, 330), (230, 345), (330, 400), (325, 480), (298, 508), (262, 524), (215, 538), (150, 520), (150, 445), (60, 470)]))
        o.paste(big, (0, 0), mask([(806, 0), (1000, 0), (1000, 200), (930, 300), (900, 560), (806, 560), (806, 440), (780, 440), (780, 300), (820, 210), (790, 130)], 4))
    elif k == 'vel':
        m = mask([(8, 640), (24, 596), (100, 470), (92, 398), (170, 392), (240, 312), (285, 312), (410, 326), (516, 412), (514, 428), (446, 480), (402, 560), (384, 620), (330, 716), (318, 700), (200, 790), (120, 760)])
        o = ImageChops.multiply(ImageChops.multiply(big, m), fade((150, 640), (190, 770)))
    else:
        m = mask([(530, 0), (720, 0), (740, 180), (800, 260), (1000, 250), (1000, 480), (900, 620), (760, 800), (600, 860), (440, 840), (440, 640), (520, 480), (545, 330), (536, 200)])
        o = ImageChops.multiply(ImageChops.multiply(big, m), fade((690, 640), (560, 800)))
    box = o.point(lambda v: 255 if v > 14 else 0).getbbox(); g = 8; box = [max(0, box[0] - g), max(0, box[1] - g), min(Z, box[2] + g), min(Z, box[3] + g)]
    w, h = box[2] - box[0], box[3] - box[1]; s = min(384 / max(w, h), 1.35 * n / Z)
    return o.crop(box).resize((round(w * s), round(h * s)), Image.LANCZOS), [v / Z for v in box]
