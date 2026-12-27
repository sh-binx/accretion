# GROW DARK

처음 이름은 ACCRETION이었다. 2026년 12월 25일에 바꿨다. 저장소와 공개 주소, 저장 기록의 이름은 옛 링크와 기록이 끊기지 않게 그대로 둔다.

작은 원시별로 시작해 은하 중심을 삼키는 3D 생존 아케이드다. 더 큰 천체를 가까스로 피하면 에너지가 충전된다. 먹이를 끌어당기거나, 위험해질 때까지 에너지를 아껴 두었다가 중력파로 퇴로를 만든다.

- 기획: [`accretion-wiki/design/concept.md`](accretion-wiki/design/concept.md)
- 경쟁 조사: [`accretion-wiki/research/competitive-2026-07-23.md`](accretion-wiki/research/competitive-2026-07-23.md)
- 스택: Three.js r128 (`index.html` 단일 파일 + `three.min.js`, nova-surge slice 파이프라인 재활용)
- 포트: 3040–3044 (`sh scripts/serve.sh` — 게임이 repo root)

## 플레이와 배포

- PC는 WASD나 방향키, 터치는 드래그로 움직인다. 은하 중심에 도전하려면 퀘이사까지 성장해야 한다.
- 웹 플레이는 2026년 12월 27일부터 닫혀 있다. 등급분류를 마친 뒤 다시 연다. 그때까지 GitHub Pages는 `notice/web-closed` 브랜치의 안내 화면을 보여 주고, `main`에 올려도 공개되지 않는다. 게임 화면과 설명은 [소개](https://undefined-labs.dev/projects?work=grow-dark)에 있다.
- `main`에 있는 판은 v1.3.1이다. 작업 브랜치의 제출 후보와는 다를 수 있다.
- 웹 공개판은 열려 있을 때 방문 수, 플레이 시간, 처음 온 날부터 지난 날수를 이름 없이 센다. 일시정지 화면에서 끌 수 있고, 브라우저의 추적 거부 신호를 따른다. 포털 제출본에는 이 코드가 들어가지 않는다(`scripts/package.sh`).
- 원스토어 앱은 같은 파일을 `/onestore/` 주소로 연다. 그때만 `onestore.js`가 앱의 멈춤, 뒤로 가기, 무음, 언어, 전면 광고를 게임에 잇는다. 검사는 `node scripts/verify-onestore-webkit.mjs`.
- [플레이 컷](press/current/)과 [제출 안내](SUBMISSION.md)에 후보별 확인 범위와 남은 조건을 기록한다.

## 로컬 실행과 포털 패키지

```sh
sh scripts/serve.sh
```

3040–3044 중 빈 포트로 실행한다. 로컬 호스트에서만 정확한 `dev=1` 인자로 검사 도구가 활성화된다.

```sh
sh scripts/package.sh
```

ZIP을 만들고 WebKit에서 실제로 열어 시작과 이동을 확인한다. 출력은 `dist/accretion-submission.zip`이다.

```sh
NODE_PATH=<playwright가 있는 node_modules> sh scripts/regress.sh <빈 폴더>
```

WebKit 시험 70개를 모두 돌리고 실패한 것만 알려 준다. 필요한 서버를 켜고 끄며, 부하를 타는 네 개는 따로 돌린다.
