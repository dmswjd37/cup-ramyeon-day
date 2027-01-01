/** 지금 공개하는 실제 데이터(src/data)가 규칙을 지키는지. 매주 바뀌므로 정해진 숫자와 견주지 않는다 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { allPaths, brandPages, questionPages } from "@/lib/pages/catalog";
import type { AppData } from "@/lib/plan/types";
import type { RefreshLog, RefreshStatus } from "@/lib/refresh/types";
import { validateAppData } from "@/lib/refresh/validate";
import { compareWeeks } from "@/lib/refresh/week";

const read = (f: string) => readFileSync(f, "utf8");
const data = JSON.parse(read("src/data/app-data.json")) as AppData;
const status = JSON.parse(read("src/data/refresh-status.json")) as RefreshStatus;
const log = JSON.parse(read("data/refresh-log.json")) as RefreshLog;

describe("공개 데이터", () => {
  it("검증을 통과한다", () => {
    expect(validateAppData(data, null).errors).toEqual([]);
  });
  it("화면에 쓰는 제품과 질문만 담는다", () => {
    const used = new Set([...data.ramen, ...data.resting, ...data.meal.items.flatMap((i) => i.productId ?? [])]);
    expect(new Set(Object.keys(data.products))).toEqual(used);
    const slugs = new Set([...Object.values(data.products).flatMap((p) => p.mentions.map((m) => m.slug)), ...(data.insight?.questions ?? [])]);
    expect(new Set(Object.keys(data.questions))).toEqual(slugs);
  });
  it("AI 답변 숫자는 센 주에만 있고, 질문별 답변 수의 합과 같다", () => {
    if (!data.insight) return;
    expect(JSON.parse(read("config/ai-insight.json")).weekStart).toBe(data.weekStart);
    expect(data.insight.questions.reduce((n, s) => n + data.questions[s].answers, 0)).toBe(data.insight.answers);
  });
  it("페이지 주소가 겹치지 않고 질문·브랜드 페이지가 있다", () => {
    const paths = allPaths(data);
    expect(new Set(paths).size).toBe(paths.length);
    expect(questionPages(data).length).toBeGreaterThan(0);
    expect(brandPages(data).length).toBeGreaterThan(0);
  });
  it("달라진 점은 실제로 견준 두 주가 기록에 있을 때만 있고, 다시 견줘도 같다", () => {
    expect(log.current?.weekStart).toBe(data.weekStart);
    if (!log.previous) return expect(data.news).toBeNull();
    if (data.news) expect(data.news).toEqual(JSON.parse(JSON.stringify(compareWeeks(log.previous, log.current!))));
  });
  it("답변 원문과 원본 응답 항목이 없다", () => {
    for (const f of ["src/data/app-data.json", "src/data/refresh-status.json", "data/refresh-log.json"]) expect(read(f)).not.toMatch(/response_text|"citations"|"cells_4w"|"model_id"|serviceKey|grk_/);
  });
  it("상태와 기록의 날짜가 올바르다", () => {
    for (const d of [data.collectedAt, status.verifiedAt, status.foodCheckedAt, status.recipesCheckedAt]) expect(Date.parse(d)).toBeGreaterThan(0);
    expect(Object.values(log.foods).every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))).toBe(true);
  });
});
