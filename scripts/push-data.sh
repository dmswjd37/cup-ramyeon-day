#!/usr/bin/env bash
# 갱신된 데이터 파일 세 개만 커밋해 main에 올린다(GitHub Actions 전용).
# 그 사이 main이 바뀌었으면 올리지 않는다: 새 코드와 함께 테스트한 적이 없는 데이터이기 때문이다. 다음 실행이 다시 한다.
set -euo pipefail
git add src/data/app-data.json src/data/refresh-status.json data/refresh-log.json
if git diff --cached --quiet; then
  echo "바뀐 데이터가 없습니다."
  exit 0
fi
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git commit -q -m "$1"
remote="${PUSH_REMOTE:-https://x-access-token:${GH_TOKEN:-}@github.com/${GITHUB_REPOSITORY:-}.git}"
if ! git push -q "$remote" HEAD:main 2>/dev/null; then
  echo "::error::main에 올리지 못했습니다. 그 사이 main이 바뀌었거나 쓰기 권한이 없습니다. 공개 데이터는 바뀌지 않았습니다."
  exit 1
fi
echo "main에 올렸습니다: $(git rev-parse --short HEAD)"
