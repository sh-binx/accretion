# ACCRETION

작은 원시별로 시작해 은하 중심을 삼키는 3D 생존 아케이드다. 더 큰 천체를 가까스로 피하면 에너지가 충전된다. 먹이를 끌어당기거나, 위험해질 때까지 에너지를 아껴 두었다가 중력파로 퇴로를 만든다.

- 기획: [`accretion-wiki/design/concept.md`](accretion-wiki/design/concept.md)
- 경쟁 조사: [`accretion-wiki/research/competitive-2026-07-23.md`](accretion-wiki/research/competitive-2026-07-23.md)
- 스택: Three.js r128 (`index.html` 단일 파일 + `three.min.js`, nova-surge slice 파이프라인 재활용)
- 포트: 3040–3044 (`sh scripts/serve.sh` — 게임이 repo root)

## 플레이와 배포

- PC는 WASD나 방향키, 터치는 드래그로 움직인다. 은하 중심에 도전하려면 퀘이사까지 성장해야 한다.
- [GitHub Pages 공개판](https://sh-binx.github.io/accretion/)은 `main`에서 나간다. 2026년 12월 24일부터 v1.2.0이다. 작업 브랜치의 제출 후보와는 다를 수 있다. 작업 브랜치 푸시와 운영 배포를 구분한다.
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
