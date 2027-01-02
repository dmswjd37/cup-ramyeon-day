import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GenRankLink, NutritionSource, SourceGroup } from "@/components/genrank-link";
import { CupShelf, MenuList, Page, Section, SpreadNote, StartButton, num } from "@/components/page-parts";
import { CATEGORY_LABEL, genrankQuestionUrl } from "@/lib/genrank/links";
import { findQuestion, lowCalorieOf, pagePath, questionPages, sodiumSpread } from "@/lib/pages/catalog";
import { data } from "@/lib/pages/data";
import { pageMeta } from "@/lib/pages/site";
import { displayName } from "@/lib/plan/recommend";
import type { AppProduct } from "@/lib/plan/types";

export const ensureStatic = "navigation";
export const generateStaticParams = () => questionPages(data).map((q) => ({ slug: q.slug }));

const counted = (cups: number, menus: number) => [cups && `컵라면 ${cups}개`, menus && `메뉴 ${menus}개`].filter(Boolean).join("와 ");

export async function generateMetadata({ params }: PageProps<"/questions/[slug]">): Promise<Metadata> {
  const q = findQuestion(data, (await params).slug);
  if (!q) return {};
  const s = sodiumSpread(q);
  return pageMeta({
    title: `「${q.text}」 AI 추천 제품의 영양값`,
    description: `AI 답변 ${q.answers}개에 나온 이름을 식약처 영양값에 이었어요(${data.weekStart} 주). ${counted(q.cups.length, q.menus.length)}${s ? `, 1개 나트륨 ${num(s.low.sodiumMg, "mg")}~${num(s.high.sodiumMg, "mg")}` : ""}.`,
    path: pagePath.question(q.slug),
  });
}

export default async function QuestionPageView({ params }: PageProps<"/questions/[slug]">) {
  const q = findQuestion(data, (await params).slug);
  if (!q) notFound();
  const spread = sodiumSpread(q);
  const low = lowCalorieOf(data, q.slug);
  const answersOf = (p: AppProduct) => p.mentions.find((m) => m.slug === q.slug)!.answers;
  const cups = [...q.cups].sort((a, b) => answersOf(b) - answersOf(a));
  return (
    <Page crumbs={[...q.categories.filter((c) => CATEGORY_LABEL[c]).slice(0, 1).map((c) => ({ href: pagePath.category(c), label: CATEGORY_LABEL[c] })), { href: pagePath.question(q.slug), label: "질문" }]}>
      <header className="space-y-4">
        <p className="text-sm font-bold text-ramen-deep">AI에게 이렇게 물었어요</p>
        <h1 className="relative rounded-3xl bg-ramen p-5 text-3xl font-black leading-tight text-on-ramen after:absolute after:-bottom-3 after:left-10 after:h-6 after:w-6 after:rotate-45 after:bg-ramen sm:text-4xl">「{q.text}」</h1>
        <p className="pt-2">
          {data.weekStart} 주에 AI 답변 {q.answers}개를 모은 결과예요. 답에 나온 이름 가운데 {counted(q.cups.length, q.menus.length)}를 식약처 영양값에 이었어요.
        </p>
        <div className="space-y-1">
          <SourceGroup data={data} questions={[q.slug]}><GenRankLink href={genrankQuestionUrl(q.slug)}>질문 페이지</GenRankLink></SourceGroup>
          <NutritionSource />
        </div>
        {spread && <SpreadNote spread={spread} same="같은 질문의 추천" />}
        {low && low.reversed.length > 0 && (
          <p className="rounded-2xl border-2 border-ink bg-sun-soft p-4 text-lg" data-testid="low-calorie-finding">
            저칼로리를 물었는데, 컵라면 {low.cups.length}개 중 {low.reversed.length}개(
            {low.reversed.map((p, i) => (
              <span key={p.id}>
                {i > 0 && ", "}
                <Link href={pagePath.cup(p)} className="font-bold underline underline-offset-2">{displayName(p.name)}</Link>
              </span>
            ))}
            )는 열량은 적은 쪽인데 <strong>나트륨은 많은 쪽</strong>이에요. 이 서비스의 컵라면 {low.listed}개 중간값(열량 {num(low.energyMedian, "kcal")}, 나트륨 {num(low.sodiumMedian, "mg")})과 견줬어요. AI가 추천한 이름 {low.names}개 중 컵 제품으로 이은 것은 {low.linkedNames}개예요.
          </p>
        )}
      </header>
      {cups.length > 0 && (
        <Section title={`이 질문에서 이어진 컵라면 ${cups.length}개`}>
          <CupShelf cups={cups} slugs={[q.slug]} />
          <p className="text-sm text-ink-soft">답변 수는 AI가 그 이름을 말한 횟수예요. 컵 크기까지 고른 추천은 아니에요.</p>
        </Section>
      )}
      {q.menus.length > 0 && (
        <Section title={`다음 끼니 후보로 이어진 메뉴 ${q.menus.length}개`}>
          <MenuList menus={q.menus} slugs={[q.slug]} />
        </Section>
      )}
      <StartButton />
    </Page>
  );
}
