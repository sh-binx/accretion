"""ACCRETION 소리를 굽는다: python make.py [--check]

배경 화음 둘(고요, 위협)과 효과음을 sound.mp3 하나로 묶고 index.html 의 위치 표를 쓴다.
먹기, 성장, 추격 경보는 음높이가 뜻이므로 단계별로 따로 굽는다. 파일을 못 받으면 게임의 합성음이 대신한다.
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


BED = 40.0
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
    d = 16.0; L = 22.0; t = T(L); out = np.zeros((n(L), 2)); gate = (t < d) * 1.0
    k = n(.05); gate = np.convolve(gate, np.hanning(2 * k + 1) / k, 'same').clip(0, 1)
    for f, g, top in ((hz(0), .7, 900), (hz(1), .4, 800), (hz(12), .6, 1700), (hz(18), .5, 2200), (hz(13) * 1.003, .45, 2200)): out += choir(f, L, top, 5) * g * (.75 + .25 * np.sin(2 * np.pi * t * 2 / d * (1 + int(g * 10) % 3)))[:, None] * gate[:, None]
    out = drive(unit(out), 1.7) * .62
    for b in range(20): # 분당 75번. 두 번에 한 번은 약하다
        h = thump(.6, 150, 47, .03, .13, 2.8) * (1 if b % 2 == 0 else .55); a = n(b * d / 20); out[a:a + len(h)] += .8 * st(h)
        if b % 2 == 0: h = thump(.4, 120, 50, .03, .09, 2.8) * .5; a = n(b * d / 20 + .21); out[a:a + len(h)] += .7 * st(h)
    grind = np.stack([svf(noise(L, .9), 900 * wander(L, .5, .5), 2.2) for _ in (0, 1)], 1); out += .1 * unit(grind) * (wander(L, 1.2, .5) * gate)[:, None]
    return ring(warm(bathe(out, .16)), d)


# ── 사건 ──
def vast(x, sec, wet=.3): return verb(x, 'vast', wet)[:n(sec)]


@sound('burst', 2)
def burst(i): # 별이 터진다. 짧은 균열 뒤에 불덩이가 밀려온다
    return mix(2.4, (0, 1, boom(2.4, (1.75, 1.55)[i], .8, 5, 'vast', .36)), (.03, .5, unit(whoosh(1.6, 1700, 900, 180, .7, .1, .22, 1))), (.02, .3, unit(crackle(1.4, 120, 1200, 6000, .4)))), dict(k=1.8, lo=34)
@sound('crash')
def crash(i): # 표면이 부딪혀 부서진다
    return mix(1.3, (0, 1, boom(1.2, 1.05, .85, 14, 'space', .24)), (.01, .55, drive(rec('buckling', .72), 1.6))), dict(k=1.8, lo=48)
@sound('graze', 2)
def graze(i): # 거대한 것이 바로 옆을 지나간다. 다가올 때 조여지고 멀어지며 풀린다
    f = (1, 1.12)[i]; body = np.stack([svf(saw(np.exp(np.interp(T(.7), [0, .24, .34, .7], np.log([230 * f, 262 * f, 170 * f, 128 * f]))), .7, 5, .012)[:, c], curve(.7, [(0, 420), (.26, 2600), (.7, 380)]), .8, 'lp') for c in (0, 1)], 1)
    return vast(mix(.95, (0, .95, unit(whoosh(.7, 620 * f, 2300 * f, 420, .95, .38, .13, .6))), (0, .5, unit(body) * np.exp(-((T(.7) - .27) / .12) ** 2 / 2)[:, None]), (.2, .55, thump(.35, 170, 52, .05, .1, 2.4)), (.26, .13, unit(glass(hz(36), .6, .16))), (.29, .1, unit(glass(hz(43), .6, .2)))), .95, .24), dict(k=1.4, lo=70)
@sound('strain')
def strain(i): # 조석력이 별을 잡아 늘인다. 낮게 앓는 쇳소리
    d = .55; f = curve(d, [(0, 104), (.18, 122), (d, 74)]); x = saw(f, d, 5, .014) + .6 * saw(f * 1.414, d, 3, .01); x = np.stack([svf(x[:, c], curve(d, [(0, 500), (.13, 2100), (d, 420)]), 1.7, 'lp') for c in (0, 1)], 1)
    return vast(mix(.6, (0, .95, drive(unit(x), 2) * env(d, .035, .16)[:, None]), (0, .5, drive(rec('buckling', .85, .02), 1.5)), (0, .5, thump(.3, 140, 55, .04, .1, 2.6))), .6, .16), dict(k=1.7, lo=60)
@sound('fling')
def fling(i): # 중력에 튕겨 나간다. 빨려들다 한순간에 풀린다
    return vast(mix(1.5, (0, .7, unit(whoosh(.5, 260, 900, 3300, 1.2, .96, .34, .5))), (.4, .95, unit(whoosh(1, 4200, 2400, 300, .8, .06, .2, .6))), (.4, .8, thump(.7, 210, 44, .07, .17, 2.6)), (.4, .45, drive(rec('ignition', .8), 1.6))), 1.5, .3), dict(k=1.6, lo=46)
@sound('fade')
def fade(i): # 호킹 복사. 가장자리부터 입자로 흩어진다
    d = 2.3; a = np.stack([svf(noise(d, .4), curve(d, [(0, 900), (.35, 2600), (d, 5200)]) * wander(d, 9, .2), 1.3) for _ in (0, 1)], 1) * env(d, .12, .6)[:, None]
    x = mix(2.6, (0, .55, unit(a)), (.05, .5, unit(crackle(2, 260, 1400, 7500, .6))), (0, .7, unit(choir(hz(12), d, 900)) * env(d, .04, .5)[:, None]), (0, .55, unit(choir(hz(15), d, 1100)) * env(d, .06, .42)[:, None]), (0, .6, thump(.9, 130, 40, .1, .24, 2.4)))
    return vast(x, 2.6, .4), dict(k=1.4, lo=50)
@sound('ascend')
def ascend(i): # 몸집이 한 단계 커진다. 공간이 넓어지는 화음
    d = 3.4; c = sum(choir(hz(s), d, top, 6) * g for s, top, g in ((0, 700, .8), (12, 1300, .8), (19, 1900, .6), (28, 2600, .42), (35, 3200, .28)))
    return vast(mix(d, (0, .55, unit(whoosh(.3, 300, 900, 2300, 1.1, .97, .3, .5))), (.24, .95, thump(1.1, 170, 41, .06, .28, 2.6)), (.24, .45, drive(rec('blast', .7), 1.5)), (.16, .9, unit(c)[:n(d - .16)] * env(d - .16, .13, .85)[:, None]), (.3, .14, unit(glass(hz(40), 2.6, .9)), -.4), (.42, .11, unit(glass(hz(47), 2.6, 1)), .45)), d, .34), dict(k=1.5, lo=36)
def bell(notes, sec, air): # 게임이 쓰던 음높이를 그대로 두고 전자음 대신 유리와 숨결로 낸다
    x = mix(sec, *[(at, g, unit(glass(f, sec, d)) + .4 * unit(choir(f, sec, f * 3.2, 5)) * np.exp(-T(sec) / d)[:, None] * np.minimum(1, T(sec) / .025)[:, None], pan) for f, at, g, d, pan in notes])
    return mix(sec, (0, 1, unit(x)), (0, air, unit(whoosh(sec * .8, 900, 2600, 1500, .9, .25, .2, .5))))
@sound('veer')
def veer(i): # 방향을 돌려 스쳐 지나갈 틈이 열렸다
    return vast(bell([(554.4, .02, .8, .3, -.3), (830.6, .1, .8, .34, .1), (1108.7, .18, .5, .4, .4)], 1.1, .34), 1.1, .3), dict(k=1.2, lo=140)
@sound('pierce')
def pierce(i): # 분출이 상대 원반을 꿰뚫었다. 파열이 먼저, 울림이 나중
    return vast(mix(1.1, (0, .9, drive(rec('breakup', 1.05), 1.8)), (0, .6, thump(.4, 220, 62, .04, .1, 2.6)), (.01, .3, unit(crackle(.5, 170, 1500, 7000, .12))), (.05, .5, bell([(587.3, 0, .7, .26, -.35), (880, .07, .6, .3, .35)], 1, .1))), 1.1, .26), dict(k=1.6, lo=70)
@sound('wane')
def wane(i): # 몸이 꺼져 간다. 숨이 빠지며 두 음이 내려앉는다
    f = curve(.42, [(0, 784), (.13, 740), (.15, 587), (.42, 494)]); v = np.stack([svf(saw(f, .42, 5, .009)[:, c], curve(.42, [(0, 700), (.05, 2300), (.15, 1300), (.2, 2100), (.42, 600)]), 1, 'lp') for c in (0, 1)], 1)
    e = np.minimum(1, T(.42) / .012) * np.exp(-T(.42) / .17); return vast(mix(.5, (0, .8, unit(v) * e[:, None]), (0, .55, unit(whoosh(.4, 2600, 1500, 500, .9, .1, .3, .5))), (0, .75, thump(.3, 150, 58, .04, .09, 2.4))), .5, .16), dict(k=1.4, lo=80)
EAT = (220, 277.18, 329.63, 440, 493.88, 659.26)
@sound('eat', 6)
def eat(i): # 원반이 물질을 삼킨다. 중심으로 떨어지는 무게 위에 연쇄 단계의 음이 짧게 남는다
    d = .62; f = EAT[i]; t = T(d); g = f * curve(d, [(0, .965), (.09, 1.004), (d, 1.012)])
    v = np.stack([svf(saw(g, d, 5, .007)[:, c] + .5 * saw(g * 2, d, 3, .006)[:, c], curve(d, [(0, f * 6), (.05, f * 4.2), (d, f * 1.5)]), .9, 'lp') for c in (0, 1)], 1) * (np.minimum(1, t / .012) * np.exp(-t / .13))[:, None]
    return vast(mix(.72, (0, .85, thump(.3, 190, 52, .05, .085, 2.6)), (0, .62, unit(whoosh(.26, 2900, 1500, 420, .95, .12, .2, .5))), (.008, .34, drive(rec('rush', 1.1 + .05 * i, .01, .2), 1.5)), (.014, .52, unit(v)), (.03, .16, unit(glass(f * 2, .5, .17)))), .72, .22), dict(k=1.5, lo=60)
@sound('prize')
def prize(i): # 쫓던 상대를 붙잡아 삼켰다
    return vast(bell([(880, 0, .8, .4, -.3), (1318.5, .1, .6, .5, .3)], 1.3, .2), 1.3, .34), dict(k=1.2, lo=140)
@sound('sink')
def sink(i): # 큰 천체의 마지막 조각이 지평선을 넘는다
    d = .9; v = saw(curve(d, [(0, 494), (.38, 165), (d, 150)]), d, 5, .009); v = np.stack([svf(v[:, c], curve(d, [(0, 2600), (.3, 900), (d, 300)]), .9, 'lp') for c in (0, 1)], 1) * env(d, .02, .15)[:, None]
    return vast(mix(1.2, (0, .5, unit(v)), (0, .6, unit(whoosh(.5, 1700, 1100, 190, .9, .2, .24, .8))), (.05, .95, thump(.8, 150, 38, .1, .2, 2.6)), (.05, .3, drive(rec('blast', .8), 1.4))), 1.2, .3), dict(k=1.6, lo=36)
@sound('climb')
def climb(i): # 작은 성취. 다섯 음이 겹쳐 오른다
    return vast(bell([(f, .02 + .063 * j, .8 - .06 * j, .5, (-.4, .3, -.15, .45, 0)[j]) for j, f in enumerate((329.6, 440, 554.4, 659.3, 880))], 1.7, .16) + .28 * mix(1.7, (0, 1, thump(.6, 150, 55, .05, .14, 2.2))), 1.7, .3), dict(k=1.25, lo=60)
@sound('stalk')
def stalk(i): # 물러났던 상대가 다시 쫓기 시작한다
    d = .75; v = np.concatenate([saw(curve(.15, [(0, 294), (.15, 280)]), .15, 6, .012), saw(curve(.6, [(0, 196), (.6, 164)]), .6, 6, .012)])[:n(d)]; v = np.stack([svf(v[:, c], curve(d, [(0, 700), (.12, 2300), (.2, 1700), (d, 380)]), 1.4, 'lp') for c in (0, 1)], 1)
    return vast(mix(.95, (0, .8, drive(unit(v), 2) * env(d, .02, .22)[:, None]), (0, .55, unit(whoosh(.5, 260, 1400, 900, 1, .5, .24, .6))), (.147, .7, thump(.5, 160, 48, .05, .12, 2.6))), .95, .22), dict(k=1.6, lo=60)
@sound('hunt')
def hunt(i): # 더 큰 검은 구멍이 너를 향해 온다. 오는 쪽에서만 들리므로 양쪽 파형이 같다
    d = .4; f = curve(d, [(0, 392), (.11, 300), (.12, 294), (.36, 200)]); v = saw(f, d, 6, .012) + .7 * saw(f * .5, d, 4, .01); v = np.stack([svf(v[:, c], curve(d, [(0, 900), (.03, 3400), (.11, 1500), (.14, 2900), (d, 600)]), 1.3, 'lp') for c in (0, 1)], 1)
    x = mix(d, (0, .95, drive(unit(v), 2.4) * (np.minimum(1, T(d) / .006) * np.exp(-T(d) / .2))[:, None]), (0, .55, unit(whoosh(.3, 2900, 1900, 560, .9, .1, .24, .5))), (0, .45, drive(rec('relay', .8), 1.5)), (0, .6, thump(.3, 190, 62, .03, .08, 2.6)))
    return np.repeat(x.mean(1)[:, None], 2, 1), dict(k=1.7, lo=90)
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
    return vast(mix(d, (0, .55, inward), (0, .4, unit(tone)), (.68, 1, boom(2.8, 2.5, .9, 12, 'vast', .4)), (.7, .5, unit(crackle(2, 170, 900, 6500, .5))), (.74, .5, unit(after) * env(2.9, .12, .8)[:, None])), d, .26), dict(k=1.8, lo=32)
def chirp(sec, f0, f1, power): # 두 블랙홀이 마지막으로 도는 소리. 회전이 빨라질수록 음이 치솟는다
    t = T(sec); left = np.clip(1 - t / sec, .004, 1); f = np.minimum(f1, f0 * left ** -power); p = phase(f)
    x = np.sin(p) + .45 * np.sin(2 * p + .4) + .2 * np.sin(3 * p); turn = np.sin(p / 8); a = (.22 + .78 * (t / sec) ** 1.6) * np.minimum(1, t / .04)
    return np.stack([x * a * (1 + .5 * turn), x * a * (1 - .5 * turn)], 1)
@sound('merge')
def merge(i): # 블랙홀 둘이 하나가 된다. 중력파의 지저귐 뒤에 새 지평선이 종처럼 한 번 울린다
    d = 2.3; hit = .58; c = chirp(hit, 58, 440, .52); rough = np.stack([svf(noise(hit, .6), curve(hit, [(0, 300), (hit, 2400)]), 1.2)] * 2, 1) * (T(hit) / hit)[:, None] ** 2
    ringing = modal(1.6, [(329.6, 1, .3), (440.4, .55, .24), (164.8, .8, .42), (659, .22, .15)], .002)
    return vast(mix(d, (0, .62, unit(drive(c, 1.7))), (0, .3, unit(rough)), (hit, 1, thump(1, 210, 40, .06, .22, 2.7)), (hit, .55, drive(rec('blast', .8), 1.5)), (hit + .01, .5, unit(ringing) * np.minimum(1, T(1.6) / .006)[:, None])), d, .34), dict(k=1.6, lo=40)
@sound('wave')
def wave(i): # 시공간이 고리로 밀려 나간다. 멀어질수록 출렁임이 느려진다
    d = 1.9; t = T(d); beat = phase(curve(d, [(0, 15), (.5, 8), (d, 3)])); swell_ = (.5 + .5 * np.cos(beat)) ** 1.5 * np.exp(-t / .55)
    body = np.stack([svf(noise(d, .8), curve(d, [(0, 3400), (.35, 1100), (d, 240)]) * (1 + .02 * s), 1, 'lp') for s in (-1, 1)], 1) * swell_[:, None]
    low = saw(curve(d, [(0, 220), (.25, 110), (d, 55)]), d, 5, .008); low = np.stack([svf(low[:, c], curve(d, [(0, 2400), (.4, 700), (d, 220)]), .9, 'lp') for c in (0, 1)], 1) * swell_[:, None]
    return vast(mix(d, (0, .9, thump(.9, 230, 42, .05, .2, 2.7)), (.004, .7, unit(body)), (.004, .6, unit(low)), (0, .28, unit(hp(noise(.05), 1500) * np.exp(-T(.05) / .009)))), d, .36), dict(k=1.6, lo=40)
@sound('pull')
def pull(i): # 회전하는 시공간이 둘레를 끌어온다. 사방에서 좁혀 들다가 한 점에 닿으며 닫힌다
    d = 1.4; at = .58; g = (T(at) / at)[:, None]; v = saw(curve(at, [(0, 98), (at, 294)]), at, 6, .012)
    v = np.stack([svf(v[:, c], curve(at, [(0, 420), (at, 3000)]), 1.3, 'lp') for c in (0, 1)], 1) * g ** 1.7; spin = np.sin(phase(curve(at, [(0, 3), (at, 15)]))); air = unit(whoosh(at, 280, 1300, 2900, 1.4, .97, .34, .5))
    air = np.stack([air[:, 0] * (1 + .6 * spin), air[:, 1] * (1 - .6 * spin)], 1)
    return vast(mix(d, (0, .62, unit(air)), (0, .6, unit(v)), (at, .95, thump(.6, 190, 48, .05, .14, 2.6)), (at, .3, drive(rec('rush', 1.2, .01, .2), 1.4))), d, .26), dict(k=1.5, lo=45)
@sound('devour')
def devour(i): # 더 큰 어둠이 나를 삼킨다. 점점 빠르게 감겨 떨어지고, 지평선을 넘으면 소리도 나오지 못한다
    d = 2.5; at = .8; t = T(at); spin = np.sin(phase(curve(at, [(0, 1.6), (at, 9)]))); v = saw(curve(at, [(0, 294), (.5, 196), (at, 73)]), at, 6, .013)
    v = np.stack([svf(v[:, c], curve(at, [(0, 1100), (.6, 2600), (at, 700)]), 1.2, 'lp') for c in (0, 1)], 1); air = unit(whoosh(at, 900, 2600, 380, 1.1, .8, .34, .6)); side = np.stack([1 + .65 * spin, 1 - .65 * spin], 1)
    return vast(mix(d, (0, .62, unit(v) * side * env(at, .05, .9)[:, None]), (0, .55, air * side), (at - .02, 1, drop())), d, .3), dict(k=1.6, lo=34)
@sound('settle')
def settle(i): # 진화를 하나 골랐다. 떠 있던 식이 제자리에 내려앉으며 화음으로 선다
    d = 1.5; hum = sum(choir(hz(s), 1.3, top, 5) * g for s, top, g in ((12, 1000, .6), (19, 1700, .6), (28, 2400, .5)))
    return vast(mix(d, (0, .48, unit(glass(hz(31), 1.2, .3) + .6 * glass(hz(36), 1.2, .26))), (.004, .5, thump(.4, 150, 62, .04, .11, 2)), (.02, .6, unit(hum) * env(1.3, .05, .36)[:, None])), d, .3), dict(k=1.2, lo=70)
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
    return vast(mix(d, (0, .4, unit(whoosh(.5, 220, 1100, 3000, 1.1, .97, .3, .6))), (.46, 1, boom(2.6, 2.1, .7, 6, 'vast', .4)), (.46, .85, unit(c) * (np.minimum(1, T(5.9) / .5) * np.clip((5.9 - T(5.9)) / 3.4, 0, 1) ** 1.3)[:, None]), *stars), d, .32), dict(k=1.5, lo=32)


# ── 풀리지 않은 난제 ──
@sound('node', 5)
def node(i): # 보이지 않는 무게를 하나 찾았다. 찾을수록 한 음씩 올라 마지막에 화음이 된다
    d = 1.5; s = (12, 16, 19, 24, 28)[i]; hum = choir(hz(s), 1.3, 900 + 260 * i, 6)
    return vast(mix(d, (0, .5, unit(hum) * env(1.3, .05, .34)[:, None]), (.01, .34, unit(glass(hz(s + 12), 1.2, .3)), -.3 + .15 * i), (.05, .2, unit(glass(hz(s + 19), 1., .22)), .3), (0, .4, unit(whoosh(.5, 500, 1500, 700, 1, .3, .26, .5)))), d, .42), dict(k=1.2, lo=80)
@sound('gate')
def gate(i): # 문을 지난다. 이쪽 하늘이 접히고 저쪽 하늘이 열린다
    d = 1.9; a = whoosh(.5, 300, 1900, 5200, 1.2, .97, .3, .6); b = whoosh(1.1, 4800, 1700, 420, .9, .05, .2, .6); v = saw(curve(.46, [(0, 110), (.46, 440)]), .46, 6, .012)
    v = np.stack([svf(v[:, c], curve(.46, [(0, 420), (.46, 4200)]), 1.2, 'lp') for c in (0, 1)], 1) * (T(.46) / .46)[:, None] ** 1.8; open_ = sum(choir(hz(s), 1.3, top, 6) * g for s, top, g in ((12, 1300, .7), (19, 2100, .7), (26, 2900, .5)))
    return vast(mix(d, (0, .55, unit(a)), (0, .42, unit(v)), (.46, .8, thump(.7, 190, 46, .05, .16, 2.6)), (.45, .5, unit(b)), (.47, .5, unit(open_) * env(1.3, .04, .32)[:, None])), d, .4), dict(k=1.4, lo=50)
@sound('slice')
def slice_(i): # 가는 빛이 천체를 둘로 가른다. 날이 지나간 뒤 두 조각이 벌어진다
    d = 1.0; cut_ = unit(hp(noise(.05), 2400) * np.exp(-T(.05) / .008)); ringing = modal(.8, [(1174.7, .7, .09), (1762, .5, .06), (587.3, .8, .16), (2349, .25, .04)], .004)
    return vast(mix(d, (0, .5, cut_), (0, .55, unit(ringing) * .7), (.004, .6, unit(whoosh(.34, 5200, 2100, 500, 1, .08, .2, .5))), (.05, .7, drive(rec('breakup', 1.2), 1.5)), (.03, .8, thump(.4, 180, 56, .04, .1, 2.6))), d, .24), dict(k=1.4, lo=60)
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
    return vast(mix(d, (0, .5, unit(sides)), (at, .9, thump(.8, 180, 44, .06, .2, 2.6)), (at - .01, .7, unit(chord) * env(1.7, .025, .5)[:, None]), (at, .26, unit(glass(hz(36), 1.4, .36)))), d, .38), dict(k=1.4, lo=48)
@sound('white')
def white(i): # 안에서 밖으로만 쏟아진다. 닫히지 않고 열리기만 하는 소리
    d = 2.8; air = np.stack([svf(noise(d, .4), curve(d, [(0, 500), (.5, 2600), (d, 1100)]) * wander(d, 5, .22), 1.1) for _ in (0, 1)], 1) * env(d, .35, .8)[:, None]
    light = sum(choir(hz(s), 2.5, top, 7) * g for s, top, g in ((12, 1400, .6), (24, 2700, .6), (28, 3300, .45), (31, 3900, .35)))
    return vast(mix(d, (0, .5, unit(air)), (.05, .6, unit(light) * env(2.5, .5, .6)[:, None]), (.05, .4, unit(crackle(2, 150, 1800, 8000, .7))), (0, .6, thump(.9, 90, 42, .1, .3, 2.2))), d, .42), dict(k=1.3, lo=48)


def render(name):
    f, i, _ = S[name]; seed(name); got = f(i)
    if name in LOOP: x = hp(np.concatenate([got, got, got]), 48)[len(got):2 * len(got)]; return drive(unit(x), 1.15) / np.tanh(1.15) * np.tanh(1.15)
    x, o = got; return glue(x, **o)


def trim(x): e = np.abs(x).max(1); last = np.nonzero(e > e.max() * 10 ** (-54 / 20))[0][-1] + 1; y = x[:last].copy(); f = min(len(y) // 5, 900); y[-f:] *= np.cos(np.linspace(0, np.pi / 2, f))[:, None] ** 2; return y
def marked(p): x, sr = sf.read(p); return x, int(np.argmax(np.abs(x[:round(.11 * sr)]).max(1)))


def main():
    from multiprocessing import Pool
    names = list(S)
    with Pool(6) as p: got = dict(zip(names, p.map(render, names, 1)))
    buf = [np.zeros((round(.12 * RATE), 2))]; buf[0][round(MARK * RATE)] = .9; at = len(buf[0]); table = {}
    for k, x in got.items():
        y = resample_poly(x if k in LOOP else trim(x), 320, 441, axis=0); y = y / np.abs(y).max() * .89 * S[k][2]; m = len(y); lead = 0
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
        for k, v in got.items(): sf.write(o / f'{k}.wav', v * .89 / np.abs(v).max(), SR)


if __name__ == '__main__': main()
