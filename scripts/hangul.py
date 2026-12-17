"""내장 한글 검증. 갱신은 --source에 Pretendard 1.3.9의 dist/web 디렉터리를 지정한다."""
# uv run --no-project --with fonttools==4.69.1 --with brotli scripts/hangul.py
import argparse
import base64
from io import BytesIO
from pathlib import Path
import re

from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--source', type=Path)
parser.add_argument('--html', type=Path, default=root/'index.html')
args = parser.parse_args()
html = args.html.read_text(encoding='utf8')
letters = set(re.findall('[가-힣ㄱ-ㅣ]', html))
# 이미 배포했던 한글도 유지한다.
letters.update('굳깝뜰렁롬룩륙밑뿌엇탕톱푼훑')
names = {'AccKo': 'variable/woff2/PretendardVariable.woff2',
         'AccKoD': 'static/woff2/Pretendard-Black.woff2'}


def build(file, family):
    font = TTFont(file, recalcTimestamp=False)
    if font['name'].getDebugName(5).split(';')[0] != 'Version 1.309':
        raise ValueError('원본 버전을 확인하세요')
    options = subset.Options()
    options.name_IDs += [13, 14]
    part = subset.Subsetter(options)
    part.populate(text=''.join(sorted(letters)))
    part.subset(font)
    for record in font['name'].names:
        if record.nameID in (1, 3, 4, 6, 16, 21) or record.nameID >= 256:
            record.string = record.toUnicode().replace('Pretendard', family).encode(record.getEncoding())
    output = BytesIO()
    font.save(output)
    return base64.b64encode(output.getvalue()).decode()


for family, filename in names.items():
    pattern = rf"@font-face\{{font-family:'{family}';src:url\(data:font/woff2;base64,([a-zA-Z0-9+/=]+)\)"
    match = re.search(pattern, html)
    if not match:
        raise ValueError(f'{family} 내장 글꼴 없음')
    data = match[1]
    if args.source:
        data = build(args.source / filename, family)
        html = html[:match.start(1)] + data + html[match.end(1):]
    font = TTFont(BytesIO(base64.b64decode(data)), checkChecksums=2)
    missing = letters - set(map(chr, font.getBestCmap()))
    if missing:
        raise ValueError(f'{family} 누락 글자 {"".join(sorted(missing))}')
    if not font['name'].getDebugName(1).startswith(family):
        raise ValueError(f'{family} 파생판 내부 이름 불일치')
    if family == 'AccKo' and 'fvar' not in font:
        raise ValueError('가변 굵기 누락')
    print(f'{family} {len(letters)}자 확인')

if args.source:
    args.html.write_text(html, encoding='utf8')
