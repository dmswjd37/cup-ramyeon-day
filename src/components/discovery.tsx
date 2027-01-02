"use client";

import { useMemo, useState } from "react";
import { genrankEntityUrl, genrankQuestionUrl } from "@/lib/genrank/links";
import { dailyReference } from "@/lib/nutrition/reference";
import { defaultCompareId, menuCounts, pairOf, widestGap, type LowCalorieFinding, type SizePair } from "@/lib/plan/discovery";
import { mealTotal, type Meal, type MealContext } from "@/lib/plan/meal";
import { displayName } from "@/lib/plan/recommend";
import type { AppData, AppProduct } from "@/lib/plan/types";
import { EntityLink, GenRankLink, NutritionSource, SourceGroup, mentionData } from "./genrank-link";

const nf = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });
const pct = (x: number) => `${Math.round(x * 100)}%`;
const mg = (p: AppProduct) => `${nf.format(p.nutrition!.perPackage!.sodiumMg!)}mg`;
const kcal = (p: AppProduct) => (p.nutrition!.perPackage!.energyKcal === null ? "정보 없음" : `${nf.format(p.nutrition!.perPackage!.energyKcal)}kcal`);
/** AI가 추천한 이름: 그 이름의 GenRank 페이지로 잇는다 */
const PairName = ({ pair }: { pair: SizePair }) => <GenRankLink href={genrankEntityUrl(pair.names[0].slug)}>「{nameOf(pair)}」</GenRankLink>;
const nameOf = (pair: SizePair) => displayName(pair.names[0].name);

/** 제품 하나의 근거: 식약처 항목과 GenRank 질문·이름 */
function CupEvidence({ p, data }: { p: AppProduct; data: AppData }) {
  const n = p.nutrition!;
  return (
    <li>
      <strong>{displayName(p.name)}</strong>: 식약처 DB 「{n.dbName}」 식품코드 <span className="break-all">{n.foodCode}</span>
      {n.maker && `, ${n.maker}`}, 100{n.unit}당 나트륨 {nf.format(n.per100.sodiumMg!)}mg × {n.packageAmount}
      {n.unit} = {mg(p)}
      {n.updatedAt && ` (${n.updatedAt} 수정)`}. AI가 추천한 이름{" "}
      {p.genrank.map((g, i) => (
        <span key={g.slug}>
          {i > 0 && ", "}
          <GenRankLink href={genrankEntityUrl(g.slug)}>{g.name}</GenRankLink>
        </span>
      ))}
      {p.mentions.length > 0 ? ", 질문 " : ", 이번 주 추천 기록 없음"}
      {p.mentions.map((m, i) => (
        <span key={m.slug} {...mentionData(m)}>
          {i > 0 && ", "}
          <GenRankLink href={genrankQuestionUrl(m.slug)}>「{data.questions[m.slug]?.text ?? m.slug}」</GenRankLink> 답 {data.questions[m.slug]?.answers ?? "?"}개 중 {m.answers}개(<EntityLink data={data} entity={m.entity} />)
        </span>
      ))}
    </li>
  );
}

const Limits = () => (
  <p>
    메뉴 수는 이 서비스가 가진 메인 메뉴 가운데 곁들임(과 밥)을 더해 컵라면과 합친 나트륨이 하루 참고 기준 이내가 되는 것의 수예요. 조합 수가 아니고, 다른 끼니는 넣지 않았어요. AI 추천 횟수는 영양이 좋다는 뜻이 아니에요.
  </p>
);

export const FINDING_ID = "finding";

/** 첫 화면의 한 줄: 대표 발견. 누르면 계산 방법과 근거로 간다 */
export function FindingTeaser({ pairs }: { pairs: SizePair[] }) {
  const pair = pairs[0];
  if (!pair) return null;
  return (
    <a href={`#${FINDING_ID}`} className="mt-1 flex min-h-11 max-w-xl items-center gap-2 text-sm leading-snug sm:mt-3 sm:text-base" data-testid="finding-teaser">
      <span>
        같은 「{nameOf(pair)}」도 작은컵은 무게 {pct(pair.weight)}, 나트륨은 <strong className="text-ramen-deep">{pct(pair.sodium)}</strong>. <span className="whitespace-nowrap font-bold underline underline-offset-2">근거 보기 ↓</span>
      </span>
    </a>
  );
}

/** 대표 발견: 같은 추천 이름인데 컵 크기에 따라 다음 끼니가 달라진다. 이번 주 추천이 가장 많은 짝을 보여 준다 */
export function SizeFinding({ data, pairs, low }: { data: AppData; pairs: SizePair[]; low: LowCalorieFinding | null }) {
  const rows = useMemo(() => {
    const reference = dailyReference("female", "19-29");
    return pairs.map((p) => ({ p, gap: widestGap(menuCounts(data, p.large, reference)!, menuCounts(data, p.small, reference)!) }));
  }, [data, pairs]);
  const pair = pairs[0];
  if (!pair) return null;
  const { gap } = rows[0];
  const paired = new Set(pairs.flatMap((p) => [p.large.id, p.small.id])).size;
  return (
    <div className="rounded-2xl border-2 border-ink bg-sun-soft p-4" data-testid="size-finding">
      <p className="text-lg">
        AI가 추천한 이름은 <PairName pair={pair} /> 하나. 그런데 작은컵은 무게가 큰컵의 {pct(pair.weight)}인데 나트륨은{" "}
        <strong className="text-2xl font-black text-ramen-deep">{pct(pair.sodium)}</strong>예요.
      </p>
      <p className="mt-2">
        그래서 「{gap.label}」에서 하루 나트륨 기준 이내로 맞출 수 있는 다음 끼니 메뉴가 큰컵 뒤 <strong>{gap.a}개</strong>, 작은컵 뒤 <strong>{gap.b}개</strong>로 갈려요. (19~29세 여성 기준)
      </p>
      <div className="mt-2 space-y-1">
        <SourceGroup data={data} questions={pair.large.mentions.map((m) => m.slug)} />
        <NutritionSource />
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer font-bold">어떻게 찾았나요?</summary>
        <div className="mt-2 space-y-2">
          <p>
            GenRank의 추천 이름에는 컵 크기가 없어요. 같은 이름에 큰컵과 작은컵을 모두 이을 수 있는 {pairs.length}쌍을 식약처 영양값으로 견줬어요. 첫 줄에는 이번 주 추천 답변이 가장 많은 쌍을, 메뉴 수는 차이가 가장 큰 방식을 적었어요.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            {rows.map(({ p, gap: g }) => (
              <li key={p.large.id + p.small.id}>
                {nameOf(p)}: 작은컵 무게 {pct(p.weight)}, 나트륨 {pct(p.sodium)}. {g.label} {g.a}개 → {g.b}개 (메인 {g.total}개 중)
              </li>
            ))}
          </ul>
          <ul className="list-disc space-y-1 pl-5">
            <CupEvidence p={pair.large} data={data} />
            <CupEvidence p={pair.small} data={data} />
          </ul>
          <p>
            컵라면 {data.ramen.length}개 중 {data.ramen.length - paired}개는 같은 이름의 다른 크기를 이 목록에 잇지 못해 뺐어요. AI가 봉지라면을 두고 한 말일 수도 있어요.
          </p>
          {low && low.reversed.length > 0 && (
            <p>
              하나 더: <GenRankLink href={genrankQuestionUrl(low.slug)}>「{data.questions[low.slug].text}」</GenRankLink>에서 나온 이름의 컵 {low.cups.length}개 중 {low.reversed.length}개(
              {low.reversed.map((p) => displayName(p.name)).join(", ")})는 열량은 적은 쪽인데 나트륨은 많은 쪽이에요.
            </p>
          )}
          <Limits />
        </div>
      </details>
    </div>
  );
}

/** 컵라면을 고른 순간 한 줄: 같은 이름의 다른 크기 또는 저칼로리 질문의 뒤집힌 컵 */
export function CupNote({ cup, pairs, low }: { cup: AppProduct; pairs: SizePair[]; low: LowCalorieFinding | null }) {
  const pair = pairOf(pairs, cup.id);
  if (pair)
    return (
      <p className="pt-2.5 text-sm leading-snug" data-testid="cup-note">
        AI가 추천한 <PairName pair={pair} />에는 큰컵도 작은컵도 있어요. 작은컵은 큰컵보다 무게가 {pct(1 - pair.weight)} 적고, <strong>나트륨은 {pct(1 - pair.sodium)} 적어요.</strong>
      </p>
    );
  if (low?.reversed.some((p) => p.id === cup.id))
    return (
      <p className="pt-2.5 text-sm leading-snug" data-testid="cup-note">
        <GenRankLink href={genrankQuestionUrl(low.slug)}>저칼로리 라면을 묻는 질문</GenRankLink>에서 AI가 추천한 이름이에요. 이 컵의 열량은 {low.listed}개 중 적은 쪽 절반이지만, <strong>나트륨은 많은 쪽 절반이에요.</strong>
      </p>
    );
  return null;
}

/** 결과: 컵만 바꿔 다시 계산해 보기. 먹었다고 고른 컵라면은 바꾸지 않는다 */
export function CupCompare({ data, cup, pairs, low, reference, meal }: { data: AppData; cup: AppProduct; pairs: SizePair[]; low: LowCalorieFinding | null; reference: MealContext["reference"]; meal: Meal | null }) {
  const [otherId, setOtherId] = useState(() => defaultCompareId(data, pairs, cup.id));
  const other = otherId ? data.products[otherId] : null;
  const mine = useMemo(() => menuCounts(data, cup, reference), [data, cup, reference]);
  const theirs = useMemo(() => other && menuCounts(data, other, reference), [data, other, reference]);
  const max = reference.sodiumMg?.value;
  if (!other || !mine || !theirs || !max) return null;
  const pair = pairOf(pairs, cup.id);
  const samePair = pair && (pair.large.id === other.id || pair.small.id === other.id) ? pair : null;
  const gap = widestGap(mine, theirs);
  const isLow = low?.cups.some((p) => p.id === cup.id || p.id === other.id);
  const mealNa = meal && mealTotal(meal).sodiumMg;
  const withMeal = (p: AppProduct) => `${nf.format(p.nutrition!.perPackage!.sodiumMg! + mealNa!)}mg (${pct((p.nutrition!.perPackage!.sodiumMg! + mealNa!) / max)})`;
  const rows: [string, string, string][] = [
    ["1개 무게", `${cup.nutrition!.packageAmount}${cup.nutrition!.unit}`, `${other.nutrition!.packageAmount}${other.nutrition!.unit}`],
    ["열량", kcal(cup), kcal(other)],
    ["나트륨", mg(cup), mg(other)],
    ["100g당 나트륨", `${nf.format(cup.nutrition!.per100.sodiumMg!)}mg`, `${nf.format(other.nutrition!.per100.sodiumMg!)}mg`],
    ...(meal ? [["지금 고른 한 끼와 합친 나트륨", withMeal(cup), withMeal(other)] as [string, string, string]] : []),
    ...mine.map((m, i): [string, string, string] => [`「${m.label}」 메뉴`, `${m.within}개`, `${theirs[i].within}개`]),
  ];
  return (
    <section className="space-y-4 rounded-3xl border-2 border-ink bg-surface p-5 sm:p-7" aria-labelledby="cup-compare-title" data-testid="cup-compare">
      <div>
        <p className="inline-block rounded-full bg-ink px-3 py-0.5 text-sm font-bold text-surface">가상 비교 · 먹은 기록은 그대로예요</p>
        <h3 id="cup-compare-title" className="mt-2 text-2xl font-black">컵만 바꿔 볼까요?</h3>
      </div>
      <label className="block">
        <span className="font-bold">견줄 컵라면</span>
        <select value={other.id} onChange={(e) => setOtherId(e.target.value)} className="mt-1 block w-full rounded-xl border-2 border-line/60 bg-surface px-3 py-3 text-base sm:max-w-sm">
          {data.ramen.filter((id) => id !== cup.id).map((id) => (
            <option key={id} value={id}>
              {displayName(data.products[id].name)} ({data.products[id].cupSize})
            </option>
          ))}
        </select>
      </label>
      <p className="text-lg" role="status" data-testid="compare-summary">
        {samePair && <>AI가 추천한 이름은 둘 다 <PairName pair={samePair} />예요. </>}
        {gap.a === gap.b ? (
          <>나트륨 기준 이내로 고를 수 있는 다음 끼니 메뉴 수는 두 컵이 같아요.</>
        ) : (
          <>
            「{gap.label}」 메뉴 {gap.total}개 중 나트륨 기준 이내로 맞출 수 있는 것은 {displayName(cup.name)} 뒤 <strong>{gap.a}개</strong>, {displayName(other.name)} 뒤 <strong>{gap.b}개</strong>예요.
          </>
        )}
      </p>
      <table className="w-full table-fixed border-collapse text-left">
        <caption className="sr-only">먹은 컵라면과 견줄 컵라면 비교</caption>
        <thead>
          <tr className="border-b-2 border-ink align-bottom text-sm">
            <th scope="col" className="py-2 pr-2">1개 기준</th>
            <th scope="col" className="py-2 pr-2 text-right">먹은 컵<br />{displayName(cup.name)}</th>
            <th scope="col" className="py-2 text-right">견줄 컵<br />{displayName(other.name)}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, a, b]) => (
            <tr key={label} className="border-b border-line/30">
              <th scope="row" className="py-2 pr-2 text-sm font-normal">{label}</th>
              <td className="py-2 pr-2 text-right font-bold">{a}</td>
              <td className="py-2 text-right font-bold">{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-sm text-ink-soft">「메뉴」는 나트륨 기준 이내로 맞출 수 있는 메인 메뉴 수예요. 수가 적어도 끼니는 챙겨 드세요.</p>
      <details className="text-sm">
        <summary className="cursor-pointer font-bold">근거와 계산 방법</summary>
        <div className="mt-2 space-y-2">
          <ul className="list-disc space-y-1 pl-5">
            <CupEvidence p={cup} data={data} />
            <CupEvidence p={other} data={data} />
          </ul>
          {isLow && low && (
            <>
              <p>
                <GenRankLink href={genrankQuestionUrl(low.slug)}>「{data.questions[low.slug].text}」</GenRankLink>에서 AI가 추천한 이름 {low.names}개 중 {low.linkedNames}개를 컵 제품 {low.cups.length}개로 이었어요. 나머지 {low.names - low.linkedNames}개는 이 목록에 이은 컵 제품이 없어 뺐어요. 컵라면 {low.listed}개의 중간값은 열량 {nf.format(low.energyMedian)}kcal, 나트륨 {nf.format(low.sodiumMedian)}mg이에요.
              </p>
              <ul className="list-disc space-y-1 pl-5">
                {low.cups.map((p) => (
                  <li key={p.id}>
                    {displayName(p.name)}: {kcal(p)}, {mg(p)}
                    {low.reversed.includes(p) && <strong> (열량은 적은 쪽, 나트륨은 많은 쪽)</strong>}
                  </li>
                ))}
              </ul>
            </>
          )}
          <p>GenRank의 추천 이름은 컵 크기를 정하지 않아요. AI가 봉지라면을 두고 한 말일 수도 있어요.</p>
          <Limits />
          <SourceGroup data={data} questions={[...cup.mentions, ...other.mentions].map((m) => m.slug)} />
          <NutritionSource />
        </div>
      </details>
    </section>
  );
}
