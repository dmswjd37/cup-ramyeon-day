/** 식판 아래의 「이번 주 새 한 끼」. 근거와, 먹는 방식이 바뀌는지를 누르기 전에 보여 준다 */
import { genrankQuestionUrl } from "@/lib/genrank/links";
import type { FreshOffer } from "@/lib/plan/fresh";
import { MEAL_STYLES, leastRecent } from "@/lib/plan/meal";
import { displayName } from "@/lib/plan/recommend";
import type { AppData, FreshMenu, MealItem, MealStyle } from "@/lib/plan/types";
import { EntityLink, GenRankLink, SourceGroup, mentionData } from "./genrank-link";

const styleName = (s: MealStyle) => `「${MEAL_STYLES.find((x) => x.key === s)!.label}」`;

/** 견준 기간, 질문, 추천 답변 수, 출처 */
export function FreshEvidence({ data, menu }: { data: AppData; menu: FreshMenu }) {
  const { from, to, weekStart } = data.fresh!;
  const sourceOf = (question: string) => data.products[menu.productId].mentions.find((m) => m.slug === question)!;
  return (
    <div className="space-y-1 text-sm text-ink-soft" data-testid="fresh-evidence">
      {menu.evidence.map((e) => (
        <p key={e.question} {...mentionData(sourceOf(e.question))}>
          <GenRankLink href={genrankQuestionUrl(e.question)}>「{data.questions[e.question].text}」</GenRankLink> 이번 주({weekStart}) AI 답변 {e.total}개 중 <strong>{e.answers}개</strong>가 추천 · 직전 3주({from}~{to}) 답변 {e.beforeTotal}개 중 <strong>0개</strong> · <EntityLink data={data} entity={sourceOf(e.question).entity} />
        </p>
      ))}
    </div>
  );
}

/** 새 메뉴 묶음의 공통 출처 */
export const FreshSource = ({ data, menus }: { data: AppData; menus: FreshMenu[] }) => (
  <div className="space-y-1 text-sm">
    <SourceGroup data={data} questions={menus.flatMap((m) => m.evidence.map((e) => e.question))}>최근 4주 집계</SourceGroup>
    <p className="text-ink-soft">새로 출시됐다는 뜻은 아니에요.</p>
  </div>
);

function Offer({ data, offer, style, mainId, seen, onServe }: { data: AppData; offer: FreshOffer; style: MealStyle; mainId: string | undefined; seen: string[]; onServe: (offer: FreshOffer, item: MealItem) => void }) {
  const now = offer.mains.find((i) => i.id === mainId);
  const item = now ?? leastRecent(offer.mains, (i) => i.id, seen)!;
  const change = offer.style !== style;
  return (
    <div className="space-y-2">
      <p className="font-black leading-snug">{displayName(item.name)}{item.series && <span className="text-sm font-normal text-ink-soft"> · AI가 추천한 「{item.series}」 중 하나</span>}</p>
      <FreshEvidence data={data} menu={offer.menu} />
      {now ? (
        <p className="text-sm font-bold" data-testid="fresh-on-tray">지금 식판에 올라와 있어요.</p>
      ) : (
        <>
          {change && <p className="text-sm font-bold" data-testid="fresh-style-change">누르면 먹는 방식이 {styleName(style)}에서 {styleName(offer.style)}로 바뀌어요.</p>}
          <button type="button" onClick={() => onServe(offer, item)} className="min-h-11 w-full rounded-xl border-2 border-ink bg-surface px-4 py-2 font-bold hover:bg-paper-deep">
            {change ? "방식을 바꿔 이 메뉴로 차리기" : "이 메뉴로 차리기"}
            <span className="sr-only">: {displayName(item.name)}</span>
          </button>
        </>
      )}
    </div>
  );
}

/** 차릴 수 있는 새 메뉴가 없으면 아무것도 그리지 않는다 */
export function FreshMeal({ data, offers, ...rest }: { data: AppData; offers: FreshOffer[]; style: MealStyle; mainId: string | undefined; seen: string[]; onServe: (offer: FreshOffer, item: MealItem) => void }) {
  if (!offers.length) return null;
  const [first, ...others] = offers;
  return (
    <section aria-labelledby="fresh-title" className="space-y-2 rounded-3xl bg-surface p-4 text-ink" data-testid="fresh-meal">
      <h3 id="fresh-title" className="text-lg font-black text-ramen-deep">이번 주 새 한 끼</h3>
      <Offer data={data} offer={first} {...rest} />
      <FreshSource data={data} menus={offers.map((o) => o.menu)} />
      {others.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-bold">다른 새 메뉴 {others.length}가지</summary>
          <div className="space-y-4 pt-1">{others.map((o) => <Offer key={o.menu.productId} data={data} offer={o} {...rest} />)}</div>
        </details>
      )}
    </section>
  );
}
