"use client";

import { useMemo } from "react";
import { intakeOfProduct } from "@/lib/nutrition/normalize";
import { project, type ProjectionRow } from "@/lib/nutrition/projection";
import { dailyReference, type Reference } from "@/lib/nutrition/reference";
import { NUTRIENT_LABEL, NUTRIENT_UNIT, emptyNutrients, type NutrientKey } from "@/lib/nutrition/types";
import type { AgeGroup, Sex } from "@/lib/plan/kdri";
import { levelOf, type Level } from "@/lib/plan/status";
import { mealNutrients, type Meal } from "@/lib/plan/meal";
import { displayName } from "@/lib/plan/recommend";
import type { AppProduct } from "@/lib/plan/types";

/** 차트에 그리는 순서: 추천의 기준인 나트륨부터. 콜레스테롤·트랜스지방은 아래 표에서만 */
const CHART_KEYS: NutrientKey[] = ["sodiumMg", "energyKcal", "proteinG", "carbG", "fatG", "satFatG", "sugarG", "fiberG"];
/** 많이 먹을수록 좋은 쪽(채우는 항목): 경고색을 쓰지 않는다 */
const FILL_KEYS: NutrientKey[] = ["proteinG", "fiberG"];

const nf = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 1 });
const num = (x: number, key: NutrientKey) => `${(NUTRIENT_UNIT[key] === "g" ? nf1 : nf).format(x)}${NUTRIENT_UNIT[key]}`;

/** 기준의 성격. 모두 상한이나 목표가 아니라서 값 옆에 함께 적는다 */
const TYPE_LABEL: Record<Reference["type"], string> = {
  EER: "평균 필요량",
  RNI: "권장량",
  AI: "충분량",
  AMDR: "적정 비율",
  CDRR: "위험 감소 기준",
  LIMIT: "권고 상한",
};

/** 상태: 색만으로 구분하지 않도록 늘 글자 라벨과 함께 쓴다 */
// 상한 항목은 결과 제목과 같은 단계(넉넉/빠듯/거의 없음/넘었어요, src/lib/plan/status.ts)를 쓴다
// 적정 범위 항목(탄수화물·지방)은 범위 아래/안/위
type Tone = Level | "채우는 중" | "권장량 이상" | "평균 필요량 이내" | "평균 필요량보다 많음" | "아직 범위 아래" | "적정 범위" | "none";
const TONE: Record<Tone, { bar: string; text: string }> = {
  넉넉: { bar: "#4f9a76", text: "text-[#24532d]" },
  빠듯: { bar: "#e0a21a", text: "text-[#6b4400]" },
  "거의 없음": { bar: "#dc3c3d", text: "text-ramen-deep" },
  넘었어요: { bar: "#b3261e", text: "text-ramen-deep" },
  "채우는 중": { bar: "#4a7fb0", text: "text-[#1f4a73]" },
  "권장량 이상": { bar: "#4f9a76", text: "text-[#24532d]" },
  "평균 필요량 이내": { bar: "#4f9a76", text: "text-[#24532d]" },
  "평균 필요량보다 많음": { bar: "#e0a21a", text: "text-[#6b4400]" },
  "아직 범위 아래": { bar: "#7c8f86", text: "text-ink-soft" },
  "적정 범위": { bar: "#4f9a76", text: "text-[#24532d]" },
  none: { bar: "transparent", text: "text-ink-soft" },
};

function toneOf(r: ProjectionRow): Tone {
  if (r.percent === null) return "none";
  if (FILL_KEYS.includes(r.key)) return r.percent >= 100 ? "권장량 이상" : "채우는 중";
  if (r.band) return r.band === "below" ? "아직 범위 아래" : r.band === "within" ? "적정 범위" : "넘었어요";
  const used = r.projected! / r.reference!.value!;
  // 열량은 집단의 평균 필요량이라 상한이 아니다. "빠듯"처럼 덜 먹으라는 말로 읽힐 표현을 쓰지 않는다
  if (r.key === "energyKcal") return used > 1 ? "평균 필요량보다 많음" : "평균 필요량 이내";
  return levelOf(used);
}

function refText(ref: Reference | null, key: NutrientKey) {
  if (!ref) return "기준 없음";
  if (ref.range) return `${nf.format(ref.range.min)}~${num(ref.range.max, key)}`;
  return ref.value === null ? "기준 없음" : `${num(ref.value, key)}${ref.type !== "LIMIT" ? "" : key === "sugarG" ? " 이내" : " 미만"}`;
}

/**
 * 하루 참고 기준 대비 섭취량: 컵라면 1개, 한 끼를 고르면 그 위에 이어 붙인다. 계산은 src/lib/nutrition, 여기는 그리기만.
 * 막대 길이 = 기준 대비 %(100%에서 멈추고, 넘으면 숫자와 라벨로 알린다). 범위 기준은 위쪽 끝 대비.
 */
export function NutrientChart({ ramen, sex, age, meal }: { ramen: AppProduct | null; sex: Sex | null; age: AgeGroup | null; meal: Meal | null }) {
  const rows = useMemo(() => {
    const ref = sex && age ? dailyReference(sex, age) : null;
    const eaten = ramen?.nutrition ? intakeOfProduct(ramen.nutrition).values : null;
    const all = project(eaten ?? emptyNutrients(), eaten && meal ? mealNutrients(meal) : null, ref ?? (Object.fromEntries(CHART_KEYS.map((k) => [k, null])) as never));
    return all.map((r) => ({ ...r, recorded: eaten ? r.recorded : null, percent: eaten && ref ? r.percent : null }));
  }, [ramen, sex, age, meal]);
  const ready = Boolean(ramen && sex && age);
  const added = ready && meal ? [meal.base, meal.main, meal.side].flatMap((i) => (i ? [displayName(i.name)] : [])) : null;

  return (
    <section className="rounded-3xl border border-line/25 bg-surface p-4 sm:p-7" aria-labelledby="chart-title" data-testid="nutrient-chart">
      <div className="mb-3 flex sm:mb-5 flex-wrap items-baseline justify-between gap-2">
        <h3 id="chart-title" className="text-xl font-black">
          {added ? "컵라면에 이 한 끼를 더하면" : "컵라면 먹은 뒤 하루 영양"}
        </h3>
        {added ? (
          <p className="flex gap-4 text-sm">
            <span><span className="mr-1 inline-block h-3 w-3 rounded-sm bg-ramen align-middle" />먹은 라면</span>
            <span><span className="mr-1 inline-block h-3 w-3 rounded-sm bg-sun align-middle" />고른 한 끼</span>
          </p>
        ) : (
          <p className="text-sm text-ink-soft">하루 참고 기준 대비 섭취량</p>
        )}
        {added && <p className="w-full font-bold" data-testid="chart-meal">{added.join(" + ")}</p>}
      </div>
      <ul className="space-y-3 sm:space-y-4">
        {CHART_KEYS.map((key) => {
          const r = rows.find((x) => x.key === key)!;
          // 한 끼에 값이 없는 항목은 라면만 그리고, 모른다고 적는다
          const mealUnknown = Boolean(added) && r.recorded !== null && r.candidate === null;
          const tone = toneOf(r);
          const shown = mealUnknown ? r.recorded : r.projected;
          // 범위 항목은 위쪽 끝의 125%까지를 막대 전체로 잡아, 범위 띠와 그 위(넘은 구간)가 함께 보이게 한다
          const range = r.reference?.range ?? null;
          const scale = range ? range.max * 1.25 : null;
          const full = scale ?? r.reference?.value ?? null;
          const widthOf = (x: number | null) => (x === null || !full || !ready ? 0 : Math.min(100, (x / full) * 100));
          const ramenWidth = widthOf(r.recorded);
          const mealWidth = added && !mealUnknown ? widthOf(shown) - ramenWidth : 0;
          const valueText = (x: number) => (range || !r.reference?.value ? num(x, key) : `${nf.format((x / r.reference.value) * 100)}%`);
          const band = range && scale ? { left: (range.min / scale) * 100, width: ((range.max - range.min) / scale) * 100 } : null;
          const max = range?.max ?? r.reference?.value ?? null;
          const excess = ready && shown !== null && max !== null && !FILL_KEYS.includes(key) ? shown - max : 0;
          const detail =
            r.recorded === null || shown === null
              ? ready
                ? "아직 확인한 값이 없어요(0g이라는 뜻은 아니에요)"
                : "—"
              : range
                ? `${num(shown, key)} · 적정 범위 ${refText(r.reference, key)}`
                : `${num(shown, key)} / ${refText(r.reference, key)}`;
          return (
            <li key={key} title={r.reference ? `${NUTRIENT_LABEL[key]} 기준: ${refText(r.reference, key)} (${TYPE_LABEL[r.reference.type]} · ${r.reference.basis})` : undefined}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-bold">{NUTRIENT_LABEL[key]}</p>
                <p className="shrink-0 text-right">
                  {tone !== "none" && <span className={`mr-2 text-sm font-bold ${TONE[tone].text}`}>{tone}</span>}
                  {ready && r.recorded === null && <span className="mr-2 text-sm font-bold text-ink-soft">정보 없음</span>}
                  {mealUnknown && <span className="mr-2 text-sm font-bold text-ink-soft">한 끼 정보 없음 · 라면만</span>}
                  {added && !mealUnknown && r.recorded !== null && (
                    <span className="mr-1 text-sm tabular-nums text-ink-soft">
                      <span className="sr-only">라면만 </span>
                      {valueText(r.recorded)} <span aria-hidden="true">→</span>
                      <span className="sr-only">, 한 끼를 더하면</span>{" "}
                    </span>
                  )}
                  <span className="text-lg font-black tabular-nums">{!ready || shown === null ? "—" : valueText(shown)}</span>
                </p>
              </div>
              <p className="mb-1 text-sm leading-snug text-ink-soft sm:mb-1.5">
                {detail}
                {ready && r.recorded !== null && r.reference && !range && <span className="text-xs"> ({TYPE_LABEL[r.reference.type]})</span>}
                {excess > 0 && <strong className="text-ramen-deep"> · {num(excess, key)} 더 많음</strong>}
              </p>
              <div className="relative h-3 overflow-hidden rounded-full bg-paper-deep" aria-hidden="true">
                {band && <div className="absolute inset-y-0 border-x-2 border-[#4f9a76] bg-[#cfe7d8]" style={{ left: `${band.left}%`, width: `${band.width}%` }} />}
                <div className="relative flex h-full">
                  <div className={`h-full transition-[width] duration-500 ${mealWidth > 0 ? "rounded-l-full" : "rounded-full"}`} style={{ width: `${ramenWidth}%`, background: added ? "var(--ramen)" : TONE[tone].bar }} />
                  <div className="h-full rounded-r-full bg-sun transition-[width] duration-500" style={{ width: `${mealWidth}%` }} />
                </div>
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
        막대는 100%에서 멈추지만 숫자는 실제 값 그대로예요. 탄수화물·지방의 초록 띠는 하루 열량 중 적당한 비율(탄수화물 50~65%, 지방 15~30%)이에요. {added ? "라면과 한 끼만 더한 값이라 나머지 끼니는 들어 있지 않아요. 음식 하나라도 확인한 값이 없으면 그 항목은 라면만 보여 줘요." : "하루 전체 기준이라 라면 한 개만 먹은 지금은 범위 아래인 게 자연스러워요. 단백질·식이섬유는 채우는 기준(권장량·충분량)이라 파란색이에요."} 기준은 2025 한국인 영양소 섭취기준(저활동)의 나이대·성별 참고값이에요. 사람마다 필요한 양은 다르고, 의료적 처방이 아니에요.
      </p>
    </section>
  );
}
