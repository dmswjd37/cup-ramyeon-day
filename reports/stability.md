# 안정성: 느린 응답, 실패, 빈 결과에서 보이는 화면

2027-01-02에 로컬 프로덕션 빌드(`next build` + `next start`)에서 확인하고, 같은 날 배포한 뒤 [공개 사이트](https://cup-ramyeon-day.vercel.app)(커밋 3ae2440)에서 주요 상황을 다시 확인했어요.

아래 화면은 모두 `tests/e2e/stability.spec.ts`가 실제 화면에 장애를 일으키고 찍은 것이에요. 서비스 코드에는 시험용 스위치나 가상 데이터가 없고, 테스트가 브라우저 쪽 요청과 기능만 바꿔요.

그 뒤 [사용성 개선](usability.md)으로 첫 화면이 바뀌어, 같은 테스트로 화면을 다시 찍었어요. 공개 사이트 확인과 아래 테스트 수는 1차 때의 기록이에요.

## 한눈에 보기

| 상황 | 화면에 나오는 것 | 다음에 할 수 있는 일 | 화면 |
|---|---|---|---|
| 고르기 기능(JS)이 늦게 옴 | 1.5초 뒤 「고르기 기능을 준비하고 있어요」, 10초 뒤 늦어진다는 안내 | 다시 불러오기 | [1](screens/stability/01-preparing-mobile.jpg) · [2](screens/stability/02-not-prepared-mobile.jpg) |
| 페이지 이동이 늦음 | 0.5초 뒤 「페이지를 여는 중이에요」, 8초 뒤 「늦게 열리고 있어요」 | 다시 열기, 닫기 | [3](screens/stability/03-moving-mobile.jpg) · [4](screens/stability/04-moving-slow-mobile.jpg) |
| 네트워크가 끊김 | 끊겼다는 안내. 식판 뽑기는 계속 됨 | 다시 연결되면 누른 페이지를 이어서 열기 | [5](screens/stability/05-offline-mobile.jpg) · [6](screens/stability/06-offline-link-mobile.jpg) |
| 고르기 화면 오류 | 그 구역만 오류 안내로 바뀌고 링크와 출처는 남음 | 다시 시도, 영양정보 보기 | [7](screens/stability/07-planner-error-pc.jpg) · [8](screens/stability/08-retry-failed-pc.jpg) |
| 식판·차트·챙기기 중 하나만 오류 | 그 칸만 안내로 바뀌고 고른 것은 그대로 | 다시 시도, 다른 방식 고르기 | [9](screens/stability/09-tray-error-pc.jpg) |
| 페이지 전체·바깥 틀 오류 | 한국어 오류 화면 | 다시 시도, 첫 화면으로 | [10](screens/stability/10-page-error-mobile.jpg) · [11](screens/stability/11-global-error-mobile.jpg) |
| 그림 만들기가 늦거나 멈춤 | 「그림 만드는 중…」, 3초 뒤 늦어진다는 안내, 15초 뒤 실패 안내 | 다시 시도, 글로 복사 | [12](screens/stability/12-image-slow-mobile.jpg) · [13](screens/stability/13-image-timeout-mobile.jpg) |
| 복사가 막히거나 5초 안에 안 끝남 | 복사하지 못했다는 안내와 글 | 직접 골라 복사 | [14](screens/stability/14-copy-failed-mobile.jpg) |
| 메뉴가 모자라 한 끼를 못 만듦 | 나트륨 초과가 아니라 자료가 없어서라고 알림 | 만들 수 있는 방식 고르기 | [15](screens/stability/15-no-meal-mobile.jpg) |
| 컵라면의 나트륨 값이 없음 | 「이 컵라면은 계산할 수 없어요」. 0으로 치지 않음 | 다른 컵라면 고르기 | [16](screens/stability/16-no-values-mobile.jpg) |
| 고를 컵라면이 없음 | 오류가 아니라 자료가 없다고 알림 | 영양정보 보기 | [17](screens/stability/17-no-cups-mobile.jpg) |
| 먹은 컵라면이 목록에 없음 | 목록에 나오는 조건 | 포장의 영양정보 확인 | [18](screens/stability/18-not-listed-mobile.jpg) |
| 주간 갱신 실패 | 마지막으로 확인된 데이터라는 안내와 날짜, 멈춘 곳, 다음 시도 | 그대로 쓰기 | [19](screens/stability/19-refresh-failed-mobile.jpg) · [20](screens/stability/20-refresh-detail-mobile.jpg) |

파일 이름의 `-mobile`을 `-pc`로 바꾸면 PC 화면이에요. [정상 화면](screens/stability/00-normal-mobile.jpg)에는 이런 안내가 나오지 않아요.

| 준비 중 | 이동이 늦음 | 끊김 | 그림 실패 | 메뉴 없음 | 값 없음 |
|---|---|---|---|---|---|
| ![준비 중](screens/stability/01-preparing-mobile.jpg) | ![이동이 늦음](screens/stability/04-moving-slow-mobile.jpg) | ![끊김](screens/stability/05-offline-mobile.jpg) | ![그림 실패](screens/stability/13-image-timeout-mobile.jpg) | ![메뉴 없음](screens/stability/15-no-meal-mobile.jpg) | ![값 없음](screens/stability/16-no-values-mobile.jpg) |

## 개선 전과 후

개선 전은 배포하기 전(2027-01-02)의 공개 사이트에 같은 장애를 브라우저에서만 일으켜 확인했어요.

| 장애 | 개선 전 | 개선 후 |
|---|---|---|
| JS를 받지 못함 | 버튼은 보이는데 눌러도 반응이 없고 11초가 지나도 안내가 없음 | 준비 중 안내와 「다시 불러오기」 |
| 화면을 그리다 오류 | 전체가 영문 오류 화면(This page couldn’t load)으로 바뀜 | 그 구역만 한국어 안내로 바뀌고 다시 시도 가능 |
| 끊긴 채 링크를 누름 | 브라우저 오류 화면으로 바뀌고 고른 것이 사라짐 | 화면을 지키고, 다시 연결되면 이어서 열기 |
| 그림 만들기가 멈춤 | 20초 뒤에도 「그림을 만들고 있어요」에 머물고 버튼이 잠김 | 15초에 멈추고 다시 시도 가능 |

| JS 없음(전) | 오류(전) | 끊김(전) | 그림(전) |
|---|---|---|---|
| ![전: JS 없음](screens/stability/before-no-js.jpg) | ![전: 오류](screens/stability/before-crash.jpg) | ![전: 끊김](screens/stability/before-offline.jpg) | ![전: 그림](screens/stability/before-image.jpg) |

「끊김」의 이전 화면이 비어 보이는 것은 시험용 브라우저가 오류 화면을 그리지 않기 때문이에요. 주소가 `chrome-error://`로 바뀐 것으로 확인했어요.

코드를 읽거나 테스트하다 찾은 문제도 두 가지 고쳤어요.

- **GenRank 응답 본문의 시간 제한:** 응답 머리글이 오면 타이머가 꺼져서, 본문이 오다 멈추면 끝없이 기다렸어요. 이제 본문까지 30초 안에 받지 못하면 시간 초과로 보고 다시 시도해요.
- **연달아 누른 링크:** 페이지를 여는 중에 같은 링크를 또 누르면 같은 요청이 한 번 더 나갔어요. 이제 한 번만 보내요.

## 기존 구현 분석

| 항목 | 수정 전 | 이번에 한 일 |
|---|---|---|
| 초기 로딩 | 개선 필요: HTML은 바로 나오지만 기능이 준비됐는지 알 수 없음 | 준비 안내 추가 |
| 페이지 전환 | 미구현: 늦거나 끊겨도 표시 없음 | 이동·끊김 안내 추가 |
| 컵라면 선택과 계산 | 개선 필요: 나트륨 값이 없는 컵이 들어오면 화면 전체가 멈춤. 검증이 막고 있어 실제로 생긴 적은 없음 | 계산하지 않고 알림 |
| 식판 생성·다시 뽑기 | 정상. 기기 안에서 바로 계산하고 기다리는 요청이 없음(개발 PC에서 최대 61ms) | 로딩 표시를 넣지 않음 |
| 메뉴 하나만 바꾸기 | 정상. 바꿀 것이 없으면 버튼이 없음 | 그대로 |
| 컵라면 검색·필터 | 해당 없음: 검색과 필터가 없고 목록에서 고름 | 목록에 없을 때의 안내만 추가(검색은 뒤에 [사용성 개선](usability.md)에서 추가) |
| 추천 후보 부족 | 정상: 기준에 맞는 것이 적거나 없을 때를 구분해 알림 | 모든 방식에 후보가 없을 때의 안내 추가 |
| 외부 API 오류 | 정상: 재시도, 한도, 인증, 형식 오류를 구분. 본문 지연만 빠져 있었음 | 본문까지 시간 제한 |
| 주간 갱신 실패·지연 | 정상: 마지막 데이터를 유지하고 알림 | 멈춘 곳과 다음 시도, 새 주를 기다리는 상태 추가 |
| 그림 저장·복사·공유 | 개선 필요: 실패는 알렸지만 시간 제한과 재시도 버튼이 없음 | 둘 다 추가 |
| 데이터 누락·비정상 값 | 정상: 「정보 없음」으로 두고 검증에서 거름 | 그대로 |
| 렌더링 오류 | 미구현: 오류 화면 파일이 없음 | 구역, 페이지, 바깥 틀 세 단계 |

서비스 화면은 GenRank와 식약처를 직접 부르지 않아요. 그래서 사용자가 만나는 「느린 응답」은 파일 받기, 페이지 이동, 그림 만들기이고, API 오류는 주간 갱신에서 생겨요.

## 주간 갱신에서 구분하는 상태

| 상태 | 처리 | 화면 |
|---|---|---|
| 정상 완료 | 검증, 테스트, 빌드를 모두 통과한 뒤 데이터를 바꿈 | 「마지막 갱신이 정상으로 끝났어요」 |
| 새 측정 주가 아직 없음 | 질문 1개만 확인하고 끝. 실패가 아님 | 새 주 시작 뒤 사흘까지 「기다리고 있어요」, 그 뒤에는 「아직 확인되지 않았어요」 |
| 응답 지연·호출 실패 | 시간 제한과 재시도 뒤 실패로 기록. 데이터 유지 | 「GenRank 추천을 받지 못했어요」 등 |
| 호출 한도 초과 | 더 부르지 않고 실패로 기록. 데이터 유지 | 「부를 수 있는 횟수를 넘었어요」 |
| 일부 수집 실패 | 질문이 하나라도 빠지면 쓰지 않음. 영양값 재확인만 실패하면 확인해 둔 값을 씀 | 「일부 자료는 전에 확인한 값을 쓰고 있어요」 |
| 데이터 검증, 테스트·빌드 실패 | 공개하지 않음. 데이터 유지 | 「새 자료가 검증을 통과하지 못했어요」 |

워크플로(`.github/workflows/refresh-data.yml`)는 바꾸지 않았어요.

## 구현 위치

| 기능 | 파일 |
|---|---|
| 준비 중 안내 | `src/components/ready-notice.tsx`, `src/app/globals.css`(`wait-notice`, `wait-slow`) |
| 이동 지연, 끊김, 중복 클릭 방지 | `src/components/page-status.tsx`, `src/lib/pages/leaving.ts` |
| 구역 오류와 다시 시도 | `src/components/safe-area.tsx`, `src/components/planner.tsx` |
| 페이지·바깥 틀 오류 | `src/app/error.tsx`, `src/app/global-error.tsx` |
| 그림·복사의 시간 제한과 재시도 | `src/components/meal-kit.tsx`, `src/components/card-image.tsx`, `src/lib/with-timeout.ts` |
| 빈 목록, 없는 값 | `src/components/planner.tsx`(`no-cups`, `no-values`, `not-listed`), `src/components/meal-builder.tsx`(`NoMeal`) |
| 갱신 상태 | `src/components/data-status.tsx`, `src/components/data-overdue.tsx`, `src/lib/refresh/view.ts` |
| GenRank 시간 제한 | `src/lib/genrank/client.ts` |

## 직접 확인하는 방법

공개 사이트에서 Chrome 개발자 도구(F12)로 볼 수 있어요.

| 볼 것 | 방법 |
|---|---|
| 준비 중 | Network에서 `3G`처럼 느린 속도를 고르고 새로고침 |
| 기능을 못 받음 | Network request blocking에 `*/_next/static/*.js*`를 넣고 새로고침 |
| 끊김 | 식판을 뽑은 뒤 Network를 `Offline`으로 바꾸고 아래의 「컵라면 29종 영양정보」를 누름. 다시 `No throttling`으로 |
| 그림 만들기 멈춤 | Console에서 `HTMLCanvasElement.prototype.toBlob = () => {}` 실행 후 「식판 이미지 저장」 |
| 복사 막힘 | 주소창의 사이트 설정에서 클립보드를 차단하고 「이 서비스 주소 복사」 |

오류, 빈 결과, 값 없음은 데이터나 브라우저 기능을 바꿔야 해서 테스트로 재현해요.

```bash
npm run build:fixture && npm run build
npx playwright test stability.spec.ts                       # 장애 상황만
STABILITY_SHOTS=1 npx playwright test stability.spec.ts     # 화면도 다시 찍기(Git Bash, macOS, Linux)
```

## 테스트 결과

| 검사 | 결과 |
|---|---|
| ESLint, TypeScript | 오류 0 |
| 단위 테스트 | 235개 통과(기존 223 + 추가 12) |
| 화면 테스트(PC·모바일) | 196개 통과, 실패 0, 10개 제외. 안정성 테스트는 PC 22개, 모바일 22개 |
| 프로덕션 빌드 | 실제 데이터와 고정 데이터 모두 성공 |
| 브라우저 코드 검사 | API 키 이름과 테스트용 코드 없음 |

제외된 10개는 PC에서 할 수 없는 흔들기 테스트, 한 번만 하면 되는 sitemap 검사, 이번 주에 해당하는 컵이 없는 검사예요.

확인한 상황: 정상 동작, 지연, 시간 초과, API 오류, 데이터 누락, 빈 결과, 중복 실행, 재시도 성공과 실패, 상태 복구, 갱신 실패 때 데이터 유지, 모바일과 PC. 외부 API는 부르지 않고 가짜 응답을 써요.

## 공개 사이트에서 확인한 것

배포한 사이트에 PC와 모바일 크기의 Chromium으로 접속해 확인했어요.

| 상황 | 결과 |
|---|---|
| 정상 사용 | 식판이 나오고 이미지를 내려받음. 오류·연결 안내는 나오지 않음 |
| 끊김 → 다시 연결 | 안내가 나오고, 누른 페이지가 이어서 열림 |
| JS를 받지 못함 | 「다시 불러오기」가 나옴 |
| 고르기 화면 오류 | 한국어 안내가 나옴 |
| 자료 기준 | 2026-12-27 주, 「마지막 갱신이 정상으로 끝났어요」 |

느린 이동, 그림 시간 초과, 빈 결과, 값 없음은 로컬 빌드에서만 확인했어요.

## 아직 확인하지 못한 것

- 실제 휴대폰의 느린 통신망과 Safari, Firefox(테스트는 Chromium만 써요)
- 실제 낭독기로 듣기(axe 자동 검사와 초점 이동만 확인했어요)
- GitHub Actions에서 실제로 실패했을 때의 전체 과정(단위 테스트로만 확인했어요)

## 남은 한계

- 와이파이에는 연결됐지만 인터넷이 안 되는 상태는 브라우저가 끊김으로 알려 주지 않아요. 이때 링크를 누르면 브라우저 오류 화면으로 바뀔 수 있어요.
- 끊긴 상태에서 새로고침하면 페이지가 열리지 않아요.
