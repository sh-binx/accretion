"""슈바르츠실트 블랙홀을 그린다(질량 1). 빛의 길은 충돌 거리마다 한 번만 풀고 화면은 표에서 읽는다."""
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from scipy.integrate import solve_ivp

BC = 3 * np.sqrt(3)

def table(bmax=60, nb=2400, nphi=2400, turns=3.2):
    """r(b, φ). 들어온 빛이 관측자 쪽에서 φ만큼 돌았을 때의 거리. 잡히거나 떠난 뒤는 nan, 떠나는 각도도 돌려준다."""
    bs = np.concatenate([np.linspace(.05, 4.6, nb // 6), BC + np.sign(np.linspace(-1, 1, nb // 2)) * np.abs(np.linspace(-1, 1, nb // 2)) ** 3 * .6, np.geomspace(5.85, bmax, nb - nb // 6 - nb // 2)])
    bs = np.unique(bs)
    phi = np.linspace(0, turns * np.pi, nphi); h = phi[1] - phi[0]
    u = np.zeros((len(bs), nphi), np.float64); du = 1 / bs; cur = np.zeros_like(bs)
    f = lambda q: 3 * q * q - q
    out = np.full(len(bs), np.nan)
    for i in range(1, nphi):
        k1, l1 = du, f(cur)
        k2, l2 = du + h / 2 * l1, f(cur + h / 2 * k1)
        k3, l3 = du + h / 2 * l2, f(cur + h / 2 * k2)
        k4, l4 = du + h * l3, f(cur + h * k3)
        nxt = cur + h / 6 * (k1 + 2 * k2 + 2 * k3 + k4)
        du = du + h / 6 * (l1 + 2 * l2 + 2 * l3 + l4)
        left = (nxt <= 0) & np.isnan(out) & (cur > 0)
        out[left] = (phi[i - 1] + h * cur / (cur - nxt + 1e-12))[left]
        nxt = np.where(np.isfinite(out), 0, np.minimum(nxt, 2.0))
        du = np.where(nxt >= 2.0, 0, du)
        cur = nxt
        u[:, i] = cur
    return bs, phi, u, out

class Hole:
    def __init__(self): self.bs, self.phi, self.u, self.out = table()
    def _row(self, b): return np.interp(b, self.bs, np.arange(len(self.bs)))
    def radius(self, b, phi):
        row, col = self._row(b), phi / (self.phi[1] - self.phi[0])
        u = map_coordinates(self.u, [row, col], order=1, mode='constant', cval=0)
        return np.where(u > 1e-4, 1 / np.maximum(u, 1e-4), np.inf), u >= .5
    def leave(self, b):
        """떠나는 각도에서 곧은 길(π)을 뺀 휘어진 각. 잡힌 빛은 nan."""
        ok = np.isfinite(self.out)
        a = np.interp(b, self.bs[ok], self.out[ok] - np.pi)
        return np.where(b <= BC * 1.0005, np.nan, a)

def ring_noise(seed, nr=700, na=4096):
    """원을 따라 길게 늘어진 결. 안쪽일수록 잘게 갈린다."""
    rng = np.random.default_rng(seed); total = np.zeros((nr, na))
    for sr, sa, w in ((1.2, 260, .8), (2.6, 150, 1), (7, 90, 1), (18, 60, .8), (1, 30, .35)):
        n = gaussian_filter(rng.standard_normal((nr, na)), (sr, sa), mode=('reflect', 'wrap'))
        total += w * n / n.std()
    return total / total.std()

def disk(hole, x, y, tilt, roll=0, inner=6, outer=26, seed=3, beam=1.0, swirl=2.2, orders=3):
    """원반의 밝기와 온도. x, y는 화면 좌표(질량 단위), tilt는 원반을 내려다보는 각(도, 0이면 옆에서)."""
    c, s = np.cos(np.radians(roll)), np.sin(np.radians(roll))
    X, Y = c * x + s * y, -s * x + c * y
    b = np.maximum(np.hypot(X, Y), 1e-4); ex, ey = X / b, Y / b
    t = np.radians(tilt); nz, ny = np.sin(t), np.cos(t)     # 관측자는 +z, 원반의 법선은 (0, ny, nz)
    first = np.mod(np.arctan2(-nz, ey * ny), np.pi)
    noise = ring_noise(seed); light = np.zeros_like(b); heat = np.zeros_like(b); veil = np.ones_like(b)
    for k in range(orders):
        phi = first + k * np.pi
        r, dead = hole.radius(b, phi)
        hit = (r > inner) & (r < outer) & ~dead
        p = np.stack([ex * np.sin(phi), ey * np.sin(phi), np.cos(phi)]) * np.where(hit, r, 1)
        # 원반 안의 방위각. 축은 (1,0,0)과 (0,nz,-ny).
        u, v = p[0], p[1] * nz - p[2] * ny
        az = np.arctan2(v, u)
        rr = np.where(hit, r, inner)
        speed = 1 / np.sqrt(rr - 2)
        # 관측자로 오는 빛의 방향 성분은 화면 가로 방향의 충돌 거리로 정해진다.
        toward = -np.sin(az) * 0 + (b * ex * ny) / rr ** 1.5
        g = np.sqrt(np.maximum(1 - 3 / rr, 1e-3)) / (1 - beam * toward)
        flux = np.maximum(1 - np.sqrt(inner / rr) * .985, 0) / rr ** 3
        flux /= (np.maximum(1 - np.sqrt(inner / (inner * 1.36)) * .985, 0) / (inner * 1.36) ** 3)
        q = (np.log(rr / inner) / np.log(outer / inner)) * (noise.shape[0] - 1)
        a = np.mod(az + swirl * np.log(rr / inner), 2 * np.pi) / (2 * np.pi) * noise.shape[1]
        grain = map_coordinates(noise, [q, a], order=1, mode=('nearest', 'wrap') if False else 'grid-wrap')
        density = np.clip(np.exp(.55 * grain - .15), 0, 5) * np.clip((outer - rr) / (outer * .55), 0, 1) ** 1.2
        shine = np.where(hit, flux * g ** 3.4 * density, 0)
        cover = np.where(hit, np.clip(density * .75 * np.clip((rr - inner) / .7, 0, 1), 0, .94), 0)
        light += veil * shine; heat = np.maximum(heat, np.where(hit, flux ** .25 * g, 0) * (veil > .3)); veil *= 1 - cover
    return light, heat, veil

def bloom(img, spreads=((6, .30), (24, .20), (90, .16), (260, .10))):
    out = img.copy()
    for s, w in spreads: out += w * gaussian_filter(img, (s, s, 0) if img.ndim == 3 else s, truncate=3)
    return out

def film(x, white=4.0):
    return np.clip(x * (1 + x / white ** 2) / (1 + x), 0, 1)
