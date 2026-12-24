# 배경 성운과 성운 조각·왜소은하·혜성 꼬리를 굽는다. 사용: blender -b --factory-startup -P tools/sky/bake_sky.py -- <출력 폴더>
# 성운은 사방이 이어지는 타일이다. 빨강=빛나는 가스, 초록=별빛을 가리는 먼지, 파랑=가는 가닥.
import sys, os
import numpy as np
import bpy

out = sys.argv[sys.argv.index('--') + 1]
os.makedirs(out, exist_ok=True)


def lattice(k, seed):
    a = np.random.default_rng(seed * 7919 + k).random((k, k)) * 2 * np.pi
    return np.stack([np.cos(a), np.sin(a)], -1).astype(np.float32)


def noise(x, y, k, seed):
    # x, y 는 0..1 이 한 바퀴. 격자를 k 로 나눠 양 끝이 이어진다.
    g = lattice(k, seed)
    x, y = x * k, y * k
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = (x - i).astype(np.float32), (y - j).astype(np.float32)
    u, v = fx ** 3 * (fx * (fx * 6 - 15) + 10), fy ** 3 * (fy * (fy * 6 - 15) + 10)

    def corner(a, b):
        w = g[(j + b) % k, (i + a) % k]
        return w[..., 0] * (fx - a) + w[..., 1] * (fy - b)
    return ((corner(0, 0) * (1 - u) + corner(1, 0) * u) * (1 - v) + (corner(0, 1) * (1 - u) + corner(1, 1) * u) * v) * 1.5


def fbm(x, y, k, octaves, gain, seed):
    total, amp = 0, 1
    for n in range(octaves):
        total = total + amp * noise(x, y, k * 2 ** n, seed + n)
        amp *= gain
    return total


def ridged(x, y, k, octaves, gain, seed):
    total, amp, prev = 0, 1, 1
    for n in range(octaves):
        r = (1 - np.abs(noise(x, y, k * 2 ** n, seed + n)) * 1.9).clip(0) ** 2
        total = total + amp * r * prev
        prev, amp = r, amp * gain
    return total


def ease(x, lo, hi):
    t = ((x - lo) / (hi - lo)).clip(0, 1)
    return t * t * (3 - 2 * t)


def level(x, lo=1, hi=99.5):
    a, b = np.percentile(x, (lo, hi))
    return ((x - a) / (b - a)).clip(0, 1)


def save(name, rgb):
    h, w = rgb.shape[:2]
    image = bpy.data.images.new(name, w, h, alpha=False, float_buffer=False)
    image.colorspace_settings.name = 'Non-Color'
    data = np.ones((h, w, 4), np.float32)
    data[..., :3] = rgb.clip(0, 1)
    image.pixels.foreach_set(data[::-1].ravel())
    image.filepath_raw = os.path.join(out, name + '.png')
    image.file_format = 'PNG'
    image.save()
    print('구움', name, flush=True)


def grid(n):
    a = (np.arange(n) + .5) / n
    return np.meshgrid(a, a)


def nebula(n=1024):
    x, y = grid(n)
    ax, ay = fbm(x, y, 3, 5, .5, 1), fbm(x, y, 3, 5, .5, 11)
    bx, by = x + .11 * ax, y + .11 * ay
    cx, cy = fbm(bx, by, 5, 5, .5, 21), fbm(bx, by, 5, 5, .5, 31)
    px, py = bx + .055 * cx, by + .055 * cy
    body = fbm(px, py, 3, 8, .55, 41)
    strand = ridged(px, py, 5, 7, .58, 61)
    fold = ridged(bx + .03 * cy, by - .03 * cx, 3, 7, .55, 81)
    gas = level(body, 28, 99.6) ** 1.35 * (.42 + .75 * level(strand))
    dust = level(ease(level(fold), .42, .96) * (.35 + level(fbm(px, py, 4, 7, .6, 101))), 5, 99.7)
    thread = level(strand, 40, 99.8) ** 1.7 * (.25 + .75 * level(body))
    return np.stack([gas, dust, thread], -1)


def puff(n=512):
    x, y = grid(n)
    u, v = (x - .5) * 2, (y - .5) * 2
    ax, ay = fbm(x, y, 3, 5, .5, 201), fbm(x, y, 3, 5, .5, 211)
    px, py = x + .13 * ax, y + .13 * ay
    r = np.hypot(u + .5 * ax, v + .5 * ay)
    body = level(fbm(px, py, 4, 7, .56, 221), 8, 99.5)
    strand = level(ridged(px, py, 5, 6, .56, 241))
    a = np.exp(-(r / .56) ** 2.6) * (.3 + .9 * body) * (.45 + .8 * strand) * ease(1 - np.hypot(u, v) - .16 * ax, .02, .55)
    return np.repeat(level(a, 0, 99.8)[..., None], 3, -1)


def galaxy(n=512):
    x, y = grid(n)
    u, v = (x - .5) * 2, (y - .5) * 2
    r, a = np.hypot(u, v), np.arctan2(v, u)
    clump = fbm(x, y, 8, 6, .6, 301)
    phase = a * 2 + 5.4 * np.log(r + .06) + 1.1 * fbm(x, y, 4, 5, .55, 311)
    arm = (.5 + .5 * np.cos(phase)) ** 1.7
    lane = np.exp(-((np.mod(phase + 1.05 + np.pi, 2 * np.pi) - np.pi) / .42) ** 2) * ease(r, .1, .26)
    disc = np.exp(-r * 3.1) * (.3 + 1.5 * arm * ease(r, .05, .25)) * (1 + 1.1 * clump) * ease(1 - r, 0, .3)
    bulge = np.exp(-(r / .11) ** 1.25) * 1.5
    knots = ease(clump, .34, .62) * arm * np.exp(-r * 2.1) * ease(r, .15, .35) * ease(1 - r, 0, .3)
    warm, cold = np.array([1, .82, .58]), np.array([.62, .78, 1])
    t = ease(r, .06, .5)[..., None]
    rgb = (disc * (1 - .72 * lane))[..., None] * (warm * (1 - t) + cold * t) * 1.7
    rgb += (bulge * (1 - .35 * lane))[..., None] * np.array([1, .88, .68]) + knots[..., None] * np.array([1, .52, .66]) * .9
    return 1 - np.exp(-rgb * 1.5)


def tail(kind, w=512, h=256):
    x, y = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h)
    side = (y - .5) * 2
    if kind == 'dust':       # 부채처럼 퍼지며 한쪽으로 휘고, 햇빛 압력 차로 생긴 결이 있다
        bend = side - .5 * x ** 1.7
        width = .07 + .62 * x ** .8
        s = bend / width
        streak = .62 + .5 * fbm(s * .11 + .5, x * .06 + .2, 24, 4, .6, 401)
        a = np.exp(-(s.clip(0) / .62) ** 2 - ((-s).clip(0) / 1.05) ** 2) * streak * (1 - x) ** 1.25 * ease(x, 0, .03)
    else:                    # 자기장에 실려 곧게 뻗은 이온 가닥과 매듭
        twist = side + .06 * np.sin(x * 15) * x + .1 * fbm(x * .8, side * .1 + .5, 6, 3, .5, 421) * x
        s = twist / (.12 + .5 * x)
        strand = ridged(s * .16 + .5, x * .1 + .1, 14, 4, .6, 431)
        knot = .72 + .7 * fbm(x * .9, s * .05 + .5, 9, 3, .55, 441)
        a = np.exp(-(s / .55) ** 2) * (.35 + .65 * level(strand)) * knot.clip(.2) * (1 - x) ** 1.5 * ease(x, 0, .03)
    a = a * ease(1 - np.abs(side), 0, .12)
    return np.repeat((a / np.percentile(a, 99.7)).clip(0, 1)[..., None], 3, -1)


save('sky', nebula())
save('puff', puff())
save('galaxy', galaxy())
save('tail-dust', tail('dust'))
save('tail-ion', tail('ion'))
