import type { RefObject } from "react";
import { MEAL_STYLES, RELAXED_RATIO, SLOT_LABEL, mealTotal, type Meal } from "@/lib/plan/meal";
import type { DailyTargets } from "@/lib/plan/kdri";
import { displayName } from "@/lib/plan/recommend";
import type { AppData, AppProduct, MealItem, MealSlot, MealStyle } from "@/lib/plan/types";
import { genrankEntityUrl, genrankQuestionUrl } from "@/lib/genrank/links";
import { foodLook } from "@/lib/plan/food-look";
import { FoodArt } from "./food-art";
import { GenRankLink } from "./genrank-link";
import { useShake } from "./use-shake";

const nf = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });

/** 식사 방식(하나) */
export function MealChoices({
  style,
  onStyle,
}: {
  style: MealStyle | null;
  onStyle: (s: MealStyle) => void;
}) {
  return (
    <div className="space-y-6 rounded-3xl bg-paper-deep/60 p-5 sm:p-7" data-testid="meal-choices">
      <fieldset>
        <legend className="text-2xl font-black">다음 끼니, 어떻게 먹을래요?</legend>
        <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
          {MEAL_STYLES.map((s) => {
            const on = style === s.key;
            return (
              <button
                key={s.key}
                id={`meal-style-${s.key}`}
                type="button"
                aria-pressed={on}
                onClick={() => onStyle(s.key)}
                className={`rounded-2xl border-2 px-2 py-3 text-center transition sm:px-5 sm:py-4 sm:text-left ${on ? "border-ramen-deep bg-ramen text-on-ramen shadow-[0_4px_0_var(--ramen-deep)]" : "border-line/40 bg-surface hover:border-ramen-deep"}`}
              >
                <span className="block font-black [word-break:keep-all] sm:text-lg">{s.label}</span>
                <span className={`hidden text-sm sm:block ${on ? "" : "text-ink-soft"}`}>{s.hint}</span>
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

function ProductSource({ p, series, data }: { p: AppProduct; series: string | null; data: AppData }) {
  const best = [...p.mentions].sort((a, b) => b.answers - a.answers)[0];
  const q = data.questions[best.slug];
  return (
    <p className="text-sm text-ink-soft">
      {series && <>AI가 추천한 「{series}」 중 하나 · </>}
      AI 답변 {q?.answers ?? "?"}개 중 {best.answers}개가 추천 · <GenRankLink href={genrankQuestionUrl(best.slug)}>「{q?.text ?? best.slug}」</GenRankLink>
      {p.genrank[0] && (
        <>
          {" · "}
          <GenRankLink href={genrankEntityUrl(p.genrank[0].slug)}>제품 순위</GenRankLink>
        </>
      )}
      {" · "}
      {data.weekStart} 주
    </p>
  );
}

const slotLabel = (slot: MealSlot, item: MealItem) => (item.bowl ? "밥 + 메인" : item.recipe && slot === "side" ? "국" : SLOT_LABEL[slot]);

const WELL = "bg-[#f3f5f6] shadow-[inset_0_3px_7px_rgb(0_0_0/0.28),0_1px_0_#fff]";

/** 식판 한 칸. onSwap이 null이면 기준 안에서 바꿀 것이 없다 */
function TrayWell({ slot, item, onSwap, labelAbove = false, className = "" }: { slot: MealSlot; item: MealItem; onSwap: (() => void) | null; labelAbove?: boolean; className?: string }) {
  const name = displayName(item.name);
  const label = slotLabel(slot, item);
  const wide = slot === "main";
  return (
    <li className={`${WELL} flex min-w-0 flex-col items-center gap-2 rounded-2xl p-3 text-center sm:p-4 ${className}`} data-testid={`slot-${slot}`}>
      <p className={`text-sm font-bold text-ramen-deep ${labelAbove ? "" : "self-start"}`}>{label}</p>
      <div key={item.id} className={`food-in ${labelAbove ? "" : "-mt-5"}`}>
        <FoodArt look={foodLook(item)} className={wide ? "h-24 sm:h-28" : "h-16 sm:h-20"} />
      </div>
      <p className={`font-black leading-snug ${wide ? "text-xl" : ""}`}>{name}</p>
      <p className="flex flex-wrap justify-center gap-x-2.5 text-sm text-ink-soft">
        <span>{nf.format(item.values.energyKcal!)}kcal</span> <span>단백질 {nf.format(item.values.proteinG!)}g</span> <span>나트륨 {nf.format(item.values.sodiumMg!)}mg</span>
      </p>
      {onSwap && (
        <button type="button" onClick={onSwap} className="mt-auto rounded-full border-2 border-ink bg-surface px-3 py-1 text-sm font-bold hover:bg-paper-deep">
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
          <p className="text-sm text-ink-soft">{item.amount} 1개 기준</p>
          <ProductSource p={p} series={item.series} data={data} />
        </>
      )}
      {item.recipe && (
        <>
          <p className="text-sm text-ink-soft">식약처 레시피 · {item.recipe.way} · 레시피 DB 제공 값</p>
          <details key={item.id} className="text-sm">
            <summary className="cursor-pointer font-bold">재료와 만드는 법</summary>
            <p className="mt-2">
              <strong>재료</strong> {item.recipe.ingredients}
            </p>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              {item.recipe.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
            <p className="mt-2 text-ink-soft">공개된 DB 내용 그대로예요. 만드는 법이 일부만 들어 있을 수 있어요.</p>
          </details>
        </>
      )}
    </li>
  );
}

/** 식판에 보이는 순서 */
const SLOTS = ["main", "base", "side"] as const;

const RELAXED_PCT = Math.round(RELAXED_RATIO * 100);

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

/** 고른 한 끼: 자리별 음식 + 라면과 합친 양 */
export function MealTray({
  data,
  ramen,
  targets,
  meal,
  fittingCount,
  relaxed,
  within,
  onStyle,
  onSwap,
  onReroll,
  shakeArea,
}: {
  data: AppData;
  ramen: AppProduct;
  targets: DailyTargets;
  meal: Meal;
  /** 이 방식에서 나올 수 있는 메인 수 */
  fittingCount: number;
  /** 기준 안에 드는 것이 없어 130%까지 넓혔는지 */
  relaxed: boolean;
  /** 기준 안에 드는 한 끼가 있는 방식(relaxed일 때 안내) */
  within: StyleCount[];
  onStyle: (s: MealStyle) => void;
  onSwap: Record<MealSlot, (() => void) | null>;
  onReroll: (() => void) | null;
  /** 이 구역이 화면에 보일 때만 흔들기에 반응한다 */
  shakeArea: RefObject<HTMLElement | null>;
}) {
  const shake = useShake(shakeArea, onReroll);
  const total = mealTotal(meal);
  const eaten = ramen.nutrition!.perPackage!;
  const rows = [
    { label: "열량", unit: "kcal", before: eaten.energyKcal, add: total.energyKcal, target: targets.energyKcal },
    { label: "단백질", unit: "g", before: eaten.proteinG, add: total.proteinG, target: targets.proteinG },
    { label: "나트륨", unit: "mg", before: eaten.sodiumMg, add: total.sodiumMg, target: targets.sodiumMgMax },
  ];
  return (
    <section className="space-y-5 rounded-3xl border-2 border-ink bg-sun-soft p-5 sm:p-7" aria-labelledby="meal-title" data-testid="meal-tray">
      <div className="flex items-center justify-between gap-3">
        <h3 id="meal-title" className="text-xl font-black sm:text-2xl">
          이렇게 한 끼 어때요?
        </h3>
        {onReroll && <button type="button" onClick={onReroll} className="shrink-0 rounded-xl bg-ramen px-3.5 py-2 sm:px-5 sm:py-3 font-black text-on-ramen shadow-[0_4px_0_var(--ramen-deep)] transition active:translate-y-1 active:shadow-none">
          다시 뽑기
        </button>}
      </div>
      {onReroll && shake.available && (
        <div>
          <button type="button" role="switch" aria-checked={shake.on} onClick={shake.toggle} className="flex w-full items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-2.5 text-left">
            <span>
              <span className="block font-bold">휴대폰 흔들어서 다시 뽑기</span>
              <span className="block text-sm text-ink-soft">{shake.on ? "지금 흔들어 보세요" : "켜면 흔들 때마다 새로 뽑아요"}</span>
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
      {relaxed ? (
        <div role="status" className="space-y-3 rounded-2xl border-2 border-ink bg-surface p-4" data-testid="over-limit">
          <p>
            {displayName(ramen.name)} 뒤에는 이 방식으로 하루 나트륨 기준 안에 드는 메뉴가 없어서, <strong>기준의 {RELAXED_PCT}%까지 넓혀</strong> 골랐어요. <strong>하루 기준을 넘는 한 끼예요.</strong>
          </p>
          {within.length > 0 && (
            <>
              <p>이렇게 먹으면 기준 안에 들어요.</p>
              <StyleButtons styles={within} onStyle={onStyle} />
            </>
          )}
        </div>
      ) : (
        fittingCount < 3 && (
          <p data-testid="few-meals">
            {displayName(ramen.name)} 뒤에 하루 나트륨 기준 안에 드는 메뉴는 <strong>{fittingCount}개</strong>뿐이에요. 다른 먹는 방식도 눌러 보세요.
          </p>
        )
      )}
      {/* 밥이 따로면 3칸(위 메인, 아래 밥·국), 밥이 든 메인이면 2칸(왼쪽 메인, 오른쪽 곁들임) */}
      <div className={`border border-[#9aa3a9] bg-[linear-gradient(135deg,#e3e7ea,#c3cacf_45%,#dde2e5)] p-3 shadow-[0_5px_0_#8d969c,inset_0_2px_0_#fff] sm:p-4 ${meal.base ? "rounded-[1.75rem]" : "rounded-[2.75rem]"}`} data-testid="tray">
        <ul className={`grid gap-2.5 sm:gap-3 ${meal.base ? "grid-cols-2" : "grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"}`} aria-label="고른 한 끼 식판">
          {meal.main && <TrayWell slot="main" item={meal.main} onSwap={onSwap.main} labelAbove={!meal.base} className={meal.base ? "col-span-2" : "rounded-l-[2rem]"} />}
          {meal.base && <TrayWell slot="base" item={meal.base} onSwap={onSwap.base} />}
          {meal.side && <TrayWell slot="side" item={meal.side} onSwap={onSwap.side} labelAbove={!meal.base} className={meal.base ? "" : "rounded-r-[2rem]"} />}
        </ul>
      </div>
      <div aria-live="polite" data-testid="meal-total">
        <p className="font-bold">컵라면과 이 한 끼를 합치면</p>
        <dl className="mt-2 grid gap-3 sm:grid-cols-3">
          {rows.map((r) => (
            <div key={r.label}>
              <dt className="text-sm text-ink-soft">{r.label}</dt>
              <dd>
                {r.before === null ? (
                  "정보 없음"
                ) : (
                  <>
                    <strong className="text-xl">
                      {nf.format(r.before + r.add)}
                      {r.unit}
                    </strong>{" "}
                    <span className="text-sm">
                      하루 기준의 {Math.round(((r.before + r.add) / r.target) * 100)}% (라면만 {Math.round((r.before / r.target) * 100)}%)
                    </span>
                  </>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="rounded-2xl bg-surface px-4 py-3">
        <p className="font-bold">이 메뉴는 어디서 왔나요?</p>
        <ul className="divide-y divide-line/25">
          {SLOTS.map((slot) => {
            const item = meal[slot];
            return item && <SlotInfo key={slot} slot={slot} item={item} data={data} />;
          })}
        </ul>
      </div>
      <p className="text-xs text-ink-soft">
        {relaxed ? `라면과 합쳐 하루 나트륨 기준의 ${RELAXED_PCT}%를 넘지 않는 조합 중에서 랜덤으로 뽑아요. ${RELAXED_PCT}%는 이 서비스가 정한 값이에요.` : "라면과 합쳐 하루 나트륨 기준 안에 드는 조합 중에서만 랜덤으로 뽑아요."} 「다른 것」은 그 칸만 바꿔요. 그림은 메뉴 이름을 보고 그린 것으로, 실제 모습과 달라요.
      </p>
    </section>
  );
}

/** 130%까지 넓혀도 고른 방식에 조합이 없을 때: 되는 방식을 개수와 함께 알려 준다 */
export function NoMeal({ ramen, others, onStyle }: { ramen: AppProduct; others: StyleCount[]; onStyle: (s: MealStyle) => void }) {
  return (
    <div role="status" className="space-y-4 rounded-3xl border-2 border-ink bg-sun-soft p-5 sm:p-7" data-testid="no-meal">
      <p className="text-xl font-black">{displayName(ramen.name)} 뒤에는 이 방식으로 고를 메뉴가 없어요. 하루 나트륨 기준의 {RELAXED_PCT}%까지 넓혀도 모두 넘어요.</p>
      {others.length ? (
        <>
          <p>이렇게 먹으면 있어요.</p>
          <StyleButtons styles={others} onStyle={onStyle} />
        </>
      ) : (
        <p>다른 방식에도 지금 가진 메뉴 중에는 없어요. 끼니를 거르라는 뜻은 아니에요.</p>
      )}
    </div>
  );
}
