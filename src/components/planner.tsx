"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { displayName, eatRamen } from "@/lib/plan/recommend";
import { MEAL_STYLES, basicMeals, chooseMeal, countWithin, evaluateMeal, leftSodium, mealOptions, mealState, pickMeal, picksOf, planMeals, reroll, swapBasic, swapSlot, type MealContext, type MealPicks } from "@/lib/plan/meal";
import type { AppData, AppProduct, MealItem, MealSlot, MealStyle } from "@/lib/plan/types";
import { AGE_LABEL, dailyTargets, type AgeGroup, type DailyTargets, type Range, type Sex } from "@/lib/plan/kdri";
import { lowCalorieFinding, sizePairs, type LowCalorieFinding, type SizePair } from "@/lib/plan/discovery";
import { nutrientStatus } from "@/lib/plan/status";
import { mealCard } from "@/lib/plan/meal-card";
import { amountOf, checkedCount, mealItems, shoppingList, type Checked } from "@/lib/plan/shopping";
import { freshOffers, type FreshOffer } from "@/lib/plan/fresh";
import { addRecent, addSeen, addTray, dropTray, seenBefore, toTray, trayId, MAX_TRAYS, type SavedTray, type TrayCheck } from "@/lib/keep/records";
import { Cup, Lid, lidName } from "./cup-art";
import { CupBar } from "./cup-bar";
import { CupPicker, colorOf } from "./cup-picker";
import { MealChoices, MealSources, MealTray, NoMeal, slotLabel } from "./meal-builder";
import { FreshMeal } from "./fresh-meal";
import { MealKit } from "./meal-kit";
import { CupCompare, FINDING_ID, FindingTeaser, SizeFinding } from "./discovery";
import { NutrientChart } from "./nutrient-chart";
import { useShake } from "./use-shake";
import type { Drawn } from "./tray-draw";
import { EntityLink, GenRankLink, NutritionSource, SourceGroup, mentionData } from "./genrank-link";
import { KEEP_NOTICE, MyRecords } from "./my-records";
import { FitToMe, ProductHead, ProductMore, SEX_LABEL, shortFacts } from "./product-panel";
import { updateRecords, useRecords, useRecordsAtOpen } from "./use-records";
import { genrankEntityUrl, genrankQuestionUrl } from "@/lib/genrank/links";
import { dailyReference } from "@/lib/nutrition/reference";
import { cupFromHash, pagePath } from "@/lib/pages/catalog";
import { ReadyNotice } from "./ready-notice";
import { SafeArea } from "./safe-area";

const nf = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });
const mg = (v: number | null | undefined) => (v === null || v === undefined ? "정보 없음" : `${nf.format(v)}mg`);

const nf1 = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 1 });

const fmt = (n: number, unit: string) => `${(unit === "g" ? nf1 : nf).format(n)}${unit}`;
const fmtRange = (r: Range, unit: string) => `${nf.format(r.min)}~${nf.format(r.max)}${unit}`;

/** 라면 1개 · 하루 기준(2025 한국인 영양소 섭취기준) · 남은 하루. 당류 제외 8개 항목 */
/** 항목·순서는 위 차트(nutrient-chart.tsx CHART_KEYS)와 같게 둔다 */
function RemainingTable({ p, t, fiberAiG }: { p: AppProduct | null; t: DailyTargets | null; fiberAiG: number | null }) {
  // 고르기 전에는 항목만 보이고 값은 "—". 나이대·성별을 고르면 하루 기준, 컵라면까지 고르면 남은 양이 채워진다
  const v = p?.nutrition?.perPackage ?? null;
  const dash = "—";
  type Left = { text: string; over?: boolean };
  const excess = (x: number, max: number, unit: string): Left => ({ text: `${fmt(x - max, unit)} 넘었어요`, over: true });
  const under = (max: number, unit: string, word = "이내") => (x: number): Left => (x > max ? excess(x, max, unit) : { text: `${fmt(max - x, unit)} ${word}` });
  const range = (r: Range, unit: string) => (x: number): Left =>
    x > r.max ? excess(x, r.max, unit) : { text: `${nf.format(Math.max(0, r.min - x))}~${nf.format(r.max - x)}${unit}` };
  const specs: { label: string; key: string; unit: string; target: (t: DailyTargets) => string | null; left: (x: number, t: DailyTargets) => Left }[] = [
    { label: "열량", key: "energyKcal", unit: "kcal", target: (t) => `${nf.format(t.energyKcal)}kcal`, left: (x, t) => (x > t.energyKcal ? { text: `평균 필요량보다 ${nf.format(x - t.energyKcal)}kcal 많아요` } : { text: `약 ${nf.format(t.energyKcal - x)}kcal` }) },
    { label: "탄수화물", key: "carbG", unit: "g", target: (t) => fmtRange(t.carbG, "g"), left: (x, t) => range(t.carbG, "g")(x) },
    { label: "단백질", key: "proteinG", unit: "g", target: (t) => `${nf.format(t.proteinG)}g 권장`, left: (x, t) => (x >= t.proteinG ? { text: "권장량 이상" } : { text: `권장량까지 ${fmt(t.proteinG - x, "g")}` }) },
    { label: "지방", key: "fatG", unit: "g", target: (t) => fmtRange(t.fatG, "g"), left: (x, t) => range(t.fatG, "g")(x) },
    { label: "포화지방", key: "satFatG", unit: "g", target: (t) => `${fmt(t.satFatGMax, "g")} 미만`, left: (x, t) => under(t.satFatGMax, "g", "미만")(x) },
    { label: "나트륨", key: "sodiumMg", unit: "mg", target: (t) => `${nf.format(t.sodiumMgMax)}mg`, left: (x, t) => under(t.sodiumMgMax, "mg")(x) },
    // 총당류: 에너지의 20% 이내(요약표 xi쪽) → g
    { label: "당류", key: "sugarG", unit: "g", target: (t) => `${nf.format(Math.round((t.energyKcal * 0.2) / 4))}g 이내`, left: (x, t) => under(Math.round((t.energyKcal * 0.2) / 4), "g")(x) },
    // 식이섬유: 충분섭취량(요약표 xii쪽). DB에 값이 없는 제품이 많다
    { label: "식이섬유", key: "fiberG", unit: "g", target: () => (fiberAiG === null ? null : `${nf.format(fiberAiG)}g 충분`), left: (x) => (fiberAiG === null ? { text: "-" } : x >= fiberAiG ? { text: "충분섭취량 이상" } : { text: `충분섭취량까지 ${fmt(fiberAiG - x, "g")}` }) },
  ];
  const rows = specs.map((sp) => {
    const x = v ? (v as unknown as Record<string, number | null | undefined>)[sp.key] : undefined;
    const eaten = !v ? dash : x === null || x === undefined ? "정보 없음" : fmt(x, sp.unit);
    const target = !t ? dash : (sp.target(t) ?? "기준 없음");
    let left: Left = { text: dash };
    if (v && t) left = x === null || x === undefined ? { text: "계산 못 함" } : sp.left(x, t);
    return { label: sp.label, eaten, target, left: left.text, over: left.over };
  });
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[22rem] border-collapse text-left" data-testid="nutrition-table">
        <caption className="mb-2 text-left font-bold">하루 기준과 남은 양</caption>
        <thead>
          <tr className="border-b-2 border-ink text-sm">
            <th scope="col" className="py-2 pr-3">항목</th>
            <th scope="col" className="py-2 pr-3 text-right">라면 1개</th>
            <th scope="col" className="py-2 pr-3 text-right">하루 기준</th>
            <th scope="col" className="py-2 text-right">남은 하루</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-b border-line/30">
              <th scope="row" className="py-2 pr-3 font-normal">{r.label}</th>
              <td className="py-2 pr-3 text-right font-bold">{r.eaten}</td>
              <td className="py-2 pr-3 text-right">{r.target}</td>
              <td className={`py-2 text-right font-bold ${r.over ? "text-ramen-deep" : ""}`}>{r.left}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 「AI 추천과 영양값을 이어 보니」의 예시 숫자: 이번 주 데이터의 신라면 큰사발 ÷ 19~29세 여성 나트륨 기준. 데이터에 없으면 null */
function heroExampleOf(data: AppData) {
  const id = data.ramen.find((r) => data.products[r]?.name === "신라면 큰사발");
  const sodiumMg = id ? data.products[id].nutrition?.perPackage?.sodiumMg : null;
  if (!id || sodiumMg == null) return null;
  const targetMg = dailyTargets("female", "19-29").sodiumMgMax;
  return { name: "신라면 큰사발", sodiumMg, targetMg, share: Math.round((sodiumMg / targetMg) * 100), genrank: data.products[id].genrank };
}

/**
 * 컵라면을 고른 뒤 식판이 보이는 자리로 바로 옮긴다(움직임 없이, 기다리지 않게).
 * 휴대폰: 고른 컵과 식판이 화면 맨 위에 온다. 큰 화면: 접힌 진열대를 되도록 남기면서 식판이 다 보이는 데까지만.
 */
function showSeat() {
  const seat = document.getElementById("product-step");
  if (!seat) return;
  if (!window.matchMedia("(min-width: 1024px)").matches) {
    document.getElementById("product")?.focus({ preventScroll: true });
    seat.scrollIntoView({ behavior: "instant", block: "start" });
    return;
  }
  const shelf = document.querySelector("[data-testid=cup-picker]")!.getBoundingClientRect().top - 76;
  const want = Math.min((seat.querySelector("[data-tray]") ?? seat).getBoundingClientRect().bottom + 16 - window.innerHeight, seat.getBoundingClientRect().top - 76);
  const by = Math.max(Math.min(shelf, 0), want);
  if (shelf < 0 || by > 0) window.scrollBy({ top: by, behavior: "instant" });
}

/** 컵이 화면에 보이면 뚜껑이 한 번 열린다. 기다리게 하지 않고, 한 번 연 컵은 다시 골라도 열린 채로 보여 준다 */
function useLid(ramenId: string | null, seen: boolean) {
  const [opened, setOpened] = useState<string[]>([]);
  const [last, setLast] = useState<string | null>(null);
  const opening = ramenId !== null && opened.includes(ramenId);
  useEffect(() => {
    if (!ramenId || !seen || opening) return;
    const timer = setTimeout(() => {
      setOpened((list) => [...list, ramenId]);
      setLast(ramenId);
    }, 200);
    return () => clearTimeout(timer);
  }, [ramenId, seen, opening]);
  return { opening, still: opening && last !== ramenId, forget: () => setLast(null) };
}

/** 지금 화면에 보이는 것들. 고정 머리글에 가린 부분은 보이지 않는 것으로 친다 */
function useInView<K extends string>(refs: Record<K, React.RefObject<HTMLElement | null>>, shown: boolean) {
  const [inView, setInView] = useState<Partial<Record<K, boolean>>>({});
  const latest = useRef(refs);
  useEffect(() => {
    const parts = (Object.entries(latest.current) as [K, React.RefObject<HTMLElement | null>][]).map(([key, ref]) => [key, ref.current] as const);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const key = parts.find(([, el]) => el === e.target)![0];
          setInView((v) => ({ ...v, [key]: e.isIntersecting }));
        }
      },
      { rootMargin: "-80px 0px 0px" },
    );
    for (const [, el] of parts) if (el) io.observe(el);
    return () => io.disconnect();
  }, [shown]);
  return inView;
}

/** 결과 맨 아래: 지금 컵 ⇄ 다른 컵. 누르면 컵라면부터 다시 고른다 */
function TryAnother({ name, color, onClick }: { name: string; color: string; onClick: () => void }) {
  const lid = lidName(name);
  return (
    <div className="noodle-bg flex flex-col items-center gap-5 rounded-3xl p-6 text-center sm:p-8 lg:flex-row lg:gap-8 lg:text-left" data-testid="try-another">
      <div className="flex items-center gap-3 sm:gap-4" aria-hidden="true">
        <div className="-rotate-6">
          <Lid color={color} main={lid.main} sub={lid.sub} size={96} />
        </div>
        <svg viewBox="0 0 32 28" className="w-8 text-ramen-deep" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 8 H28 M22 2 L28 8 L22 14 M29 20 H4 M10 14 L4 20 L10 26" />
        </svg>
        <div className="flex h-24 w-24 rotate-6 items-center justify-center rounded-full border-[3px] border-dashed border-ramen-deep bg-white/55 text-4xl font-black text-ramen-deep">?</div>
      </div>
      <div className="lg:flex-1">
        <h3 className="text-2xl font-black text-ramen-deep">다른 컵라면이었다면?</h3>
        <p className="mt-1 text-[#3d2410]">먹는 방식과 고른 기준은 그대로 두고, 컵라면만 바꿔 볼 수 있어요.</p>
      </div>
      <button
        type="button"
        onClick={onClick}
        className="w-full rounded-2xl bg-ramen px-7 py-4 text-lg font-black text-on-ramen shadow-[0_5px_0_var(--ramen-deep)] transition active:translate-y-1 active:shadow-none sm:w-auto"
      >
        다른 컵라면 고르기 ↑
      </button>
    </div>
  );
}

/** AI 답변을 읽고 센 것. 질문이 다음 끼니를 묻지 않았으므로 접어 둔 참고로만 보여 준다 */
function AiInsight({ insight, data }: { insight: NonNullable<AppData["insight"]>; data: AppData }) {
  return (
    <details className="rounded-2xl border-2 border-line/30 px-4 py-1 text-sm" data-testid="ai-insight">
      <summary className="cursor-pointer font-bold">
        라면을 추천한 AI 답 {insight.answers}개 중 다음 끼니까지 말한 답은 {insight.nextMealAnswers}개
      </summary>
      <div className="space-y-2 pb-3">
        <p>
          아래 질문에 대한 AI 답변을 모두 읽고, 라면을 먹은 뒤 다음 끼니에 무엇을 먹을지 말한 답을 셌어요. 국물을 남기거나 달걀을 곁들이라는 말은 세지 않았어요. 질문이 다음 끼니를 묻지 않았기 때문에, AI가 몰라서 말하지 않았다는 뜻은 아니에요.
        </p>
        <ul className="space-y-1">
          {insight.questions.map((slug) => (
            <li key={slug}>
              <GenRankLink href={genrankQuestionUrl(slug)}>「{data.questions[slug].text}」</GenRankLink> 답 {data.questions[slug].answers}개
            </li>
          ))}
        </ul>
        <p>출처: GenRank.com, {data.weekStart} 주 측정</p>
      </div>
    </details>
  );
}

/** 두 데이터를 이어 찾은 사실과 예시 숫자의 근거. 첫 화면의 한 줄(FindingTeaser)이 여기로 잇는다 */
function Findings({ data, pairs, low }: { data: AppData; pairs: SizePair[]; low: LowCalorieFinding | null }) {
  const example = useMemo(() => heroExampleOf(data), [data]);
  return (
    <section id={FINDING_ID} tabIndex={-1} aria-labelledby="finding-title" className="mx-auto max-w-7xl space-y-4 px-4 pb-8 outline-none sm:px-6 lg:px-10" data-testid="findings">
      <h2 id="finding-title" className="text-2xl font-black">AI 추천과 영양값을 이어 보니</h2>
      <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-6">
        <SizeFinding data={data} pairs={pairs} low={low} />
        <div className="space-y-4">
          {data.insight && <AiInsight insight={data.insight} data={data} />}
          {example && (
            <p className="text-sm text-ink-soft" data-testid="hero-basis">
              예를 들어 {example.name} 하나는 19~29세 여성 하루 나트륨 참고 기준의 {example.share}%예요: 나트륨 {mg(example.sodiumMg)} ÷ 19~29세 여성 하루 기준 {mg(example.targetMg)} · 식약처 영양DB ·{" "}
              {example.genrank.map((g) => (
                <GenRankLink key={g.slug} href={genrankEntityUrl(g.slug)}>
                  GenRank {g.name}
                </GenRankLink>
              ))}{" "}
              {data.weekStart} 주
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

/** 고른 컵라면이 이번 주 어떤 GenRank 질문에서 몇 개 답변에 추천됐는지 + GenRank 제품 페이지 */
function RamenSources({ p, data }: { p: AppProduct; data: AppData }) {
  const ms = [...p.mentions].sort((a, b) => b.answers - a.answers);
  const others = p.genrank.filter((g) => !ms.some((m) => m.entity.slug === g.slug));
  return (
    <div className="space-y-1.5 text-sm" data-testid="ramen-sources">
      {ms.length > 0 ? (
        <>
          <SourceGroup data={data} questions={ms.map((m) => m.slug)} />
          <ul className="space-y-1">
            {ms.map((m) => (
              <li key={m.slug} {...mentionData(m)}>
                <GenRankLink href={genrankQuestionUrl(m.slug)}>「{data.questions[m.slug]?.text ?? m.slug}」</GenRankLink> AI 답변 {data.questions[m.slug]?.answers ?? "?"}개 중 <strong>{m.answers}개</strong> · <EntityLink data={data} entity={m.entity} />
              </li>
            ))}
          </ul>
          <p className="text-ink-soft">
            AI가 말한 이름으로 센 수예요. 컵 크기까지 고른 추천은 아니에요.
            {others.length > 0 && <> 이 컵에 이은 다른 이름: {others.map((g, i) => <span key={g.slug}>{i > 0 && ", "}<EntityLink data={data} entity={g} /></span>)}</>}
          </p>
        </>
      ) : (
        <p className="text-ink-soft">
          {data.weekStart} 주 GenRank 측정에는 추천 기록이 없어요.
          {others.length > 0 && <> 이 컵에 이은 이름: {others.map((g, i) => <span key={g.slug}>{i > 0 && ", "}<EntityLink data={data} entity={g} /></span>)}</>}
        </p>
      )}
      {p.nutrition && <NutritionSource>DB 「{p.nutrition.dbName}」{p.nutrition.updatedAt && ` (${p.nutrition.updatedAt} 수정)`}</NutritionSource>}
    </div>
  );
}

const pct = (used: number | undefined) => (used === undefined ? "정보 없음" : `${Math.round(used * 100)}%`);

/** "○○으로/로": 받침이 없거나 ㄹ받침이면 "로" */
const withJosa = (word: string) => {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  const jong = c >= 0 && c <= 11171 ? c % 28 : 0;
  return jong === 0 || jong === 8 ? "로" : "으로";
};

/** 받침이 있으면 "을", 없으면 "를" */
const objectJosa = (word: string) => {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0 ? "을" : "를";
};

/** 고르기부터 결과까지. 그리다 오류가 나도 소식, 영양정보 링크, 출처는 그대로 남는다 */
export function Planner({ data }: { data: AppData }) {
  return (
    <SafeArea
      heading="h1"
      className="mx-auto max-w-3xl px-4 py-8 sm:px-6"
      title="고르기 화면을 보여 드리지 못했어요"
      note={
        <>
          <p>화면을 그리다 문제가 생겼어요. 컵라면과 영양 자료는 그대로 있고, 아래의 영양정보 페이지도 볼 수 있어요.</p>
          <p>다시 시도하면 컵라면부터 다시 골라 주세요.</p>
        </>
      }
      actions={<Link href={pagePath.cups()} className="inline-flex min-h-11 items-center font-bold underline underline-offset-2">컵라면 영양정보 보기</Link>}
    >
      <PlannerScreen data={data} />
    </SafeArea>
  );
}

function PlannerScreen({ data }: { data: AppData }) {
  const pairs = useMemo(() => sizePairs(data), [data]);
  const low = useMemo(() => lowCalorieFinding(data), [data]);
  const { records, state: keepState } = useRecords();
  // 나이대·성별: 이번에 고른 것이 먼저고, 없으면 사용자가 기억하기로 한 것. 둘 다 없으면 짐작하지 않고 비워 둔다
  const [pickedSex, setSex] = useState<Sex | null>(null);
  const [pickedAge, setAge] = useState<AgeGroup | null>(null);
  const [unfolded, setUnfolded] = useState(false);
  // 「내 기준으로 맞추기」를 펼쳤는지
  const [fitting, setFitting] = useState(false);
  const [wantRemember, setWantRemember] = useState(false);
  const sex = pickedSex ?? records.reference?.sex ?? null;
  const age = pickedAge ?? records.reference?.age ?? null;
  const targets = useMemo(() => (sex && age ? dailyTargets(sex, age) : null), [sex, age]);
  const [ramenId, setRamenId] = useState<string | null>(null);
  // 먹는 방식: 이번에 고른 것이 먼저고, 없으면 기억하기로 한 것, 그것도 없으면 「간단히 차려 먹을래」
  const [pickedStyle, setStyle] = useState<MealStyle | null>(null);
  const style = pickedStyle ?? records.style ?? "simple";
  // 저장한 식판을 펼친 것이면, 기준을 나중에 골라도 그 식판을 그대로 둔다
  const [reopened, setReopened] = useState(false);
  // 「다른 것」·「다시 뽑기」로 정해진 한 끼. 조건이 바뀌면 비워서 새 조건으로 다시 고른다
  const [picks, setPicks] = useState<MealPicks>({});
  // 이번 조건에서 나온 음식(오래된 것부터). 다시 뽑기와 「다른 것」에서 뒤로 미룬다
  const [recent, setRecent] = useState<string[]>([]);
  // 컵이나 방식을 고를 때까지 본 메인(오래된 것부터). 고를 때만 바꿔서, 지금 식판을 본 것으로 적어도 식판이 바뀌지 않는다
  const [avoid, setAvoid] = useState<string[]>([]);
  const lastVisit = useRecordsAtOpen().seen;
  // 마지막으로 다시 뽑아 식판이 바뀐 일(움직임과 알림에 쓴다). 조건이 바뀌면 비운다
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const draws = useRef(0);
  // 랜덤 추천 순서를 정하는 값(0~1). 컵이나 방식을 고르거나 「다시 뽑기」를 누를 때만 바뀐다
  const [seed, setSeed] = useState(0);
  const mealAreaRef = useRef<HTMLDivElement>(null);
  const choicesRef = useRef<HTMLDivElement>(null);
  const trayRef = useRef<HTMLDivElement>(null);
  const pickRef = useRef<HTMLDivElement>(null);
  const cupRef = useRef<HTMLDivElement>(null);
  const inView = useInView({ pick: pickRef, tray: trayRef, cup: cupRef }, ramenId !== null);
  const lid = useLid(ramenId, Boolean(inView.cup));
  // 컵라면 상세 페이지에서 넘어온 경우(/#cup=이름): 그 컵을 골라 두고 주소에서는 바로 지운다
  const [arrived, setArrived] = useState<{ id: string | null } | null>(null);
  useEffect(() => {
    const read = () => {
      const from = cupFromHash(data, window.location.hash);
      if (!from) return false;
      window.history.replaceState(window.history.state, "", window.location.pathname);
      setArrived(from);
      if (from.id) requestAnimationFrame(() => requestAnimationFrame(showSeat));
      // 이미 고른 컵이면 지금 식단과 장보기 목록을 그대로 둔다
      if (!from.id || from.id === ramenId) return true;
      setRamenId(from.id);
      const { name } = data.products[from.id];
      setAvoid(seenBefore(updateRecords((r) => addRecent(r, name)).records));
      setSeed(Math.random());
      setPicks({});
      setRecent([]);
      setDrawn(null);
      setReopened(false);
      return true;
    };
    const frame = requestAnimationFrame(read);
    // 첫 화면을 연 채로 주소만 바꾸면 페이지가 새로 열리지 않는다
    window.addEventListener("hashchange", read);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", read);
    };
  }, [data, ramenId]);
  const clearMeal = () => {
    setPicks({});
    setRecent([]);
    setDrawn(null);
    setReopened(false);
  };
  const ramen = ramenId ? data.products[ramenId] : null;
  // 나트륨 값이 없는 컵은 0으로 치지 않고 계산하지 않는다
  const noValues = ramen !== null && ramen.nutrition?.perPackage?.sodiumMg == null;
  const result = useMemo(() => (ramenId && targets && !noValues ? eatRamen(data, ramenId, targets.sodiumMgMax) : null), [data, ramenId, targets, noValues]);
  const options = useMemo(() => mealOptions(data, style, seed), [data, style, seed]);
  const ctx = useMemo<MealContext | null>(
    () => (ramen?.nutrition?.perPackage && !noValues && sex && age ? { eaten: ramen.nutrition.perPackage, reference: dailyReference(sex, age) } : null),
    [ramen, noValues, sex, age],
  );
  // 추천 후보는 조건(방식, 기준을 골랐으면 라면·나이대·성별도)으로만 정해진다. 다시 뽑아도 다시 계산하지 않는다
  const ready = ramen !== null && !noValues;
  const plan = useMemo(() => {
    if (!ready) return null;
    const all = mealOptions(data, style, 0);
    return ctx ? planMeals(all, ctx) : basicMeals(all);
  }, [data, style, ctx, ready]);
  const meal = useMemo(() => {
    if (!plan) return null;
    return (picks.main ? chooseMeal(options, picks, Infinity) : null) ?? pickMeal(options, plan, undefined, avoid);
  }, [options, picks, plan, avoid]);
  const mealKey = [style, meal?.main?.id, meal?.base?.id, meal?.side?.id].join("/");
  // 식판에 나온 메인을 이 기기에 적는다(먹은 기록이 아니다). 다음에 고를 때 뒤로 미룬다
  const mainId = meal?.main?.id;
  useEffect(() => {
    if (mainId) updateRecords((r) => addSeen(r, mainId));
  }, [mainId]);
  const fresh = useMemo(() => (ready ? freshOffers(data, ctx, style) : []), [data, ctx, style, ready]);
  /** 방식별 메인 수: 기준 이내로 맞출 수 있는 것(left) 또는 조합을 만들 수 있는 것(Infinity) */
  const styleCounts = (leftMg: number) =>
    MEAL_STYLES.map((s) => ({ key: s.key, count: countWithin(mealOptions(data, s.key, 0), leftMg) })).filter((s) => s.count > 0);
  const withinStyles = ctx ? styleCounts(leftSodium(ctx)) : [];
  const state = !plan ? null : ctx ? mealState(plan, ctx, withinStyles.length > 0) : plan.pool.size ? "basic" : "no-data";
  const fit = meal && ctx ? evaluateMeal(meal, ctx) : null;
  // 장보기 목록은 늘 지금 식판에서 만든다. 체크는 재료별로 두어 메뉴가 바뀌어도 남는 재료는 그대로다(저장하지 않는다)
  const [checked, setChecked] = useState<Checked>({});
  const shopping = useMemo(() => (meal ? shoppingList(meal, style) : null), [meal, style]);
  const seen = () => {
    const now = [meal?.main, meal?.side, meal?.base].flatMap((i) => (i ? [i.id] : []));
    return [...recent.filter((id) => !now.includes(id)), ...now];
  };
  const swapTo = (slot: MealSlot) => {
    if (!plan || !meal) return null;
    const next = ctx ? swapSlot(options, meal, slot, ctx, seen()) : swapBasic(options, plan, meal, slot, seen());
    return (
      next &&
      (() => {
        setRecent(seen());
        setPicks(next);
        setDrawn(null);
      })
    );
  };
  const rerollMeal = (by: Drawn["by"]) => {
    if (!meal || !plan) return;
    const next = Math.random();
    const picked = reroll(mealOptions(data, style, next), plan, meal, [...avoid, ...seen()]);
    if (!picked) return;
    setSeed(next);
    setPicks(picked);
    setRecent(seen());
    // 메뉴가 실제로 달라졌을 때만 알린다
    if ((["main", "base", "side"] as const).some((s) => picked[s] !== meal[s]?.id)) {
      const top = mealAreaRef.current?.querySelector("[data-tray]")?.getBoundingClientRect().top ?? 0;
      setDrawn({ n: ++draws.current, by, inView: top > 90 && top < window.innerHeight - 60 });
    }
  };
  const changeStyle = (s: MealStyle) => {
    setStyle(s);
    setSeed(Math.random());
    setAvoid(seenBefore(records));
    clearMeal();
    if (records.style && records.style !== s) updateRecords((r) => ({ ...r, style: s }));
  };
  /** 이번 주 새 한 끼를 식판에 올린다. 저장해 둔 먹는 방식은 바꾸지 않는다 */
  const serveFresh = (offer: FreshOffer, item: MealItem) => {
    const next = pickMeal(mealOptions(data, offer.style, seed), offer.plan, item.id);
    if (!next) return;
    setStyle(offer.style);
    clearMeal();
    setPicks(picksOf(next));
    requestAnimationFrame(() => {
      showSeat();
      document.getElementById("meal-title")?.focus({ preventScroll: true });
    });
  };
  const keepStyle = (on: boolean) => {
    setStyle(style); // 기억을 꺼도 지금 보고 있는 식판은 그대로 둔다
    updateRecords((r) => ({ ...r, style: on ? style : undefined }));
  };

  const changeStyleFromNotice = (s: MealStyle) => {
    changeStyle(s);
    // 누른 버튼이 사라지므로 초점을 위의 방식 버튼으로 옮긴다
    document.getElementById(`meal-style-${s}`)?.focus();
  };

  const canReroll = Boolean(plan && meal && reroll(options, plan, meal));
  // 장보기 목록을 체크하는 중: 들고 다니다 흔들려 메뉴가 바뀌지 않게 멈춘다
  const shakePaused = shopping !== null && checkedCount(shopping, checked) > 0;
  const shake = useShake(mealAreaRef, canReroll && !shakePaused ? () => rerollMeal("shake") : null, Boolean(meal));

  /** 보이지 않는 곳이면 보일 만큼만 내린다(wide가 아니면 휴대폰에서만). 방금 누른 곳(from)이 화면 위로 사라지지 않는 데까지만 움직인다 */
  const reveal = (find: () => { from?: Element | null; to?: Element | null }, wide = false) =>
    requestAnimationFrame(() => {
      const { from, to } = find();
      if (!from || !to || (!wide && window.matchMedia("(min-width: 1024px)").matches)) return;
      const by = Math.min(to.getBoundingClientRect().bottom + 16 - window.innerHeight, from.getBoundingClientRect().top - 72);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (by > 0) window.scrollBy({ top: by, behavior: reduce ? "auto" : "smooth" });
    });
  const trayOf = () => trayRef.current?.querySelector("[data-tray]");
  const revealTray = () => reveal(() => ({ from: choicesRef.current, to: trayOf() }), true);

  /** 나이대·성별을 바꾼다. 둘 다 고르면 식판을 그 기준으로 다시 고른다(저장한 식판을 펼쳐 둔 것이면 그대로 두고 견주기만 한다) */
  const changeReference = (next: { age?: AgeGroup; sex?: Sex }) => {
    const [a, x] = [next.age ?? age, next.sex ?? sex];
    const first = !age || !sex;
    setUnfolded(true);
    if (next.age) setAge(next.age);
    if (next.sex) setSex(next.sex);
    if (!a || !x) return;
    if (!first || !reopened) clearMeal();
    if (wantRemember || records.reference) updateRecords((r) => ({ ...r, reference: { age: a, sex: x } }));
    // 휴대폰에서는 식판이 위에 있으므로, 처음 다 고르면 바뀐 식판을 보여 준다
    if (first && !window.matchMedia("(min-width: 1024px)").matches)
      requestAnimationFrame(() => choicesRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }));
  };
  const clearReference = () => {
    setAge(null);
    setSex(null);
    setUnfolded(false);
    setWantRemember(false);
    clearMeal();
    if (records.reference) updateRecords((r) => ({ ...r, reference: null }));
    setFitting(false);
    requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-testid=fit-toggle]")?.focus());
  };
  const toggleFitting = () => {
    setFitting(!fitting);
    if (!fitting) reveal(() => ({ from: document.querySelector("[data-testid=fit-toggle]"), to: document.querySelector("[data-testid=reference]") }));
  };
  const remember = (on: boolean) => {
    setWantRemember(on);
    // 기억을 꺼도 지금 보고 있는 결과는 그대로 둔다
    setUnfolded(true);
    setAge(age);
    setSex(sex);
    if (on && age && sex) updateRecords((r) => ({ ...r, reference: { age, sex } }));
    if (!on && records.reference) updateRecords((r) => ({ ...r, reference: null }));
  };
  const pickCup = (id: string) => {
    const { records: now } = updateRecords((r) => addRecent(r, data.products[id].name));
    setArrived(null);
    requestAnimationFrame(showSeat);
    if (id === ramenId) return;
    lid.forget();
    setRamenId(id);
    setAvoid(seenBefore(now));
    setSeed(Math.random());
    clearMeal();
  };
  /** 휴대폰: 식판에서 목록으로 돌아가 고른 컵이 보이게 한다 */
  const backToList = () => {
    const on = document.querySelector<HTMLElement>('[data-testid=ramen-list] [aria-pressed="true"]') ?? document.getElementById("cup-list");
    on?.focus({ preventScroll: true });
    on?.scrollIntoView({ behavior: "instant", block: "center" });
  };
  const trayKey = meal && ramen ? trayId(ramen, meal) : null;
  const kept = records.trays.some((t) => t.id === trayKey);
  const [keepNote, setKeepNote] = useState<{ key: string; text: string } | null>(null);
  const toggleKeep = () => {
    if (!meal || !ramen || !trayKey) return;
    const full = !kept && records.trays.length >= MAX_TRAYS;
    const d = new Date();
    const today = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
    const after = full ? null : updateRecords((r) => (kept ? dropTray(r, trayKey) : addTray(r, toTray(data, ramen, style, meal, today))));
    const problem = after && (after.state === "blocked" || after.state === "full" || after.state === "newer") ? KEEP_NOTICE[after.state] : null;
    setKeepNote({ key: trayKey, text: full ? `식판은 ${MAX_TRAYS}개까지 저장할 수 있어요. 첫 화면 위쪽에서 하나를 지워 주세요.` : kept ? "저장한 식판에서 뺐어요." : (problem ?? "저장해 뒀어요. 다음에 오면 첫 화면 위쪽에서 다시 볼 수 있어요.") });
  };
  /** 저장한 식판 펼치기. 나이대·성별이 없으면 기준과 견주지 않고 그대로 보여 준다 */
  const openTray = (tray: SavedTray, now: NonNullable<TrayCheck["now"]>) => {
    setArrived(null);
    setRamenId(now.cup.id);
    setStyle(tray.style);
    clearMeal();
    setPicks(now.picks);
    setReopened(true);
    requestAnimationFrame(() => {
      showSeat();
      document.getElementById("meal-title")?.focus({ preventScroll: true });
    });
  };

  const growing = age === "12-14" || age === "15-18";
  const status = result && targets && result.ramen.nutrition?.perPackage ? nutrientStatus(result.ramen.nutrition.perPackage, targets) : null;
  let summary: React.ReactNode = null;
  if (result && targets) {
    const ref = targets.sodiumMgMax;
    const eatenPct = Math.round((result.eaten.sodiumMg / ref) * 100);
    const over = result.eaten.sodiumMg - ref;
    summary = (
      <>
        <p className="sm:text-lg" data-testid="eaten-summary">
          {displayName(result.ramen.name)}{withJosa(displayName(result.ramen.name))} 하루 열량은{" "}
          <strong>{pct(status?.limits.find((l) => l.key === "energyKcal")?.used)}</strong>, 나트륨은 <strong>{eatenPct}%</strong>({mg(result.eaten.sodiumMg)} / {mg(ref)})를 먹었어요.
          {over > 0 && <strong> 나트륨은 참고 기준보다 {mg(over)} 많아요.</strong>}
          {status?.proteinMoreG ? (
            <>
              {" "}단백질은 하루 권장량까지 <strong>{nf.format(status.proteinMoreG)}g</strong> 남았어요.
            </>
          ) : status?.proteinMoreG === 0 ? (
            <> 단백질은 하루 권장량 이상이에요.</>
          ) : null}
        </p>
      </>
    );
  }

  const personal = targets && fit && state && state !== "basic" && state !== "no-data" ? { targets, fit, state, growing, mainCount: withinStyles.find((s) => s.key === style)?.count ?? 0, within: withinStyles } : null;
  const styleNote = records.style && (keepState === "blocked" || keepState === "full" || keepState === "newer") ? KEEP_NOTICE[keepState]! : null;
  const arrivedHere = arrived && arrived.id && arrived.id === ramenId;

  const sources = ramen && (
    <div className="min-w-0 max-lg:order-7">
      <MealSources data={data} meal={state !== "no-data" ? meal : null} state={state}>
        <RamenSources p={ramen} data={data} />
      </MealSources>
    </div>
  );

  return (
    <div data-testid="profile-step">
      <ReadyNotice />
      <section aria-label="컵라면 고르기" className="mx-auto max-w-7xl px-4 py-2.5 max-[359px]:pt-1.5 sm:px-6 sm:py-6 lg:max-w-none lg:px-0 lg:pb-3 lg:pt-4">
        <div ref={pickRef} className="min-w-0 space-y-2 max-[359px]:space-y-0.5 sm:space-y-5 lg:space-y-3">
          <div className="pc-col lg:flex lg:flex-wrap lg:items-baseline lg:gap-x-5">
            <h1 className="text-[1.35rem] font-black leading-tight text-ramen-deep min-[360px]:text-2xl sm:text-4xl">
              국물까지 마셨는데,
              <br className="sm:hidden" /> 다음 끼니는 뭐 먹지?
            </h1>
            <p className="mt-0.5 text-xs font-bold leading-snug tracking-tight min-[360px]:mt-1 min-[360px]:text-sm min-[360px]:tracking-normal min-[390px]:text-[0.95rem] sm:text-lg" data-testid="promise">바쁜 직장인·자취생, 컵만 누르면 다음 끼니가 나와요</p>
          </div>
          {arrived && !arrived.id && (
            <p id="arrived" role="status" className="pc-col rounded-2xl bg-ink p-3 font-bold text-surface sm:p-4" data-testid="arrived">
              찾는 컵라면이 지금 목록에 없어요. 아래에서 먹은 컵라면을 골라 주세요.
            </p>
          )}
          <div className="pc-col empty:hidden"><MyRecords data={data} ramenId={ramenId} onPick={pickCup} onOpenTray={openTray} /></div>
          <CupPicker data={data} ramenId={ramenId} onPick={pickCup} />
          <div className={`pc-col empty:hidden ${ramen ? "lg:hidden" : ""}`}><FindingTeaser pairs={pairs} /></div>
        </div>
        {ramen && inView.pick && !inView.tray && (
          <CupBar age={age && AGE_LABEL[age]} sex={sex && SEX_LABEL[sex]} cup={{ name: displayName(ramen.name), color: colorOf(data, ramen.id), facts: shortFacts(ramen) }} onDone={showSeat} />
        )}
      </section>

      {ramen && (
        <div ref={mealAreaRef} data-testid={meal && state !== "no-data" ? "meal-tray" : undefined}>
          {/* 창가 자리. 휴대폰: 컵 → 식판 → 내 기준 → 제품 기록. 큰 화면: 접힌 진열대 바로 아래, 왼쪽 컵과 기준, 오른쪽 식판 */}
          <div id="product-step" className="pc-col max-lg:px-4 max-lg:sm:px-6">
            {arrivedHere && (
              <p id="arrived" role="status" className="mb-2 rounded-2xl bg-ink p-3 font-bold text-surface sm:p-4" data-testid="arrived">
                「{displayName(ramen.name)}」{objectJosa(displayName(ramen.name))} 골라 두었어요.
              </p>
            )}
            <div className="seat noodle-bg flex flex-col gap-3 lg:flex-row lg:gap-6 lg:overflow-clip lg:rounded-t-[2rem] lg:border-b-[14px] lg:border-[#a9713b] lg:px-6 lg:py-4">
              {/* 좁은 화면에서는 두 칸을 풀어 order 차례로 한 줄로 놓는다 */}
              <div className="contents lg:flex lg:min-w-0 lg:flex-1 lg:flex-col lg:gap-3">
              <div className="min-w-0 max-lg:order-1">
                <ProductHead data={data} ramen={ramen} age={age} sex={sex} opening={lid.opening} still={lid.still} cupRef={cupRef} onOther={backToList} />
              </div>
              <div className="min-w-0 max-lg:order-3">
                <FitToMe
                  open={fitting}
                  onToggle={toggleFitting}
                  age={age}
                  sex={sex}
                  onAge={(x) => changeReference({ age: x })}
                  onSex={(x) => changeReference({ sex: x })}
                  folded={Boolean(records.reference) && !unfolded}
                  onUnfold={() => {
                    setUnfolded(true);
                    setFitting(true);
                  }}
                  remember={wantRemember || records.reference !== null}
                  onRemember={remember}
                  note={wantRemember && (keepState === "blocked" || keepState === "full" || keepState === "newer") ? KEEP_NOTICE[keepState]! : null}
                  onClear={clearReference}
                />
              </div>
              {/* 기준을 고른 사람에게만: 남은 하루, 차트, 표. 기본 추천에는 견줄 기준이 없어 내지 않는다 */}
              {result && targets && (
                <section className="min-w-0 space-y-3 text-ink max-lg:order-4" aria-label="남은 하루 결과" data-testid="result">
              <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-2 rounded-3xl bg-surface p-3 sm:p-4">
                <div className="noodle-bg rounded-3xl p-2">
                  <Cup
                    className="w-full"
                    title={lidName(displayName(ramen.name)).main}
                    stickers={[
                      { label: AGE_LABEL[age!].replace("세 이상", "+").replace("세", ""), on: true },
                      { label: SEX_LABEL[sex!], on: true },
                    ]}
                    lid={null}
                    soup={result.eaten.sodiumMg / targets.sodiumMgMax}
                  />
                  <p className="text-center text-xs font-bold leading-snug text-[#3d2410]">국물 높이 = 하루 나트륨 참고 기준 중 먹은 양</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-ink-soft">
                    {displayName(ramen.name)} · {AGE_LABEL[age!]} {SEX_LABEL[sex!]} 기준
                  </p>
                  <h2 className="text-2xl font-bold leading-tight" data-testid="step-title">{status?.headline}</h2>
                </div>
                <div className="col-span-2">{summary}</div>
              </div>
                  <SafeArea title="영양 차트를 보여 드리지 못했어요" note={<p>고른 것과 식판은 그대로예요. 아래 표에서도 남은 양을 볼 수 있어요.</p>} watch={`${ramenId}/${sex}/${age}/${mealKey}`}>
                    <NutrientChart ramen={ramen} sex={sex} age={age} meal={meal} />
                  </SafeArea>
                  {growing && age && (
                    <p className="rounded-2xl bg-surface p-4 text-sm" data-testid="teen-note">
                      성장기에는 키, 활동량, 자라는 속도에 따라 필요한 양이 많이 달라요. 이 숫자는 {AGE_LABEL[age]} {sex && SEX_LABEL[sex]} 집단의 참고값과 견준 것이에요. <strong>먹는 양을 줄이거나 끼니를 거르라는 뜻이 아니에요.</strong>
                    </p>
                  )}
                  <details className="rounded-2xl bg-surface px-4 py-1">
                    <summary className="cursor-pointer font-bold">표로 자세히 보기 (하루 기준에서 라면을 뺀 양)</summary>
                    <div className="pb-3">
                      <RemainingTable p={ramen} t={targets} fiberAiG={sex && age ? (dailyReference(sex, age).fiberG?.value ?? null) : null} />
                    </div>
                  </details>
                </section>
              )}
              <div className="min-w-0 max-lg:order-5">
                <ProductMore data={data} ramen={ramen} pairs={pairs} low={low} />
              </div>
              {!result && sources}
              </div>
              <div className="contents lg:flex lg:min-w-0 lg:flex-[1.1] lg:flex-col lg:gap-3">
              <div ref={trayRef} className="min-w-0 space-y-2.5 max-lg:order-2">
                {noValues ? (
                  <div role="status" className="space-y-3 rounded-2xl border-2 border-ink bg-sun-soft p-4 text-ink" data-testid="no-values">
                    <p>
                      식약처 DB에 「{displayName(ramen.name)}」의 나트륨 값이 없어요. 없는 값을 0으로 치면 합계와 남은 하루가 틀리게 나와서 계산과 추천을 하지 않았어요.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setRamenId(null);
                        clearMeal();
                        document.getElementById("cup-list")?.focus();
                      }}
                      className="min-h-11 rounded-xl bg-ramen px-5 py-2.5 font-black text-on-ramen shadow-[0_4px_0_var(--ramen-deep)]"
                    >
                      다른 컵라면 고르기 ↑
                    </button>
                  </div>
                ) : (
                  <>
                    <div ref={choicesRef} className="scroll-mt-2">
                      <MealChoices
                        style={style}
                        onStyle={(s) => {
                          changeStyle(s);
                          revealTray();
                        }}
                      />
                    </div>
                    {meal && state !== "no-data" ? (
                      <SafeArea title="식판을 보여 드리지 못했어요" note={<p>고른 것은 그대로예요. 다시 시도하거나 위에서 다른 먹는 방식을 골라 주세요.</p>} watch={`${ramenId}/${sex}/${age}/${mealKey}`}>
                        <MealTray
                          data={data}
                          ramen={ramen}
                          meal={meal}
                          style={style}
                          personal={personal}
                          onStyle={changeStyleFromNotice}
                          onSwap={{ base: swapTo("base"), main: swapTo("main"), side: swapTo("side") }}
                          onReroll={canReroll ? () => rerollMeal("button") : null}
                          drawn={drawn}
                          shake={shake}
                          shakePaused={shakePaused}
                          kept={kept}
                          onKeep={toggleKeep}
                          keepNote={keepNote?.key === trayKey ? keepNote.text : null}
                          styleKept={records.style === style}
                          onKeepStyle={keepStyle}
                          styleNote={styleNote}
                          another={Boolean(lastVisit?.length && mainId && !lastVisit.includes(mainId) && !reopened)}
                        />
                        <FreshMeal data={data} offers={fresh} style={style} mainId={mainId} seen={avoid} onServe={serveFresh} />
                      </SafeArea>
                    ) : (
                      <NoMeal others={styleCounts(Infinity)} onStyle={changeStyleFromNotice} />
                    )}
                  </>
                )}
              </div>
                {meal && shopping && state !== "no-data" && (
                  <div className="min-w-0 text-ink max-lg:order-6">
                    <SafeArea title="장보기와 그림 저장을 보여 드리지 못했어요" note={<p>식판은 그대로 볼 수 있어요.</p>} watch={mealKey}>
                      <MealKit
                        data={data}
                        items={mealItems(meal)}
                        list={shopping}
                        card={mealCard({ ramen, meal, fit, weekStart: data.weekStart, label: (slot) => slotLabel(slot, meal[slot]!) })}
                        shakeOn={shake.available && shake.on && canReroll}
                        checked={checked}
                        onCheck={(l) =>
                          setChecked((c) => {
                            const next = { ...c };
                            if (l.key in next) delete next[l.key];
                            else next[l.key] = amountOf(l);
                            return next;
                          })
                        }
                      />
                    </SafeArea>
                  </div>
                )}
              {result && sources}
              </div>
            </div>
          </div>

          <section className="mx-auto max-w-7xl space-y-4 px-4 py-5 sm:space-y-8 sm:px-6 sm:py-10 lg:px-10" aria-label="다른 컵과 견주기">
            {ctx && <CupCompare key={ramen.id} data={data} cup={ramen} pairs={pairs} low={low} reference={ctx.reference} meal={meal} />}
            {!noValues && (
              <TryAnother
                name={displayName(ramen.name)}
                color={colorOf(data, ramen.id)}
                onClick={() => {
                  // 컵라면부터 다시. 먹는 방식과 나이대·성별은 같은 사람이므로 그대로 둔다
                  setRamenId(null);
                  setArrived(null);
                  setChecked({});
                  clearMeal();
                  document.getElementById("cup-list")?.focus({ preventScroll: true });
                  window.scrollTo({ top: 0 });
                }}
              />
            )}
          </section>
        </div>
      )}
      <Findings data={data} pairs={pairs} low={low} />
    </div>
  );
}
