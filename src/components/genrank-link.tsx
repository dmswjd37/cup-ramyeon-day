import type { ReactNode } from "react";
import { genrankEntityUrl, genrankQuestionUrl } from "@/lib/genrank/links";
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

/** 그 수를 낸 GenRank 이름의 순위 페이지 */
export const EntityLink = ({ entity }: { entity: GenRankEntity }) => <GenRankLink href={genrankEntityUrl(entity.slug)}>{entity.name} 순위</GenRankLink>;

/** 수 바로 옆에 놓는 짧은 원문 링크: 그 수가 나온 질문과, 그 수를 낸 이름. 이름을 모르면 질문만 잇는다 */
export function SourceLinks({ question, text, entity, className = "" }: { question: string; text: string; entity: GenRankEntity | null; className?: string }) {
  return (
    <span className={className} data-testid="source-links">
      <GenRankLink href={genrankQuestionUrl(question)} className="mr-1.5">GenRank 질문<span className="sr-only"> 「{text}」</span></GenRankLink>
      {entity && <>{" "}<GenRankLink href={genrankEntityUrl(entity.slug)} className="inline-block">「{entity.name}」</GenRankLink></>}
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
      AI 답변 {q.answers}개 중 <strong>{m.answers}개</strong> <SourceLinks question={m.slug} text={q.text} entity={m.entity} className="inline-block" />
    </span>
  );
}
