"""GROW DARK 소리를 굽는다: python make.py [--check]

배경 화음 둘(고요, 위협)과 효과음을 sound.mp3 하나로 묶고 index.html 의 위치 표를 쓴다.
삼킬 때의 몸체와 연쇄의 음을 따로 구워 게임에서 겹친다. 파일을 못 받으면 게임의 합성음이 대신한다.
조성은 흡수음과 같은 A 장조 5음(A B C# E F#)이다.
"""
import json, re, subprocess, sys, tempfile
from pathlib import Path
from kit import *

ROOT = Path(__file__).resolve().parents[2]; MP3, HTML = ROOT / 'sound.mp3', ROOT / 'index.html'
RATE = 32000; MARK = .05; GAP = .03; S, LOOP = {}, set()
A1 = 55.0
def hz(semi): return A1 * 2 ** (semi / 12) # A1 에서 반음 거리


def sound(name, count=1, loop=False, gain=1.0):
    def deco(f):
        if loop: LOOP.add(name)
        for i in range(count): S[name + (str(i) if count > 1 else '')] = (f, i, gain)
        return f
    return deco


def ring(x, sec): # 끝을 넘어간 울림을 앞에 되돌려 놓아 이음매가 아예 없다
    k = n(sec); out = np.zeros((k, 2))
    for i in range(0, len(x), k): out[:len(x[i:i + k])] += x[i:i + k]
    return out


def swell(sec, up, hold, down): # 천천히 차오르고 가라앉는다
    t = T(sec); a = np.clip(t / up, 0, 1); d = np.clip((up + hold + down - t) / down, 0, 1); return (np.sin(a * np.pi / 2) * np.sin(d * np.pi / 2)) ** 1.4


def choir(f, sec, top, voices=6):
    """여러 줄이 어긋나 흔들리는 화음 한 음. 필터가 숨 쉬듯 열리고 닫힌다."""
    drift = 1 + .0035 * (wander(sec, .7, .8) - 1).clip(-1, 1); x = saw(f * drift, sec, voices, .0065)
    c = top * wander(sec, .35, .28); return unit(np.stack([svf(x[:, i], c * (1 + .06 * i), .62, 'lp') for i in (0, 1)], 1))


def glass(f, sec, decay): # 멀리서 반짝이는 별. 배음이 살짝 어긋나고 높은 쪽부터 사라진다
    return modal(sec, [(f, 1, decay), (f * 2.003, .34, decay * .55), (f * 3.012, .13, decay * .3), (f * 4.17, .05, decay * .16)], .0012) * np.minimum(1, T(sec) / .05)[:, None]


def vastness(sec=5.5):
    keep = Dice.g; seed('cathedral'); k = n(sec); t = np.arange(k) / SR; out = np.zeros((k, 2))
    for c in (0, 1): w = R.standard_normal(k); out[:, c] = lp(w, 600) * np.exp(-6.9 * t / sec) + .7 * bp(w, 600, 2400) * np.exp(-6.9 * t / (sec * .7)) + .3 * hp(w, 2400) * np.exp(-6.9 * t / (sec * .3))
    out = hp(lp(out, 5200), 150) * np.minimum(1, t / .03)[:, None]; Dice.g = keep; return out / np.sqrt((out ** 2).sum(0).mean())


def warm(x): # 작은 스피커가 못 내는 저음을 덜고 그 배음으로 채운다
    x = unit(x); low = unit(bp(x, 80, 360)); return unit(shelf(x, 300, -9)) + .2 * unit(bp(np.tanh(3 * low + .5), 420, 1500))


def bathe(x, wet): # 아주 큰 공간
    h = vastness(); m = x.mean(1); y = np.stack([fftconvolve(.55 * m + .45 * x[:, c], h[:, c]) for c in (0, 1)], 1); y[:len(x)] += x / max(wet, 1e-6) * 1.0; return y * wet


def whoosh(sec, up, peak, down, q=1.3, at=.5, width=.22, tilt=.5):
    """지나가는 공기. 다가올 때 높고 멀어지며 낮아진다."""
    t = T(sec); f = curve(sec, [(0, up), (at * sec, peak), (sec, down)]); g = np.exp(-((t - at * sec) / (width * sec)) ** 2 / 2)
    return np.stack([svf(noise(sec, tilt), f * (1 + d), q) for d in (-.03, .03)], 1) * (g * wander(sec, 38, .22))[:, None]


BED = 40.0; BEAT = BED / 48 # 배경의 모든 층이 분당 72박을 함께 쓴다. 길이가 서로 달라 같은 조합이 오래 되풀이되지 않는다
@sound('calm', loop=True, gain=.5)
def calm(i): # 열 초마다 바뀌는 네 화음. 근음 A 는 끝까지 남는다
    chords = [[0, 7, 12, 16, 23], [-3, 9, 12, 16, 19], [-7, 5, 12, 16, 21], [-5, 7, 11, 14, 19]] # Aadd9, F#m7, D6/9, E7sus
    L = 18; out = np.zeros((n(BED + L), 2)); step = BED / 4
    for c, notes in enumerate(chords):
        e = swell(L, 6.2, 3.2, 8)[:, None]; x = np.zeros((n(L), 2))
        for j, s in enumerate(notes):
            f = hz(s + 12); p = (-.5, .35, -.25, .55, 0)[j]
            x += choir(f, L, (700, 1300, 1900, 2400, 2800)[j]) * np.array([min(1, 1 - p), min(1, 1 + p)]) * (.42, .5, .72, .8, .62)[j]
        a = n(c * step); out[a:a + n(L)] += x * e
    out = unit(out)
    t = T(BED + L); root = np.sin(phase(np.full(len(t), A1 * 2.0) * (1 + .0012 * np.sin(2 * np.pi * t / 20)))) # 밑바닥. 휴대폰에서도 들리게 배음을 얹는다
    low = np.tanh(1.8 * root * (.7 + .3 * np.sin(2 * np.pi * t / 20 - 1)) + .3); out += .1 * st(low - low.mean()) * np.minimum(1, t / 2)[:, None] * np.clip((BED + 2 - t) / 2, 0, 1)[:, None]
    wind = np.stack([svf(noise(BED + L, .8), 620 * wander(BED + L, .22, .5), 1.1) for _ in (0, 1)], 1); out += .075 * unit(wind) * wander(BED + L, .3, .5)[:, None] * swell(BED + L, 8, BED + L - 26, 10)[:, None] # 은하 사이의 바람
    at = np.sort(R.uniform(0, BED, 15)); pool = [[36, 40, 43, 47], [33, 40, 45, 48], [33, 40, 45, 50], [35, 38, 43, 47]]
    for a in at: # 별빛
        s = pool[int(a / step) % 4]; f = hz(s[R.integers(4)] + 12 * R.integers(0, 2)); g = glass(f, 5, R.uniform(.7, 1.6)); p = R.uniform(-.85, .85); k = n(a); m = min(len(g), len(out) - k)
        out[k:k + m] += .045 * R.uniform(.4, 1) * g[:m] * np.array([min(1, 1 - p), min(1, 1 + p)])
    return ring(warm(bathe(out, .34)), BED)


@sound('peril', loop=True, gain=.5)
def peril(i): # 쫓기거나 무너질 때 위에 얹히는 층. 낮은 맥박과 조여 오는 반음
    d = BEAT * 16; L = d + 6; t = T(L); out = np.zeros((n(L), 2)); gate = (t < d) * 1.0
    k = n(.05); gate = np.convolve(gate, np.hanning(2 * k + 1) / k, 'same').clip(0, 1)
    for f, g, top in ((hz(0), .7, 900), (hz(1), .4, 800), (hz(12), .6, 1700), (hz(18), .5, 2200), (hz(13) * 1.003, .45, 2200)): out += choir(f, L, top, 5) * g * (.75 + .25 * np.sin(2 * np.pi * t * 2 / d * (1 + int(g * 10) % 3)))[:, None] * gate[:, None]
    out = drive(unit(out), 1.7) * .62
    for b in range(16): # 두 번에 한 번은 약하다
        h = thump(.6, 150, 47, .03, .13, 2.8) * (1 if b % 2 == 0 else .55); a = n(b * BEAT); out[a:a + len(h)] += .8 * st(h)
        if b % 2 == 0: h = thump(.4, 120, 50, .03, .09, 2.8) * .5; a = n(b * BEAT + .21); out[a:a + len(h)] += .7 * st(h)
    grind = np.stack([svf(noise(L, .9), 900 * wander(L, .5, .5), 2.2) for _ in (0, 1)], 1); out += .1 * unit(grind) * (wander(L, 1.2, .5) * gate)[:, None]
    return ring(warm(bathe(out, .16)), d)


@sound('drift', loop=True, gain=.5)
def drift(i): # 별이 된 뒤에 얹히는 층. 유리 현이 셋, 셋, 둘로 흩어지며 메아리친다
    d = BEAT * 24; L = d + 8; out = np.zeros((n(L), 2)); line = [12, 19, 23, 28, 24, 19, 21, 23, 16, 19, 28, 31, 24, 23, 19, 33, 12, 24, 19, 28, 23, 21, 19, 16]
    steps = [s for bar in range(6) for s in (bar * 8, bar * 8 + 3, bar * 8 + 6)] + [13, 29, 37, 45]
    for j, s in enumerate(sorted(steps)):
        f = hz(line[j % len(line)] + 12); a = max(0, s * BEAT / 2 + R.normal(0, .006)); g = R.uniform(.5, 1) * (.75 + .25 * np.sin(2 * np.pi * a / d))
        x = mix(2.6, (0, 1, glass(f, 2.6, R.uniform(.5, .9))), (0, .16, unit(hp(noise(.03), 1600)) * np.exp(-T(.03) / .005)), (0, .22, unit(choir(f, 1.6, f * 3, 4)) * env(1.6, .05, .4)[:, None])); p = .62 * np.sin(j * 2.4)
        for e, (gap, k) in enumerate(((0, 1), (BEAT * .75, .42), (BEAT * 1.5, .2), (BEAT * 2.25, .09))):
            q = p * (-1) ** e; m = n(a + gap); y = x[:len(out) - m]; out[m:m + len(y)] += g * k * y * np.array([min(1, 1 - q), min(1, 1 + q)])
    return ring(warm(bathe(unit(out), .3)), d)


@sound('pulse', loop=True, gain=.5)
def pulse(i): # 블랙홀이 된 뒤에 얹히는 층. 원반이 도는 것 같은 낮은 맥
    d = BEAT * 16; L = d + 4; out = np.zeros((n(L), 2)); accent = (1, .34, .5, .92, .3, .55, .8, .42)
    for s in range(32):
        g = accent[s % 8] * (1.12 if s % 16 == 0 else 1); f = hz((0, 0, 0, 0, 0, 0, 7, 0)[s % 8]); w = .5; b = saw(f * 2, w, 4, .008) + .7 * saw(f, w, 3, .005)
        b = np.stack([svf(b[:, c], curve(w, [(0, 260 + 1500 * g), (.09, 300 + 420 * g), (w, 150)]), 1.3, 'lp') for c in (0, 1)], 1) * env(w, .008, .11)[:, None]; a = n(s * BEAT / 2); out[a:a + len(b)] += .75 * g * unit(b)
        dust = plasma(.16, 3800, 11000, 700, .8) * (np.minimum(1, T(.16) / .012) * np.exp(-T(.16) / (.02 + .03 * (s % 4 == 2))))[:, None]; q = .5 * (-1) ** s; out[a:a + len(dust)] += (.045 + .06 * (s % 4 == 2)) * unit(dust) * np.array([min(1, 1 - q), min(1, 1 + q)])
        if s % 8 == 0: h = thump(.9, 120, 42, .05, .2, 2.4); out[a:a + len(h)] += .62 * st(h)
        if s in (14, 30): h = thump(.5, 150, 60, .04, .12, 2.4); out[a:a + len(h)] += .4 * st(h)
    return ring(warm(bathe(drive(unit(out), 1.5), .12)), d)


@sound('reign', loop=True, gain=.5)
def reign(i): # 은하를 다스릴 만큼 커진 뒤의 층. 낮은 관악과 합창이 밀물처럼 차오른다
    d = BEAT * 24; L = d + 9; out = np.zeros((n(L), 2))
    for a, notes in ((0, (0, 12, 19, 24, 28)), (d / 2, (0, 12, 16, 23, 31))):
        e = swell(11.5, 4.6, 1.4, 5.5)[:, None]
        for j, s in enumerate(notes):
            v = choir(hz(s), 11.5, (520, 900, 1700, 2500, 3300)[j], 7) + (.5 * unit(plasma(11.5, 900, 3600, 6, .3)) * .2 if j == 3 else 0); p = (0, -.3, .45, -.6, .6)[j]; m = n(a); y = (v * e)[:len(out) - m]
            out[m:m + len(y)] += (.8, .75, .6, .5, .34)[j] * y * np.array([min(1, 1 - p), min(1, 1 + p)])
        h = thump(2, 95, 34, .09, .5, 2.2); m = n(a); out[m:m + len(h)] += .7 * st(h)
    return ring(warm(bathe(drive(unit(out), 1.3), .3)), d)


# ── 사건 ──
def vast(x, sec, wet=.3): return verb(x, 'vast', wet)[:n(sec)]


@sound('burst', 3)
def burst(i): # 별이 터진다. 짧은 균열 뒤에 불덩이가 밀려온다
    return mix(2.4, (0, 1, boom(2.4, (1.75, 1.55, 1.92)[i], .8, 5, 'vast', .36)), (.03, .5, unit(whoosh(1.6, 1700, 900, 180, .7, .1, .22, 1))), (.02, .3, unit(crackle(1.4, 120, 1200, 6000, .4)))), dict(k=1.8, lo=34, air=.57)
@sound('crash')
def crash(i): # 표면이 부딪혀 부서진다
    return mix(1.3, (0, 1, boom(1.2, 1.05, .85, 14, 'space', .24)), (.01, .55, drive(rec('buckling', .72), 1.6))), dict(k=1.8, lo=48, air=.61)
@sound('graze', 4)
def graze(i): # 거대한 것이 바로 옆을 지나간다. 다가올 때 조여지고 멀어지며 풀린다
    f = (1, 1.12, .9, 1.22)[i]; body = np.stack([svf(saw(np.exp(np.interp(T(.7), [0, .24, .34, .7], np.log([230 * f, 262 * f, 170 * f, 128 * f]))), .7, 5, .012)[:, c], curve(.7, [(0, 420), (.26, 2600), (.7, 380)]), .8, 'lp') for c in (0, 1)], 1)
    return vast(mix(.95, (0, .95, unit(whoosh(.7, 620 * f, 2300 * f, 420, .95, .38, .13, .6))), (0, .5, unit(body) * np.exp(-((T(.7) - .27) / .12) ** 2 / 2)[:, None]), (.2, .55, thump(.35, 170, 52, .05, .1, 2.4)), (.26, .13, unit(glass(hz(36), .6, .16))), (.29, .1, unit(glass(hz(43), .6, .2)))), .95, .24), dict(k=1.4, lo=70, air=.34)
@sound('strain')
def strain(i): # 조석력이 별을 잡아 늘인다. 낮게 앓는 쇳소리
    d = .55; f = curve(d, [(0, 104), (.18, 122), (d, 74)]); x = saw(f, d, 5, .014) + .6 * saw(f * 1.414, d, 3, .01); x = np.stack([svf(x[:, c], curve(d, [(0, 500), (.13, 2100), (d, 420)]), 1.7, 'lp') for c in (0, 1)], 1)
    return vast(mix(.6, (0, .95, drive(unit(x), 2) * env(d, .035, .16)[:, None]), (0, .5, drive(rec('buckling', .85, .02), 1.5)), (0, .5, thump(.3, 140, 55, .04, .1, 2.6))), .6, .16), dict(k=1.7, lo=60, air=.6)
@sound('fling')
def fling(i): # 중력에 튕겨 나간다. 빨려들다 한순간에 풀린다
    return vast(mix(1.5, (0, .7, unit(whoosh(.5, 260, 900, 3300, 1.2, .96, .34, .5))), (.4, .95, unit(whoosh(1, 4200, 2400, 300, .8, .06, .2, .6))), (.4, .8, thump(.7, 210, 44, .07, .17, 2.6)), (.4, .45, drive(rec('ignition', .8), 1.6))), 1.5, .3), dict(k=1.6, lo=46, air=.42)
@sound('fade')
def fade(i): # 호킹 복사. 가장자리부터 입자로 흩어진다
    d = 2.3; a = np.stack([svf(noise(d, .4), curve(d, [(0, 900), (.35, 2600), (d, 5200)]) * wander(d, 9, .2), 1.3) for _ in (0, 1)], 1) * env(d, .12, .6)[:, None]
    x = mix(2.6, (0, .55, unit(a)), (.05, .5, unit(crackle(2, 260, 1400, 7500, .6))), (0, .7, unit(choir(hz(12), d, 900)) * env(d, .04, .5)[:, None]), (0, .55, unit(choir(hz(15), d, 1100)) * env(d, .06, .42)[:, None]), (0, .6, thump(.9, 130, 40, .1, .24, 2.4)))
    return vast(x, 2.6, .4), dict(k=1.4, lo=50, air=.23)
@sound('ascend')
def ascend(i): # 몸집이 한 단계 커진다. 공간이 넓어지는 화음
    d = 3.4; c = sum(choir(hz(s), d, top, 6) * g for s, top, g in ((0, 700, .8), (12, 1300, .8), (19, 1900, .6), (28, 2600, .42), (35, 3200, .28)))
    return vast(mix(d, (0, .55, unit(whoosh(.3, 300, 900, 2300, 1.1, .97, .3, .5))), (.24, .95, thump(1.1, 170, 41, .06, .28, 2.6)), (.24, .45, drive(rec('blast', .7), 1.5)), (.16, .9, unit(c)[:n(d - .16)] * env(d - .16, .13, .85)[:, None]), (.3, .14, unit(glass(hz(40), 2.6, .9)), -.4), (.42, .11, unit(glass(hz(47), 2.6, 1)), .45)), d, .34), dict(k=1.5, lo=36, air=.3)
def bell(notes, sec, air): # 게임이 쓰던 음높이를 그대로 두고 전자음 대신 유리와 숨결로 낸다
    x = mix(sec, *[(at, g, unit(glass(f, sec, d)) + .4 * unit(choir(f, sec, f * 3.2, 5)) * np.exp(-T(sec) / d)[:, None] * np.minimum(1, T(sec) / .025)[:, None], pan) for f, at, g, d, pan in notes])
    return mix(sec, (0, 1, unit(x)), (0, air, unit(whoosh(sec * .8, 900, 2600, 1500, .9, .25, .2, .5))))
@sound('veer')
def veer(i): # 방향을 돌려 스쳐 지나갈 틈이 열렸다
    return vast(bell([(554.4, .02, .8, .3, -.3), (830.6, .1, .8, .34, .1), (1108.7, .18, .5, .4, .4)], 1.1, .34), 1.1, .3), dict(k=1.2, lo=140)
@sound('pierce')
def pierce(i): # 분출이 상대 원반을 꿰뚫었다. 파열이 먼저, 울림이 나중
    return vast(mix(1.1, (0, .9, drive(rec('breakup', 1.05), 1.8)), (0, .6, thump(.4, 220, 62, .04, .1, 2.6)), (.01, .3, unit(crackle(.5, 170, 1500, 7000, .12))), (.05, .5, bell([(587.3, 0, .7, .26, -.35), (880, .07, .6, .3, .35)], 1, .1))), 1.1, .26), dict(k=1.6, lo=70, air=.57)
@sound('wane')
def wane(i): # 몸이 꺼져 간다. 숨이 빠지며 두 음이 내려앉는다
    f = curve(.42, [(0, 784), (.13, 740), (.15, 587), (.42, 494)]); v = np.stack([svf(saw(f, .42, 5, .009)[:, c], curve(.42, [(0, 700), (.05, 2300), (.15, 1300), (.2, 2100), (.42, 600)]), 1, 'lp') for c in (0, 1)], 1)
    e = np.minimum(1, T(.42) / .012) * np.exp(-T(.42) / .17); return vast(mix(.5, (0, .8, unit(v) * e[:, None]), (0, .55, unit(whoosh(.4, 2600, 1500, 500, .9, .1, .3, .5))), (0, .75, thump(.3, 150, 58, .04, .09, 2.4))), .5, .16), dict(k=1.4, lo=80, air=.27)
@sound('bite', 5)
def bite(i): # 작은 것을 삼킨다. 돌가루가 한 점으로 쏠려 으스러지고 원반이 잠깐 타오른다
    d = .5; z = (1, .86, 1.16, .93, 1.08)[i]
    return vast(mix(d, (0, .95, unit(rubble(.34, 34, .045, .03, (1.05 / z, 2.4 / z)))), (0, .42, unit(whoosh(.2, 3600 / z, 1600, 380, 1, .22, .2, .4))), (.028, .78, thump(.28, 175 / z, 50 / z, .035, .065, 2.4)), (.03, .5, unit(plasma(.34, 1700, 9500)) * env(.34, .005, .055)[:, None])), d, .16), dict(k=1.6, lo=50, air=.42)
@sound('gorge', 3)
def gorge(i): # 큰 것을 삼킨다. 겉이 벗겨지고 속이 무너지고 낮게 닫힌다
    d = 1.05; z = (1, .88, 1.14)[i]
    return vast(mix(d, (0, .85, unit(rubble(.7, 70, .1, .08, (.6 / z, 1.7 / z)))), (0, .5, drive(rec('breakup', .82 / z), 1.7)), (0, .5, unit(whoosh(.42, 2600 / z, 1300, 240, .9, .3, .22, .6))), (.07, .95, thump(.7, 150 / z, 38 / z, .06, .16, 2.6)), (.06, .5, unit(plasma(.7, 1100, 8500)) * env(.7, .01, .13)[:, None])), d, .24), dict(k=1.7, lo=38, air=.55)
NOTE = (12, 16, 19, 21, 24, 26, 28, 31, 33, 36) # 배경 화음 어디에 얹어도 어울리는 A 장조 5음
@sound('note', 10, gain=.7)
def note(i): # 연쇄의 음. 두드린 유리에 숨이 섞여 짧게 남는다
    d = .85; f = hz(NOTE[i] + 12); t = T(d); tap = unit(bp(noise(.03), 1800, 7500)) * np.exp(-T(.03) / .0045)
    g = modal(d, [(f, .3, .16), (f * 1.006, .22, .22), (f * 2.004, .62, .13), (f * 2.76, .5, .08), (f * 4.07, .42, .055), (f * 5.43, .34, .04), (f * 8.2, .2, .024)], .0022)
    breath = np.stack([svf(noise(d, .3), np.full(n(d), f * 2), 9) + .6 * svf(noise(d, .3), np.full(n(d), f * 4), 9) for _ in (0, 1)], 1)
    return vast(mix(d, (0, .6, unit(g)), (0, .5, unit(hp(choir(f, d, f * 6, 7), f * 1.4)) * (np.minimum(1, t / .014) * np.exp(-t / .15))[:, None]), (0, .4, unit(breath) * (np.minimum(1, t / .02) * np.exp(-t / .13))[:, None]), (0, .5, tap)), d, .3), dict(k=1.5, lo=170, air=.3)
@sound('draw', 3)
def draw(i): # 물질이 끌려와 원반을 감는다. 돌면서 다가올수록 빨라지고 가루가 된다
    d = .66; z = (1, .9, 1.12)[i]; turn = np.sin(phase(curve(d, [(0, 3.2 * z), (d, 15 * z)])) + i); side = np.stack([1 + .55 * turn, 1 - .55 * turn], 1); rise = (T(d) / d) ** 1.5 * np.clip((d - T(d)) / .07, 0, 1)
    air = np.stack([svf(noise(d, .5) * wander(d, 60, .35), curve(d, [(0, 330 * z), (d, 2900 * z)]), 1.5) for _ in (0, 1)], 1); dust = rubble(d, 60, d * .82, d * .3, (.8 * z, 2.2 * z))
    return vast(mix(d + .1, (0, .85, unit(air) * side * rise[:, None]), (0, .7, unit(dust) * side * rise[:, None]), (0, .3, unit(plasma(d, 2600, 10000)) * (rise ** 2)[:, None])), d + .1, .14), dict(k=1.5, lo=110, tail=.12)
@sound('crack', 6)
def crack(i): # 조석력에 겉이 갈라진다. 얼음과 암석이 하나씩 터지는 소리
    d = .17; return verb(mix(d, (0, .9, fracture(d, (430, 610, 520, 760, 480, 690)[i], 6, .013)), (0, .6, unit(rec(('strike', 'frame', 'breakup')[i % 3], 1.5 + .16 * i, .004, .06))), (.012 + .006 * (i % 3), .5, unit(rubble(.1, 9, .02, .02, (1.4, 2.8)))), (0, .3, thump(.08, 210, 90, .012, .022, 2))), 'space', .16)[:n(d)], dict(k=1.5, lo=120, tail=.3)
@sound('rip')
def rip(i): # 마침내 몸이 두 갈래로 뜯긴다
    d = 1.7; cracks = [(a, g, fracture(.3, b, 9, .03), p) for a, g, b, p in ((0, .9, 260, 0), (.021, .6, 420, -.5), (.052, .55, 350, .5), (.11, .35, 560, -.2))]
    return vast(mix(d, *cracks, (0, .8, drive(rec('breakup', .74), 1.9)), (0, .9, thump(.9, 150, 33, .07, .2, 2.7)), (.02, .75, unit(rubble(1.4, 130, .05, .3, (.6, 2)))), (.03, .45, unit(plasma(1.3, 1300, 9000)) * env(1.3, .02, .24)[:, None]), (.02, .4, unit(whoosh(.9, 3200, 1200, 260, .8, .12, .24, .7)))), d, .26), dict(k=1.8, lo=36, air=.55)
@sound('beam')
def beam(i): # 두 극에서 제트가 뿜어진다. 불이 붙고, 압력이 걸려 울부짖고, 멀어진다
    d = 2.1; t = T(1.7); body = np.minimum(1, t / .02) * np.where(t < .34, 1, np.exp(-(t - .34) / .3)); shake = wander(1.7, 90, .4)
    roar = np.stack([svf(noise(1.7, .9), curve(1.7, [(0, 900), (.05, 7200), (.5, 3000), (1.7, 420)]) * wander(1.7, 26, .16), .8, 'lp') for _ in (0, 1)], 1) * (body * shake)[:, None]
    core = saw(curve(1.7, [(0, 210), (.06, 118), (.5, 104), (1.7, 58)]), 1.7, 7, .02); core = np.stack([svf(core[:, c], curve(1.7, [(0, 1200), (.05, 5200), (.5, 1800), (1.7, 260)]), 1.1, 'lp') for c in (0, 1)], 1) * (body * wander(1.7, 140, .5))[:, None]
    return vast(mix(d, (0, .5, fracture(.12, 900, 6, .008)), (0, .55, drive(rec('ignition', .8), 1.6)), (.012, .9, unit(roar)), (.012, .5, drive(unit(core), 2.2)), (.012, .5, unit(plasma(1.7, 2600, 11500, 800, .9)) * body[:, None]), (0, .9, thump(.8, 230, 40, .05, .18, 2.7))), d, .24), dict(k=1.8, lo=38, air=.42)
@sound('kindle', 4)
def kindle(i): # 연쇄가 한 단계 오른다. 원반에 불이 옮겨붙고 단계마다 더 높고 환하게 열린다
    d = 1.35 + .28 * i; top = 3600 + 1900 * i; fire = np.stack([svf(noise(.9, .8), curve(.9, [(0, 260), (.07, top), (.32, 1100), (.9, 260)]) * wander(.9, 40, .2), .7, 'lp') for _ in (0, 1)], 1) * env(.9, .03, .15 + .04 * i)[:, None]
    notes = ((12, 19), (16, 19, 24), (19, 24, 28), (24, 28, 31, 36))[i]; c = sum(choir(hz(s), d, 1500 + 700 * i + 300 * j, 6) for j, s in enumerate(notes)); g = [(.03 + .045 * j, .16, unit(glass(hz(s + 12), 1.1, .3)), (-.5, .5, -.2, .3)[j]) for j, s in enumerate(notes)]
    return vast(mix(d, (0, .85, unit(fire)), (0, .8, thump(.6, 170, 46, .05, .13 + .02 * i, 2.5)), (.02, .4, unit(plasma(.8, 2200, 10500)) * env(.8, .02, .12 + .05 * i)[:, None]), (.03, .5, unit(c) * env(d, .05, .3 + .06 * i)[:, None]), *g), d, .3), dict(k=1.5, lo=42, air=.4)
@sound('mark')
def mark(i): # 기록 하나를 남겼다. 조용한 두 음
    return vast(bell([(659.3, 0, .8, .26, -.25), (880, .11, .75, .4, .25)], 1.1, .22), 1.1, .34), dict(k=1.2, lo=150)
@sound('glimpse', 2)
def glimpse(i): # 처음 보는 것을 알아보았다. 렌즈에 빛이 스친다
    d = .75; return vast(mix(d, (0, .45, unit(whoosh(.3, 1500, 4600, 2600, 1.2, .4, .24, .4))), (.06, .5, unit(glass(hz((28, 31)[i]), .6, .1))), (.1, .32, unit(glass(hz((40, 43)[i]), .6, .12)), .25), (.05, .4, unit(plasma(.3, 3200, 11000)) * env(.3, .006, .05)[:, None])), d, .28), dict(k=1.2, lo=180)
@sound('buy')
def buy(i): # 별가루를 들여 하나를 얻었다. 가루가 쏟아져 자리를 잡는다
    d = 1.3; dust = [(.01 + .5 * R.random() ** 1.6, .05 * R.uniform(.4, 1), unit(glass(hz(R.choice(NOTE) + 36), .5, .07)), R.uniform(-.8, .8)) for _ in range(26)]
    return vast(mix(d, (0, .5, thump(.35, 150, 64, .03, .09, 2)), (0, .32, unit(rubble(.4, 30, .05, .09, (1.6, 3)))), *dust, (.05, .4, unit(glass(hz(31), 1.1, .26)), -.2), (.14, .42, unit(glass(hz(36), 1.1, .32)), .2), (.05, .34, unit(choir(hz(24), 1.2, 1900, 5)) * env(1.2, .04, .26)[:, None])), d, .3), dict(k=1.2, lo=80)
@sound('loom')
def loom(i): # 가장 큰 포식자가 나를 알아챘다. 아주 먼 데서 뿔나팔 같은 울림이 다가온다
    d = 3.4; f = curve(d, [(0, 52), (.9, 55), (2, 55), (d, 46)]); v = saw(f, d, 6, .012) + .8 * saw(f * 2, d, 6, .009) + .5 * saw(f * 2.12, d, 4, .01) + .4 * saw(f * 3, d, 5, .008); a = np.minimum(1, (T(d) / .8) ** 1.6) * np.clip((d - T(d)) / 1.5, 0, 1) ** 1.4; growl = 1 + .32 * np.sin(phase(curve(d, [(0, 7), (1, 13), (d, 5)])))
    v = np.stack([svf(v[:, c], curve(d, [(0, 220), (.95, 1900), (1.6, 1100), (d, 240)]), 1.1, 'lp') for c in (0, 1)], 1) * (a * growl)[:, None]; low = np.stack([lp(noise(d, 1.6), 190) for _ in (0, 1)], 1) * a[:, None]
    return vast(mix(d, (0, .9, drive(unit(v), 2.2)), (0, .5, unit(low)), (.82, .8, thump(1.3, 110, 32, .1, .36, 2.4)), (.5, .22, unit(plasma(2.2, 900, 5200, 60, .7)) * env(2.2, .4, .7)[:, None])), d, .4), dict(k=1.7, lo=36, air=.4)
@sound('fuse')
def fuse(i): # 이웃 별이 곧 터진다. 두 초 동안 떨림이 빨라지다가 터지기 직전에 숨을 멈춘다
    d = 2.0; g = (T(d) / d) ** 1.7; beat = .5 + .5 * np.sin(phase(curve(d, [(0, 3.5), (1.2, 9), (d, 26)]))); air = np.stack([svf(noise(d, .9), curve(d, [(0, 240), (1.2, 900), (d, 5200)]), .9, 'lp') for _ in (0, 1)], 1)
    v = saw(curve(d, [(0, 55), (d, 233)]), d, 6, .013); v = np.stack([svf(v[:, c], curve(d, [(0, 300), (d, 4200)]), 1.2, 'lp') for c in (0, 1)], 1); stop = np.clip((d - .05 - T(d)) / .02, 0, 1)
    return vast(mix(d, (0, .8, unit(air) * (g * (.45 + .55 * beat) * stop)[:, None]), (0, .55, drive(unit(v), 1.8) * (g * (.6 + .4 * beat) * stop)[:, None]), (0, .5, unit(rubble(d, 90, d * .9, d * .33, (.7, 1.9))) * (g * stop)[:, None])), d, .12), dict(k=1.6, lo=45, tail=.03, air=.45)
@sound('deny')
def deny(i): # 아직 기운이 모자라다. 무언가 눌리다 마는 낮은 두 번
    d = .3; return verb(mix(d, (0, .8, lp(thump(.13, 128, 84, .02, .034, 2), 900)), (.085, .9, lp(thump(.16, 104, 66, .02, .045, 2), 800)), (0, .3, unit(bp(noise(.1), 300, 1500)) * env(.1, .004, .02)), (.085, .3, unit(bp(noise(.1), 260, 1200)) * env(.1, .004, .025))), 'deck', .1)[:n(d)], dict(k=1.4, lo=60)
@sound('ready')
def ready(i): # 기운이 다 찼다. 숨을 들이켜고 한 점이 빛난다
    d = 1.0; return vast(mix(d, (0, .5, unit(whoosh(.36, 500, 2400, 4200, 1.1, .9, .3, .4))), (.27, .55, unit(glass(hz(31), .7, .16))), (.29, .4, unit(glass(hz(38), .7, .2)), .2), (.27, .3, unit(plasma(.3, 3000, 11000)) * env(.3, .004, .05)[:, None])), d, .3), dict(k=1.2, lo=160)
@sound('clasp', 2)
def clasp(i): # 천체를 궤도에 붙든다. 휘감겨 돌다가 낮은 울림으로 자리를 잡는다
    d = 1.0; z = (1, 1.12)[i]; turn = np.sin(phase(curve(.6, [(0, 7), (.6, 2.4)]))); air = unit(whoosh(.6, 700 * z, 2300 * z, 520, 1.2, .3, .24, .5)) * np.stack([1 + .7 * turn, 1 - .7 * turn], 1)
    return vast(mix(d, (0, .7, air), (.03, .5, unit(rubble(.5, 26, .1, .1, (.9, 2)))), (.17, .75, thump(.4, 140 * z, 58 * z, .04, .1, 2.2)), (.17, .4, unit(modal(.8, [(220 * z, 1, .2), (331 * z, .6, .15), (588 * z, .3, .08)], .003)))), d, .26), dict(k=1.4, lo=60, air=.15)
@sound('birth')
def birth(i): # 먼지구름이 제 무게로 무너져 첫 빛을 낸다
    d = 3.6; g = (T(1.3) / 1.3) ** 1.6; dust = np.stack([svf(noise(1.3, .7), curve(1.3, [(0, 260), (1.3, 1900)]) * wander(1.3, 14, .3), 1.1) for _ in (0, 1)], 1) * g[:, None]; c = sum(choir(hz(s), 2.2, top, 6) * k for s, top, k in ((0, 700, .8), (12, 1300, .8), (19, 2100, .6), (28, 2900, .4)))
    return vast(mix(d, (0, .5, unit(dust)), (0, .4, unit(rubble(1.35, 90, 1.25, .5, (.7, 1.8))) * (T(1.35) / 1.35)[:, None]), (1.26, .9, thump(1, 150, 40, .07, .26, 2.5)), (1.26, .5, unit(plasma(1.4, 1500, 9500)) * env(1.4, .03, .3)[:, None]), (1.24, .7, unit(c) * env(2.2, .12, .7)[:, None]), (1.4, .16, unit(glass(hz(36), 1.8, .5)), .3)), d, .36), dict(k=1.5, lo=38, air=.24)
@sound('record')
def record(i): # 이제까지 가장 멀리 왔다. 다섯 별이 차례로 켜지고 화음이 받친다
    d = 3.8; c = sum(choir(hz(s), 3.4, top, 7) * k for s, top, k in ((0, 700, .7), (12, 1500, .8), (19, 2300, .6), (24, 2900, .5), (28, 3500, .4)))
    s = [(.1 + .13 * j, .3, mix(1.8, (0, 1, unit(glass(hz(v), 1.8, .5))), (0, .2, unit(hp(noise(.02), 2500)) * np.exp(-T(.02) / .003))), p) for j, (v, p) in enumerate(((24, -.6), (28, .5), (31, -.3), (36, .4), (40, 0)))]
    return vast(mix(d, (0, .4, unit(whoosh(.7, 300, 1600, 4200, 1, .6, .3, .5))), *s, (.6, .8, unit(c)[:n(3.2)] * env(3.2, .2, .9)[:, None]), (.6, .8, thump(1, 140, 42, .06, .26, 2.4)), (.6, .25, unit(plasma(1.6, 3000, 11000)) * env(1.6, .05, .4)[:, None])), d, .4), dict(k=1.3, lo=42, air=.2)
@sound('prize')
def prize(i): # 쫓던 상대를 붙잡아 삼켰다
    return vast(bell([(880, 0, .8, .4, -.3), (1318.5, .1, .6, .5, .3)], 1.3, .2), 1.3, .34), dict(k=1.2, lo=140)
@sound('sink')
def sink(i): # 큰 천체의 마지막 조각이 지평선을 넘는다
    d = .9; v = saw(curve(d, [(0, 494), (.38, 165), (d, 150)]), d, 5, .009); v = np.stack([svf(v[:, c], curve(d, [(0, 2600), (.3, 900), (d, 300)]), .9, 'lp') for c in (0, 1)], 1) * env(d, .02, .15)[:, None]
    return vast(mix(1.2, (0, .5, unit(v)), (0, .6, unit(whoosh(.5, 1700, 1100, 190, .9, .2, .24, .8))), (.05, .95, thump(.8, 150, 38, .1, .2, 2.6)), (.05, .3, drive(rec('blast', .8), 1.4))), 1.2, .3), dict(k=1.6, lo=36, air=.6)
@sound('climb')
def climb(i): # 작은 성취. 다섯 음이 겹쳐 오른다
    return vast(bell([(f, .02 + .063 * j, .8 - .06 * j, .5, (-.4, .3, -.15, .45, 0)[j]) for j, f in enumerate((329.6, 440, 554.4, 659.3, 880))], 1.7, .16) + .28 * mix(1.7, (0, 1, thump(.6, 150, 55, .05, .14, 2.2))), 1.7, .3), dict(k=1.25, lo=60, air=.14)
@sound('stalk')
def stalk(i): # 물러났던 상대가 다시 쫓기 시작한다
    d = .75; v = np.concatenate([saw(curve(.15, [(0, 294), (.15, 280)]), .15, 6, .012), saw(curve(.6, [(0, 196), (.6, 164)]), .6, 6, .012)])[:n(d)]; v = np.stack([svf(v[:, c], curve(d, [(0, 700), (.12, 2300), (.2, 1700), (d, 380)]), 1.4, 'lp') for c in (0, 1)], 1)
    return vast(mix(.95, (0, .8, drive(unit(v), 2) * env(d, .02, .22)[:, None]), (0, .55, unit(whoosh(.5, 260, 1400, 900, 1, .5, .24, .6))), (.147, .7, thump(.5, 160, 48, .05, .12, 2.6))), .95, .22), dict(k=1.6, lo=60, air=.46)
@sound('hunt', 2)
def hunt(i): # 더 큰 검은 구멍이 너를 향해 온다. 오는 쪽에서만 들리므로 양쪽 파형이 같다
    d = .4; f = curve(d, [(0, 392), (.11, 300), (.12, 294), (.36, 200)]); v = saw(f, d, 6, .012) + .7 * saw(f * .5, d, 4, .01); v = np.stack([svf(v[:, c], curve(d, [(0, 900), (.03, 3400), (.11, 1500), (.14, 2900), (d, 600)]), 1.3, 'lp') for c in (0, 1)], 1)
    x = mix(d, (0, .95, drive(unit(v), 2.4) * (np.minimum(1, T(d) / .006) * np.exp(-T(d) / .2))[:, None]), (0, .55, unit(whoosh(.3, 2900, 1900, 560, .9, .1, .24, .5))), (0, .45, drive(rec('relay', .8), 1.5)), (0, .6, thump(.3, 190, 62, .03, .08, 2.6)))
    return np.repeat(x.mean(1)[:, None], 2, 1), dict(k=1.7, lo=90, air=.27)
@sound('touch')
def touch(i): # 버튼. 유리 위를 짚는 정도
    return verb(mix(.22, (0, .9, lp(rec('desk', .8), 3600)), (0, .4, thump(.09, 260, 120, .01, .02, 1.8)), (.004, .12, unit(glass(hz(36), .2, .035)))), 'deck', .1)[:n(.22)], dict(k=1.2, lo=90)


# ── 가장 큰 순간들 ──
def drop(): # 지평선 안으로 떨어진 뒤의 고요. 낮은 울림만 남는다
    return mix(1.5, (0, 1, thump(1.3, 150, 33, .1, .36, 2.4)), (0, .34, drive(rec('blast', .62), 1.4)), (.02, .3, unit(lp(noise(1.2, 1.4), 320)) * env(1.2, .02, .3)))
@sound('collapse')
def collapse(i): # 별의 심이 무너진다. 모든 것이 안으로 빨려들어 잠깐 숨이 멎고, 별 하나가 통째로 터진다
    d = 3.6; inward = unit(whoosh(.62, 240, 1500, 4200, 1.1, .98, .3, .7)); tone = saw(curve(.6, [(0, 82), (.6, 330)]), .6, 6, .01)
    tone = np.stack([svf(tone[:, c], curve(.6, [(0, 500), (.6, 3600)]), 1, 'lp') for c in (0, 1)], 1) * (T(.6) / .6)[:, None] ** 2.4
    after = sum(choir(hz(s), 2.9, top, 6) * g for s, top, g in ((0, 700, .9), (7, 1100, .6), (12, 1500, .7), (24, 2300, .35)))
    return vast(mix(d, (0, .55, inward), (0, .4, unit(tone)), (.68, 1, boom(2.8, 2.5, .9, 12, 'vast', .4)), (.7, .5, unit(crackle(2, 170, 900, 6500, .5))), (.74, .5, unit(after) * env(2.9, .12, .8)[:, None])), d, .26), dict(k=1.8, lo=32, air=.49)
def chirp(sec, f0, f1, power): # 두 블랙홀이 마지막으로 도는 소리. 회전이 빨라질수록 음이 치솟는다
    t = T(sec); left = np.clip(1 - t / sec, .004, 1); f = np.minimum(f1, f0 * left ** -power); p = phase(f)
    x = np.sin(p) + .45 * np.sin(2 * p + .4) + .2 * np.sin(3 * p); turn = np.sin(p / 8); a = (.22 + .78 * (t / sec) ** 1.6) * np.minimum(1, t / .04)
    return np.stack([x * a * (1 + .5 * turn), x * a * (1 - .5 * turn)], 1)
@sound('merge')
def merge(i): # 블랙홀 둘이 하나가 된다. 중력파의 지저귐 뒤에 새 지평선이 종처럼 한 번 울린다
    d = 2.3; hit = .58; c = chirp(hit, 58, 440, .52); rough = np.stack([svf(noise(hit, .6), curve(hit, [(0, 300), (hit, 2400)]), 1.2)] * 2, 1) * (T(hit) / hit)[:, None] ** 2
    ringing = modal(1.6, [(329.6, 1, .3), (440.4, .55, .24), (164.8, .8, .42), (659, .22, .15)], .002)
    return vast(mix(d, (0, .62, unit(drive(c, 1.7))), (0, .3, unit(rough)), (hit, 1, thump(1, 210, 40, .06, .22, 2.7)), (hit, .55, drive(rec('blast', .8), 1.5)), (hit + .01, .5, unit(ringing) * np.minimum(1, T(1.6) / .006)[:, None])), d, .34), dict(k=1.6, lo=40, air=.46)
@sound('wave')
def wave(i): # 시공간이 고리로 밀려 나간다. 멀어질수록 출렁임이 느려진다
    d = 1.9; t = T(d); beat = phase(curve(d, [(0, 15), (.5, 8), (d, 3)])); swell_ = (.5 + .5 * np.cos(beat)) ** 1.5 * np.exp(-t / .55)
    body = np.stack([svf(noise(d, .8), curve(d, [(0, 3400), (.35, 1100), (d, 240)]) * (1 + .02 * s), 1, 'lp') for s in (-1, 1)], 1) * swell_[:, None]
    low = saw(curve(d, [(0, 220), (.25, 110), (d, 55)]), d, 5, .008); low = np.stack([svf(low[:, c], curve(d, [(0, 2400), (.4, 700), (d, 220)]), .9, 'lp') for c in (0, 1)], 1) * swell_[:, None]
    return vast(mix(d, (0, .9, thump(.9, 230, 42, .05, .2, 2.7)), (.004, .7, unit(body)), (.004, .6, unit(low)), (0, .28, unit(hp(noise(.05), 1500) * np.exp(-T(.05) / .009)))), d, .36), dict(k=1.6, lo=40, air=.6)
@sound('pull')
def pull(i): # 회전하는 시공간이 둘레를 끌어온다. 사방에서 좁혀 들다가 한 점에 닿으며 닫힌다
    d = 1.4; at = .58; g = (T(at) / at)[:, None]; v = saw(curve(at, [(0, 98), (at, 294)]), at, 6, .012)
    v = np.stack([svf(v[:, c], curve(at, [(0, 420), (at, 3000)]), 1.3, 'lp') for c in (0, 1)], 1) * g ** 1.7; spin = np.sin(phase(curve(at, [(0, 3), (at, 15)]))); air = unit(whoosh(at, 280, 1300, 2900, 1.4, .97, .34, .5))
    air = np.stack([air[:, 0] * (1 + .6 * spin), air[:, 1] * (1 - .6 * spin)], 1)
    return vast(mix(d, (0, .62, unit(air)), (0, .6, unit(v)), (at, .95, thump(.6, 190, 48, .05, .14, 2.6)), (at, .3, drive(rec('rush', 1.2, .01, .2), 1.4))), d, .26), dict(k=1.5, lo=45, air=.46)
@sound('devour')
def devour(i): # 더 큰 어둠이 나를 삼킨다. 점점 빠르게 감겨 떨어지고, 지평선을 넘으면 소리도 나오지 못한다
    d = 2.5; at = .8; t = T(at); spin = np.sin(phase(curve(at, [(0, 1.6), (at, 9)]))); v = saw(curve(at, [(0, 294), (.5, 196), (at, 73)]), at, 6, .013)
    v = np.stack([svf(v[:, c], curve(at, [(0, 1100), (.6, 2600), (at, 700)]), 1.2, 'lp') for c in (0, 1)], 1); air = unit(whoosh(at, 900, 2600, 380, 1.1, .8, .34, .6)); side = np.stack([1 + .65 * spin, 1 - .65 * spin], 1)
    return vast(mix(d, (0, .62, unit(v) * side * env(at, .05, .9)[:, None]), (0, .55, air * side), (at - .02, 1, drop())), d, .3), dict(k=1.6, lo=34, air=.42)
@sound('settle')
def settle(i): # 진화를 하나 골랐다. 떠 있던 식이 제자리에 내려앉으며 화음으로 선다
    d = 1.5; hum = sum(choir(hz(s), 1.3, top, 5) * g for s, top, g in ((12, 1000, .6), (19, 1700, .6), (28, 2400, .5)))
    return vast(mix(d, (0, .48, unit(glass(hz(31), 1.2, .3) + .6 * glass(hz(36), 1.2, .26))), (.004, .5, thump(.4, 150, 62, .04, .11, 2)), (.02, .6, unit(hum) * env(1.3, .05, .36)[:, None])), d, .3), dict(k=1.2, lo=70, air=.14)
@sound('star', 3)
def star(i): # 원정의 별을 얻었다. 별이 늘수록 한 층 높은 자리에서 울린다
    d = 2.2; a, b, c = ((12, 19, 24), (16, 24, 28), (19, 28, 31))[i]; air = sum(choir(hz(s), 1.9, top, 7) * g for s, top, g in ((a, 1500, .8), (b, 2300, .8), (c, 3200, .7)))
    return vast(mix(d, (0, .2, unit(glass(hz(a + 12), 1.4, .3)), -.35), (.1, .2, unit(glass(hz(b + 12), 1.4, .3)), .35), (.2, .22, unit(glass(hz(c + 12), 1.5, .36))), (.02, .75, unit(air) * env(1.9, .1, .5)[:, None]), (0, .62, unit(whoosh(.8, 500, 2600, 5200, 1, .5, .34, .5))), (.2, .3, thump(.5, 140, 58, .05, .14, 2))), d, .36), dict(k=1.3, lo=80)
@sound('stream')
def stream(i): # 찢긴 성단이 줄지어 지나간다. 별 하나하나가 다른 자리에서 반짝이며 흘러간다
    d = 3.2; notes = [24, 28, 31, 36, 40, 43, 36, 31, 28, 35, 40, 31, 24]
    lights = [(.12 + .17 * j, .3 * (.45 + .55 * np.sin(np.pi * (j + 1) / 14)), unit(glass(hz(s), 1.1, .3)), -.8 + 1.6 * j / 12) for j, s in enumerate(notes)]
    return vast(mix(d, (0, .5, unit(whoosh(2.7, 300, 1500, 420, 1.1, .5, .4, .8))), *lights), d, .4), dict(k=1.2, lo=90)
@sound('crown')
def crown(i): # 은하의 중심이 바뀐다. 가장 깊은 울림 위로 화음이 하늘 끝까지 열린다
    d = 6.4; c = sum(choir(hz(s), 5.9, top, 7) * g for s, top, g in ((0, 800, .9), (7, 1100, .55), (12, 1600, .8), (16, 2000, .55), (19, 2500, .55), (26, 3000, .4), (31, 3600, .26)))
    stars = [(.7 + .16 * j, .12, unit(glass(hz(s), 2.6, .8)), p) for j, (s, p) in enumerate(((36, -.6), (40, .5), (43, -.3), (47, .65), (48, 0), (55, -.5)))]
    return vast(mix(d, (0, .4, unit(whoosh(.5, 220, 1100, 3000, 1.1, .97, .3, .6))), (.46, 1, boom(2.6, 2.1, .7, 6, 'vast', .4)), (.46, .85, unit(c) * (np.minimum(1, T(5.9) / .5) * np.clip((5.9 - T(5.9)) / 3.4, 0, 1) ** 1.3)[:, None]), *stars), d, .32), dict(k=1.5, lo=32, air=.27)


# ── 풀리지 않은 난제 ──
@sound('node', 5)
def node(i): # 보이지 않는 무게를 하나 찾았다. 찾을수록 한 음씩 올라 마지막에 화음이 된다
    d = 1.5; s = (12, 16, 19, 24, 28)[i]; hum = choir(hz(s), 1.3, 900 + 260 * i, 6)
    return vast(mix(d, (0, .5, unit(hum) * env(1.3, .05, .34)[:, None]), (.01, .34, unit(glass(hz(s + 12), 1.2, .3)), -.3 + .15 * i), (.05, .2, unit(glass(hz(s + 19), 1., .22)), .3), (0, .4, unit(whoosh(.5, 500, 1500, 700, 1, .3, .26, .5)))), d, .42), dict(k=1.2, lo=80)
@sound('gate')
def gate(i): # 문을 지난다. 이쪽 하늘이 접히고 저쪽 하늘이 열린다
    d = 1.9; a = whoosh(.5, 300, 1900, 5200, 1.2, .97, .3, .6); b = whoosh(1.1, 4800, 1700, 420, .9, .05, .2, .6); v = saw(curve(.46, [(0, 110), (.46, 440)]), .46, 6, .012)
    v = np.stack([svf(v[:, c], curve(.46, [(0, 420), (.46, 4200)]), 1.2, 'lp') for c in (0, 1)], 1) * (T(.46) / .46)[:, None] ** 1.8; open_ = sum(choir(hz(s), 1.3, top, 6) * g for s, top, g in ((12, 1300, .7), (19, 2100, .7), (26, 2900, .5)))
    return vast(mix(d, (0, .55, unit(a)), (0, .42, unit(v)), (.46, .8, thump(.7, 190, 46, .05, .16, 2.6)), (.45, .5, unit(b)), (.47, .5, unit(open_) * env(1.3, .04, .32)[:, None])), d, .4), dict(k=1.4, lo=50, air=.3)
@sound('slice')
def slice_(i): # 가는 빛이 천체를 둘로 가른다. 날이 지나간 뒤 두 조각이 벌어진다
    d = 1.0; cut_ = unit(hp(noise(.05), 2400) * np.exp(-T(.05) / .008)); ringing = modal(.8, [(1174.7, .7, .09), (1762, .5, .06), (587.3, .8, .16), (2349, .25, .04)], .004)
    return vast(mix(d, (0, .5, cut_), (0, .55, unit(ringing) * .7), (.004, .6, unit(whoosh(.34, 5200, 2100, 500, 1, .08, .2, .5))), (.05, .7, drive(rec('breakup', 1.2), 1.5)), (.03, .8, thump(.4, 180, 56, .04, .1, 2.6))), d, .24), dict(k=1.4, lo=60, air=.46)
@sound('twang')
def twang(i): # 우주보다 긴 줄을 한 번 튕긴다. 낮은 현이 오래 떨며 두 갈래로 벌어진다
    d = 3.; t = T(d); f = 73.42; x = np.zeros((n(d), 2))
    for k in range(1, 15):
        g = np.sin(np.pi * k * .19) / k ** .85; w = f * k * np.sqrt(1 + .00035 * k * k) * (1 + .004 * np.exp(-t / .12))
        for c in (0, 1): x[:, c] += g * np.sin(phase(w * (1 + (.0011 if c else -.0011))) + k) * np.exp(-t * (.55 + .2 * k))
    return vast(mix(d, (0, .9, drive(unit(x), 1.6)), (0, .3, unit(hp(noise(.03), 900) * np.exp(-T(.03) / .006))), (0, .6, thump(.5, 150, 60, .05, .12, 2.2)), (.02, .22, unit(choir(hz(17), 2.4, 1500)) * env(2.4, .3, .7)[:, None])), d, .34), dict(k=1.5, lo=48)
@sound('mirror')
def mirror(i): # 하늘이 접혀 맞은편이 생긴다. 같은 가락이 오른쪽에서 거꾸로 돌아온다
    d = 2.2; notes = (24, 28, 31, 36); x = [(.05 + .1 * j, .42, unit(glass(hz(s), 1.3, .3)), -.75) for j, s in enumerate(notes)] + [(.16 + .1 * j, .3, unit(glass(hz(s), 1.3, .3)[:n(.5)][::-1]), .75) for j, s in enumerate(notes[::-1])]
    return vast(mix(d, *x, (0, .4, unit(whoosh(.8, 700, 2200, 900, 1, .5, .3, .6))), (.1, .45, unit(choir(hz(12), 1.9, 1300) + .7 * choir(hz(19), 1.9, 1700)) * env(1.9, .2, .5)[:, None])), d, .42), dict(k=1.2, lo=80)
@sound('join')
def join(i): # 갈라졌던 것이 하나로 돌아온다. 양쪽에서 다가와 가운데서 겹친다
    d = 2.2; at = .4; g = (T(at) / at)[:, None]; sides = np.stack([unit(saw(curve(at, [(0, 220), (at, 440)]), at, 5, .01))[:, 0], unit(saw(curve(at, [(0, 880), (at, 440)]), at, 5, .01))[:, 1]], 1)
    sides = np.stack([svf(sides[:, c], curve(at, [(0, 700), (at, 3600)]), 1, 'lp') for c in (0, 1)], 1) * g ** 1.6; chord = sum(choir(hz(s), 1.7, top, 7) * k for s, top, k in ((12, 1300, .8), (16, 1700, .55), (19, 2300, .7), (24, 3000, .6), (31, 3600, .3)))
    return vast(mix(d, (0, .5, unit(sides)), (at, .9, thump(.8, 180, 44, .06, .2, 2.6)), (at - .01, .7, unit(chord) * env(1.7, .025, .5)[:, None]), (at, .26, unit(glass(hz(36), 1.4, .36)))), d, .38), dict(k=1.4, lo=48, air=.23)
@sound('white')
def white(i): # 안에서 밖으로만 쏟아진다. 닫히지 않고 열리기만 하는 소리
    d = 2.8; air = np.stack([svf(noise(d, .4), curve(d, [(0, 500), (.5, 2600), (d, 1100)]) * wander(d, 5, .22), 1.1) for _ in (0, 1)], 1) * env(d, .35, .8)[:, None]
    light = sum(choir(hz(s), 2.5, top, 7) * g for s, top, g in ((12, 1400, .6), (24, 2700, .6), (28, 3300, .45), (31, 3900, .35)))
    return vast(mix(d, (0, .5, unit(air)), (.05, .6, unit(light) * env(2.5, .5, .6)[:, None]), (.05, .4, unit(crackle(2, 150, 1800, 8000, .7))), (0, .6, thump(.9, 90, 42, .1, .3, 2.2))), d, .42), dict(k=1.3, lo=48, air=.3)


def render(name):
    f, i, _ = S[name]; seed(name); got = f(i)
    if name in LOOP: x = hp(np.concatenate([got, got, got]), 48)[len(got):2 * len(got)]; return drive(unit(x), 1.15) / np.tanh(1.15) * np.tanh(1.15)
    x, o = got; return glue(x, **o)


def trim(x): e = np.abs(x).max(1); last = np.nonzero(e > e.max() * 10 ** (-54 / 20))[0][-1] + 1; y = x[:last].copy(); f = min(len(y) // 5, 900); y[-f:] *= np.cos(np.linspace(0, np.pi / 2, f))[:, None] ** 2; return y
def marked(p): x, sr = sf.read(p); return x, int(np.argmax(np.abs(x[:round(.11 * sr)]).max(1)))


def main():
    from multiprocessing import Pool
    names = list(S)
    with Pool(9) as p: got = dict(zip(names, p.map(render, names, 1)))
    for base in {re.sub(r'\d+$', '', k) for k in got if k[-1].isdigit()}: # 변주끼리는 귀에 같은 크기로 맞춘다
        kin = [k for k in got if re.fullmatch(base + r'\d+', k)]; now = {k: loud(hp(got[k].mean(1), 250)) for k in kin}; want = float(np.median(list(now.values())))
        for k in kin: got[k] = np.tanh(got[k] / np.abs(got[k]).max() * db(want - now[k])) if now[k] < want else got[k] / np.abs(got[k]).max() * db(want - now[k])
    peak = {k: np.abs(got[k]).max() if k[-1].isdigit() else 1 for k in got}; top = {}
    for k in got: b_ = re.sub(r'\d+$', '', k); top[b_] = max(top.get(b_, 0), peak[k])
    buf = [np.zeros((round(.12 * RATE), 2))]; buf[0][round(MARK * RATE)] = .9; at = len(buf[0]); table = {}
    for k, x in got.items():
        y = resample_poly(x if k in LOOP else trim(x), 320, 441, axis=0); y = y / np.abs(y).max() * .89 * S[k][2] * peak[k] / top[re.sub(r'\d+$', '', k)]; m = len(y); lead = 0
        if k in LOOP: lead = round(.05 * RATE); y = np.concatenate([y[-lead:], y, y[:lead]]) # 압축 이음매를 피한다
        table[k] = [round((at + lead) / RATE - MARK, 5), round(m / RATE, 5)]; buf += [y, np.zeros((round(GAP * RATE), 2))]; at += len(y) + round(GAP * RATE)
    x = np.concatenate(buf); row = ' SOUND:' + json.dumps(table, separators=(',', ':')) + ','; t = HTML.read_text()
    if '--check' in sys.argv:
        y, mark = marked(MP3); bad = []
        for k, (a, d) in table.items():
            s = round((a + MARK) * RATE); u = x[s:s + round(d * RATE)].ravel(); v = y[s - round(MARK * RATE) + mark:][:round(d * RATE)].ravel(); c = float(np.corrcoef(u[:len(v)], v)[0, 1])
            if c < .95: bad.append((k, round(c, 3)))
        print(len(table), '개 대조', '위치 표 일치' if row in t else '위치 표 다름', bad or '소리 일치'); sys.exit(bool(bad) or row not in t)
    with tempfile.TemporaryDirectory() as d:
        w = Path(d) / 'a.wav'; sf.write(w, x, RATE, subtype='PCM_16')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-c:a', 'libmp3lame', '-b:a', '128k', '-ar', str(RATE), '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', MP3], check=True)
    if ' SOUND:' in t: HTML.write_text(re.sub(r'^ SOUND:\{.*\},$', row, t, count=1, flags=re.M))
    print('묶음', round(len(x) / RATE, 1), '초', MP3.stat().st_size // 1024, 'KB'); print(row)
    if '--wav' in sys.argv:
        o = Path(sys.argv[sys.argv.index('--wav') + 1]); o.mkdir(parents=True, exist_ok=True)
        for k, v in got.items(): sf.write(o / f'{k}.wav', v * .89 / np.abs(v).max() * peak[k] / top[re.sub(r'\d+$', '', k)], SR)


if __name__ == '__main__': main()
