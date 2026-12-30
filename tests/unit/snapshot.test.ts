import { describe, expect, it } from "vitest";
import { buildQuestionSnapshot } from "@/lib/genrank/snapshot";
import type { QuestionResult } from "@/lib/genrank/schema";

const ent = (id: string, rank: number | null) => ({ id, slug: id, name: id.toUpperCase(), rank, role: "answer" });
const resp = (model: string, entities: ReturnType<typeof ent>[], status = "ok") => ({ model_id: model, measured_at: null, week_start: "2026-12-27", response_text: "비공개", entities, citations: [], status });

const base: QuestionResult = {
  question: { id: "q", slug: "food-x", text: "질문", status: "active", region_id: null, intent: "best", topic: "spicy-ramen", categories: [] },
  week_start: "2026-12-27",
  methodology_version: "7",
  models: [{ model_id: "m1", name: "M1" }, { model_id: "m2", name: "M2" }],
  responses: [resp("m1", [ent("a", 1), ent("b", 2), ent("a", 5)]), resp("m2", [ent("b", 1)]), resp("m3", [ent("c", 1)], "error")],
  entities: [{ id: "a", slug: "a", name: "A" }, { id: "b", slug: "b", name: "B" }, { id: "c", slug: "c", name: "C" }],
  cells_4w: { from_week: "2026-12-06", to_week: "2026-12-27", cells: [{ entity_id: "a", model_id: "m1", trials: 4, mentions: 3, mean_rank: 1 }, { entity_id: "a", model_id: "m2", trials: 4, mentions: 1, mean_rank: 2 }] },
};

describe("buildQuestionSnapshot", () => {
  it("이번 주 답변 수는 정상 답변만, 한 답변 안 중복은 한 번으로 센다", () => {
    const s = buildQuestionSnapshot(base);
    expect(s.answersLatest).toBe(2);
    const a = s.products.find((p) => p.id === "a")!;
    const b = s.products.find((p) => p.id === "b")!;
    const c = s.products.find((p) => p.id === "c")!;
    expect(a).toMatchObject({ answersLatest: 1, bestRankLatest: 1, mentions4w: 4, trials4w: 8 });
    expect(b).toMatchObject({ answersLatest: 2, bestRankLatest: 1, mentions4w: 0 });
    expect(c.answersLatest).toBe(0); // 오류 답변의 제품은 세지 않는다
  });
  it("공개 스냅샷에는 답변 원문이 없다", () => {
    expect(JSON.stringify(buildQuestionSnapshot(base))).not.toContain("비공개");
  });
  it("이번 주 답변 수가 많은 제품이 앞에 온다", () => {
    expect(buildQuestionSnapshot(base).products.map((p) => p.id)).toEqual(["b", "a", "c"]);
  });
});
