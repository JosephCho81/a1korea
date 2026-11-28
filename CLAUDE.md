# a1kor.com — 정적 3사이트

빌드 없음. HTML/CSS/JS 원본 그대로 Vercel 배포. `vercel.json`이 호스트별 rewrite 담당.
`samples/` `character/` `3d/` `instagram/`은 `.gitignore`로 제외(코드 검색에도 안 걸림). `samples/`는 시안 작업 폴더 — 3D 수정은 여기서 확인 후 main/hub로 복사. samples 안을 검색할 땐 경로를 직접 지정.

| 사이트 | 디렉터리 | 주소 | 자산 경로 규칙 |
|---|---|---|---|
| 허브 | `hub/` | a1kor.com (루트 rewrite) | **절대경로** `/hub/js/...` (루트에서 서빙되므로 상대경로 불가) |
| 원자재 | `main/` | material.a1kor.com | **상대경로** `js/...` `media/...` (`/(.*)`→`/main/$1` rewrite) |
| 글러브 | `glove/` | glove.a1kor.com | **상대경로** `css/...` (`/(.*)`→`/glove/$1` rewrite) |

## 파일 맵 — 디자인 수정 시 여는 파일

### hub/ (진입 스플릿 화면, 2026-11 3D 개편)
- `index.html` — CSS·JS 인라인 (토큰은 `<style>` 맨 위 `:root`). 왼쪽 원자재 / 오른쪽 글러브 좌우 분할(모바일은 위아래), 마우스 올린 쪽이 넓어짐
- 제강 3D는 사본 없이 `/main/js/steel-line.js`를 직접 불러옴. `mount(el, null, { view })`로 라벨 없이 한 장면 고정
- 3D 배치(2026-11-29): `fitScene()`이 예전 크기(`base`: 제강 94 · 글러브 35)를 지키고, 장면 실제 꼭짓점이 글자(`.tag` `h2` `.sub` `.btns`)에 닿으면 `FIT_MOVES` 순서로 오른쪽 · 아래로 비킴(앞 모서리 살짝 잘림 허용). 그래도 닿을 때만 `minK`(80%)까지 줄임. 줄이는 방식은 너무 작아 보여 탈락. 창 크기 바뀌면 재계산. 두 3D 파일이 이를 위해 `scene` `camDir` `target` `setView()`를 내보냄(원자재 사이트 동작은 그대로)
- 로딩: 3D 스크립트 6개는 `<head>` preload(PC만) + 순서 유지 병렬 로드, 제강 먼저 만들어 그린 뒤 글러브 생성(둘이 한꺼번에 기다리지 않게)
- `js/glove-line.js` — 니트릴 딥핑 라인(2026-11-25 상세화: 틀 세척 4조 → 응고제 → 건조 → 니트릴 2회 → 겔화 → 예비 세척 → 비딩 → 경화 오븐 → 후 세척 → 공기 탈형 → 검사 · 자동 포장 → 팔레트, 뒤쪽 배합실 · 배관 랙). 담금조 위치는 `DIP` 배열, 틀 색 변화는 `coatAt()`. **samples/js에 같은 사본** — 시안은 `samples/glove-3d-compare.html`. 상자 디자인은 `boxMaterials()` (Glovetree 파랑 · 검정 · 오트밀, `glove/img/box-*.jpg` 실물 기준)
  - 2026-11-25: 도는 틀 수 `NF`(PC 22 · 모바일 18 — 많아 보여 줄임, 더 줄이면 담금조가 자주 빔). 지게차는 빈 채로 들어가 포장 팔레트(`cargo`)를 들고 후진 → 다시 내려놓는 반복, 동작 구간은 `FK_KEYS`
- 시장 뉴스(2026-11-29): 맨 위 줄 `.hnews` — 원자재 뉴스는 왼쪽 화면 오른쪽 위(경계선 옆), 글러브 뉴스는 오른쪽 위. 모바일은 화면 맨 아래 두 줄 띠. 오늘 한 줄(`brief.one_liner`)은 `vercel.json`이 `/hub/news/raw`·`/hub/news/glove`를 news·market의 `/api/get-report`로 넘겨 받아옴(두 API는 다른 도메인 직접 호출 불가). 실패하면 이름만. 로컬 서버에선 이 경로가 없어 이름만 보이는 게 정상
- `img/a1-logo.png` — 로고
- 경로는 절대경로(`/hub/js/...`)라 file://로는 안 열림 → 확인은 http 서버나 `samples/hub-lr2.html`(상대경로 사본)

### main/ (원자재 · 단일 페이지, 2026-11 전면 개편)
- `index.html` — 마크업만(약 100줄). base64 로고 없음
- `css/style.css` — 전체 스타일 · **디자인 토큰은 맨 위 `:root`**
- `js/app.js` — 네비 · 3D 로드 · 캡션 단계 · 품목 · 영상 · 스크롤 등장
  - 순서: nav → 3D 공정도(`#process`, 첫 화면) → 취급 품목(`#items`) → 원료가 오는 길(`#story`, 영상 4장면) → 문의(`#contact`)
  - `?hero=video` 면 용해로 영상 첫 화면 (기본은 3D)
- `js/steel-line.js` — three r147 아이소메트릭 제강 · 알루미늄 라인. 라벨(`L`) · 카메라 단계(`steps`)가 `#cap .c` 캡션 순서와 1:1. **허브도 이 파일 하나를 씀**(사본 없음) — 고치면 원자재 · 허브 둘 다 확인
- `js/data.js` — 품목 스펙 데이터(`PD`) · **품목 내용 수정은 여기만**
- `media/` — 영상(1080p, crf27) · 포스터 · `img/` 품목 참고 사진 (Pexels). 원본은 `samples/media/raw`(git 제외)

### glove/ (글러브트리 · 단일 랜딩, 2026-11-24 개편: 코발트 단색 + 큰 글씨)
- 순서: 첫 화면(깨끗함은…) → 띠 → 덜어낸 것(`#minus`) → 품질 숫자(`#proof`) → 오트밀 → 손님 · 사용 장면(`#use`) → 라인업 · 소재비교(`#lineup`) → 사이즈 → FAQ → CTA(노랑) → 납품 문의(`#contact`, 코발트 · 전화·문자·카톡) → 푸터. 네비 `.tel` 전화 버튼 · 모바일 하단 문의 바 `.dock`(js/nav.js)
- 시안 A(색 라인업) · B(화보형)는 `samples/glove-a-color.html` `glove-b-editorial.html`에 보관
- `css/base.css` — **디자인 토큰**(`--blue` `--yellow` `--oat` …) · 리셋 · `.mega` 큰 글씨 · `.rv` 등장
- `css/nav.css` — 네비(첫 화면 위 투명 → 지나면 `.solid`) · 햄버거 · 납품 문의 전화 버튼(`.tel`)
- `css/hero.css` — 첫 화면 · 십자 띠 · 흐르는 띠(`.marq`, 구분 기호 없이 간격만 — ✕·점은 "아니다"로 읽혀 뺌)
- `css/content.css` — 덜어낸 것 · 품질 · 오트밀 · 손님/사용 장면 · 라인업 · 소재비교 · 사이즈
- `css/faq-footer.css` — FAQ · CTA · 납품 문의(`.biz`) · 푸터. PC(hover·fine pointer)는 전화·문자 버튼 숨김(tel:/sms: 동작 안 함), 카톡만
- `css/responsive.css` — 900px 이하 · `.nav-links.open` 드로어 · 모바일 하단 문의 바(`.dock`)
- `js/nav.js`(드로어 · 앵커 · 네비 바탕) `js/faq.js` `js/reveal.js` `js/video.js`(라인업 영상 — 전 기기 무음 자동재생 · 0~3초 로고 인트로라 `data-start="4"`부터 재생 · 끝나면 4초로 반복)

## 토큰 절약 규칙 (디자인 변경 작업)

1. **glove의 index.html은 열지 말 것.** 색/여백/폰트/그림자/반응형은 전부 `css/`에 있음.
   클래스명을 모르면 `grep -n "클래스명" <site>/css/*.css`로 파일부터 특정.
2. **색·폰트 전역 변경은 `:root` 토큰만 수정.** glove는 `css/base.css`, main은 `css/style.css` 맨 위, hub는 `index.html` `<style>` 맨 위.
3. `glove/index.html`은 필요한 구간만 `sed -n 'A,Bp'`로.
4. 마크업을 꼭 바꿔야 하면 `grep -n`으로 위치 찾고 Edit로 그 줄만.
5. **3D 파일(`main/js/steel-line.js` 777줄 · `hub/js/glove-line.js` 504줄)은 통째로 읽지 말 것.**
   `grep -n '// ═\|// ──' <파일>`로 구역 위치부터 찾고 Read offset/limit로 그 구역만.
6. 검증은 `python -m http.server 8899` 후 `/main/index.html` 등으로 확인. rewrite 없이도
   상대경로라 그대로 동작 (hub는 `/hub/index.html`).
