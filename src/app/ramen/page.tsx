import Link from "next/link";
import { GenRankLink } from "@/components/genrank-link";
import { CupShelf, Page, Section, StartButton } from "@/components/page-parts";
import { genrankQuestionUrl } from "@/lib/genrank/links";
import { brandPages, categoryPages, cupsWithPage, pagePath, questionPages } from "@/lib/pages/catalog";
import { data } from "@/lib/pages/data";
import { pageMeta } from "@/lib/pages/site";

const cups = cupsWithPage(data);
const brands = brandPages(data);
/** 컵라면 이름이 나온 GenRank 질문 */
const asked = questionPages(data).filter((q) => q.cups.length > 0);

export const metadata = pageMeta({
  title: `컵라면 ${cups.length}종 나트륨·열량 비교`,
  description: `${cups.slice(0, 3).map((c) => c.name).join(", ")} 등 컵라면 ${cups.length}종의 1개 기준 나트륨과 열량을 식약처 영양값으로 모았어요. 큰컵과 작은컵을 나눠 볼 수 있어요.`,
  path: pagePath.cups(),
});

const Links = ({ items }: { items: { href: string; label: string }[] }) => (
  <ul className="flex flex-wrap gap-2">
    {items.map((i) => (
      <li key={i.href}>
        <Link href={i.href} className="inline-block rounded-xl border-2 border-line/40 bg-surface px-3.5 py-2 font-bold hover:border-ramen-deep">{i.label}</Link>
      </li>
    ))}
  </ul>
);

export default function CupsPage() {
  return (
    <Page crumbs={[{ href: pagePath.cups(), label: "컵라면" }]}>
      <header className="space-y-4">
        <h1 className="text-4xl font-black leading-tight">컵라면 {cups.length}종, 나트륨은 얼마나 될까요?</h1>
        <p className="text-lg text-ink-soft">AI가 추천한 라면 이름에 이은 컵 제품이에요. 뚜껑을 누르면 자세한 영양값과 다음 끼니 이야기를 볼 수 있어요.</p>
        <StartButton />
      </header>
      {(["큰컵", "작은컵"] as const).map((size) => (
        <Section key={size} title={`${size} (1개 90g ${size === "큰컵" ? "이상" : "미만"})`}>
          <CupShelf cups={cups.filter((c) => c.cupSize === size)} />
        </Section>
      ))}
      <p className="text-sm text-ink-soft">
        이 이름들이 나온 GenRank 질문({data.weekStart} 주 측정):{" "}
        {asked.map((q, i) => (
          <span key={q.slug}>
            {i > 0 && ", "}
            <GenRankLink href={genrankQuestionUrl(q.slug)}>「{q.text}」</GenRankLink>
          </span>
        ))}
      </p>
      <Section title="브랜드로 보기">
        <Links items={brands.filter((b) => b.kind === "brand").map((b) => ({ href: pagePath.brand(b.slug), label: b.name }))} />
      </Section>
      <Section title="큰컵과 작은컵 비교">
        <Links items={brands.filter((b) => b.kind === "family").map((b) => ({ href: pagePath.brand(b.slug), label: b.name }))} />
      </Section>
      <Section title="AI에게 물어본 질문으로 보기">
        <Links items={questionPages(data).map((q) => ({ href: pagePath.question(q.slug), label: q.text }))} />
      </Section>
      <Section title="카테고리로 보기">
        <Links items={categoryPages(data).map((c) => ({ href: pagePath.category(c.key), label: c.label }))} />
      </Section>
    </Page>
  );
}
