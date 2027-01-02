import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GenRankLink, NutritionSource } from "@/components/genrank-link";
import { CupShelf, MenuList, Page, Section, SpreadNote, StartButton } from "@/components/page-parts";
import { genrankCategoryUrl, genrankQuestionUrl } from "@/lib/genrank/links";
import { categoryPages, findCategory, pagePath, sodiumSpread, type CategoryPage } from "@/lib/pages/catalog";
import { data } from "@/lib/pages/data";
import { pageMeta } from "@/lib/pages/site";
import { displayName } from "@/lib/plan/recommend";

export const ensureStatic = "navigation";
export const generateStaticParams = () => categoryPages(data).map((c) => ({ slug: c.key }));

const counted = (c: CategoryPage) => [c.cups.length && `컵라면 ${c.cups.length}개`, c.menus.length && `메뉴 ${c.menus.length}개`].filter(Boolean).join("와 ");

export async function generateMetadata({ params }: PageProps<"/categories/[slug]">): Promise<Metadata> {
  const c = findCategory(data, (await params).slug);
  if (!c) return {};
  const names = [...c.cups, ...c.menus].slice(0, 3).map((x) => displayName(x.name));
  return pageMeta({
    title: `${c.label}: AI 추천 제품 영양값 모음`,
    description: `${c.label} 질문 ${c.questions.length}개에서 AI가 추천한 이름을 식약처 영양값에 이었어요. ${names.join(", ")} 등 ${counted(c)}의 나트륨과 열량을 볼 수 있어요.`,
    path: pagePath.category(c.key),
  });
}

export default async function CategoryPageView({ params }: PageProps<"/categories/[slug]">) {
  const c = findCategory(data, (await params).slug);
  if (!c) notFound();
  const spread = sodiumSpread(c);
  const slugs = c.questions.map((q) => q.slug);
  return (
    <Page crumbs={[{ href: pagePath.cups(), label: "컵라면" }, { href: pagePath.category(c.key), label: c.label }]}>
      <header className="space-y-4">
        <p className="inline-block rounded-full bg-ink px-3 py-0.5 text-sm font-bold text-surface">카테고리</p>
        <h1 className="text-4xl font-black leading-tight">{c.label}</h1>
        <p>
          GenRank의 이 카테고리 질문 {c.questions.length}개에서 {counted(c)}를 식약처 영양값에 이었어요.
        </p>
        <div className="space-y-1">
          <p className="text-sm leading-snug"><strong className="text-[#1f4a73]">출처: GenRank.com</strong> · <GenRankLink href={genrankCategoryUrl(c.key)}>카테고리 페이지 「{c.label}」</GenRankLink><span className="text-ink-soft"> · {data.weekStart} 주 측정</span></p>
          <NutritionSource />
        </div>
        {spread && <SpreadNote spread={spread} same="같은 카테고리의 추천" />}
      </header>
      <Section title="이 카테고리의 질문">
        <ul className="space-y-3">
          {c.questions.map((q) => (
            <li key={q.slug} className="rounded-2xl bg-surface p-4">
              <Link href={pagePath.question(q.slug)} className="font-bold underline underline-offset-2">「{q.text}」</Link>
              <span className="block text-sm text-ink-soft">AI 답변 {q.answers}개 · {data.weekStart} 주 · <GenRankLink href={genrankQuestionUrl(q.slug)}>질문<span className="sr-only"> 「{q.text}」</span></GenRankLink></span>
            </li>
          ))}
        </ul>
      </Section>
      {c.cups.length > 0 && (
        <Section title={`컵라면 ${c.cups.length}개`}>
          <CupShelf cups={c.cups} slugs={slugs} />
          <p className="text-sm text-ink-soft">이 카테고리에서 가장 많이 추천된 질문 하나의 답변 수예요. AI가 그 이름을 말한 횟수이고, 컵 크기까지 고른 추천은 아니에요.</p>
        </Section>
      )}
      {c.menus.length > 0 && (
        <Section title={`다음 끼니에 나오는 메뉴 ${c.menus.length}개`}>
          <MenuList menus={c.menus} slugs={slugs} />
        </Section>
      )}
      <StartButton />
    </Page>
  );
}
