import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cup, lidName } from "@/components/cup-art";
import { GenRankLink, NutritionSource, SourceGroup } from "@/components/genrank-link";
import { CupShelf, MentionList, Page, Section, StartButton, cupColor, num } from "@/components/page-parts";
import { genrankEntityUrl, genrankQuestionUrl } from "@/lib/genrank/links";
import { brandPages, cupSlug, cupsWithPage, findCup, pagePairs, pagePath } from "@/lib/pages/catalog";
import { data } from "@/lib/pages/data";
import { pageMeta } from "@/lib/pages/site";
import { dailyReference } from "@/lib/nutrition/reference";
import { lowCalorieFinding, menuCounts, pairOf } from "@/lib/plan/discovery";
import { sodiumByAge } from "@/lib/plan/kdri";
import { displayName } from "@/lib/plan/recommend";
import { topicJosa } from "@/lib/plan/status";
import type { NutritionValues } from "@/lib/plan/types";

export const ensureStatic = "navigation";
export const generateStaticParams = () => cupsWithPage(data).map((p) => ({ slug: cupSlug(p) }));

const nf1 = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 1 });
const ROWS: [keyof NutritionValues, string, string][] = [
  ["energyKcal", "열량", "kcal"],
  ["sodiumMg", "나트륨", "mg"],
  ["carbG", "탄수화물", "g"],
  ["sugarG", "당류", "g"],
  ["fiberG", "식이섬유", "g"],
  ["proteinG", "단백질", "g"],
  ["fatG", "지방", "g"],
  ["satFatG", "포화지방", "g"],
  ["transFatG", "트랜스지방", "g"],
  ["cholesterolMg", "콜레스테롤", "mg"],
];
const val = (v: number | null, unit: string) => (v === null ? "정보 없음" : `${nf1.format(v)}${unit}`);

export async function generateMetadata({ params }: PageProps<"/ramen/[slug]">): Promise<Metadata> {
  const p = findCup(data, (await params).slug);
  if (!p) return {};
  const n = p.nutrition!;
  const name = displayName(p.name);
  const share = Math.round((n.perPackage!.sodiumMg! / dailyReference("female", "19-29").sodiumMg!.value!) * 100);
  return pageMeta({
    title: `${name} 나트륨·열량 (1개 ${n.packageAmount}${n.unit})`,
    description: `${name} 1개는 나트륨 ${num(n.perPackage!.sodiumMg, "mg")}, 열량 ${num(n.perPackage!.energyKcal, "kcal")}예요. 19~29세 하루 나트륨 참고 기준의 ${share}%. 식약처 영양값과 AI 추천 기록을 보고 다음 끼니를 찾아보세요.`,
    path: pagePath.cup(p),
  });
}

export default async function CupPage({ params }: PageProps<"/ramen/[slug]">) {
  const p = findCup(data, (await params).slug);
  if (!p) notFound();
  const n = p.nutrition!;
  const one = n.perPackage!;
  const name = displayName(p.name);
  const listed = data.ramen.includes(p.id);
  const pair = pairOf(pagePairs(data), p.id);
  const other = pair && (pair.large.id === p.id ? pair.small : pair.large);
  const low = lowCalorieFinding(data);
  const reversed = low?.reversed.some((x) => x.id === p.id);
  const rank = data.ramen.map((id) => data.products[id].nutrition!.perPackage!.sodiumMg!).filter((x) => x > one.sodiumMg!).length + 1;
  const counts = menuCounts(data, p, dailyReference("female", "19-29"));
  const brands = brandPages(data).filter((b) => b.cups.some((c) => c.cup.id === p.id));
  const related = [...new Map(brands.flatMap((b) => b.cups.map((c) => [c.cup.id, c.cup] as const))).values()].filter((c) => c.id !== p.id).slice(0, 8);

  return (
    <Page crumbs={[{ href: pagePath.cups(), label: "컵라면" }, { href: pagePath.cup(p), label: name }]}>
      <div className="grid items-center gap-6 md:grid-cols-2">
        <div className="noodle-bg rounded-[2rem] p-6">
          <Cup
            className="mx-auto w-full max-w-xs"
            title={lidName(name).main}
            stickers={[
              { label: `${n.packageAmount}${n.unit}`, on: true },
              { label: p.cupSize!, on: true },
            ]}
            lid={{ color: cupColor(p), main: lidName(name).main }}
          />
        </div>
        <div className="space-y-4">
          <h1 className="text-4xl font-black leading-tight">{name}</h1>
          <p className="text-ink-soft">
            {p.cupSize} · 1개 {n.packageAmount}
            {n.unit}
            {n.maker && ` · ${n.maker}`}
          </p>
          <dl className="grid grid-cols-3 gap-2 text-center">
            {[["나트륨", num(one.sodiumMg, "mg")], ["열량", num(one.energyKcal, "kcal")], ["단백질", num(one.proteinG, "g")]].map(([k, v]) => (
              <div key={k} className="rounded-2xl border-2 border-ink bg-surface px-1 py-3">
                <dt className="text-sm">{k}</dt>
                <dd className="text-lg font-black text-ramen-deep sm:text-xl">{v}</dd>
              </div>
            ))}
          </dl>
          <StartButton cup={p} />
        </div>
      </div>

      <Section title="하루 나트륨의 얼마일까요?">
        <ul className="space-y-3">
          {sodiumByAge().map((g) => {
            const share = Math.round((one.sodiumMg! / g.mg) * 100);
            return (
              <li key={g.label}>
                <p className="flex justify-between gap-3">
                  <span>{g.label} <span className="text-sm text-ink-soft">하루 {num(g.mg, "mg")}</span></span>
                  <strong>{share}%</strong>
                </p>
                <div className="h-4 overflow-hidden rounded-full border-2 border-ink bg-surface" aria-hidden="true">
                  <div className="h-full bg-ramen" style={{ width: `${Math.min(100, share)}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
        <p className="text-sm text-ink-soft">2025 한국인 영양소 섭취기준의 만성질환위험감소섭취량과 견준 값이에요. 끼니를 줄이거나 거르라는 뜻이 아니에요.</p>
      </Section>

      <Section title="이어 보니 보이는 사실">
        <div className="space-y-3 rounded-2xl border-2 border-ink bg-sun-soft p-4 text-lg" data-testid="page-finding">
          {listed && <p>이번 주 AI가 추천한 이름의 컵라면 {data.ramen.length}개 중 1개 나트륨이 <strong>{rank}번째로 많아요.</strong></p>}
          {pair && other && (
            <p>
              {listed ? "AI가 추천한" : "GenRank의"} 이름은 <GenRankLink href={genrankEntityUrl(pair.names[0].slug)}>「{pair.names[0].name}」</GenRankLink> 하나지만 <Link href={pagePath.cup(other)} className="font-bold underline underline-offset-2">{displayName(other.name)}</Link>도 있어요. 작은컵은 큰컵보다 무게가{" "}
              {Math.round((1 - pair.weight) * 100)}% 적고, 나트륨은 <strong>{Math.round((1 - pair.sodium) * 100)}%</strong> 적어요.
            </p>
          )}
          {reversed && low && (
            <p>
              <Link href={pagePath.question(low.slug)} className="font-bold underline underline-offset-2">저칼로리 라면을 묻는 질문</Link>(<GenRankLink href={genrankQuestionUrl(low.slug)}>GenRank 원문</GenRankLink>)에서 나온 이름이에요. 열량은 {low.listed}개 중 적은 쪽 절반이지만 <strong>나트륨은 많은 쪽 절반이에요.</strong>
            </p>
          )}
          {counts && (
            <p>
              이 컵 뒤에 하루 나트륨 기준 이내로 맞출 수 있는 메뉴는 {counts.map((c) => `「${c.label}」 ${c.total}개 중 ${c.within}개`).join(", ")}예요. <span className="text-base">(19~29세 기준, 이 서비스가 가진 메인 메뉴 수)</span>
            </p>
          )}
        </div>
      </Section>

      <Section title="영양성분">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">{name} 영양성분</caption>
          <thead>
            <tr className="border-b-2 border-ink">
              <th scope="col" className="py-2">항목</th>
              <th scope="col" className="py-2 text-right">1개 ({n.packageAmount}{n.unit})</th>
              <th scope="col" className="py-2 text-right">100{n.unit}당</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([key, label, unit]) => (
              <tr key={key} className="border-b border-line/30">
                <th scope="row" className="py-2 font-normal">{label}</th>
                <td className="py-2 text-right font-bold">{val(one[key], unit)}</td>
                <td className="py-2 text-right">{val(n.per100[key], unit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <NutritionSource>식품영양성분DB 「{n.dbName}」</NutritionSource>
        <p className="text-sm text-ink-soft">
          제품 「{n.dbName}」, 식품코드 {n.foodCode}
          {n.updatedAt && `, ${n.updatedAt} 수정`}. 1개 값은 100{n.unit}당 값에 무게를 곱했어요. 「정보 없음」은 DB에 값이 없다는 뜻이고, 0이라는 뜻이 아니에요.
        </p>
      </Section>

      <Section title="AI는 어떤 이름으로 추천했나요?">
        {listed ? (
          <>
            <p>
              AI가 말한 이름은{" "}
              {p.genrank.map((g, i) => (
                <span key={g.slug}>
                  {i > 0 && ", "}
                  <GenRankLink href={genrankEntityUrl(g.slug)}>{g.name}</GenRankLink>
                </span>
              ))}
              예요. {name}{topicJosa(name)} 그 이름에 이은 컵 제품이고, AI가 이 컵을 콕 집어 고른 것은 아니에요.
            </p>
            <SourceGroup data={data} questions={p.mentions.map((m) => m.slug)} />
            <MentionList mentions={p.mentions} />
          </>
        ) : (
          <p data-testid="past-cup">
            {data.weekStart} 주 GenRank 측정에서는 이 이름이 추천되지 않았어요. {p.lastRecommended && <strong>{p.lastRecommended} 주까지의 지난 추천이에요. </strong>}
            지금은 영양값만 보여 드려요.
          </p>
        )}
      </Section>

      {related.length > 0 && (
        <Section title="함께 볼 컵라면">
          <p>
            {brands.map((b, i) => (
              <span key={b.slug}>
                {i > 0 && " · "}
                <Link href={pagePath.brand(b.slug)} className="font-bold underline underline-offset-2">{b.name} 모아 보기</Link>
              </span>
            ))}
          </p>
          <CupShelf cups={related} />
        </Section>
      )}
    </Page>
  );
}
