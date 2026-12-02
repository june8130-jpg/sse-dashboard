# 사회연대경제 행사 대시보드

전국 사회연대경제·사회적기업·협동조합·소셜벤처 행사와 주간 브리핑을 모아 보여 주는 프로젝트입니다.

- 공개 웹사이트: https://june8130-jpg.github.io/sse-dashboard/
- 원본 데이터: Notion (자세한 내용은 `reference/notion.md`)

## 폴더 구조

```
sse-dashboard-site/
├─ docs/                      공개 웹사이트 (GitHub Pages가 이 폴더를 게시)
│  ├─ index.html              대시보드 화면 (구조만)
│  ├─ assets/
│  │  ├─ css/dashboard.css    대시보드 디자인
│  │  ├─ css/briefing.css     브리핑 보고서 디자인
│  │  └─ js/dashboard.js      대시보드 동작 (데이터 읽기, 그래프, 필터)
│  ├─ data/
│  │  ├─ events.json          진행 중 행사 (매일 자동 갱신)
│  │  └─ briefings.json       발행된 브리핑 목록 (매주 자동 갱신)
│  ├─ briefings/NN.html       호별 브리핑 보고서 (01, 02, …)
│  └─ .nojekyll               GitHub Pages 설정용 빈 파일
├─ automation/                예약 작업 지시문 (매일 행사 갱신, 매주 브리핑 발행)
├─ scripts/validate_data.py   데이터 파일 검사 도구
├─ reference/                 Notion 구조, 온라인 주소 등 참고 자료
├─ shortcuts/                 바로가기 파일
└─ archive/                   지난 자료 보관
```

## 동작 방식

1. **매일 오전** 예약 작업이 기관 게시판을 확인해 Notion 행사 DB를 갱신하고, 그 목록을 `docs/data/events.json`으로 내보내 GitHub에 올립니다.
2. **매주 월요일 오전** 예약 작업이 지난주 소식을 조사해 Notion에 브리핑을 발행하고, 같은 디자인의 보고서를 `docs/briefings/`에 추가합니다.
3. GitHub Pages가 `docs/` 폴더를 1~2분 안에 공개 사이트로 게시합니다.

## 직접 고칠 때

- 화면 디자인: `docs/assets/css/dashboard.css`
- 화면 동작: `docs/assets/js/dashboard.js`
- 자동 작업 내용: `automation/*.md`
- 데이터 검사: 이 폴더에서 `python scripts/validate_data.py`

일정과 마감일은 각 기관 원문 기준입니다.
