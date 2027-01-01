import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      // 숫자를 견주는 테스트는 고정된 데이터로 한다. 실제 데이터는 published-data.test.ts가 본다
      "@/data": fileURLToPath(new URL("./tests/fixtures", import.meta.url)),
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
  },
});
