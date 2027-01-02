import { useRef, type ReactNode } from "react";
import { MEAL_STYLES, SLOT_LABEL, mealTotal, type Meal, type MealFit, type MealState } from "@/lib/plan/meal";
import { NUTRIENT_LABEL } from "@/lib/nutrition/types";
import type { DailyTargets } from "@/lib/plan/kdri";
import { topicJosa } from "@/lib/plan/status";
import { topMention } from "@/lib/plan/cups";
import { displayName } from "@/lib/plan/recommend";
import type { AppData, AppProduct, MealItem, MealSlot, MealStyle } from "@/lib/plan/types";
import { genrankQuestionUrl } from "@/lib/genrank/links";
import { EntityLink, GenRankLink, NutritionSource, SourceGroup, TopSource, mentionData } from "./genrank-link";
import { DrawHint, DrawNotice, SwapFood, useTrayMove, type Drawn } from "./tray-draw";
import type { Shake } from "./use-shake";

const nf = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });

/** 식사 방식(하나). 늘 하나가 골라져 있고, 누르면 바로 아래 식판이 바뀐다 */
export function MealChoices({ style, onStyle }: { style: MealStyle; onStyle: (s: MealStyle) => void }) {
  return (
    <fieldset className="min-w-0" data-testid="meal-choices">
      <legend className="sr-only">다음 끼니, 어떻게 먹을래요?</legend>
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
        {MEAL_STYLES.map((s) => {
          const on = style === s.key;
          return (
            <button
              key={s.key}
              id={`meal-style-${s.key}`}
              type="button"
              aria-pressed={on}
              onClick={() => onStyle(s.key)}
              className={`min-h-11 rounded-xl border-2 px-1 py-1.5 text-center text-sm font-black leading-tight transition [word-break:keep-all] min-[390px]:text-[0.95rem] sm:px-3 sm:text-base ${on ? "border-ramen-deep bg-ramen text-on-ramen shadow-[0_3px_0_var(--ramen-deep)]" : "border-line/40 bg-surface hover:border-ramen-deep"}`}
            >
              {s.label}
              <span className="sr-only">, {s.hint}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function ProductSource({ p, series, data }: { p: AppProduct; series: string | null; data: AppData }) {
  const best = [...p.mentions].sort((a, b) => b.answers - a.answers)[0];
  const q = data.questions[best.slug];
  return (
    <p className="text-sm text-ink-soft" {...mentionData(best)}>
      {series && <>AI가 추천한 「{series}」 중 하나 · </>}
      AI 답변 {q?.answers ?? "?"}개 중 {best.answers}개가 추천 · <GenRankLink href={genrankQuestionUrl(best.slug)}>「{q?.text ?? best.slug}」</GenRankLink>
      {" · "}
      <EntityLink data={data} entity={best.entity} />
    </p>
  );
}

/** 식판 바로 아래의 출처: AI가 추천한 메뉴마다 수와 질문·제품, 묶음에 한 번 GenRank.com과 카테고리. 식약처 영양정보와 레시피는 따로 적는다 */
function TraySource({ data, meal }: { data: AppData; meal: Meal }) {
  const items = SLOTS.flatMap((slot) => (meal[slot] ? [{ label: slotLabel(slot, meal[slot]), item: meal[slot], p: meal[slot].productId ? data.products[meal[slot].productId] : null }] : []));
  const picked = items.flatMap(({ label, p }) => (p ? [{ label, p }] : []));
  const recipes = items.filter((x) => x.item.recipe).map((x) => x.label);
  return (
    <div className="space-y-1 rounded-2xl bg-surface px-3 py-2.5" data-testid="tray-source">
      {picked.length > 0 && (
        <>
          <SourceGroup data={data} questions={picked.flatMap(({ p }) => topMention(p)?.slug ?? [])} />
          <ul>
            {picked.map(({ label, p }) => (
              <li key={label} className="flex items-baseline gap-2">
                <span className="shrink-0 text-sm font-bold text-ramen-deep">{label}</span>
                <TopSource data={data} p={p} />
              </li>
            ))}
          </ul>
        </>
      )}
      <NutritionSource>식품영양성분DB{recipes.length > 0 && ` · ${recipes.join("·")}: 레시피 DB(AI 추천 아님)`}</NutritionSource>
    </div>
  );
}

export const slotLabel = (slot: MealSlot, item: MealItem) => (item.bowl ? "밥 + 메인" : item.recipe && slot === "side" ? "국" : SLOT_LABEL[slot]);

const WELL = "bg-[#f3f5f6] shadow-[inset_0_3px_7px_rgb(0_0_0/0.28),0_1px_0_#fff]";

/** 식판 한 칸. onSwap이 null이면 기준 안에서 바꿀 것이 없다 */
function TrayWell({ slot, item, onSwap, labelAbove = false, className = "" }: { slot: MealSlot; item: MealItem; onSwap: (() => void) | null; labelAbove?: boolean; className?: string }) {
  const name = displayName(item.name);
  const label = slotLabel(slot, item);
  const wide = slot === "main";
  return (
    <li className={`${WELL} flex min-w-0 flex-col items-center gap-2 rounded-2xl p-2 text-center max-[359px]:px-1.5 sm:p-4 ${className}`} data-testid={`slot-${slot}`}>
      <p className={`text-sm font-bold text-ramen-deep ${labelAbove ? "" : "self-start"}`}>{label}</p>
      <div className={labelAbove ? "" : "-mt-5"}>
        <SwapFood item={item} className={wide ? "h-24 sm:h-28" : "h-16 sm:h-20"} />
      </div>
      <p className={`max-w-full font-black leading-snug [overflow-wrap:anywhere] max-sm:min-h-[2lh] ${wide ? "text-lg max-[359px]:text-base sm:text-xl" : "text-[0.95rem] sm:text-base"} ${labelAbove && !wide ? "max-sm:min-h-[3lh]" : ""}`}>{name}</p>
      <p className="flex flex-wrap justify-center gap-x-2.5 text-sm text-ink-soft">
        <span>{nf.format(item.values.energyKcal!)}kcal</span> <span>단백질 {nf.format(item.values.proteinG!)}g</span> <span>나트륨 {nf.format(item.values.sodiumMg!)}mg</span>
      </p>
      {onSwap && (
        <button type="button" onClick={onSwap} className="mt-auto min-h-11 whitespace-nowrap rounded-full border-2 border-ink bg-surface px-4 text-sm font-bold hover:bg-paper-deep max-[359px]:px-2.5">
          <span className="sr-only">{label} </span>
          다른 것
          <span className="sr-only">, 지금 {name}</span>
        </button>
      )}
    </li>
  );
}

/** 식판 아래: 이 음식이 어디서 왔는지(출처·레시피) */
function SlotInfo({ slot, item, data }: { slot: MealSlot; item: MealItem; data: AppData }) {
  const p = item.productId ? data.products[item.productId] : null;
  return (
    <li className="py-3" data-testid={`info-${slot}`}>
      <p className="font-bold">
        <span className="text-sm text-ramen-deep">{slotLabel(slot, item)}</span> {displayName(item.name)}
      </p>
      {p && (
        <>
          <p className="text-sm text-ink-soft">
            {item.amount} 1개(포장 전체) 기준{item.portion?.kind === "package" && `, 식약처 1회 섭취참고량 ${item.portion.servingRef}`}{item.db && <> · 영양정보 출처: 식약처 DB 「{item.db.name}」{item.db.updatedAt && ` (${item.db.updatedAt} 수정)`}</>}
          </p>
          <ProductSource p={p} series={item.series} data={data} />
        </>
      )}
      {item.recipe && (
        <>
          <p className="text-sm text-ink-soft">식약처 레시피 · {item.recipe.way} · 레시피 DB 제공 값(몇 인분 값인지는 DB에 적혀 있지 않아요){item.portion?.kind === "recipe" && ` · 재료는 ${item.portion.servings}`}</p>
          <details key={item.id} className="text-sm">
            <summary className="cursor-pointer font-bold">재료 원문</summary>
            <p className="mt-2">{/[\p{L}]/u.test(item.recipe.ingredients) ? item.recipe.ingredients : "DB에 적혀 있지 않아요."}</p>
          </details>
        </>
      )}
    </li>
  );
}

/** 식판에 보이는 순서 */
const SLOTS = ["main", "base", "side"] as const;

type StyleCount = { key: MealStyle; count: number };

function StyleButtons({ styles, onStyle }: { styles: StyleCount[]; onStyle: (s: MealStyle) => void }) {
  return (
    <div className="flex flex-wrap gap-3">
      {styles.map((o) => (
        <button key={o.key} type="button" onClick={() => onStyle(o.key)} className="rounded-xl bg-ramen px-5 py-3 font-black text-on-ramen shadow-[0_4px_0_var(--ramen-deep)]">
          {MEAL_STYLES.find((s) => s.key === o.key)!.label} · {o.count}개
        </button>
      ))}
    </div>
  );
}

/** 나이대·성별을 고른 사람의 하루 기준과 견준 결과 */
export interface Personal {
  targets: DailyTargets;
  /** 지금 식판 전체를 라면과 합쳐 평가한 결과 */
  fit: MealFit;
  state: Exclude<MealState, "no-data">;
  /** 성장기(12~18세): 추천 대신 비교로 안내한다 */
  growing: boolean;
  /** 이 방식에서 나트륨 기준 이내로 맞출 수 있는 메인 수 */
  mainCount: number;
  /** 기준 이내 한 끼가 있는 방식(이 방식에 없을 때 안내) */
  within: StyleCount[];
}

/** 하루 기준과 견준 결과: 기준 이내인지, 비교용인지와 그 이유 */
function PersonalState({ ramen, meal, personal: { targets, fit, state, mainCount, within }, onStyle }: { ramen: AppProduct; meal: Meal; personal: Personal; onStyle: (s: MealStyle) => void }) {
  const eaten = ramen.nutrition!.perPackage!;
  const total = mealTotal(meal);
  const over = fit.sodiumExcessMg;
  const others = fit.over.map((k) => NUTRIENT_LABEL[k]).join("·");
  return (
    <div role="status" className={`space-y-2 rounded-2xl bg-surface p-3 max-sm:text-[0.95rem] max-sm:leading-relaxed sm:space-y-3 sm:p-4 ${fit.ok ? "" : "border-2 border-ink"}`} data-testid="meal-state" data-state={state} data-fit={fit.ok ? "ok" : "compare"}>
      {!fit.ok && <p className="inline-block rounded-full bg-ink px-3 py-0.5 text-sm font-bold text-surface">비교용 한 끼</p>}
      {over <= 0 ? (
        <p>기록된 컵라면과 이 한 끼를 합한 나트륨이 하루 참고 기준 이내예요.</p>
      ) : (
        <>
          <p>
            {state === "ramen-over"
              ? "컵라면만으로 하루 나트륨 참고 기준을 넘었어요. 다음 끼니도 다양한 영양성분을 함께 고려해 선택해 보세요."
              : state === "within"
                ? "이 메뉴로 바꾸면 하루 나트륨 참고 기준을 넘어요. 「다시 뽑기」를 누르면 기준 이내 메뉴가 나와요."
                : `${state === "other-style" ? "이 방식의 후보" : "현재 후보"} 중 하루 나트륨 참고 기준에 맞는 조합이 없어요. 대신 선택한 식사 방식에서 나트륨이 비교적 적은 메뉴를 찾아봤어요.`}
          </p>
          <p className="font-bold text-ramen-deep">
            합치면 {nf.format(eaten.sodiumMg! + total.sodiumMg)}mg, 참고 기준 {nf.format(targets.sodiumMgMax)}mg보다 {nf.format(Math.ceil(over))}mg 많아요.
          </p>
        </>
      )}
      {others && (
        <p>
          <strong>{others}</strong>도 하루 참고 기준보다 많아요. 차트에서 얼마나 많은지 볼 수 있어요.
        </p>
      )}
      {fit.portion.map((i) => (
        <p key={i.id}>
          {i.portion!.kind === "package"
            ? `「${displayName(i.name)}」${topicJosa(displayName(i.name))} 포장 전체(${i.amount})를 먹는 것으로 계산했어요. 식약처 1회 섭취참고량은 ${(i.portion as { servingRef: string }).servingRef}이고, 몇 사람이 먹는 양인지는 확인되지 않았어요.`
            : `「${displayName(i.name)}」${topicJosa(displayName(i.name))} 재료가 ${(i.portion as { servings: string }).servings}인데, 영양값이 몇 인분 값인지는 확인되지 않았어요.`}
        </p>
      ))}
      {state === "other-style" && (
        <>
          <p>이렇게 먹으면 기준 이내로 맞출 수 있어요.</p>
          <StyleButtons styles={within} onStyle={onStyle} />
        </>
      )}
      {state === "within" && mainCount < 3 && (
        <p data-testid="few-meals">
          {displayName(ramen.name)} 뒤에 기준 이내로 맞출 수 있는 메인은 <strong>{mainCount}개</strong>뿐이에요. 다른 먹는 방식도 눌러 보세요.
        </p>
      )}
    </div>
  );
}

/** 고른 한 끼: 자리별 음식 + 라면과 합친 양. 식판이 먼저 나오고 안내는 그 아래라, 안내 길이가 바뀌어도 식판 자리가 그대로다 */
export function MealTray({
  data, ramen,
  meal,
  style,
  personal,
  onStyle,
  onSwap,
  onReroll,
  drawn,
  shake,
  shakePaused,
  kept,
  onKeep,
  keepNote,
  styleKept,
  onKeepStyle,
  styleNote,
  another,
}: {
  data: AppData;
  ramen: AppProduct;
  meal: Meal;
  style: MealStyle;
  /** null이면 기본 추천: 누구의 하루 기준과도 견주지 않는다 */
  personal: Personal | null;
  onStyle: (s: MealStyle) => void;
  onSwap: Record<MealSlot, (() => void) | null>;
  onReroll: (() => void) | null;
  /** 마지막으로 다시 뽑아 바뀐 일. 방식이나 컵을 바꾸면 null */
  drawn: Drawn | null;
  shake: Shake;
  /** 장보기 목록을 체크해 둬서 흔들기를 멈춘 상태 */
  shakePaused: boolean;
  /** 저장에 넣은 식판인지 */
  kept: boolean;
  onKeep: () => void;
  /** 저장를 누른 결과 */
  keepNote: string | null;
  /** 이 먹는 방식을 기억하기로 했는지 */
  styleKept: boolean;
  onKeepStyle: (on: boolean) => void;
  styleNote: string | null;
  /** 지난 방문에서 본 메뉴가 있고, 지금 메인이 그때 본 것이 아님 */
  another: boolean;
}) {
  const tray = useRef<HTMLDivElement>(null);
  useTrayMove(tray, drawn);
  const total = mealTotal(meal);
  const eaten = ramen.nutrition!.perPackage!;
  const compare = personal !== null && !personal.fit.ok;
  const rows = [
    { label: "열량", unit: "kcal", before: eaten.energyKcal, add: total.energyKcal, target: personal?.targets.energyKcal },
    { label: "단백질", unit: "g", before: eaten.proteinG, add: total.proteinG, target: personal?.targets.proteinG },
    { label: "나트륨", unit: "mg", before: eaten.sodiumMg, add: total.sodiumMg, target: personal?.targets.sodiumMgMax },
  ];
  return (
    <section className="space-y-3 rounded-3xl border-2 border-ink bg-sun-soft p-3 text-ink sm:space-y-4 sm:p-5" aria-labelledby="meal-title">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 id="meal-title" tabIndex={-1} className="outline-none text-lg font-black leading-snug min-[360px]:text-xl sm:text-2xl">
            {personal?.growing ? "이런 한 끼와 비교해 볼까요?" : another ? "지난번과 다른 한 끼예요" : "이렇게 한 끼 어때요?"}
          </h3>
          <div className="relative">
            <DrawNotice drawn={drawn} menu={SLOTS.flatMap((s) => (meal[s] ? [`${slotLabel(s, meal[s])} ${displayName(meal[s].name)}`] : [])).join(", ")} />
            {onReroll && <DrawHint shake={shake} paused={shakePaused} />}
          </div>
        </div>
        {onReroll && <button type="button" onClick={onReroll} className="min-h-11 shrink-0 rounded-xl bg-ramen px-3.5 py-2 sm:px-5 sm:py-3 font-black text-on-ramen shadow-[0_4px_0_var(--ramen-deep)] transition active:translate-y-1 active:shadow-none">
          다시 뽑기
        </button>}
      </div>
      {/* 밥이 따로면 3칸(위 메인, 아래 밥·국), 밥이 든 메인이면 2칸(왼쪽 메인, 오른쪽 곁들임) */}
      <div className="relative" data-testid="tray-place">
      <div ref={tray} data-tray className={`relative border border-[#9aa3a9] bg-[linear-gradient(135deg,#e3e7ea,#c3cacf_45%,#dde2e5)] p-2 shadow-[0_5px_0_#8d969c,inset_0_2px_0_#fff] sm:p-4 ${meal.base ? "rounded-[1.75rem]" : "rounded-[2.75rem]"}`} data-testid="tray">
        {/* 안내는 식판 아래에 있으므로, 비교용이면 식판에도 바로 붙인다(자리를 차지하지 않는다) */}
        {compare && <span aria-hidden="true" className="absolute -top-2.5 left-6 z-[1] rounded-full bg-ink px-3 text-sm font-bold text-surface">비교용 한 끼</span>}
        <ul className={`grid gap-2.5 sm:gap-3 ${meal.base ? "grid-cols-2" : "grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"}`} aria-label="고른 한 끼 식판">
          {meal.main && <TrayWell slot="main" item={meal.main} onSwap={onSwap.main} labelAbove={!meal.base} className={meal.base ? "col-span-2" : "rounded-l-[2rem]"} />}
          {meal.base && <TrayWell slot="base" item={meal.base} onSwap={onSwap.base} />}
          {meal.side && <TrayWell slot="side" item={meal.side} onSwap={onSwap.side} labelAbove={!meal.base} className={meal.base ? "" : "rounded-r-[2rem]"} />}
        </ul>
      </div>
      </div>
      {personal ? (
        <PersonalState ramen={ramen} meal={meal} personal={personal} onStyle={onStyle} />
      ) : (
        <p role="status" className="text-sm leading-snug" data-testid="meal-state" data-state="basic">
          <strong className="mr-1 inline-block rounded-full bg-ink px-2.5 py-0.5 text-surface">기본 추천</strong> 나이대·성별을 쓰지 않았어요. 하루 기준에 맞는지는 아직 견주지 않았어요.
        </p>
      )}
      <TraySource data={data} meal={meal} />
      <div aria-live="polite" data-testid="meal-total">
        <p className="text-sm font-bold sm:text-base">컵라면과 이 한 끼를 합치면</p>
        <dl className="mt-1 grid grid-cols-3 gap-2 sm:mt-2 sm:gap-3">
          {rows.map((r) => (
            <div key={r.label} className="min-w-0">
              <dt className="text-sm text-ink-soft">{r.label}</dt>
              <dd>
                {r.before === null ? (
                  "정보 없음"
                ) : (
                  <>
                    <strong className="block text-lg leading-tight sm:text-xl">
                      {nf.format(r.before + r.add)}
                      {r.unit}
                    </strong>{" "}
                    {r.target !== undefined && <span className="block text-sm leading-snug">하루 기준의 {Math.round(((r.before + r.add) / r.target) * 100)}%</span>}
                  </>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div>
        <button type="button" aria-pressed={kept} onClick={onKeep} className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-ink px-4 py-2.5 font-bold ${kept ? "bg-sun" : "bg-surface hover:bg-paper-deep"}`} data-testid="keep-tray">
          <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill={kept ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3 l2.7 5.8 6.3 .8 -4.6 4.4 1.2 6.3 L12 17.2 6.4 20.3 l1.2 -6.3 L3 9.6 l6.3 -.8 Z" />
          </svg>
          {kept ? "저장해 둔 식판이에요" : "이 식판 저장해 두기"}
        </button>
        <p role="status" className="mt-1 text-sm empty:hidden" data-testid="keep-note">{keepNote}</p>
        <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-2.5 text-sm leading-snug">
          <input type="checkbox" checked={styleKept} onChange={(e) => onKeepStyle(e.target.checked)} className="h-5 w-5 shrink-0 accent-[#b3261e]" data-testid="remember-style" />
          <span><strong>다음에도 「{MEAL_STYLES.find((s) => s.key === style)!.label}」로 시작하기</strong> <span className="text-ink-soft">이 기기에만 저장해요</span></span>
        </label>
        <p role="status" className="text-sm empty:hidden" data-testid="remember-style-note">{styleNote}</p>
      </div>
      {onReroll && shake.available && (
        <div>
          <button id="shake-switch" type="button" role="switch" aria-checked={shake.on} onClick={shake.toggle} className="flex w-full items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-2.5 text-left">
            <span>
              <span className="block font-bold">휴대폰 흔들어서 다시 뽑기</span>
              <span className="block text-sm text-ink-soft">{shake.on && shakePaused ? "장보기 목록을 체크해 둬서 흔들어도 바뀌지 않아요" : shake.on ? "좌우로 두세 번 세게 흔들면 새로 뽑아요" : shake.asking ? "허용할지 묻고 있어요" : "켜면 흔들 때마다 새로 뽑아요"}</span>
            </span>
            <span aria-hidden="true" className={`flex h-7 w-12 shrink-0 rounded-full p-1 transition ${shake.on ? "justify-end bg-ramen" : "justify-start bg-line"}`}>
              <span className="h-5 w-5 rounded-full bg-surface" />
            </span>
          </button>
          {shake.denied && (
            <p role="status" className="mt-2 text-sm">
              움직임 센서가 허용되지 않아 켤 수 없어요. 「다시 뽑기」 버튼은 그대로 쓸 수 있어요.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

/** 결과의 출처: 컵라면(children)과 메뉴가 어디서 왔는지, 어떻게 골랐는지 */
export function MealSources({ data, meal, state, children }: { data: AppData; meal: Meal | null; state: MealState | "basic" | null; children: ReactNode }) {
  return (
    <section className="space-y-2 rounded-2xl bg-surface px-4 py-3" aria-labelledby="sources-title" data-testid="sources">
      <h3 id="sources-title" className="font-bold">{meal ? "이 컵라면과 메뉴는 어디서 왔나요?" : "이 컵라면은 어디서 왔나요?"}</h3>
      {children}
      {meal && (
        <>
          <ul className="divide-y divide-line/25 border-t border-line/25">
            {SLOTS.map((slot) => {
              const item = meal[slot];
              return item && <SlotInfo key={slot} slot={slot} item={item} data={data} />;
            })}
          </ul>
          <p className="text-xs text-ink-soft">
            {state === "basic"
              ? "기본 추천은 나이대·성별을 쓰지 않아요. 먹는 양이 확인된 음식으로 만든 조합 중에서, 탄수화물·단백질·지방 비율이 2가지 이상 적정비율(12세 이상 공통) 안에 들고, 열량이 적은 절반과 많은 절반에서 각각 나트륨이 적은 쪽 절반에 드는 것을 랜덤으로 뽑아요. 2가지와 절반은 뽑을 후보를 추리는 범위로, 건강 기준이 아니에요. 먹은 컵라면 때문에 메뉴를 빼지는 않아요."
              : state === "within"
              ? "나트륨이 기준 이내인 조합 중에서, 열량·포화지방·당류처럼 값을 아는 다른 항목도 하루 기준을 넘지 않고 탄수화물·단백질·지방 비율이 고른 쪽을 먼저 골라 랜덤으로 뽑아요."
              : "이 방식 조합을 열량이 적은 절반과 많은 절반으로 나눠 각각 나트륨이 적은 쪽 10%에서, 다른 영양 항목과 탄수화물·단백질·지방 비율도 함께 보고 랜덤으로 뽑아요. 10%는 랜덤으로 뽑을 후보를 추리는 범위로, 건강 기준이 아니에요."}{" "}
            다른 끼니는 계산에 들어 있지 않아요. 합계는 소수점까지 더한 뒤 반올림해서, 화면의 숫자를 더한 값과 1 정도 다를 수 있어요. 「다른 것」은 그 칸만 바꾸고 식판 전체를 다시 계산해요. 그림은 메뉴 이름을 보고 그린 것으로, 실제 모습과 달라요.
          </p>
        </>
      )}
    </section>
  );
}

/** 후보 데이터가 모자라 조합을 만들 수 없을 때(나트륨 기준 초과와는 다르다) */
export function NoMeal({ others, onStyle }: { others: StyleCount[]; onStyle: (s: MealStyle) => void }) {
  return (
    <div role="status" className="space-y-4 rounded-3xl border-2 border-ink bg-sun-soft p-5 sm:p-7" data-testid="no-meal">
      <p className="text-xl font-black">이 방식은 지금 영양 정보가 있는 메뉴가 모자라서 한 끼를 만들 수 없어요.</p>
      <p>나트륨 기준을 넘어서가 아니라, 확인된 데이터가 없어서예요.</p>
      {others.length > 0 ? (
        <>
          <p>이 방식은 고를 수 있어요.</p>
          <StyleButtons styles={others} onStyle={onStyle} />
        </>
      ) : (
        <p>다른 방식도 지금은 만들 수 없고, 다른 컵라면을 골라도 마찬가지예요. 영양정보와 남은 하루는 그대로 볼 수 있고, 메뉴는 자료가 새로 확인되면 다시 나와요.</p>
      )}
    </div>
  );
}
