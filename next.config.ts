import type { NextConfig } from "next";

// 회귀 테스트는 고정된 데이터(tests/fixtures)로 만든 화면에서 한다. 매주 바뀌는 숫자 때문에 정상 갱신이 막히지 않게 하려는 것
const fixture = process.env.APP_FIXTURE === "1";

const nextConfig: NextConfig = {
  distDir: fixture ? ".next-fixture" : ".next",
  cacheComponents: true,
  turbopack: {
    resolveAlias: fixture ? { "@/data/app-data.json": "./tests/fixtures/app-data.json", "@/data/refresh-status.json": "./tests/fixtures/refresh-status.json" } : {},
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
