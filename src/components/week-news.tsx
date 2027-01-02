/** 첫 화면 맨 위의 진열대 안내 한 줄. 직전 측정 주와 실제로 달라진 것만 적고, 누르면 펼쳐진다 */
import Link from "next/link";
import type { ReactNode } from "react";
import { findCup, findQuestion, pagePath, startWithCup } from "@/lib/pages/catalog";
import { entityNamed, topMention } from "@/lib/plan/cups";
import { causeOf, hasNews, menuGroups, newsHeadline, type ItemValues, type SizeHeadline, type WeekNews as News } from "@/lib/plan/news";
import { freshOffers } from "@/lib/plan/fresh";
import { displayName } from "@/lib/plan/recommend";
import type { AppData } from "@/lib/plan/types";
import { FreshEvidence, FreshSource } from "./fresh-meal";
import { NutritionSource, SourceGroup, SourceLinks, TopSource } from "./genrank-link";
import { Lid, lidColor, lidName } from "./cup-art";

const nf = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });
const LINK = "font-bold underline underline-offset-2";
const SHELF = "border-b-[6px] border-[#c08a4a] bg-[#f6e3c4]";

function Part({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="font-black">{title}</h3>
      {note && <p className="text-sm text-ink-soft">{note}</p>}
      <div className="mt-1">{children}</div>
    </section>
  );
}

function CupName({ data, name }: { data: AppData; name: string }) {
  const cup = findCup(data, name.replace(/\s+/g, "-"));
  return cup ? <Link href={pagePath.cup(cup)} className={LINK}>{name}</Link> : <>{name}</>;
}

function QuestionName({ data, slug }: { data: AppData; slug: string }) {
  const q = findQuestion(data, slug);
  return q ? <Link href={pagePath.question(slug)} className={LINK}>「{q.text}」</Link> : <>「{data.questions[slug]?.text ?? slug}」</>;
}

/** 새로 들어온 컵: 진열대에 놓인 뚜껑. 이름은 상세 페이지로, 버튼은 이 컵을 골라 둔 첫 화면으로 */
function NewCups({ data, names }: { data: AppData; names: string[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-4">
      {names.map((name) => {
        const id = data.ramen.find((r) => data.products[r].name === name);
        if (!id) return null;
        const cup = data.products[id];
        const lid = lidName(name);
        return (
          <li key={id} className="flex w-32 flex-col items-center gap-1 text-center">
            <Lid color={lidColor(data.ramen.indexOf(id))} main={lid.main} sub={lid.sub} size={76} />
            <Link href={pagePath.cup(cup)} className={`${LINK} leading-snug`}>{name}</Link>
            {/* 같은 첫 화면에서 컵만 고른다. 주소의 # 뒤는 서버로 가지 않는다 */}
            <a href={startWithCup(cup)} className="rounded-full border-2 border-ink bg-surface px-3 py-1.5 text-sm font-bold hover:bg-paper-deep">
              이 컵 먹었어요<span className="sr-only">: {name}</span>
            </a>
            <TopSource data={data} p={cup} />
          </li>
        );
      })}
    </ul>
  );
}

function Menus({ data, list, link }: { data: AppData; list: News["menus"]; link: boolean }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {menuGroups(list).map((g) => {
        // 지금 목록에 있는 메뉴는 추천된 질문 페이지로 잇는다
        const item = link ? data.meal.items.find((i) => i.productId && g.names.includes(i.name)) : undefined;
        const slug = item && topMention(data.products[item.productId!])?.slug;
        return (
          <li key={g.title}>
            <strong>{g.title}</strong>
            {slug && <> · <QuestionName data={data} slug={slug} /> <TopSource data={data} p={data.products[item!.productId!]} /></>}
          </li>
        );
      })}
    </ul>
  );
}

const sizeText = (s: SizeHeadline) => `「${s.style}」 메뉴가 ${s.large} 뒤 ${s.largeMenus}개, ${s.small} 뒤 ${s.smallMenus}개`;
const valueText = (a: ItemValues, b: ItemValues) =>
  [
    a.amount !== b.amount && `1개 ${a.amount} → ${b.amount}`,
    Math.round(a.sodiumMg) !== Math.round(b.sodiumMg) && `나트륨 ${nf.format(a.sodiumMg)}mg → ${nf.format(b.sodiumMg)}mg`,
    a.energyKcal !== null && b.energyKcal !== null && Math.round(a.energyKcal) !== Math.round(b.energyKcal) && `열량 ${nf.format(a.energyKcal)}kcal → ${nf.format(b.energyKcal)}kcal`,
  ].filter(Boolean).join(", ") || "열량 값이 달라짐";

function Details({ data, news }: { data: AppData; news: News }) {
  const cups = (change: "in" | "out", ...causes: ("genrank" | "scope" | "nutrition")[]) => causes.flatMap((c) => causeOf(news.cups, change, c).map((x) => x.name));
  const menus = (change: "in" | "out", ...causes: ("genrank" | "scope" | "nutrition")[]) => causes.flatMap((c) => causeOf(news.menus, change, c));
  const names = (list: string[]) => list.map((n, i) => <span key={n}>{i > 0 && ", "}<CupName data={data} name={n} /></span>);
  const [fresh, added, gone, removed] = [cups("in", "genrank"), cups("in", "scope", "nutrition"), cups("out", "genrank"), cups("out", "scope", "nutrition")];
  const [freshMenus, addedMenus, goneMenus, removedMenus] = [menus("in", "genrank"), menus("in", "scope", "nutrition"), menus("out", "genrank"), menus("out", "scope", "nutrition")];
  const ours = added.length + removed.length + addedMenus.length + removedMenus.length > 0;
  const { size, low } = news;
  const start = size?.after && findCup(data, size.after.large.replace(/\s+/g, "-"));
  return (
    <div className="space-y-5 pb-5 pt-2" data-testid="week-news-details">
      <FreshPart data={data} />
      {fresh.length > 0 && <Part title="새로 추천된 컵라면"><NewCups data={data} names={fresh} /></Part>}
      {freshMenus.length > 0 && <Part title="새로 추천된 다음 끼니"><Menus data={data} list={freshMenus} link /></Part>}
      {gone.length + goneMenus.length > 0 && (
        <Part title="이번에는 추천에 나오지 않았어요" note="이번에 모은 AI 답변에 이름이 없었다는 뜻이에요. 판매나 품질과는 상관없어요.">
          {gone.length > 0 && <p>컵라면: {names(gone)}</p>}
          {goneMenus.length > 0 && <p>다음 끼니: {menuGroups(goneMenus).map((g) => g.title).join(", ")}</p>}
        </Part>
      )}
      {news.answers.length > 0 && (
        <Part title="추천한 AI 답변 수가 달라졌어요" note="맛이나 건강에 더 좋거나 나빠졌다는 뜻이 아니에요.">
          <ul className="list-disc space-y-1 pl-5">
            {news.answers.slice(0, 3).map((a) => (
              <li key={a.name + a.question} data-testid="answer-change" data-change={`${a.question}|${a.name}|${a.after}`}>
                <strong>{a.name}</strong> 답변 {a.total}개 중 {a.before}개 → {a.after}개 · <QuestionName data={data} slug={a.question} />{" "}
                <SourceLinks data={data} question={a.question} entity={entityNamed(data, a.name)} className="text-sm" />
              </li>
            ))}
          </ul>
          <SourceGroup data={data} questions={news.answers.slice(0, 3).map((a) => a.question)} className="mt-1" />
          {news.answers.length > 3 && <p className="text-sm text-ink-soft">많이 달라진 3건만 적었어요. 모두 {news.answers.length}건이에요.</p>}
        </Part>
      )}
      {(size || low) && (
        <Part title="컵 비교 결과가 달라졌어요" note="목록이나 영양값이 바뀌어 다시 계산했어요. 메뉴 수는 19~29세 여성의 나트륨 기준이에요.">
          {size?.before && <p>{news.previousWeek} 주: {sizeText(size.before)}</p>}
          {size?.after && <p>{news.weekStart} 주: <strong>{sizeText(size.after)}</strong></p>}
          {size && !size.after && <p>이번에는 같은 이름의 큰컵과 작은컵 쌍이 없어요.</p>}
          {low && low.in.length > 0 && <p>저칼로리 질문에 나왔는데 나트륨은 많은 쪽인 컵에 들어감: {names(low.in)}</p>}
          {low && low.out.length > 0 && <p>저칼로리 질문에 나왔는데 나트륨은 많은 쪽인 컵에서 빠짐: {names(low.out)}</p>}
          {start && data.ramen.includes(start.id) && <p className="mt-1"><a href={startWithCup(start)} className={LINK}>{start.name} 골라 두고 비교하기</a></p>}
        </Part>
      )}
      {news.values.length > 0 && (
        <Part title="식약처 영양값이 바뀌었어요" note="AI 추천이 아니라 식약처 DB의 값이나 1개 무게가 바뀐 거예요.">
          <ul className="list-disc space-y-1 pl-5">
            {news.values.slice(0, 5).map((v) => <li key={v.name}>{v.cup ? <CupName data={data} name={v.name} /> : <strong>{v.name}</strong>}: {valueText(v.before, v.after)}</li>)}
          </ul>
          {news.values.length > 5 && <p className="text-sm text-ink-soft">모두 {news.values.length}건이에요.</p>}
        </Part>
      )}
      {ours && (
        <Part title="이 서비스가 목록을 고쳤어요" note="AI 추천이 바뀐 것이 아니라, 저희가 잇는 제품이나 질문을 고쳤거나 영양값을 확인한 결과예요.">
          {added.length > 0 && <NewCups data={data} names={added} />}
          {addedMenus.length > 0 && <p>더한 다음 끼니: {menuGroups(addedMenus).map((g) => g.title).join(", ")}</p>}
          {removed.length > 0 && <p>뺀 컵라면: {names(removed)}</p>}
          {removedMenus.length > 0 && <p>뺀 다음 끼니: {menuGroups(removedMenus).map((g) => g.title).join(", ")}</p>}
        </Part>
      )}
      {news.recipes.in + news.recipes.out > 0 && (
        <p>요리 메뉴: 식약처 레시피 DB에서 {[news.recipes.in && `${news.recipes.in}개가 더해지고`, news.recipes.out && `${news.recipes.out}개가 빠졌어요`].filter(Boolean).join(" ").replace(/더해지고$/, "더해졌어요")}.</p>
      )}
      <p className="text-sm text-ink-soft">GenRank.com {news.previousWeek} 주와 {news.weekStart} 주 측정을 견줬어요.</p>
      <NutritionSource />
    </div>
  );
}

const SUMMARY = "cursor-pointer max-sm:flex max-sm:min-h-11 max-sm:items-center max-sm:gap-2 max-sm:py-1.5 max-sm:text-sm max-sm:leading-snug";
const Arrow = () => <span aria-hidden="true" className="ml-auto shrink-0 font-bold transition group-open:rotate-180 sm:hidden">▾</span>;

/** 기본 추천 후보에 드는 새 메뉴 */
const freshMenus = (data: AppData) => freshOffers(data, null, "simple").map((o) => ({ menu: o.menu, title: displayName(o.mains[0].name) + (o.mains.length > 1 ? ` 외 ${o.mains.length - 1}개` : "") }));

function FreshPart({ data }: { data: AppData }) {
  const list = freshMenus(data);
  if (!list.length) return null;
  return (
    <Part title="이번 주 새 한 끼" note="직전 3주에는 없다가 이번 주 AI 답변에 처음 나온 메뉴예요. 컵라면을 고르면 식판 아래에서 차릴 수 있어요. 내 기준을 고르면 그 기준에 맞을 때만 나와요.">
      <ul className="space-y-3">
        {list.map(({ menu, title }) => <li key={menu.productId}><p className="font-bold">{title}</p><FreshEvidence data={data} menu={menu} /></li>)}
      </ul>
      <div className="mt-2"><FreshSource data={data} menus={list.map((x) => x.menu)} /></div>
    </Part>
  );
}

export function WeekNews({ data }: { data: AppData }) {
  const { news } = data;
  const fresh = freshMenus(data);
  return (
    <aside className={SHELF} aria-label="컵라면 소식" data-testid="week-news">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        {news && hasNews(news) ? (
          <details className="group">
            <summary className={SUMMARY}>
              {/* 소식이 길어도 휴대폰에서는 두 줄까지만. 펼치면 모두 나온다 */}
              <span className="max-sm:line-clamp-2 max-sm:group-open:line-clamp-none">
                <strong className="text-ramen-deep">이번 주 컵라면 소식</strong> {newsHeadline(news)}
              </span>
              <Arrow />
            </summary>
            <Details data={data} news={news} />
          </details>
        ) : fresh.length > 0 ? (
          <details className="group">
            <summary className={SUMMARY}>
              <span className="max-sm:line-clamp-2 max-sm:group-open:line-clamp-none">
                <strong className="text-ramen-deep">이번 주 새 한 끼</strong> {fresh[0].title}{fresh.length > 1 && `, 그 밖에 ${fresh.length - 1}가지`}
              </span>
              <Arrow />
            </summary>
            <div className="pb-5 pt-2" data-testid="week-news-details"><FreshPart data={data} /></div>
          </details>
        ) : (
          <p className="py-2 text-xs sm:py-3 sm:text-sm">
            {news ? (
              <>{news.weekStart} 주 추천을 확인했어요. {news.previousWeek} 주와 달라진 컵라면과 메뉴가 없어요.</>
            ) : (
              <><strong>{data.weekStart} 주</strong> AI 추천이에요. 다음 주 추천이 나오면 달라진 점을 여기에 적어요.</>
            )}
          </p>
        )}
      </div>
    </aside>
  );
}
