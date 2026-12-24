# 구운 그림을 webp 로 줄여 index.html 끝에 넣는다. 사용: python3 -I tools/sky/embed.py <구운 폴더>
# 그림은 위아래를 뒤집어 넣는다. 미리 풀어 둔 그림(ImageBitmap)은 올릴 때 뒤집을 수 없기 때문이다.
import base64, json, pathlib, re, subprocess, sys

root = pathlib.Path(__file__).resolve().parents[2]
src = pathlib.Path(sys.argv[1])
LIST = {
    'terra1': 74, 'terra2': 72, 'terra3': 74, 'gas1': 72, 'gas2': 72, 'gas3': 72, 'ice1': 72, 'ice2': 72,
    'lava1': 68, 'lava2': 68, 'moon1': 78, 'moon2': 78,
    'terra1-relief': 70, 'terra2-relief': 70, 'terra3-relief': 70, 'ice1-relief': 72, 'ice2-relief': 72,
    'lava1-relief': 58, 'lava2-relief': 58, 'moon1-relief': 78, 'moon2-relief': 78,
    'star1': 74, 'sky': 72, 'puff': 72, 'galaxy': 78, 'tail-dust': 74, 'tail-ion': 74}
SIZE = {'star1': '512x256', 'puff': '384x384'}
data = {}
for name, quality in LIST.items():
    args = ['magick', str(src / (name + '.png')), '-flip']
    if name in SIZE:
        args += ['-resize', SIZE[name]]
    if name.endswith('-relief') or name in ('star1', 'puff', 'tail-dust', 'tail-ion'):
        args += ['-colorspace', 'Gray']
    raw = subprocess.run(args + ['-quality', str(quality), '-define', 'webp:method=6', '-define', 'webp:use-sharp-yuv=1', 'webp:-'],
                         check=True, capture_output=True).stdout
    data[name] = base64.b64encode(raw).decode()
page = root / 'index.html'
text = page.read_text()
block = '<script id="worldArt">window.loadWorldArt?.(' + json.dumps(data, separators=(',', ':')) + ')</script>\n'
if '<script id="worldArt">' in text:
    text = re.sub(r'<script id="worldArt">.*?</script>\n', lambda _: block, text, flags=re.S)
else:
    assert text.count('</body>') == 1
    text = text.replace('</body>', block + '</body>')
page.write_text(text)
print(len(block), '바이트')
