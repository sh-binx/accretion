#!/bin/sh
# WebKit 회귀 전체 — scripts/verify-*-webkit.mjs 를 모두 돌리고 실패한 것만 알려 준다. 하나라도 실패하면 종료코드 1.
# 사용: NODE_PATH=<playwright가 있는 node_modules> sh scripts/regress.sh <기록을 남길 빈 폴더> [동시에 돌릴 수, 기본 6]
# 일부 시험은 저장소 루트를 3040 포트로 띄워 둔 서버가 필요하다. 없으면 여기서 켜고, 켠 것만 끝날 때 끈다.
# 시간과 밝기를 재는 네 개는 함께 돌리면 부하 때문에 잘못 실패하므로 마지막에 하나씩 돌린다.
ROOT=$(cd "$(dirname "$0")/.." && pwd); OUT=${1:?기록을 남길 폴더를 적어 주세요}; JOBS=${2:-6}
[ -n "$NODE_PATH" ] || { echo '실패: NODE_PATH에 playwright가 있는 node_modules를 적어 주세요'; exit 2; }
mkdir -p "$OUT" && OUT=$(cd "$OUT" && pwd) && cd "$ROOT" || exit 2
[ -z "$(ls -A "$OUT")" ] || { echo "실패: 빈 폴더가 아닙니다 $OUT"; exit 2; }
if ! curl -s -m 3 http://127.0.0.1:3040/index.html | cmp -s - index.html; then
  if curl -s -m 3 -o /dev/null http://127.0.0.1:3040/; then echo '실패: 3040 포트를 다른 것이 쓰고 있습니다'; exit 2; fi
  python3 -m http.server 3040 --bind 127.0.0.1 >/dev/null 2>&1 & SERVER=$!
  trap 'kill $SERVER 2>/dev/null' EXIT; trap 'exit 130' INT TERM
  sleep 1
fi
export OUT
one='n=$(basename "$1" .mjs); nice -n 8 node "$1" >"$OUT/$n.log" 2>&1; echo "$? $n" >>"$OUT/result.txt"'
alone='/verify-(focus|sound-map|tab-order|hud-contrast)-webkit'
ls scripts/verify-*-webkit.mjs | grep -vE "$alone" | xargs -P "$JOBS" -n 1 sh -c "$one" sh
ls scripts/verify-*-webkit.mjs | grep -E "$alone" | xargs -n 1 sh -c "$one" sh
ALL=$(ls scripts/verify-*-webkit.mjs | wc -l | tr -d ' '); OK=$(grep -c '^0 ' "$OUT/result.txt")
grep -v '^0 ' "$OUT/result.txt" | sed 's/^[0-9]* /실패 /'
echo "통과 $OK/$ALL"
[ "$OK" = "$ALL" ]
