/** 개별 페이지(/ramen, /brands, /questions, /categories)가 함께 쓰는 조각. 모두 서버에서 그린다 */
import Link from "next/link";
import type { ReactNode } from "react";
import { data, status } from "@/lib/pages/data";
import { pagePath, startWithCup, type Spread } from "@/lib/pages/catalog";
import { foodLook } from "@/lib/plan/food-look";
import { displayName } from "@/lib/plan/recommend";
import type { AppProduct, MealItem, ProductMention } from "@/lib/plan/types";
import { Lid, lidColor, lidName } from "./cup-art";
import { DataFailure, DataStatus } from "./data-status";
import { FoodArt } from "./food-art";
import { SourceLinks, TopSource, mentionData } from "./genrank-link";

const nf = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });
export const num = (v: number | null | undefined, unit: string) => (v == null ? "정보 없음" : `${nf.format(v)}${unit}`);

export const cupColor = (p: AppProduct) => lidColor(Math.max(0, data.ramen.indexOf(p.id)));

export function Page({ crumbs, children }: { crumbs: { href: string; label: string }[]; children: ReactNode }) {
  return (
    <main id="main">
    <DataFailure data={data} status={status} />
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-8 sm:px-6">
      <nav aria-label="현재 위치" className="text-sm">
        <ol className="flex flex-wrap gap-x-2">
          {[{ href: "/", label: "첫 화면" }, ...crumbs].map((c, i) => (
            <li key={c.href} className="after:ml-2 after:content-['›'] last:after:content-none">
              {i === crumbs.length ? <span aria-current="page">{c.label}</span> : <Link href={c.href} className="font-bold underline underline-offset-2">{c.label}</Link>}
            </li>
          ))}
        </ol>
      </nav>
      {children}
      <footer className="space-y-2 border-t-2 border-line/30 pt-6 text-sm text-ink-soft">
        <p>출처: GenRank.com 질문별 AI 답변 {data.weekStart} 주 측정, 식품의약품안전처 식품영양성분DB정보(공공데이터포털)</p>
        <DataStatus data={data} status={status} />
        <p>AI 추천 횟수는 영양이 좋다는 뜻이 아니에요. AI가 말한 이름에는 컵 크기가 없고, 봉지라면을 두고 한 말일 수도 있어요. 나이대 집단의 참고 정보이며 의학적 조언이 아니에요.</p>
        <p>
          <Link href={pagePath.cups()} className="font-bold underline underline-offset-2">컵라면 영양정보 모두 보기</Link>
        </p>
      </footer>
    </div>
    </main>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-black">{title}</h2>
      {children}
    </section>
  );
}

/** 기존 첫 화면으로. # 뒤와 이전 주소(referrer)는 서버로 가지 않으므로 고른 컵이 접속 기록에 남지 않는다. 첫 화면이 주소를 읽도록 새로 연다 */
export function StartButton({ cup }: { cup?: AppProduct }) {
  return (
    <a
      href={cup ? startWithCup(cup) : "/"}
      referrerPolicy="no-referrer"
      className="inline-block w-full rounded-2xl bg-ramen px-6 py-4 text-center text-lg font-black text-on-ramen shadow-[0_5px_0_var(--ramen-deep)] transition active:translate-y-1 active:shadow-none sm:w-auto"
      data-testid="start-with-cup"
    >
      {cup ? "이 컵라면으로 다음 끼니 찾아보기" : "먹은 컵라면으로 다음 끼니 찾아보기"}
    </a>
  );
}

/** 뚜껑 선반: 누르면 상세 페이지. slugs를 주면 그 질문들의 추천 답변 수와 원문 링크를 카드 링크 밖에 적는다 */
export function CupShelf({ cups, slugs }: { cups: AppProduct[]; slugs?: string[] }) {
  return (
    <ul className="grid grid-cols-2 gap-x-2 gap-y-5 rounded-3xl bg-[#f6e3c4] p-4 sm:grid-cols-3 lg:grid-cols-4" data-testid="cup-shelf">
      {cups.map((p) => {
        const n = lidName(displayName(p.name));
        return (
          <li key={p.id} className="flex flex-col text-center">
            <Link href={pagePath.cup(p)} className="group flex flex-col items-center gap-1 rounded-2xl p-2 text-center hover:bg-white/50">
              <span className="flex h-[92px] items-center transition group-hover:-rotate-6">
                <Lid color={cupColor(p)} main={n.main} sub={n.sub} size={p.cupSize === "큰컵" ? 92 : 68} />
              </span>
              <span className="font-bold leading-tight underline underline-offset-2">{displayName(p.name)}</span>
              <span className="text-sm text-ink-soft">
                {p.nutrition!.packageAmount}
                {p.nutrition!.unit} · 나트륨 {num(p.nutrition!.perPackage!.sodiumMg, "mg")} · {num(p.nutrition!.perPackage!.energyKcal, "kcal")}
              </span>
              {data.resting.includes(p.id) && <span className="text-sm font-bold">이번 주 추천에는 없어요</span>}
            </Link>
            {slugs && <TopSource data={data} p={p} slugs={slugs} />}
          </li>
        );
      })}
    </ul>
  );
}

/** 다음 끼니에 나오는 메뉴. 많으면 접어 둔다(내용은 HTML에 모두 들어 있다) */
export function MenuList({ menus, slugs }: { menus: MealItem[]; slugs?: string[] }) {
  const list = (items: MealItem[]) => (
    <ul className="grid gap-3 sm:grid-cols-2">
      {items.map((i) => (
        <li key={i.id} className="flex items-center gap-3 rounded-2xl bg-surface p-3">
          <FoodArt look={foodLook(i)} className="h-14 w-20 shrink-0" />
          <span>
            <strong className="block leading-tight">{displayName(i.name)}</strong>
            <span className="text-sm text-ink-soft">
              {i.amount} · 나트륨 {num(i.values.sodiumMg, "mg")} · {num(i.values.energyKcal, "kcal")} · 단백질 {num(i.values.proteinG, "g")}
            </span>
            {slugs && i.productId && <TopSource data={data} p={data.products[i.productId]} slugs={slugs} />}
          </span>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="space-y-3">
      {list(menus.slice(0, 6))}
      {menus.length > 6 && (
        <details>
          <summary className="cursor-pointer font-bold">나머지 {menus.length - 6}개 보기</summary>
          <div className="mt-3">{list(menus.slice(6))}</div>
        </details>
      )}
      <p className="text-sm text-ink-soft">1개(포장 전체) 기준이에요.</p>
    </div>
  );
}

/** 질문별 추천 답변 수: 우리 질문 페이지와 GenRank 원문 */
export function MentionList({ mentions }: { mentions: ProductMention[] }) {
  return (
    <ul className="space-y-3">
      {[...mentions]
        .filter((m) => data.questions[m.slug])
        .sort((a, b) => b.answers - a.answers)
        .map((m) => (
          <li key={m.slug} className="rounded-2xl bg-surface p-4" {...mentionData(m)}>
            <Link href={pagePath.question(m.slug)} className="font-bold underline underline-offset-2">「{data.questions[m.slug].text}」</Link>
            <span className="block">
              AI 답변 {data.questions[m.slug].answers}개 중 <strong className="text-ramen-deep">{m.answers}개</strong>에 나왔어요 · {data.weekStart} 주
            </span>
            <SourceLinks question={m.slug} text={data.questions[m.slug].text} entity={m.entity} className="text-sm" />
          </li>
        ))}
    </ul>
  );
}

/** same: 무엇이 같은 것끼리 견줬는지(예: "같은 질문의 추천") */
export function SpreadNote({ spread, same }: { spread: Spread; same: string }) {
  const { low, high } = spread;
  return (
    <p className="rounded-2xl border-2 border-ink bg-sun-soft p-4 text-lg" data-testid="page-finding">
      식약처 영양값과 이어 보니, 함께 나온 {spread.what} {spread.count}개의 나트륨은 1개에 <strong>{num(low.sodiumMg, "mg")}</strong>({displayName(low.name)})부터{" "}
      <strong>{num(high.sodiumMg, "mg")}</strong>({displayName(high.name)})까지예요.
      {low.sodiumMg > 0 && high.sodiumMg / low.sodiumMg >= 1.5 && <> {same}이라도 {(high.sodiumMg / low.sodiumMg).toFixed(1)}배 차이가 나요.</>}
    </p>
  );
}
