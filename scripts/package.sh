#!/bin/sh
# 포털 제출 패키지 — dist/accretion-submission.zip (index.html + three.min.js + sound.mp3, zip 루트)
# 포털 빌드는 GitHub Pages 전용 메타(canonical·og·twitter·site_name)를 뺀다 — 포털 페이지에 외부 도메인 흔적을 남기지 않는다.
# 사용: sh scripts/package.sh   (끝에 압축을 풀어 띄우는 스모크 테스트까지 돈다 — 실패하면 종료코드 ≠ 0)
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
OUT="$ROOT/dist"; STAGE="$OUT/portal"; ZIP="$OUT/accretion-submission.zip"
rm -rf "$STAGE" "$ZIP"; mkdir -p "$STAGE"
python3 - "$ROOT/index.html" "$STAGE/index.html" <<'PY'
import sys,re
src=open(sys.argv[1],encoding='utf-8').read()
out=re.sub(r'^<link rel="canonical"[^\n]*\n','',src,flags=re.M)
out=re.sub(r'^<meta (property="og:[^"]*"|name="twitter:[^"]*")[^\n]*\n','',out,flags=re.M)
out=re.sub(r'^<(?:link|meta) data-web-app [^\n]*\n','',out,flags=re.M)
out,cut=re.subn(r'<!-- pages-only -->.*?<!-- /pages-only -->\n','',out,flags=re.S)
out,host=re.subn(r"^ if\(host==='undefined-labs\.dev'\)[^\n]*\n",'',out,flags=re.M)
assert host==1, 'public host line not found'
assert cut==2 and 'pages-only' not in out and 'undefined-labs.dev' not in out, 'usage tally must not ship to portals'
assert 'onestore' not in out.lower(), 'ONE store bridge must not ship to portals'
assert 'sh-binx.github.io' not in out.split('<script')[0], 'head still references github.io'
# 포털이 파일을 조각내 다시 쓰면서 조각 경계에 걸린 한글과 기호를 깨뜨린 적이 있다(2026-12-30 CrazyGames, 여섯 곳).
# 어디서 잘려도 괜찮도록 스크립트, 스타일, 본문의 글자를 ASCII 표기로 바꾼다. 고지 전문은 원문을 대조하므로 그대로 둔다.
def ascii_only(text,write): return re.sub(r'[^\x00-\x7f]',lambda m:write(m[0]),text)
in_js=lambda c:''.join('\\u%04x'%int.from_bytes(c.encode('utf-16-be')[i:i+2],'big') for i in range(0,len(c.encode('utf-16-be')),2))
in_css=lambda c:'\\%x '%ord(c)
in_html=lambda c:'&#x%x;'%ord(c)
parts=re.split(r'(<script\b[^>]*>.*?</script>|<style\b[^>]*>.*?</style>)',out,flags=re.S)
assert not re.search(r'\\[^\x00-\x7f]',out), 'backslash before a non-ASCII character would change meaning'
out=''.join(p if 'id="third-party-notices"' in p[:80] else ascii_only(p,in_js if p.startswith('<script') else in_css if p.startswith('<style') else in_html) for p in parts)
open(sys.argv[2],'w',encoding='utf-8').write(out)
print(f'  index.html  {len(src.encode())} → {len(out.encode())} bytes (Pages·홈 화면 설치용 메타 제거)')
PY
cp "$ROOT/three.min.js" "$ROOT/sound.mp3" "$STAGE/"
( cd "$STAGE" && zip -q -X "$ZIP" index.html three.min.js sound.mp3 )
echo "  ✓ $ZIP  ($(wc -c < "$ZIP" | tr -d ' ') bytes · $(unzip -l "$ZIP" | tail -1 | awk '{print $2}') files)"
node "$ROOT/scripts/verify-package.mjs" "$ZIP"
