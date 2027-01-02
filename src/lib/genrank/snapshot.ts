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
  /**
   * 4주 집계를 이번 주와 직전 3주로 나눠 견줄 수 있는지: 이번 주로 끝나는 네 주이고, 이번 주에 답한 모델이 모두 네 주에 한 번씩 답했으며,
   * 이번 주 언급이 집계에 다 들어 있다. 이 항목이 없던 때 만든 스냅샷에는 없고, 그러면 견주지 않는다
   */
  even4w?: boolean;
  products: SnapshotProduct[];
}

export interface WeeklySnapshot {
  weekStart: string;
  collectedAt: string;
  source: string;
  questions: QuestionSnapshot[];
  failed: { slug: string; reason: string }[];
}

const WEEKS = 4;

function isEven4w(r: QuestionResult, latest: Map<string, { answers: number }>, four: Map<string, { mentions: number }>): boolean {
  const c = r.cells_4w;
  if (!c?.from_week || !c.cells.length || c.to_week !== r.week_start) return false;
  if (Date.parse(c.to_week!) - Date.parse(c.from_week) !== (WEEKS - 1) * 7 * 86_400_000) return false;
  const now = r.responses.filter((x) => x.status === "ok").map((x) => x.model_id);
  const counted = new Set(c.cells.map((x) => x.model_id));
  if (new Set(now).size !== now.length || counted.size !== now.length || !now.every((m) => counted.has(m))) return false;
  return c.cells.every((x) => x.trials === WEEKS) && [...latest].every(([id, { answers }]) => (four.get(id)?.mentions ?? 0) >= answers);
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
    even4w: isEven4w(r, latest, four),
    products,
  };
}
