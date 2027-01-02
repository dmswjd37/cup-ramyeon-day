import type { ReactNode } from "react";
import { CATEGORY_LABEL, genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl } from "@/lib/genrank/links";
import { topMention } from "@/lib/plan/cups";
import type { AppData, AppProduct, GenRankEntity, ProductMention } from "@/lib/plan/types";

/** GenRank.com으로 나가는 링크: 새 창, 화면낭독기에 "GenRank.com, 새 창"을 알린다 */
export function GenRankLink({ href, children, className = "", title }: { href: string; children: ReactNode; className?: string; title?: string }) {
  return (
    <a
      href={href}
      title={title}
      target="_blank"
      rel="noopener noreferrer"
      className={`font-bold text-[#1f4a73] underline decoration-1 underline-offset-2 hover:decoration-2 ${className}`}
      data-testid="genrank-link"
    >
      {children}
      {/* 화살표만 다음 줄로 떨어지지 않게 붙인다 */}
      <span aria-hidden="true">{"\u00a0"}↗</span>
      <span className="sr-only"> (GenRank.com, 새 창)</span>
    </a>
  );
}

/** 추천 수를 적은 자리의 표시. 그 수와 안에 든 링크가 같은 질문·이름인지 테스트가 이 값으로 견준다(tests/e2e/genrank-links.spec.ts) */
export const mentionData = (m: ProductMention) => ({ "data-mention": [m.slug, m.entity.slug, m.answers].join("|") });

/** GenRank 이름이 가리키는 것. 이 서비스의 데이터에서 브랜드로 쓰거나(brands) 여러 메뉴를 묶어 이은 것(series)이 아니면 제품이다 */
const entityKind = (data: AppData, { slug }: GenRankEntity) =>
  data.brands.some((b) => b.slug === slug) ? "브랜드" : data.meal.items.some((i) => i.series && data.products[i.productId!].genrank.some((g) => g.slug === slug)) ? "제품군" : "제품";

/** 그 수를 낸 GenRank 이름의 페이지. 무엇의 페이지인지 앞에 적는다 */
export const EntityLink = ({ data, entity }: { data: AppData; entity: GenRankEntity }) => (
  <GenRankLink href={genrankEntityUrl(entity.slug)} className="inline-block">{entityKind(data, entity)} 「{entity.name}」</GenRankLink>
);

/**
 * 한 묶음의 공통 출처: GenRank.com, 그 묶음의 질문들이 실제로 속한 카테고리(API가 준 키), 측정 주. 묶음마다 한 번만 둔다.
 * 수 하나하나의 질문·제품 링크는 그 수 옆에 따로 있다.
 */
export function SourceGroup({ data, questions, children, className = "" }: { data: AppData; questions: string[]; children?: ReactNode; className?: string }) {
  const categories = [...new Set(questions.flatMap((s) => data.questions[s]?.categories ?? []))];
  return (
    <p className={`text-sm leading-snug ${className}`} data-testid="source-group" data-questions={[...new Set(questions)].join("|")}>
      <strong className="text-[#1f4a73]">출처: GenRank.com</strong>
      {children && <> · {children}</>}
      {categories.map((c, i) => (
        <span key={c}> · {i === 0 && "카테고리 "}<GenRankLink href={genrankCategoryUrl(c)}>{CATEGORY_LABEL[c] ?? c}</GenRankLink></span>
      ))}
      <span className="whitespace-nowrap text-ink-soft"> · {data.weekStart} 주 측정</span>
    </p>
  );
}

/** 영양값의 출처. GenRank 추천 출처와 섞이지 않게 늘 따로 한 줄로 적는다 */
export const NutritionSource = ({ children }: { children?: ReactNode }) => (
  <p className="text-sm leading-snug text-ink-soft" data-testid="nutrition-source"><strong className="text-ink">영양정보 출처: 식약처</strong> {children ?? "식품영양성분DB"}</p>
);

/** 수 바로 옆에 놓는 짧은 원문 링크: 그 수가 나온 질문과, 그 수를 낸 이름. 이름을 모르면 질문만 잇는다 */
export function SourceLinks({ data, question, entity, className = "" }: { data: AppData; question: string; entity: GenRankEntity | null; className?: string }) {
  return (
    <span className={className} data-testid="source-links">
      <GenRankLink href={genrankQuestionUrl(question)} className="mr-1.5">질문<span className="sr-only"> 「{data.questions[question]?.text ?? question}」</span></GenRankLink>
      {entity && <>{" "}<EntityLink data={data} entity={entity} /></>}
    </span>
  );
}

/** slugs의 질문(없으면 모든 질문) 가운데 가장 많이 추천된 질문의 답변 수와, 그 질문·이름의 원문 */
export function TopSource({ data, p, slugs }: { data: AppData; p: AppProduct; slugs?: string[] }) {
  const m = topMention(p, slugs);
  const q = m && data.questions[m.slug];
  if (!q) return null;
  return (
    <span className="block text-sm" {...mentionData(m)}>
      AI 답변 {q.answers}개 중 <strong>{m.answers}개</strong> <SourceLinks data={data} question={m.slug} entity={m.entity} />
    </span>
  );
}
