# 화면에 쓰는 그림을 webp 로 줄여 index.html 의 스타일 변수로 넣는다. 사용: python3 -I tools/ui/embed.py
# ring, ringice 는 rings.py 가 그린 고리이고 eye0~2 와 sights(도감 47칸, 8열 6행)는 게임 화면에서 찍은 천체다.
import base64, pathlib, re, subprocess

root = pathlib.Path(__file__).resolve().parents[2]
SIZE = {'ring': 320, 'ringice': 320, 'eye0': 110, 'eye1': 110, 'eye2': 110, 'sights': 1056}
out = []
for name, width in SIZE.items():
    raw = subprocess.run(['magick', str(root / f'tools/ui/plates/{name}.png'), '-resize', f'{width}x', '-quality', '84' if name.startswith('ring') else '80',
                          '-define', 'webp:method=6', '-define', 'webp:alpha-quality=90', 'webp:-'], check=True, capture_output=True).stdout
    out.append(f'--{name}:url(data:image/webp;base64,{base64.b64encode(raw).decode()})'); print(name, len(raw))
page = root / 'index.html'; text = page.read_text()
block = '<style id="plates">:root{\n' + ';\n'.join(out) + '\n}</style>\n'
if '<style id="plates">' in text:
    text = re.sub(r'<style id="plates">.*?</style>\n', lambda _: block, text, flags=re.S)
else:
    assert text.count('\n<style>\n') == 1
    text = text.replace('\n<style>\n', '\n' + block + '<style>\n')
page.write_text(text)
print(len(block), '바이트')
