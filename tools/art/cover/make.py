"""GROW DARK 표지. GROW는 종이 위에, DARK는 검은 원 안에 놓는다.
원 둘레의 가는 선은 계산한 강착 원반의 밝기를 굵기로 옮긴 것이다.

  uv run --with numpy --with scipy --with pillow python tools/art/cover/make.py <이름> <저장할 PNG>
  이름: wide(2560x1440) land(1920x1080) port(800x1200) square(800x800) film(1080x1620, 세로 영상 첫 장면)
        feature(1024x578, 원스토어 그래픽 이미지) icon(512x512, 스토어 아이콘. 작게 줄어도 제목이 읽히게 글자를 키우고 원 아래를 자른다)
"""
import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))
from hole import *; import letters; from PIL import Image
# 이름: (그림 너비, 높이, 화소당 배율 기준 너비, 글자 배율, GROW 자리, DARK 자리, 원 중심, 원 반지름, 선 간격) — 자리는 기준 너비 단위의 왼쪽 위
wd = lambda t, s: letters.measure(t)[2] * s
def wide():
    s = .88; full = wd('GROW DARK', s); d = wd('DARK', s); x = 62 + full - d
    return 1600, s, (62, 450 - 180 * s), (x, 450 - 180 * s), (x + d / 2, 450), 378, 6.4
def stack(w, s, top, cy, r, pitch, cx=None):  # cx: 글자와 원의 가운데 줄. 비우면 그림 가운데
    c = w / 2 if cx is None else cx
    return w, s, (c - wd('GROW', s) / 2, top), (c - wd('DARK', s) / 2, cy - 180 * s), (c, cy), r, pitch
SET = {'wide': (2560, 1440, wide), 'land': (1920, 1080, wide),
       'feature': (1024, 578, wide), 'icon': (512, 512, lambda: stack(800, 600 / wd('GROW', 1), 44, 560, 322, 7.2)),
       'port': (800, 1200, lambda: stack(800, 632 / wd('GROW', 1), 128, 776, 350, 6.4)),
       'film': (1080, 1620, lambda: stack(800, 632 / wd('GROW', 1), 128, 776, 350, 6.4)),
       # 정사각은 왼쪽 위 36×31%에 「New」 같은 딱지가 붙으므로 제목을 오른쪽으로 비켜 놓는다
       'square': (800, 800, lambda: stack(800, 452 / wd('GROW', 1), 54, 512, 236, 5.2, cx=528))}
W, H, plan = SET[sys.argv[1]]; base, s, grow, dark, (CX, CY), R, pitch = plan()
SS = 2; w, h = W * SS, H * SS; k = w / base
X, Y = np.meshgrid((np.arange(w) + .5) / k, (np.arange(h) + .5) / k); M = R / BC
x, y = (X - CX) / M, (CY - Y) / M; b = np.maximum(np.hypot(x, y), 1e-4); hole = Hole(); hole.leave(b)
do = np.minimum(letters.line(X, Y, 'GROW', s, *grow), letters.line(X, Y, 'DARK', s, *dark))
letter = np.clip(.5 - do / np.maximum(np.hypot(*np.gradient(do)), 1e-3), 0, 1)
ink = letter * np.clip((b - BC) * M * k + .5, 0, 1)
L, _, _ = disk(hole, x, y, 58.0, -24, inner=3.7, outer=15, seed=5, swirl=1.4, beam=1.5, orders=1)
L = gaussian_filter(np.nan_to_num(L), 1.2 * k); L /= np.percentile(L[L > 0], 97)
phase = np.abs(np.mod((b - BC) * M / pitch, 1) - .5) * 2
thick = np.clip(L, 0, 1) ** .62 * .90 * np.clip((12.5 - b) / 5.0, 0, 1) ** .7
ring = np.clip((thick - phase) * pitch * k / 2 + .5, 0, 1) * np.clip((thick - .03) / .05, 0, 1) * np.clip((b - BC - .22) * M * k / 3, 0, 1)
disc = np.clip((BC - b) * M * k + .5, 0, 1); inside = letter * disc
halo = np.clip((do * k - 5 * k) / 1.5 + .5, 0, 1)  # 글자 둘레는 종이를 남겨 선과 떼어 놓는다
cover = np.maximum(disc, np.maximum(ink, ring * halo)) * (1 - inside)
paper = np.array([.925, .918, .900]); black = np.array([.045, .045, .047])
fibre = gaussian_filter(np.random.default_rng(3).standard_normal((h, w)), (1.2 * k, 2.6 * k)); fibre /= fibre.std()
img = paper * (1 + .008 * fibre[..., None]) * (1 - cover[..., None]) + black * (1 + .10 * fibre[..., None]) * cover[..., None]
Image.fromarray((np.clip(img, 0, 1) * 255).astype('uint8')).resize((W, H), Image.LANCZOS).save(sys.argv[2])
