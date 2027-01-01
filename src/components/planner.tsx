"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { displayName, eatRamen } from "@/lib/plan/recommend";
import { MEAL_STYLES, chooseMeal, countWithin, evaluateMeal, leftSodium, mealOptions, mealState, pickMeal, planMeals, reroll, swapSlot, type MealContext, type MealPicks } from "@/lib/plan/meal";
import type { AppData, AppProduct, MealSlot, MealStyle } from "@/lib/plan/types";
import { AGE_GROUPS, AGE_LABEL, dailyTargets, type AgeGroup, type DailyTargets, type Range, type Sex } from "@/lib/plan/kdri";
import { lowCalorieFinding, sizePairs, type LowCalorieFinding, type SizePair } from "@/lib/plan/discovery";
import { nutrientStatus } from "@/lib/plan/status";
import { mealCard } from "@/lib/plan/meal-card";
import { amountOf, checkedCount, mealItems, shoppingList, type Checked } from "@/lib/plan/shopping";
import { Cup, Lid, lidColor, lidName } from "./cup-art";
import { CupBar } from "./cup-bar";
import { MealChoices, MealSources, MealTray, NoMeal, slotLabel } from "./meal-builder";
import { MealKit } from "./meal-kit";
import { CupCompare, CupNote, FINDING_ID, FindingTeaser, SizeFinding } from "./discovery";
import { NutrientChart } from "./nutrient-chart";
import { useShake } from "./use-shake";
import type { Drawn } from "./tray-draw";
import { GenRankLink } from "./genrank-link";
import { genrankEntityUrl, genrankQuestionUrl } from "@/lib/genrank/links";
import { dailyReference } from "@/lib/nutrition/reference";
import { cupFromHash, pagePath } from "@/lib/pages/catalog";
import { ReadyNotice } from "./ready-notice";
import { SafeArea } from "./safe-area";

const nf = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });
const mg = (v: number | null | undefined) => (v === null || v === undefined ? "정보 없음" : `${nf.format(v)}mg`);
const kcal = (v: number | null | undefined) => (v === null || v === undefined ? "정보 없음" : `${nf.format(v)}kcal`);

const nf1 = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 1 });

const SEX_LABEL: Record<Sex, string> = { male: "남성", female: "여성" };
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

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-11 whitespace-nowrap rounded-xl border-2 px-0.5 py-2 text-sm font-bold transition min-[360px]:text-[0.95rem] sm:px-3.5 sm:text-base ${on ? "border-ramen-deep bg-ramen text-on-ramen shadow-[0_3px_0_var(--ramen-deep)]" : "border-line/40 bg-surface hover:border-ramen-deep"}`}
    >
      {children}
    </button>
  );
}

/** 1단계 뚜껑 선반: 큰컵(1개 90g 이상)과 작은컵을 나누고 뚜껑 크기도 다르게. 휴대폰에서는 한 줄에 3~4개씩 촘촘히 놓는다 */
const CUP_GROUPS = [
  { size: "큰컵", hint: "1개 90g 이상" },
  { size: "작은컵", hint: "1개 90g 미만" },
] as const;

/** 컵까지 화면을 옮기는 시간, 컵이 열리고 면이 다 올라갈 때까지(ms) */
const TO_CUP_MS = 450;
const OPEN_MS = 1150;

/** 첫 화면 문구의 예시 숫자: 이번 주 데이터의 신라면 큰사발 ÷ 19~29세 여성 나트륨 기준. 데이터에 없으면 null */
function heroExampleOf(data: AppData) {
  const id = data.ramen.find((r) => data.products[r]?.name === "신라면 큰사발");
  const sodiumMg = id ? data.products[id].nutrition?.perPackage?.sodiumMg : null;
  if (!id || sodiumMg == null) return null;
  const targetMg = dailyTargets("female", "19-29").sodiumMgMax;
  return { name: "신라면 큰사발", sodiumMg, targetMg, share: Math.round((sodiumMg / targetMg) * 100), genrank: data.products[id].genrank };
}

function SetupStep({
  data,
  pairs,
  low,
  sex,
  age,
  onSex,
  onAge,
  ramenId,
  onRamen,
  arrived,
  onDone,
}: {
  data: AppData;
  pairs: SizePair[];
  low: LowCalorieFinding | null;
  sex: Sex | null;
  age: AgeGroup | null;
  onSex: (x: Sex) => void;
  onAge: (x: AgeGroup) => void;
  ramenId: string | null;
  onRamen: (id: string) => void;
  /** 상세 페이지에서 넘어온 컵. id가 null이면 목록에 없는 컵 */
  arrived: { id: string | null } | null;
  /** 결과 구역으로 내려가기 */
  onDone: () => void;
}) {
  const heroExample = useMemo(() => heroExampleOf(data), [data]);
  // 컵라면 목록이 나온 GenRank 질문들(답변 많은 순)
  const ramenQuestions = useMemo(() => {
    const n = new Map<string, number>();
    for (const id of data.ramen) for (const m of data.products[id].mentions) n.set(m.slug, Math.max(n.get(m.slug) ?? 0, m.answers));
    return [...n.keys()].sort((a, b) => (n.get(b) ?? 0) - (n.get(a) ?? 0));
  }, [data]);
  const ramen = ramenId ? data.products[ramenId] : null;
  const ramenIndex = ramenId ? data.ramen.indexOf(ramenId) : -1;
  const done = [Boolean(age), Boolean(sex), Boolean(ramen)].filter(Boolean).length;
  const ready = done === 3;
  const pp = ramen?.nutrition?.perPackage;

  // 휴대폰 하단 막대: 고르는 곳이 보이는 동안만 둔다. 큰 컵 아래의 「결과 보기」가 보이면 겹치지 않게 숨긴다
  const pickRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLButtonElement>(null);
  const [inView, setInView] = useState({ pick: true, done: false });
  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) setInView((v) => ({ ...v, [e.target === pickRef.current ? "pick" : "done"]: e.isIntersecting }));
    });
    if (pickRef.current) io.observe(pickRef.current);
    if (doneRef.current) io.observe(doneRef.current);
    return () => io.disconnect();
  }, []);

  // 결과 보기: 나의 컵이 열리고 면이 올라간 다음 결과로 내려간다. 고른 것을 바꾸기 전까지는 열린 채로 둔다
  const cupRef = useRef<HTMLDivElement>(null);
  const [opened, setOpening] = useState<string | null>(null);
  // 「다른 컵라면 고르기」로 라면을 비우면 컵도 닫힌다
  const opening = ramenId !== null && opened === ramenId;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stopTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => stopTimers, []);
  /** 나이대·성별·컵라면이 정말 바뀔 때만 컵을 다시 닫는다 */
  const closeIf = (changed: boolean) => {
    if (!changed) return;
    stopTimers();
    setOpening(null);
  };
  const showResult = () => {
    if (timers.current.length) return; // 이미 열리는 중
    const cup = cupRef.current?.getBoundingClientRect();
    // 이미 열려 있거나 움직임 줄이기 설정이면 바로 내려간다
    if (!cup || opening || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setOpening(ramenId);
      return onDone();
    }
    // 휴대폰에서 하단 버튼을 누르면 컵이 화면 밖일 수 있다
    const visible = cup.top >= 64 && cup.bottom <= window.innerHeight;
    if (!visible) cupRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    const start = visible ? 0 : TO_CUP_MS;
    timers.current = [
      setTimeout(() => setOpening(ramenId), start),
      setTimeout(() => {
        timers.current = [];
        onDone();
      }, start + OPEN_MS),
    ];
  };
  return (
    <section className="mx-auto grid max-w-7xl gap-6 px-4 py-3 sm:px-6 sm:py-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-10 lg:px-10 lg:py-8" data-testid="profile-step">
        <div ref={pickRef} className="space-y-4 sm:space-y-8 sm:py-4 lg:py-6">
          <header>
            <h1 className="text-[1.75rem] font-black leading-tight min-[360px]:text-[2rem] sm:text-5xl">
              국물까지 마셨는데,
              <br />
              다음 끼니는 뭐 먹지?
            </h1>
            {heroExample ? (
              <p className="mt-1.5 max-w-xl text-base leading-snug text-ink-soft sm:mt-4 sm:text-lg sm:leading-relaxed">
                {heroExample.name} 하나면 19~29세 여성 하루 나트륨 참고 기준의 <strong className="text-ramen-deep">{heroExample.share}%</strong>예요. 남은 하루 영양을 보고 다음 한 끼를 골라 드려요.
              </p>
            ) : (
              <p className="mt-1.5 max-w-xl text-base leading-snug text-ink-soft sm:mt-4 sm:text-lg sm:leading-relaxed">먹은 컵라면을 고르면, 남은 하루 영양을 보고 다음 한 끼를 골라 드려요.</p>
            )}
            <FindingTeaser pairs={pairs} />
            {arrived && (!arrived.id || arrived.id === ramenId) && (
              <p id="arrived" role="status" className="mt-2 max-w-xl rounded-2xl bg-ink p-3 font-bold text-surface sm:mt-5 sm:p-4" data-testid="arrived">
                {arrived.id && ramen ? `「${displayName(ramen.name)}」${objectJosa(displayName(ramen.name))} 골라 두었어요. 나이대와 성별을 고르면 결과가 나와요.` : "찾는 컵라면이 지금 목록에 없어요. 아래에서 먹은 컵라면을 골라 주세요."}
              </p>
            )}
          </header>
          <div className="relative">
            {/* 진행 표시: 나이대 제목과 같은 줄 오른쪽 */}
            <p className="absolute right-0 top-0 flex items-center gap-2 text-sm font-bold text-ramen-deep" aria-label={`3개 중 ${done}개 골랐어요`}>
              <span className="flex gap-1.5" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <span key={i} className={`h-2.5 w-6 rounded-full transition-colors duration-300 sm:w-8 ${i < done ? "bg-ramen" : "bg-paper-deep"}`} />
                ))}
              </span>
              {done}/3
            </p>
          <fieldset>
            <legend className="mb-1.5 font-bold sm:mb-2">나이대</legend>
            <div className="grid grid-cols-4 gap-2 sm:flex sm:flex-wrap">
              {AGE_GROUPS.map((x) => (
                <Chip key={x} on={age === x} onClick={() => { closeIf(x !== age); onAge(x); }}>
                  {AGE_LABEL[x]}
                </Chip>
              ))}
            </div>
          </fieldset>
          </div>
          <fieldset>
            <legend className="mb-1.5 font-bold sm:mb-2">영양 기준 성별</legend>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              {(["female", "male"] as const).map((x) => (
                <Chip key={x} on={sex === x} onClick={() => { closeIf(x !== sex); onSex(x); }}>
                  {SEX_LABEL[x]}
                </Chip>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend id="cup-list" tabIndex={-1} className="mb-2 flex w-full items-center gap-3 font-bold outline-none">
              오늘 어떤 뚜껑을 열었나요?
              <span className="h-px flex-1 bg-line/40" aria-hidden="true" />
            </legend>
            {/* 긴 목록에서 먹은 컵 크기로 바로 간다 */}
            <nav aria-label="컵 크기로 바로 가기" className="mb-2 grid grid-cols-2 gap-2 sm:hidden">
              {CUP_GROUPS.filter((g) => data.ramen.some((id) => data.products[id].cupSize === g.size)).map((g) => (
                <a key={g.size} href={`#cup-${g.size}`} className="flex min-h-11 items-center justify-center gap-1 rounded-xl bg-paper-deep text-sm font-bold">
                  {g.size} {data.ramen.filter((id) => data.products[id].cupSize === g.size).length}종 <span aria-hidden="true">↓</span>
                </a>
              ))}
            </nav>
            <div className="space-y-3 sm:space-y-6" data-testid="ramen-list">
              {data.ramen.length === 0 && (
                <div role="status" className="space-y-2 rounded-3xl border-2 border-ink bg-sun-soft p-4" data-testid="no-cups">
                  <p className="font-black">이번 주에는 고를 수 있는 컵라면이 없어요.</p>
                  <p>{data.weekStart} 주 추천에서 영양값까지 확인된 컵 제품이 없었어요. 오류가 아니라 자료가 없는 거예요.</p>
                  <p>
                    <Link href={pagePath.cups()} className="font-bold underline underline-offset-2">컵라면 영양정보 보기</Link>
                  </p>
                </div>
              )}
              {CUP_GROUPS.map((g) => {
                const ids = data.ramen.filter((id) => data.products[id].cupSize === g.size);
                if (!ids.length) return null;
                return (
                  <section key={g.size} aria-labelledby={`cup-${g.size}`} className={`rounded-3xl p-2.5 sm:p-4 ${g.size === "큰컵" ? "bg-[#f6e3c4]" : "bg-paper-deep/60"}`}>
                    <h2 id={`cup-${g.size}`} className="mb-2 flex items-baseline gap-2 px-1 sm:mb-3">
                      <span className="text-lg font-black">{g.size}</span>
                      <span className="text-sm text-ink-soft">{g.hint} · {ids.length}종</span>
                    </h2>
                    <ul className={`grid gap-x-1 gap-y-1.5 sm:gap-x-2 sm:gap-y-4 ${g.size === "큰컵" ? "grid-cols-3 xl:grid-cols-4" : "grid-cols-3 min-[360px]:grid-cols-4 xl:grid-cols-5"}`}>
                      {ids.map((id) => {
                        const i = data.ramen.indexOf(id);
                        const p = data.products[id];
                        const n = lidName(displayName(p.name));
                        const on = id === ramenId;
                        return (
                          <li key={id} className="flex justify-center">
                            <button
                              type="button"
                              aria-pressed={on}
                              onClick={() => { closeIf(id !== ramenId); onRamen(id); }}
                              className={`group flex w-full min-w-0 flex-col items-center gap-0.5 rounded-2xl p-1 text-center sm:gap-1 transition ${on ? "bg-sun-soft ring-4 ring-ramen" : "hover:bg-white/50"}`}
                            >
                              <span className={`flex items-center justify-center transition ${g.size === "큰컵" ? "h-[76px] [&>svg]:size-[72px] sm:h-[100px] sm:[&>svg]:size-24" : "h-14 [&>svg]:size-[52px] sm:h-[68px] sm:[&>svg]:size-16"} ${on ? "-rotate-12 scale-105" : "group-hover:-rotate-6"}`}>
                                <Lid color={lidColor(i)} main={n.main} sub={n.sub} />
                              </span>
                              <span className={`max-w-full font-bold leading-tight [overflow-wrap:anywhere] ${g.size === "큰컵" ? "text-sm sm:text-base" : "text-[0.8rem] sm:text-sm"}`}>{displayName(p.name)}</span>
                              <span className="text-xs leading-tight text-ink-soft">
                                <span className="max-sm:block">{p.nutrition?.packageAmount ? `${p.nutrition.packageAmount}g` : "무게 정보 없음"}<span className="max-sm:hidden"> ·</span></span> <span className="inline-block">나트륨 {mg(p.nutrition?.perPackage?.sodiumMg)}</span>
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            </div>
            {data.ramen.length > 0 && (
            <p className="mt-2 text-xs leading-relaxed text-ink-soft sm:text-sm" data-testid="ramen-questions">
              GenRank {data.weekStart} 주 질문{" "}
              {ramenQuestions.map((s, i) => (
                <span key={s}>
                  {i > 0 && ", "}
                  <GenRankLink href={genrankQuestionUrl(s)}>「{data.questions[s]?.text ?? s}」</GenRankLink>
                </span>
              ))}
              에서 AI가 추천한 라면의 컵 제품 {data.ramen.length}개예요. 영양 정보는 식약처 DB의 컵 제품 값이에요.
            </p>
            )}
            <details className="text-sm" data-testid="not-listed">
              <summary className="cursor-pointer font-bold">먹은 컵라면이 여기에 없나요?</summary>
              <div className="space-y-2 pb-2">
                <p>이번 주 AI 추천에 나오고 식약처 영양값까지 확인된 컵라면만 고를 수 있어요. 다른 제품의 값으로 대신 계산하지 않아요.</p>
                {data.resting.length > 0 && (
                  <p>
                    이번 주 추천에는 없지만 영양값을 볼 수 있는 컵라면:{" "}
                    {data.resting.map((id, i) => (
                      <span key={id}>
                        {i > 0 && ", "}
                        <Link href={pagePath.cup(data.products[id])} className="font-bold underline underline-offset-2">{displayName(data.products[id].name)}</Link>
                      </span>
                    ))}
                  </p>
                )}
                <p>목록에 없는 컵라면은 포장에 적힌 나트륨과 열량을 확인해 주세요. 목록은 새 측정 주가 나오면 바뀌어요.</p>
              </div>
            </details>
          </fieldset>
        </div>
        {/* 오른쪽 컵 영역: 큰 화면에서 스크롤을 따라온다 */}
        <div>
        <div className="relative flex flex-col justify-center gap-3 overflow-hidden noodle-bg rounded-[2rem] px-4 py-6 sm:gap-5 sm:px-10 sm:py-10 lg:sticky lg:top-24 lg:min-h-[calc(100svh-8rem)] lg:px-12">
          <div className={`relative text-center transition-opacity duration-300 ${opening ? "opacity-0" : ""}`}>
            <p className="text-sm font-bold text-ramen-deep">나만의 컵라면 패키지</p>
            <p className="text-2xl font-black text-ramen-deep">{ready ? "나의 컵이 완성됐어요" : "나의 컵을 완성해요"}</p>
          </div>
          <div ref={cupRef} className="relative mx-auto w-full max-w-64 sm:max-w-sm" data-testid="my-cup" data-opening={opening}>
          <Cup
            className="w-full"
            opening={opening}
            title={ramen ? lidName(displayName(ramen.name)).main : "오늘의 컵"}
            stickers={[
              { label: age ? AGE_LABEL[age].replace("세 이상", "+").replace("세", "") : "나이", on: Boolean(age) },
              { label: sex ? SEX_LABEL[sex] : "성별", on: Boolean(sex) },
            ]}
            lid={ramen ? { color: lidColor(ramenIndex), main: lidName(displayName(ramen.name)).main } : null}
          />
          </div>
          <div className="relative space-y-2 rounded-2xl bg-white/55 p-4 text-ink">
          <dl className="space-y-2">
            <div className="flex justify-between gap-3 border-b border-dashed border-ramen-deep/30 pb-2">
              <dt>먹은 컵라면</dt>
              <dd className="font-bold">{ramen ? displayName(ramen.name) : "선택 전"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>나트륨 · 열량</dt>
              <dd className="font-bold">{pp ? `${mg(pp.sodiumMg)} · ${kcal(pp.energyKcal)}` : "선택 전"}</dd>
            </div>
          </dl>
          {ramen && <CupNote cup={ramen} pairs={pairs} low={low} />}
          </div>
          <button
            ref={doneRef}
            type="button"
            disabled={!ready}
            onClick={showResult}
            className="relative w-full rounded-2xl bg-ramen px-6 py-4 text-xl font-black text-on-ramen shadow-[0_5px_0_var(--ramen-deep)] transition active:translate-y-1 active:shadow-none disabled:cursor-not-allowed disabled:bg-[#e9c79a] disabled:text-[#5c3b1e] disabled:shadow-none"
            data-testid="profile-done"
          >
            남은 하루 결과 보기 ↓
          </button>
          {!ready && <p className="relative text-center text-sm text-[#3d2410]">나이대, 성별, 컵라면을 골라 주세요.</p>}
        </div>
        </div>
      {inView.pick && !inView.done && (
        <CupBar
          age={age && AGE_LABEL[age]}
          sex={sex && SEX_LABEL[sex]}
          cup={ramen && { name: displayName(ramen.name), color: lidColor(ramenIndex) }}
          onDone={showResult}
        />
      )}
    </section>
  );
}

/** 결과 맨 아래: 지금 컵 ⇄ 다른 컵. 누르면 처음부터 다시 고른다 */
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
        <p className="mt-1 text-[#3d2410]">나이대·성별부터 새로 고르고, 달라지는 하루를 확인해 보세요.</p>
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

function StepTitle({ children, focusKey }: { children: React.ReactNode; focusKey: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusKey === "0") return; // 처음 화면을 열 때는 움직이지 않는다
    // 결과 보기를 누르면 그 제목까지 내려가고, 스크린리더·키보드 사용자를 위해 제목으로 초점을 옮긴다
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    (ref.current?.closest("section") ?? ref.current)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    ref.current?.focus({ preventScroll: true });
  }, [focusKey]);
  return (
    <h2 ref={ref} tabIndex={-1} className="text-2xl font-bold sm:text-3xl" data-testid="step-title">
      {children}
    </h2>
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

/** 두 데이터를 이어 찾은 사실과 첫 화면 숫자의 근거. 첫 화면의 한 줄(FindingTeaser)이 여기로 잇는다 */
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
              첫 화면의 {example.share}%: {example.name} 1개 나트륨 {mg(example.sodiumMg)} ÷ 19~29세 여성 하루 기준 {mg(example.targetMg)} · 식약처 영양DB ·{" "}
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
  return (
    <p className="text-sm text-ink-soft" data-testid="ramen-sources">
      AI 추천 근거(GenRank {data.weekStart} 주):{" "}
      {ms.map((m, i) => (
        <span key={m.slug}>
          {i > 0 && " · "}
          <GenRankLink href={genrankQuestionUrl(m.slug)}>「{data.questions[m.slug]?.text ?? m.slug}」</GenRankLink> AI 답변 {data.questions[m.slug]?.answers ?? "?"}개 중{" "}
          {m.answers}개
        </span>
      ))}
      {" · "}AI가 말한 이름은 {p.genrank.map((g) => `「${g.name}」`).join(", ")}이고, 컵 크기까지 고른 추천은 아니에요
      {p.nutrition && (
        <>
          {" · "}영양값: 식약처 DB 「{p.nutrition.dbName}」{p.nutrition.updatedAt && ` (${p.nutrition.updatedAt} 수정)`}
        </>
      )}
      {p.genrank.map((g) => (
        <span key={g.slug}>
          {" · "}
          <GenRankLink href={genrankEntityUrl(g.slug)}>{g.name} 순위</GenRankLink>
        </span>
      ))}
    </p>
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
          <p>다시 시도하면 나이대, 성별, 컵라면을 처음부터 골라 주세요.</p>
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
  // 나이대·성별은 어디에도 저장하지 않는다. 새로고침하면 처음부터 고른다
  const [sex, setSex] = useState<Sex | null>(null);
  const [age, setAge] = useState<AgeGroup | null>(null);
  const targets = useMemo(() => (sex && age ? dailyTargets(sex, age) : null), [sex, age]);
  // "결과 보기"를 누를 때마다 1씩 늘려 결과 제목으로 내려간다(0이면 움직이지 않음)
  const [opened, setOpened] = useState(0);
  const [ramenId, setRamenId] = useState<string | null>(null);
  const [style, setStyle] = useState<MealStyle | null>(null);
  // 「다른 것」·「다시 뽑기」로 정해진 한 끼. 조건이 바뀌면 비워서 새 조건으로 다시 고른다
  const [picks, setPicks] = useState<MealPicks>({});
  // 이번 조건에서 나온 음식(오래된 것부터). 다시 뽑기와 「다른 것」에서 뒤로 미룬다
  const [recent, setRecent] = useState<string[]>([]);
  // 마지막으로 다시 뽑아 식판이 바뀐 일(움직임과 알림에 쓴다). 조건이 바뀌면 비운다
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const draws = useRef(0);
  const mealAreaRef = useRef<HTMLDivElement>(null);
  // 컵라면 상세 페이지에서 넘어온 경우(/#cup=이름): 그 컵을 골라 두고 주소에서는 바로 지운다
  const [arrived, setArrived] = useState<{ id: string | null } | null>(null);
  useEffect(() => {
    const read = () => {
      const from = cupFromHash(data, window.location.hash);
      if (!from) return false;
      window.history.replaceState(window.history.state, "", window.location.pathname);
      setArrived(from);
      // 이미 고른 컵이면 지금 식단과 장보기 목록을 그대로 둔다
      if (!from.id || from.id === ramenId) return true;
      setRamenId(from.id);
      setPicks({});
      setRecent([]);
      setDrawn(null);
      return true;
    };
    // 첫 화면에서 소식의 컵을 누르면 펼친 소식 아래에 안내가 나오므로 그 자리로 옮긴다
    const again = () => {
      if (!read()) return; // 「발견 보기」 같은 다른 이동은 그대로 둔다
      requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById("arrived")?.scrollIntoView({ block: "center" })));
    };
    const frame = requestAnimationFrame(read);
    // 첫 화면을 연 채로 주소만 바꾸면 페이지가 새로 열리지 않는다
    window.addEventListener("hashchange", again);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", again);
    };
  }, [data, ramenId]);
  // 랜덤 추천 순서를 정하는 값(0~1). 방식을 고르거나 「다시 뽑기」를 누를 때만 바뀐다
  const [seed, setSeed] = useState(0);
  const clearMeal = () => {
    setPicks({});
    setRecent([]);
    setDrawn(null);
  };
  const ramen = ramenId ? data.products[ramenId] : null;
  // 나트륨 값이 없는 컵은 0으로 치지 않고 계산하지 않는다
  const noValues = ramen !== null && ramen.nutrition?.perPackage?.sodiumMg == null;
  const result = useMemo(() => (ramenId && targets && !noValues ? eatRamen(data, ramenId, targets.sodiumMgMax) : null), [data, ramenId, targets, noValues]);
  const options = useMemo(() => (style ? mealOptions(data, style, seed) : null), [data, style, seed]);
  const ctx = useMemo<MealContext | null>(
    () => (ramen?.nutrition?.perPackage && !noValues && sex && age ? { eaten: ramen.nutrition.perPackage, reference: dailyReference(sex, age) } : null),
    [ramen, noValues, sex, age],
  );
  // 추천 후보는 조건(라면·나이대·성별·방식)으로만 정해진다. 다시 뽑아도 다시 계산하지 않는다
  const plan = useMemo(() => (style && ctx ? planMeals(mealOptions(data, style, 0), ctx) : null), [data, style, ctx]);
  const meal = useMemo(() => {
    if (!options || !plan) return null;
    return (picks.main ? chooseMeal(options, picks, Infinity) : null) ?? pickMeal(options, plan);
  }, [options, picks, plan]);
  const mealKey = [style, meal?.main?.id, meal?.base?.id, meal?.side?.id].join("/");
  /** 방식별 메인 수: 기준 이내로 맞출 수 있는 것(left) 또는 조합을 만들 수 있는 것(Infinity) */
  const styleCounts = (leftMg: number) =>
    MEAL_STYLES.map((s) => ({ key: s.key, count: countWithin(mealOptions(data, s.key, 0), leftMg) })).filter((s) => s.count > 0);
  const withinStyles = ctx ? styleCounts(leftSodium(ctx)) : [];
  const state = plan && ctx ? mealState(plan, ctx, withinStyles.length > 0) : null;
  const fit = meal && ctx ? evaluateMeal(meal, ctx) : null;
  // 장보기 목록은 늘 지금 식판에서 만든다. 체크는 재료별로 두어 메뉴가 바뀌어도 남는 재료는 그대로다(저장하지 않는다)
  const [checked, setChecked] = useState<Checked>({});
  const shopping = useMemo(() => (meal && style ? shoppingList(meal, style) : null), [meal, style]);
  const seen = () => {
    const now = [meal?.main, meal?.side, meal?.base].flatMap((i) => (i ? [i.id] : []));
    return [...recent.filter((id) => !now.includes(id)), ...now];
  };
  const swapTo = (slot: MealSlot) => {
    if (!options || !ctx || !meal) return null;
    const next = swapSlot(options, meal, slot, ctx, seen());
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
    if (!style || !meal || !plan) return;
    const next = Math.random();
    const picked = reroll(mealOptions(data, style, next), plan, meal, seen());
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
    clearMeal();
  };

  const changeStyleFromNotice = (s: MealStyle) => {
    changeStyle(s);
    // 누른 버튼이 사라지므로 초점을 위의 방식 버튼으로 옮긴다
    document.getElementById(`meal-style-${s}`)?.focus();
  };

  const canReroll = Boolean(options && plan && meal && reroll(options, plan, meal));
  // 장보기 목록을 체크하는 중: 들고 다니다 흔들려 메뉴가 바뀌지 않게 멈춘다
  const shakePaused = shopping !== null && checkedCount(shopping, checked) > 0;
  const shake = useShake(mealAreaRef, canReroll && !shakePaused ? () => rerollMeal("shake") : null, Boolean(meal));

  /** 방식을 누른 뒤: 식판이 화면 밖이면 보일 만큼만 내린다. 누른 버튼이 화면 위로 사라지지 않는 데까지만 움직인다 */
  const revealTray = () =>
    requestAnimationFrame(() => {
      const area = mealAreaRef.current;
      const tray = area?.querySelector("[data-tray]")?.getBoundingClientRect();
      const choices = area?.previousElementSibling?.getBoundingClientRect();
      if (!tray || !choices || window.matchMedia("(min-width: 1024px)").matches) return;
      const by = Math.min(tray.bottom + 16 - window.innerHeight, choices.top - 72);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (by > 0) window.scrollBy({ top: by, behavior: reduce ? "auto" : "smooth" });
    });

  const growing = age === "12-14" || age === "15-18";
  const missing = [!age && "나이대", !sex && "성별", !ramen && "컵라면"].filter(Boolean) as string[];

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

  return (
    <>
      <ReadyNotice />
      <SetupStep
        data={data}
        pairs={pairs}
        low={low}
        sex={sex}
        age={age}
        onSex={(x) => {
          setSex(x);
          clearMeal();
        }}
        onAge={(x) => {
          setAge(x);
          clearMeal();
        }}
        ramenId={ramenId}
        onRamen={(id) => {
          setRamenId(id);
          setArrived(null);
          clearMeal();
        }}
        arrived={arrived}
        onDone={() => setOpened((n) => n + 1)}
      />
      <section className="mx-auto max-w-7xl space-y-4 px-4 py-6 sm:space-y-8 sm:px-6 sm:py-14 lg:px-10" aria-label="남은 하루 결과" data-testid="result">
        <hr className="border-t-2 border-dashed border-ramen-deep/25" />
        <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-2 sm:grid-cols-[minmax(0,15rem)_1fr] sm:gap-6">
          <div className="noodle-bg rounded-3xl p-2 sm:row-span-2 sm:p-3">
            <Cup
              className="w-full"
              title={ramen ? lidName(displayName(ramen.name)).main : "오늘의 컵"}
              stickers={[
                { label: age ? AGE_LABEL[age].replace("세 이상", "+").replace("세", "") : "나이", on: Boolean(age) },
                { label: sex ? SEX_LABEL[sex] : "성별", on: Boolean(sex) },
              ]}
              lid={null}
              soup={result && targets ? result.eaten.sodiumMg / targets.sodiumMgMax : null}
            />
            <p className="text-center text-xs font-bold leading-snug text-[#3d2410] sm:text-sm">{result ? "국물 높이 = 하루 나트륨 참고 기준 중 먹은 양" : noValues ? "나트륨 정보 없음" : "다 고르면 국물이 차올라요"}</p>
          </div>
          <div className="space-y-1 sm:space-y-3 sm:self-end">
            <p className="text-sm text-ink-soft sm:text-base">
              {ramen ? displayName(ramen.name) : "컵라면 선택 전"} · {age && sex ? `${AGE_LABEL[age]} ${SEX_LABEL[sex]} 기준` : "나이대·성별 선택 전"}
            </p>
            <StepTitle focusKey={String(opened)}>
              {noValues ? (
                <>이 컵라면은 계산할 수 없어요</>
              ) : !result ? (
                <>남은 하루, 여기에 채워져요</>
              ) : (
                <>{status?.headline}</>
              )}
            </StepTitle>
          </div>
          <div className="col-span-2 sm:col-span-1 sm:col-start-2 sm:self-start">
            {noValues && ramen ? (
              <div role="status" className="space-y-3 rounded-2xl border-2 border-ink bg-sun-soft p-4" data-testid="no-values">
                <p>
                  식약처 DB에 「{displayName(ramen.name)}」의 나트륨 값이 없어요. 없는 값을 0으로 치면 남은 하루가 틀리게 나와서 계산과 추천을 하지 않았어요.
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
            ) : summary ?? (
              <p className="text-ink-soft sm:text-lg" data-testid="result-guide">
                위에서 <strong className="text-ink">{missing.join(", ")}</strong>{objectJosa(missing[missing.length - 1] ?? "")} 고르면 남은 양과 추천이 채워져요.
              </p>
            )}
          </div>
        </div>

        <MealChoices
          style={style}
          onStyle={(s) => {
            changeStyle(s);
            revealTray();
          }}
        />
        {/* 휴대폰: 식판 → 차트 → 표 → 챙기기 → 출처 차례로. 넓은 화면: 왼쪽 차트·표, 오른쪽 식판·챙기기·출처 */}
        <div ref={mealAreaRef} className="grid items-start gap-4 sm:gap-6 lg:grid-cols-2 lg:grid-rows-[auto_auto_1fr]" data-testid={meal && fit && state !== "no-data" ? "meal-tray" : undefined}>
          <div className="min-w-0 lg:col-start-2 lg:row-start-1">
            {meal && fit && state && state !== "no-data" && result && targets ? (
              <SafeArea title="식판을 보여 드리지 못했어요" note={<p>고른 것은 그대로예요. 다시 시도하거나 위에서 다른 먹는 방식을 골라 주세요.</p>} watch={`${ramenId}/${sex}/${age}/${mealKey}`}>
              <MealTray
                ramen={result.ramen}
                targets={targets}
                meal={meal}
                fit={fit}
                state={state}
                growing={growing}
                mainCount={withinStyles.find((s) => s.key === style)?.count ?? 0}
                within={withinStyles}
                onStyle={changeStyleFromNotice}
                onSwap={{ base: swapTo("base"), main: swapTo("main"), side: swapTo("side") }}
                onReroll={canReroll ? () => rerollMeal("button") : null}
                drawn={drawn}
                shake={shake}
                shakePaused={shakePaused}
              />
              </SafeArea>
            ) : style && result ? (
              <NoMeal others={styleCounts(Infinity)} onStyle={changeStyleFromNotice} />
            ) : (
              <div className="rounded-3xl border-2 border-dashed border-line/40 p-4 text-center text-ink-soft sm:p-6" data-testid="rec-placeholder">
                {noValues ? "영양값이 확인된 컵라면을 고르면 한 끼가 여기에 나와요." : result ? "먹는 방식을 고르면 밥·메인·곁들임을 갖춘 한 끼가 여기에 나와요. 하루 참고 기준을 넘으면 비교용이라고 알려 줘요." : "나이대·성별·컵라면과 먹는 방식을 고르면, 밥·메인·곁들임을 갖춘 한 끼가 여기에 나와요. 하루 참고 기준을 넘으면 비교용이라고 알려 줘요."}
              </div>
            )}
          </div>
          <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-span-3 lg:row-start-1">
            <SafeArea title="영양 차트를 보여 드리지 못했어요" note={<p>고른 것과 식판은 그대로예요. 아래 표에서도 남은 양을 볼 수 있어요.</p>} watch={`${ramenId}/${sex}/${age}/${mealKey}`}>
              <NutrientChart ramen={ramen} sex={sex} age={age} meal={meal} />
            </SafeArea>
            {result && growing && age && (
              <p className="rounded-2xl bg-surface p-4 text-sm" data-testid="teen-note">
                성장기에는 키, 활동량, 자라는 속도에 따라 필요한 양이 많이 달라요. 이 숫자는 {AGE_LABEL[age]} {sex && SEX_LABEL[sex]} 집단의 참고값과 견준 것이에요. <strong>먹는 양을 줄이거나 끼니를 거르라는 뜻이 아니에요.</strong>
              </p>
            )}
            <details className="rounded-2xl border-2 border-line/30 px-4 py-1">
              <summary className="cursor-pointer font-bold">표로 자세히 보기 (하루 기준에서 라면을 뺀 양)</summary>
              <div className="pb-3">
                <RemainingTable p={ramen} t={targets} fiberAiG={sex && age ? (dailyReference(sex, age).fiberG?.value ?? null) : null} />
              </div>
            </details>
          </div>
          {meal && fit && shopping && state !== "no-data" && result && (
            <div className="min-w-0 lg:col-start-2 lg:row-start-2">
              <SafeArea title="장보기와 그림 저장을 보여 드리지 못했어요" note={<p>식판은 그대로 볼 수 있어요.</p>} watch={mealKey}>
              <MealKit
                data={data}
                items={mealItems(meal)}
                list={shopping}
                card={mealCard({ ramen: result.ramen, meal, fit, weekStart: data.weekStart, label: (slot) => slotLabel(slot, meal[slot]!) })}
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
          {result && (
            <div className="min-w-0 lg:col-start-2 lg:row-start-3">
              <MealSources data={data} meal={state !== "no-data" ? meal : null} state={state}>
                <RamenSources p={result.ramen} data={data} />
              </MealSources>
            </div>
          )}
        </div>
        {ramen && ctx && <CupCompare key={ramen.id} data={data} cup={ramen} pairs={pairs} low={low} reference={ctx.reference} meal={meal} />}

        {result && ramenId && ramen && (
          <TryAnother
            name={displayName(ramen.name)}
            color={lidColor(data.ramen.indexOf(ramenId))}
            onClick={() => {
              // 처음부터 다시: 나이대·성별도 비운다
              setSex(null);
              setAge(null);
              setRamenId(null);
              setArrived(null);
              setStyle(null);
              setChecked({});
              clearMeal();
              window.scrollTo({ top: 0 });
            }}
          />
        )}
      </section>
      <Findings data={data} pairs={pairs} low={low} />
    </>
  );
}
