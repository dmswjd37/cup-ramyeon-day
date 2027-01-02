import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EntityLink, SourceGroup } from "@/components/genrank-link";
import { CupShelf, MentionList, MenuList, Page, Section, SpreadNote, StartButton, num } from "@/components/page-parts";
import { brandPages, findBrand, pagePath, sodiumSpread, type BrandPage } from "@/lib/pages/catalog";
import { data } from "@/lib/pages/data";
import { pageMeta } from "@/lib/pages/site";
import { displayName } from "@/lib/plan/recommend";

export const ensureStatic = "navigation";
export const generateStaticParams = () => brandPages(data).map((b) => ({ slug: b.slug }));

const heading = (b: BrandPage) => (b.pair ? `${b.name}, 큰컵과 작은컵은 얼마나 다를까요?` : `${b.name} 컵라면 ${b.cups.length}종`);
const pct = (x: number) => `${Math.round(x * 100)}%`;

export async function generateMetadata({ params }: PageProps<"/brands/[slug]">): Promise<Metadata> {
  const b = findBrand(data, (await params).slug);
  if (!b) return {};
  const names = b.cups.map((c) => displayName(c.cup.name));
  return pageMeta({
    title: b.pair ? `${b.name} 큰컵·작은컵 나트륨 비교` : `${b.name} 컵라면 ${b.cups.length}종 나트륨·열량`,
    description: b.pair
      ? `${names.join("과 ")}을 식약처 영양값으로 견줬어요. 작은컵 무게는 큰컵의 ${pct(b.pair.weight)}, 나트륨은 ${pct(b.pair.sodium)}예요.`
      : `${names.slice(0, 4).join(", ")}${names.length > 4 ? " 등" : ""} ${b.name} 컵라면 ${names.length}종의 1개 기준 나트륨과 열량, AI 추천 기록을 모았어요.`,
    path: pagePath.brand(b.slug),
  });
}

export default async function BrandPageView({ params }: PageProps<"/brands/[slug]">) {
  const b = findBrand(data, (await params).slug);
  if (!b) notFound();
  const spread = sodiumSpread({ cups: b.cups.map((c) => c.cup), menus: [] });
  const byName = b.kind === "brand" ? b.cups.filter((c) => c.basis === "name") : [];
  return (
    <Page crumbs={[{ href: pagePath.cups(), label: "컵라면" }, { href: pagePath.brand(b.slug), label: b.name }]}>
      <header className="space-y-4">
        <p className="inline-block rounded-full bg-ink px-3 py-0.5 text-sm font-bold text-surface">{b.kind === "brand" ? "브랜드" : "제품군"}</p>
        <h1 className="text-4xl font-black leading-tight">{heading(b)}</h1>
        {b.pair ? (
          <p className="rounded-2xl border-2 border-ink bg-sun-soft p-4 text-lg" data-testid="page-finding">
            {b.mentions.length ? "AI가 추천한" : "GenRank의"} 이름은 같아도, 작은컵은 무게가 큰컵의 {pct(b.pair.weight)}이고 나트륨은 <strong className="text-2xl font-black text-ramen-deep">{pct(b.pair.sodium)}</strong>예요. 100{b.pair.large.nutrition!.unit}당 나트륨은 큰컵 {num(b.pair.large.nutrition!.per100.sodiumMg, "mg")}, 작은컵 {num(b.pair.small.nutrition!.per100.sodiumMg, "mg")}이에요.
          </p>
        ) : (
          spread && <SpreadNote spread={spread} same={`${b.name} 컵라면`} />
        )}
      </header>
      <Section title="이어진 컵라면">
        <CupShelf cups={b.cups.map((c) => c.cup)} />
        <p className="text-sm text-ink-soft">
          {b.kind === "brand"
            ? `식약처 DB의 제조사 이름에 「${b.name}」이 있는 컵라면이에요.${byName.length ? ` ${byName.map((c) => `${displayName(c.cup.name)}(DB 제조사 ${c.cup.nutrition!.maker})`).join(", ")}은 GenRank 이름에 「${b.name}」이 적혀 있어 함께 넣었어요.` : ""}`
            : "GenRank의 같은 이름에 이은 컵 제품이에요. GenRank 이름에는 컵 크기가 없어요."}
        </p>
        <StartButton />
      </Section>
      <Section title={`AI 답변에 나온 「${b.name}」`}>
        <p>
          GenRank 이름:{" "}
          {b.names.map((g, i) => (
            <span key={g.slug}>
              {i > 0 && ", "}
              <EntityLink data={data} entity={g} />
            </span>
          ))}
          {b.kind === "brand" && ". 제품이 아니라 브랜드 이름으로 나온 답변만 센 수예요."}
          {b.names.length > 1 && ". 질문마다 가장 많이 나온 이름의 답변 수예요."}
        </p>
        {b.mentions.length > 0 && <SourceGroup data={data} questions={b.mentions.map((m) => m.slug)} />}
        {b.mentions.length ? <MentionList mentions={b.mentions} /> : <p>{data.weekStart} 주에는 이 이름이 나온 답변이 없어요.</p>}
      </Section>
      {b.menus.length > 0 && (
        <Section title={`다음 끼니에 나오는 ${b.name} 메뉴 ${b.menus.length}개`}>
          <MenuList menus={b.menus} />
        </Section>
      )}
    </Page>
  );
}
