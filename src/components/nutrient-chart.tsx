"use client";

import { useMemo } from "react";
import { intakeOfProduct } from "@/lib/nutrition/normalize";
import { project, type ProjectionRow } from "@/lib/nutrition/projection";
import { dailyReference, type Reference } from "@/lib/nutrition/reference";
import { NUTRIENT_LABEL, NUTRIENT_UNIT, emptyNutrients, type NutrientKey } from "@/lib/nutrition/types";
import type { AgeGroup, Sex } from "@/lib/plan/kdri";
import { levelOf, type Level } from "@/lib/plan/status";
import type { AppProduct } from "@/lib/plan/types";

/** 차트에 그리는 순서. 콜레스테롤·트랜스지방은 아래 표에서만 */
const CHART_KEYS: NutrientKey[] = ["energyKcal", "carbG", "proteinG", "fatG", "satFatG", "sodiumMg", "sugarG", "fiberG"];
/** 많이 먹을수록 좋은 쪽(채우는 항목): 경고색을 쓰지 않는다 */
const FILL_KEYS: NutrientKey[] = ["proteinG", "fiberG"];

const nf = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 1 });
const num = (x: number, key: NutrientKey) => `${(NUTRIENT_UNIT[key] === "g" ? nf1 : nf).format(x)}${NUTRIENT_UNIT[key]}`;

const TYPE_LABEL: Record<Reference["type"], string> = {
  EER: "필요추정량",
  RNI: "권장섭취량",
  AI: "충분섭취량",
  AMDR: "적정비율",
  CDRR: "만성질환위험감소섭취량",
  LIMIT: "상한",
};

/** 상태: 색만으로 구분하지 않도록 늘 글자 라벨과 함께 쓴다 */
// 상한 항목은 결과 제목과 같은 단계(넉넉/빠듯/거의 없음/넘었어요, src/lib/plan/status.ts)를 쓴다
// 적정 범위 항목(탄수화물·지방)은 범위 아래/안/위
type Tone = Level | "채우는 중" | "다 채움" | "아직 범위 아래" | "적정 범위" | "none";
const TONE: Record<Tone, { bar: string; text: string }> = {
  넉넉: { bar: "#4f9a76", text: "text-[#24532d]" },
  빠듯: { bar: "#e0a21a", text: "text-[#6b4400]" },
  "거의 없음": { bar: "#dc3c3d", text: "text-ramen-deep" },
  넘었어요: { bar: "#b3261e", text: "text-ramen-deep" },
  "채우는 중": { bar: "#4a7fb0", text: "text-[#1f4a73]" },
  "다 채움": { bar: "#4f9a76", text: "text-[#24532d]" },
  "아직 범위 아래": { bar: "#7c8f86", text: "text-ink-soft" },
  "적정 범위": { bar: "#4f9a76", text: "text-[#24532d]" },
  none: { bar: "transparent", text: "text-ink-soft" },
};

function toneOf(r: ProjectionRow): Tone {
  if (r.percent === null) return "none";
  if (FILL_KEYS.includes(r.key)) return r.percent >= 100 ? "다 채움" : "채우는 중";
  if (r.band) return r.band === "below" ? "아직 범위 아래" : r.band === "within" ? "적정 범위" : "넘었어요";
  return levelOf(r.percent / 100);
}

function refText(ref: Reference | null, key: NutrientKey) {
  if (!ref) return "기준 없음";
  if (ref.range) return `${nf.format(ref.range.min)}~${num(ref.range.max, key)}`;
  return ref.value === null ? "기준 없음" : `${num(ref.value, key)}${ref.type === "LIMIT" ? " 미만" : ""}`;
}

/**
 * 하루 참고 기준 대비 기록된 섭취량(지금은 컵라면 1개). 계산은 src/lib/nutrition, 여기는 그리기만.
 * 막대 길이 = 기준 대비 %(100%에서 멈추고, 넘으면 숫자와 라벨로 알린다). 범위 기준은 위쪽 끝 대비.
 */
export function NutrientChart({ ramen, sex, age }: { ramen: AppProduct | null; sex: Sex | null; age: AgeGroup | null }) {
  const rows = useMemo(() => {
    const ref = sex && age ? dailyReference(sex, age) : null;
    const eaten = ramen?.nutrition ? intakeOfProduct(ramen.nutrition).values : null;
    const all = project(eaten ?? emptyNutrients(), null, ref ?? (Object.fromEntries(CHART_KEYS.map((k) => [k, null])) as never));
    return all.map((r) => ({ ...r, recorded: eaten ? r.recorded : null, percent: eaten && ref ? r.percent : null }));
  }, [ramen, sex, age]);
  const ready = Boolean(ramen && sex && age);

  return (
    <section className="rounded-3xl border border-line/25 bg-surface p-5 sm:p-7" aria-labelledby="chart-title" data-testid="nutrient-chart">
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="chart-title" className="text-xl font-black">
          컵라면 먹은 뒤 하루 영양
        </h3>
        <p className="text-sm text-ink-soft">하루 참고 기준 대비 기록된 섭취량</p>
      </div>
      <ul className="space-y-4">
        {CHART_KEYS.map((key) => {
          const r = rows.find((x) => x.key === key)!;
          const tone = toneOf(r);
          // 범위 항목은 위쪽 끝의 125%까지를 막대 전체로 잡아, 범위 띠와 그 위(넘은 구간)가 함께 보이게 한다
          const range = r.reference?.range ?? null;
          const scale = range ? range.max * 1.25 : null;
          const width = r.percent === null ? 0 : range && scale && r.projected !== null ? Math.min(100, (r.projected / scale) * 100) : Math.min(100, r.percent);
          const band = range && scale ? { left: (range.min / scale) * 100, width: ((range.max - range.min) / scale) * 100 } : null;
          const detail =
            r.recorded === null
              ? ready
                ? "제품 DB에 값이 없어요(0g이라는 뜻은 아니에요)"
                : "—"
              : range
                ? `${num(r.recorded, key)} · 적정 범위 ${refText(r.reference, key)}`
                : `${num(r.recorded, key)} / ${refText(r.reference, key)}`;
          return (
            <li key={key} title={r.reference ? `${NUTRIENT_LABEL[key]} 기준: ${refText(r.reference, key)} (${TYPE_LABEL[r.reference.type]} · ${r.reference.basis})` : undefined}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3">
                <p className="min-w-0">
                  <span className="font-bold">{NUTRIENT_LABEL[key]}</span>
                  <span className="ml-2 text-sm text-ink-soft">{detail}</span>
                </p>
                <p className="shrink-0 text-right">
                  {tone !== "none" && <span className={`mr-2 text-sm font-bold ${TONE[tone].text}`}>{tone}</span>}
                  {ready && r.recorded === null && <span className="mr-2 text-sm font-bold text-ink-soft">정보 없음</span>}
                  <span className="text-lg font-black tabular-nums">{r.percent === null ? "—" : range && r.projected !== null ? num(r.projected, key) : `${nf.format(r.percent)}%`}</span>
                </p>
              </div>
              <div className="relative h-3 overflow-hidden rounded-full bg-paper-deep" aria-hidden="true">
                {band && <div className="absolute inset-y-0 border-x-2 border-[#4f9a76] bg-[#cfe7d8]" style={{ left: `${band.left}%`, width: `${band.width}%` }} />}
                <div className="relative h-full rounded-full transition-[width] duration-500" style={{ width: `${width}%`, background: TONE[tone].bar }} />
              </div>
              {band && (
                <p className="relative mt-1 h-4 text-xs font-bold text-[#24532d]" aria-hidden="true">
                  <span className="absolute" style={{ left: `${band.left}%` }}>
                    적정 범위
                  </span>
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-5 text-xs text-ink-soft">
        막대는 100%에서 멈춰요. 탄수화물·지방의 초록 띠는 하루 열량 중 적당한 비율(탄수화물 50~65%, 지방 15~30%)이에요. 하루 전체 기준이라 라면 한 개만 먹은 지금은 범위 아래인 게 자연스러워요. 단백질·식이섬유는 채울수록 좋은 항목이라 파란색이에요. 기준은 2025 한국인 영양소 섭취기준(저활동), 나이대·성별 평균이며 의료적 처방이 아니에요.
      </p>
    </section>
  );
}
