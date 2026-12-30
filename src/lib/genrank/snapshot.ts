/**
 * GenRank 질문 결과 → 공개 스냅샷(답변 원문 없음).
 * - 이번 주 언급: 그 주 모델 답변(responses) 가운데 제품이 나온 답변 수와 가장 높은 순위.
 * - 최근 4주 언급: cells_4w의 모델별 시도·언급 횟수 합.
 */
import type { QuestionResult } from "./schema";

export interface SnapshotProduct {
  id: string;
  slug: string;
  name: string;
  /** 이번 주 답변 중 이 제품이 나온 답변 수 */
  answersLatest: number;
  /** 이번 주 가장 높은(작은) 순위. 순위 없이 언급되면 null */
  bestRankLatest: number | null;
  mentions4w: number;
  trials4w: number;
}

export interface QuestionSnapshot {
  slug: string;
  text: string;
  topic: string | null;
  intent: string | null;
  /** GenRank 카테고리 키(예: products-food-instant). genrank.com/ko-kr/c/{키} 링크에 쓴다 */
  categories?: string[];
  status: string;
  weekStart: string | null;
  models: string[];
  answersLatest: number;
  window4w: { from: string | null; to: string | null } | null;
  products: SnapshotProduct[];
}

export interface WeeklySnapshot {
  weekStart: string;
  collectedAt: string;
  source: string;
  questions: QuestionSnapshot[];
  failed: { slug: string; reason: string }[];
}

export function buildQuestionSnapshot(r: QuestionResult): QuestionSnapshot {
  const ok = r.responses.filter((x) => x.status === "ok");
  const latest = new Map<string, { answers: number; best: number | null }>();
  for (const resp of ok) {
    const seen = new Set<string>();
    for (const e of resp.entities) {
      if (seen.has(e.id)) continue;
      seen.add(e.id);
      const cur = latest.get(e.id) ?? { answers: 0, best: null };
      cur.answers += 1;
      if (e.rank !== null && (cur.best === null || e.rank < cur.best)) cur.best = e.rank;
      latest.set(e.id, cur);
    }
  }
  const four = new Map<string, { mentions: number; trials: number }>();
  for (const c of r.cells_4w?.cells ?? []) {
    const cur = four.get(c.entity_id) ?? { mentions: 0, trials: 0 };
    cur.mentions += c.mentions;
    cur.trials += c.trials;
    four.set(c.entity_id, cur);
  }
  const products = r.entities.map((e) => ({
    id: e.id,
    slug: e.slug,
    name: e.name,
    answersLatest: latest.get(e.id)?.answers ?? 0,
    bestRankLatest: latest.get(e.id)?.best ?? null,
    mentions4w: four.get(e.id)?.mentions ?? 0,
    trials4w: four.get(e.id)?.trials ?? 0,
  }));
  products.sort((a, b) => b.answersLatest - a.answersLatest || b.mentions4w - a.mentions4w || a.name.localeCompare(b.name, "ko"));
  return {
    slug: r.question.slug,
    text: r.question.text,
    topic: r.question.topic ?? null,
    intent: r.question.intent ?? null,
    categories: r.question.categories ?? [],
    status: r.question.status,
    weekStart: r.week_start,
    models: r.models.map((m) => m.model_id),
    answersLatest: ok.length,
    window4w: r.cells_4w ? { from: r.cells_4w.from_week, to: r.cells_4w.to_week } : null,
    products,
  };
}
