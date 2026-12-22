# 단추, 게이지, 카드에 쓰는 강착 원반 고리를 그린다. ring 은 뜨거운 흐름, ringice 는 차가운 흐름.
# 게임 속 블랙홀과 같은 규칙이다: 오른쪽은 다가와 밝고 왼쪽은 멀어져 붉다. 안쪽에 얇은 광자 고리가 있다.
# 사용: blender -b --factory-startup -P tools/ui/rings.py -- tools/ui/plates  → 이어서 python3 -I tools/ui/embed.py
import sys
import bpy
import numpy as np

rng = np.random.default_rng(11)
FIRE = [(0, (.32, .06, .02)), (.18, (.62, .16, .05)), (.42, (1, .44, .14)), (.75, (1, .78, .48)), (1.05, (1, .96, .88)), (2, (1, 1, 1))]
ICE = [(0, (.03, .09, .28)), (.18, (.08, .24, .62)), (.42, (.25, .58, 1)), (.75, (.66, .86, 1)), (1.05, (.94, .98, 1)), (2, (1, 1, 1))]


def save(name, a):
    h, w = a.shape[:2]
    im = bpy.data.images.new(name, w, h, alpha=True)
    im.pixels.foreach_set(np.flipud(a).astype(np.float32).ravel())
    im.filepath_raw = f'{sys.argv[-1]}/{name}.png'
    im.file_format = 'PNG'
    im.save()


def ring(name, stops, size=420, toward=-.35, inner=.60, outer=.985):
    y, x = np.mgrid[0:size, 0:size]
    u, v = (x + .5) / size * 2 - 1, 1 - (y + .5) / size * 2
    r, t, axis = np.hypot(u, v), np.arctan2(v, u), np.linspace(0, 1, 400)
    streak = np.zeros_like(r)
    for amp, bands, turns in ((.5, 60, 1), (.34, 130, 2), (.26, 240, 3), (.16, 380, 5)): # 굵은 띠부터 가는 결까지
        line = np.interp(axis * bands, np.arange(bands + 2), rng.normal(size=bands + 2))
        phase = np.interp(axis * 9, np.arange(12), rng.uniform(0, 6.28, 12))
        wobble = r + .004 * np.sin(3 * t + 5) + .003 * np.sin(5 * t)
        streak += amp * np.interp(wobble, axis, line) * (.72 + .28 * np.cos(turns * t + np.interp(r, axis, phase) + r * 9))
    streak = np.clip(.5 + streak * .55, 0, 1.6)
    k = np.clip((r - inner) / (outer - inner), 0, 1)
    body = np.where((r > inner) & (r < outer), (1 - k) ** 1.25 * np.clip((r - inner) / .02, 0, 1), 0)
    beam = np.clip(.52 + .48 * np.cos(t - toward), .05, 1) ** 1.25 * 1.5 + .16
    edge = (r - inner + .022)
    photon = np.exp(-(edge / .0085) ** 2) * (.55 + .47 * beam) + np.exp(-(edge / .03) ** 2) * .22 * beam
    light = body * (.25 + 1.15 * streak) * beam + photon
    at = [s[0] for s in stops]
    rgb = np.stack([np.interp(light, at, [s[1][c] for s in stops]) for c in range(3)], -1)
    save(name, np.dstack([rgb, np.clip(light * 1.35, 0, 1)]))


ring('ring', FIRE)
ring('ringice', ICE)
