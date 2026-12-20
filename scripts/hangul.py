"""내장 한글 검증. 갱신은 --source에 Pretendard 1.3.9의 dist/web 디렉터리를 지정한다."""
# uv run scripts/hangul.py
# /// script
# requires-python = ">=3.11"
# dependencies = ["fonttools==4.69.1", "brotli", "tree-sitter==0.25.2", "tree-sitter-javascript==0.25.0"]
# ///
import argparse
import base64
from io import BytesIO
from pathlib import Path
import re

from tree_sitter import Language, Parser, Query, QueryCursor
import tree_sitter_javascript

from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--source', type=Path)
parser.add_argument('--html', type=Path, default=root/'index.html')
args = parser.parse_args()
html = args.html.read_text(encoding='utf8')
# 본문과 문자열은 모두 포함한다. JS의 실제 주석만 제외해 URL, 정규식과 템플릿 문자열을 보호한다.
language = Language(tree_sitter_javascript.language())
js = Parser(language)
comments = Query(language, '(comment) @comment')


def without_comments(match):
    source = match[1].encode()
    tree = js.parse(source)
    if tree.root_node.has_error:
        raise ValueError('자바스크립트 구문을 확인할 수 없어 한글 검사를 중단합니다.')
    text = bytearray(source)
    for node in QueryCursor(comments).captures(tree.root_node).get('comment', []):
        text[node.start_byte:node.end_byte] = b' ' * (node.end_byte - node.start_byte)
    return text.decode()


visible = re.sub(r'<script>(.*?)</script>', without_comments, html, flags=re.S | re.I)
letters = set(re.findall('[가-힣ㄱ-ㅣ]', visible))
# 이미 배포했던 한글도 유지한다.
letters.update('굳깝뜰렁롬룩륙밑뿌엇탕톱푼훑')
names = {'AccKo': 'variable/woff2/PretendardVariable.woff2',
         'AccKoD': 'static/woff2/Pretendard-Black.woff2'}


def build(file, family, previous):
    font = TTFont(file, recalcTimestamp=False)
    if font['name'].getDebugName(5).split(';')[0] != 'Version 1.309':
        raise ValueError('원본 버전을 확인하세요')
    options = subset.Options()
    options.name_IDs += [13, 14]
    part = subset.Subsetter(options)
    # 이전 배포판의 글자도 유지하되, 새 주석만으로 글꼴을 키우지는 않는다.
    retained = set(map(chr, previous.getBestCmap()))
    part.populate(text=''.join(sorted(letters | retained)))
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
        data = build(args.source / filename, family, TTFont(BytesIO(base64.b64decode(data))))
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
