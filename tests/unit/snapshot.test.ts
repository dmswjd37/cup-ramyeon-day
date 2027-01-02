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

describe("4주 집계를 이번 주와 직전 3주로 나눌 수 있는지", () => {
  const cell = (entity_id: string, model_id: string, mentions: number, trials = 4) => ({ entity_id, model_id, trials, mentions, mean_rank: null });
  const cells = ["m1", "m2"].flatMap((m) => [cell("a", m, 1), cell("b", m, 1)]);
  const even = (over: Partial<QuestionResult["cells_4w"] & object> = {}, rest: Partial<QuestionResult> = {}) =>
    buildQuestionSnapshot({ ...base, responses: base.responses.slice(0, 2), cells_4w: { from_week: "2026-12-06", to_week: "2026-12-27", cells, ...over }, ...rest }).even4w;
  it("네 주가 이번 주로 끝나고 같은 모델이 네 번씩 답했을 때만 된다", () => {
    expect(even()).toBe(true);
    expect(even({ to_week: "2026-12-20" })).toBe(false); // 이번 주가 빠진 집계
    expect(even({ from_week: "2026-12-13" })).toBe(false); // 세 주뿐
    expect(even({ cells: cells.map((c) => (c.model_id === "m1" ? { ...c, trials: 3 } : c)) })).toBe(false); // 한 주를 답하지 못함
    expect(even({ cells: [...cells, cell("a", "m3", 1)] })).toBe(false); // 모델이 바뀜
    expect(even({ cells: cells.map((c) => ({ ...c, mentions: 0 })) })).toBe(false); // 이번 주 언급이 들어 있지 않음
    expect(even({ cells: [] })).toBe(false);
    expect(even({}, { cells_4w: null })).toBe(false);
    expect(even({}, { responses: [base.responses[0], resp("m2", [], "error")] })).toBe(false);
  });
});
