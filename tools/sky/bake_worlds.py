# 천체 표면을 굽는다. 사용: blender -b --factory-startup -P tools/sky/bake_worlds.py -- <출력 폴더> [이름…]
# 구 위의 3차원 잡음으로 그리므로 경도 이음매와 극의 뭉침이 없다. 색 한 장과, 위 절반이 높이·아래 절반이 구름(용암은 불빛)인 회색 한 장을 낸다.
import sys, os
import numpy as np
import bpy

out = sys.argv[sys.argv.index('--') + 1]
only = sys.argv[sys.argv.index('--') + 2:]
os.makedirs(out, exist_ok=True)
W, H = 1024, 512
lon = (np.arange(W) + .5) / W * 2 * np.pi
lat = (np.arange(H) + .5) / H * np.pi
LON, LAT = np.meshgrid(lon, lat)
P = np.stack([np.cos(LON) * np.sin(LAT), np.cos(LAT), np.sin(LON) * np.sin(LAT)], -1).astype(np.float32)
Y = P[..., 1]


def hashed(i, seed):
    n = (i[..., 0] * 374761393 + i[..., 1] * 668265263 + i[..., 2] * 1274126177 + seed * 974711) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1103515245) & 0xffffffff
    return n ^ (n >> 16)


GRAD = np.array([[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
                 [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]], np.float32)


def noise(p, seed=0):
    base = np.floor(p).astype(np.int64)
    f = (p - base).astype(np.float32)
    s = f * f * f * (f * (f * 6 - 15) + 10)
    total = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                g = GRAD[hashed(base + np.array([dx, dy, dz]), seed) % 12]
                d = f - np.array([dx, dy, dz], np.float32)
                w = (s[..., 0] if dx else 1 - s[..., 0]) * (s[..., 1] if dy else 1 - s[..., 1]) * (s[..., 2] if dz else 1 - s[..., 2])
                total = total + w * np.sum(g * d, -1)
    return total


def fbm(p, octaves=6, gain=.5, seed=0):
    total, amp = 0, 1
    for k in range(octaves):
        total = total + amp * noise(p * 2 ** k + k * 17.3, seed + k)
        amp *= gain
    return total


def ridged(p, octaves=5, gain=.5, seed=0):
    total, amp, prev = 0, 1, 1
    for k in range(octaves):
        r = (1 - np.abs(noise(p * 2 ** k + k * 9.1, seed + k)) * 1.7).clip(0) ** 2
        total = total + amp * r * prev
        prev, amp = r, amp * gain
    return total


def warp(p, scale, amount, seed):
    q = np.stack([fbm(p * scale + 11.7 * k, 4, .5, seed + 31 * k) for k in range(3)], -1)
    return p + q * amount


def cells(p, seed):
    # 가장 가까운 두 핵까지의 거리. 차이가 작은 곳이 판의 경계다.
    base = np.floor(p).astype(np.int64)
    a = np.full(p.shape[:-1], 9., np.float32)
    b = a.copy()
    tag = np.zeros(p.shape[:-1], np.float32)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                c = base + np.array([dx, dy, dz])
                at = c + np.stack([(hashed(c, seed + k) % 1024) / 1024 for k in range(3)], -1)
                d = np.linalg.norm(p - at, axis=-1).astype(np.float32)
                near = d < a
                b = np.where(near, a, np.minimum(b, d))
                tag = np.where(near, (hashed(c, seed + 7) % 1024) / 1024, tag)
                a = np.where(near, d, a)
    return a, b, tag


def ease(x, lo, hi):
    t = ((x - lo) / (hi - lo)).clip(0, 1)
    return t * t * (3 - 2 * t)


def ramp(t, stops):
    t = np.asarray(t)
    at = [s[0] for s in stops]
    return np.stack([np.interp(t, at, [s[1][k] for s in stops]) for k in range(3)], -1)


def mix(a, b, t):
    return a + (np.asarray(b, np.float32) - a) * np.asarray(t)[..., None]


def norm(x):
    lo, hi = np.percentile(x, (1, 99))
    return ((x - lo) / (hi - lo)).clip(0, 1)


def spiral(p, centre, size, turns):
    # 중심 둘레로 좌표를 감아 태풍과 큰 반점의 결을 만든다.
    c = np.array(centre, np.float32); c /= np.linalg.norm(c)
    d = np.linalg.norm(p - c, axis=-1)
    a = turns * np.exp(-(d / size) ** 2)
    k = np.cross(np.broadcast_to(c, p.shape), p)
    along = np.sum(p * c, -1)[..., None]
    return p * np.cos(a)[..., None] + k * np.sin(a)[..., None] + c * along * (1 - np.cos(a))[..., None], d


def shade(height, strength=5):
    # 색에도 아주 옅은 골 그늘을 남겨 작은 화면에서 지형이 읽히게 한다.
    dy, dx = np.gradient(height)
    return (1 - strength * (np.abs(dx) + np.abs(dy))).clip(.55, 1)


def craters(count, seed, small=.022, big=.34):
    rnd = np.random.default_rng(seed)
    height = np.zeros((H, W), np.float32)
    rays = np.zeros((H, W), np.float32)
    for i in range(count):
        c = rnd.normal(size=3); c /= np.linalg.norm(c)
        r = min(big, small * (1 - rnd.random()) ** -.62)
        d = np.arccos((P @ c.astype(np.float32)).clip(-1, 1)) / r
        near = d < 3
        x = d[near]
        bowl = np.where(x < 1, -(1 - x * x) * .8 + .28 * x ** 8, .28 * np.exp(-(x - 1) * 3.4))
        if r > .1:
            bowl += .22 * np.exp(-(x / .16) ** 2)
        height[near] = height[near] * (1 - .7 * (x < 1)) + bowl * r ** .6 * .9
        if r > .05 and rnd.random() < .32:
            a = np.arctan2(np.sum(P[near] * np.cross(c, [0, 1, .1]), -1), np.sum(P[near] * np.cross(c, np.cross(c, [0, 1, .1])), -1))
            streak = (.5 + .5 * np.cos(a * rnd.integers(7, 15) + rnd.random() * 6)) ** 3
            rays[near] += streak * np.exp(-x * .9) * (x > .9) * .7
    return height, rays


def terra(seed, sea, tint):
    p = warp(P * 1.35, 1.2, .62, seed)
    land = fbm(p * 1.3, 8, .53, seed)
    peaks = ridged(warp(P * 3.1, 1.5, .3, seed + 5), 6, .52, seed + 9)
    h = land + .16 * (peaks - .8) * ease(land, -.05, .25)
    level = np.percentile(h, sea)
    e = (h - level) / (np.percentile(h, 99.5) - level)
    damp = fbm(P * 2.2 + 40, 5, .55, seed + 60) + .35 * np.cos(LAT * 6)
    cold = np.abs(Y) + .16 * fbm(P * 5, 5, .5, seed + 77) + .25 * e.clip(0)
    ocean = ramp(e, [(-1.2, tint['deep']), (-.35, tint['sea']), (-.07, tint['shelf']), (0, tint['shoal'])])
    dry = ease(damp, .02, .42)[..., None]
    low = np.array(tint['wood'], np.float32) * (1 - dry) + np.array(tint['sand'], np.float32) * dry
    mid = np.array(tint['grass'], np.float32) * (1 - dry) + np.array(tint['clay'], np.float32) * dry
    ground = mix(low, mid, ease(e + .1 * fbm(P * 9, 5, .6, seed + 3), .08, .3))
    ground = mix(ground, tint['stone'], ease(e, .34, .62))
    ground = mix(ground, (236, 240, 244), ease(e + .5 * ease(cold, .55, .9), .74, .92))
    ground = mix(ground, (232, 238, 243), ease(cold, .86, .95))
    ground *= (.84 + .42 * norm(fbm(P * 24, 4, .6, seed + 8)))[..., None]
    color = mix(ocean, ground, ease(e, -.012, .012))
    ice = ease(np.abs(Y) + .13 * fbm(P * 6, 5, .55, seed + 90), .9, .945)
    color = mix(color, (226, 234, 241), ice)
    relief = np.where(e > 0, e + .5 * (peaks - .8) * ease(e, .1, .5), 0)
    q = warp(P * np.array([1, 1.5, 1], np.float32), 1.6, .5, seed + 100)
    rnd = np.random.default_rng(seed)
    for i in range(6):
        c = rnd.normal(size=3); c[1] = np.sign(c[1]) * (.35 + .4 * rnd.random()) * np.linalg.norm(c[[0, 2]])
        q, _ = spiral(q, c, .26 + .16 * rnd.random(), np.sign(c[1]) * 5)
    cloud = fbm(q * 2.6, 8, .57, seed + 120) + .13 * np.cos(LAT * 9) + .3 * ridged(q * 2.2, 5, .5, seed + 140) - .3
    cloud = ease(cloud, np.percentile(cloud, 48), np.percentile(cloud, 99.4)) ** 1.15
    return color * shade(relief, 3)[..., None], relief, cloud


def sample(field, x, y):
    # 경도는 이어지고 위도는 극에서 멈춘다.
    y = y.clip(0, H - 1.001)
    i, j = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
    u, v = (x - i)[..., None], (y - j)[..., None]
    a, b = i % W, (i + 1) % W
    return (field[j, a] * (1 - u) + field[j, b] * u) * (1 - v) + (field[j + 1, a] * (1 - u) + field[j + 1, b] * u) * v


def giant(seed, stops, storms, churn=1.):
    # 띠무늬를 칠한 뒤 제트기류와 소용돌이로 실제로 흘려보내 띠 경계가 말리게 한다.
    grain = fbm(P * np.array([6, 17, 6], np.float32), 3, .5, seed)
    band = LAT / np.pi + .012 * fbm(P * np.array([3, 5, 3], np.float32), 4, .5, seed + 2)
    color = ramp(band, stops) * (1 + .5 * grain)[..., None]
    X, Yp = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    squeeze = np.sin(LAT).clip(.12)
    jets = 2.6 * np.sin(LAT * 14 + seed) + 1.1 * np.sin(LAT * 27 + seed * 2)
    mapx, mapy = X.copy(), Yp.copy()
    for phase in range(3):
        stream = fbm(P * np.array([3.4, 9, 3.4], np.float32) * (1 + .45 * phase) + phase * 7, 2, .4, seed + 30 + phase) * 34 * churn
        for centre, size, spin, _ in storms:
            c = np.array(centre, np.float32); c /= np.linalg.norm(c)
            d = np.linalg.norm((P - c) * np.array([1, 1.7, 1], np.float32), axis=-1)
            stream = stream * (1 - .85 * np.exp(-(d / size) ** 4)) + spin * 9 * np.exp(-(d / size) ** 2)
        dy, dx = np.gradient(stream)
        vx, vy = (-dy / squeeze + jets * .8) * .62, dx / squeeze * .62
        for _ in range(26):
            back = sample(np.stack([mapx - X, mapy], -1), X - vx, Yp - vy)
            mapx, mapy = back[..., 0] + X - vx, back[..., 1]
    flowed = sample(np.concatenate([color, grain[..., None]], -1), mapx, mapy)
    color, wisp = flowed[..., :3], flowed[..., 3]
    for centre, size, spin, tone in storms:
        c = np.array(centre, np.float32); c /= np.linalg.norm(c)
        d = np.linalg.norm((P - c) * np.array([1, 1.7, 1], np.float32), axis=-1) / size
        core = np.exp(-(d / .8) ** 4)
        color = mix(color, np.array(tone, np.float32) * (1 + .6 * wisp)[..., None], core * .8)
        color = mix(color, (246, 236, 220), np.exp(-((d - 1.02) / .15) ** 2) * .5)
    return color.clip(0, 255), .5 + .6 * wisp, np.zeros((H, W), np.float32)


def frozen(seed, high, low, seam):
    q = warp(P, 2.1, .16, seed)
    field = fbm(q * 2.4, 7, .55, seed)
    color = ramp(norm(field), [(0, low), (.55, tuple((np.array(low) + np.array(high)) / 2)), (1, high)])
    rnd = np.random.default_rng(seed)
    crack = np.zeros((H, W), np.float32)
    ridge = np.zeros((H, W), np.float32)
    wob = fbm(P * 3.3, 2, .4, seed + 9) * .1
    for i in range(44):
        n = rnd.normal(size=3); n /= np.linalg.norm(n)
        m = np.cross(n, rnd.normal(size=3)); m /= np.linalg.norm(m)
        w = .0028 + .012 * rnd.random() ** 3
        d = np.abs(P @ n.astype(np.float32) + wob * (.5 + rnd.random()) - rnd.normal() * .25)
        reach = ease(P @ m.astype(np.float32), rnd.uniform(-.5, .5), rnd.uniform(.55, .95))
        crack = np.maximum(crack, np.exp(-(d / w) ** 2) * reach)
        ridge = np.maximum(ridge, np.exp(-((d - w * 2.1) / w) ** 2) * reach)
    a, b, tag = cells(warp(P * 7, 1, .4, seed + 3), seed)
    plate = ease(b - a, 0, .07)
    chaos = ease(fbm(P * 2.1 + 9, 4, .5, seed + 30), .06, .3)
    color = mix(color, seam, crack * .75 + (1 - plate) * chaos * .55)
    color = mix(color, (248, 252, 255), ridge * .4)
    color = mix(color, (246, 250, 254), ease(np.abs(Y) + .2 * field, .78, .98) * .8)
    pits, rays = craters(110, seed, .008, .07)
    height = .45 + .2 * norm(field) + .28 * ridge - .3 * crack - .16 * (1 - plate) * chaos + pits * .7
    color = color * (1 + .5 * pits)[..., None] + rays[..., None] * 24
    return color * shade(height, 2)[..., None], height, np.zeros((H, W), np.float32)


def molten(seed, crust, warm):
    q = warp(P, 2.6, .24, seed)
    a, b, tag = cells(q * 3.4, seed)
    c, d, _ = cells(q * 9.5, seed + 50)
    rift = np.exp(-((b - a) / .052) ** 2) + .55 * np.exp(-((d - c) / .045) ** 2) * ease(fbm(P * 2.3, 4, .5, seed + 7), -.05, .3)
    lake = ease(fbm(q * 1.9 + 20, 6, .5, seed + 11), .24, .4)
    flow = .5 + .5 * np.sin(18 * fbm(q * 3, 5, .5, seed + 13))
    glow = (rift * (.45 + .55 * norm(fbm(P * 4, 5, .5, seed + 17))) + lake * (.55 + .4 * flow)).clip(0, 1)
    rough = fbm(q * 8, 6, .6, seed + 23)
    color = np.array(crust, np.float32) * (.62 + .5 * tag + .75 * norm(rough))[..., None]
    color = mix(color, warm, ease(glow, .02, .5) * .5)
    pits, _ = craters(60, seed + 2, .01, .1)
    height = .5 + .16 * tag + .16 * rough - .34 * ease(glow, .05, .6) + pits * .6
    return color * shade(height, 2)[..., None], height, glow


def moon(seed, light, dark):
    pits, rays = craters(1100, seed)
    field = fbm(warp(P * 1.3, 1, .5, seed), 7, .55, seed)
    mare = ease(field, .08, .3)
    height = .5 + pits * (1 - .6 * mare) + .08 * field + .03 * fbm(P * 20, 5, .6, seed + 5)
    color = mix(np.broadcast_to(np.array(light, np.float32), (H, W, 3)).copy(), dark, mare * .8)
    color *= (.92 + .16 * norm(fbm(P * 14, 6, .6, seed + 6)) + 1.1 * (pits * (1 - .6 * mare)).clip(-.3, .22))[..., None]
    color = mix(color, (226, 222, 214), rays.clip(0, 1) * .5)
    return color * shade(height, 2.2)[..., None], height, np.zeros((H, W), np.float32)


def photosphere(seed):
    q = warp(P, 5, .07, seed)
    a, b, tag = cells(q * 17, seed)
    grain = ease(b - a, 0, .32) * (.72 + .28 * tag)
    a, b, tag = cells(q * 5, seed + 9)
    broad = ease(b - a, 0, .5)
    active = ridged(warp(P * 1.7, 2, .5, seed + 3), 5, .55, seed + 21)
    vein = ease(active, 1.12, 1.62)
    value = .42 + .2 * grain + .2 * broad + .3 * vein + .16 * fbm(P * 30, 3, .6, seed + 40)
    rnd = np.random.default_rng(seed)
    for i in range(9):
        c = rnd.normal(size=3); c[1] *= .35; c /= np.linalg.norm(c)
        s = .03 + .05 * rnd.random()
        d = np.linalg.norm(P - c, axis=-1) + .012 * fbm(P * 22, 3, .5, seed + i)
        value *= 1 - .82 * np.exp(-(d / s) ** 4) - .28 * np.exp(-(d / (s * 1.9)) ** 4)
    return np.repeat((value.clip(0, 1) * 255)[..., None], 3, -1), value, np.zeros((H, W), np.float32)


BLUE = dict(deep=(5, 20, 52), sea=(9, 44, 92), shelf=(26, 104, 138), shoal=(78, 160, 160), wood=(32, 60, 30), sand=(186, 152, 102),
            grass=(84, 104, 50), clay=(158, 112, 72), stone=(116, 100, 86))
RUST = dict(deep=(8, 34, 46), sea=(14, 66, 78), shelf=(38, 118, 116), shoal=(118, 160, 134), wood=(112, 58, 36), sand=(206, 142, 92),
            grass=(150, 82, 48), clay=(178, 104, 62), stone=(120, 78, 64))
MOSS = dict(deep=(10, 22, 44), sea=(18, 52, 84), shelf=(46, 120, 132), shoal=(122, 176, 150), wood=(38, 70, 44), sand=(150, 148, 96),
            grass=(88, 122, 66), clay=(118, 120, 78), stone=(104, 104, 98))
WORLDS = {
    'terra1': lambda: terra(11, 63, BLUE),
    'terra2': lambda: terra(47, 40, RUST),
    'terra3': lambda: terra(83, 72, MOSS),
    'gas1': lambda: giant(3, [(0, (92, 84, 88)), (.12, (138, 118, 104)), (.2, (208, 186, 156)), (.29, (150, 92, 62)), (.35, (226, 208, 180)),
                              (.44, (238, 226, 204)), (.5, (206, 160, 112)), (.57, (236, 222, 198)), (.63, (158, 88, 56)), (.7, (214, 190, 160)),
                              (.78, (172, 138, 112)), (.88, (120, 106, 104)), (1, (84, 80, 88))],
                          [((.55, -.42, .72), .24, 6.5, (196, 86, 54)), ((-.6, -.6, -.5), .1, 5, (238, 226, 208)), ((-.9, .33, .3), .09, -5, (226, 208, 186))], .8),
    'gas2': lambda: giant(8, [(0, (110, 96, 70)), (.14, (176, 150, 104)), (.27, (222, 198, 146)), (.36, (196, 162, 108)), (.46, (240, 222, 176)),
                              (.55, (226, 196, 140)), (.66, (204, 170, 118)), (.8, (188, 164, 122)), (.92, (134, 124, 100)), (1, (96, 92, 84))],
                          [((-.4, .5, .77), .13, -5, (246, 232, 200))], .4),
    'gas3': lambda: giant(15, [(0, (20, 38, 92)), (.16, (30, 66, 140)), (.3, (52, 110, 184)), (.42, (38, 84, 164)), (.52, (76, 146, 206)),
                               (.62, (40, 90, 172)), (.76, (32, 72, 150)), (.9, (24, 50, 112)), (1, (16, 34, 82))],
                          [((.3, -.36, .88), .2, 6, (18, 34, 92)), ((-.8, .3, -.5), .11, -5, (196, 222, 242))], .55),
    'ice1': lambda: frozen(21, (232, 240, 246), (150, 176, 196), (124, 74, 56)),
    'ice2': lambda: frozen(39, (206, 234, 240), (74, 128, 156), (26, 70, 104)),
    'lava1': lambda: molten(5, (62, 52, 50), (224, 92, 32)),
    'lava2': lambda: molten(29, (52, 48, 60), (238, 150, 60)),
    'moon1': lambda: moon(2, (168, 160, 150), (88, 84, 84)),
    'moon2': lambda: moon(13, (150, 124, 104), (86, 66, 58)),
    'star1': lambda: photosphere(4),
}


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


for name, make in WORLDS.items():
    if only and name not in only:
        continue
    color, height, layer = make()
    save(name, np.asarray(color, np.float32) / 255)
    if name.startswith('star'):
        continue
    lo, hi = np.percentile(height, (.05, 99.95))
    relief = ((height - lo) / max(hi - lo, 1e-6)).clip(0, 1)
    small = np.concatenate([relief, layer.clip(0, 1)])
    small = small.reshape(H, 2, W // 2, 2).mean((1, 3))
    save(name + '-relief', np.repeat(small[..., None], 3, -1))
    print('구움', name, flush=True)
