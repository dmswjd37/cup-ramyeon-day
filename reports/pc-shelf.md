# PC 첫 화면: 편의점 진열대

2027-01-02에 로컬 프로덕션 빌드와 실제 데이터로 Chromium에서 확인했어요. 개선 전 화면은 같은 날의 공개 사이트예요. 아직 배포하지 않았어요.

## 전과 후

| 화면 | 처음에 온전히 보이는 컵(전 → 후) | 고른 직후 기준 고르기와 다음 버튼까지 한 화면에 보임(전 → 후) |
|---|---|---|
| 1024×768 | 6 → 6개 | 아니요 → 예 |
| 1280×720 | 4 → 8개 | 아니요 → 예 |
| 1440×900 | 12 → 16개 | 예 → 예 |
| 1920×1080 | 13 → 21개 | 예 → 예 |
| 390×844(모바일) | 9 → 9개 | 바뀌지 않음 |

고른 직후 화면이 모자라면 진열대가 맨 위에 오도록 페이지가 한 번에 옮겨져요(1024×768과 1280×720에서 112px).

| | 첫 화면 | 고른 직후 |
|---|---|---|
| 1440 전 | ![전](screens/pc-shelf/before-first-1440.jpg) | ![전](screens/pc-shelf/before-picked-1440.jpg) |
| 1440 후 | ![후](screens/pc-shelf/after-first-1440.jpg) | ![후](screens/pc-shelf/after-picked-1440.jpg) |
| 1280 후 | ![후](screens/pc-shelf/after-first-1280.jpg) | ![후](screens/pc-shelf/after-picked-1280.jpg) |

파일 이름의 숫자를 1024, 1280, 1440, 1920, 390으로 바꾸면 다른 크기예요. [질문별 보기](screens/pc-shelf/after-question-1440.jpg), [모두 보기](screens/pc-shelf/after-whole-1280.jpg)

## 가격표의 수

- GenRank 질문 **하나**에서 나온 AI 답변 중 그 제품을 추천한 답변 수예요. 질문끼리 더하지 않아요.
- 질문을 고르면 그 질문의 수를, 고르지 않으면 답변이 가장 많은 질문의 수를 질문 이름과 함께 적어요.
- 질문 원문, 측정 주, GenRank 링크를 진열대 위에 적어요. 짧은 질문 이름은 이 서비스가 붙인 것이에요.
- AI가 말한 이름으로 센 수라 큰컵과 작은컵을 구분하지 않아요. 맛이나 건강 순위가 아니에요.

## 다시 찍기

```bash
npm run build && npm run start -- -p 3219
npx tsx scripts/capture-pc-shelf.ts after http://localhost:3219/
```
