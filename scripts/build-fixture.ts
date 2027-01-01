/** 고정된 데이터(tests/fixtures)로 회귀 테스트용 화면을 .next-fixture에 만든다. 사용: npm run build:fixture */
import { spawnSync } from "node:child_process";

process.exit(spawnSync("npx next build", { stdio: "inherit", shell: true, env: { ...process.env, APP_FIXTURE: "1" } }).status ?? 1);
