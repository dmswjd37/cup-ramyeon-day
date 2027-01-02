import Link from "next/link";
import { CopyAddress } from "@/components/copy-address";
import { Planner } from "@/components/planner";
import { WeekNews } from "@/components/week-news";
import { brandPages, categoryPages, cupsWithPage, pagePath } from "@/lib/pages/catalog";
import { data, status } from "@/lib/pages/data";
import { SITE_NAME, pageMeta } from "@/lib/pages/site";
import { KDRI_SOURCE } from "@/lib/plan/kdri";
import { DataFailure, DataStatus } from "@/components/data-status";
import { GenRankLink } from "@/components/genrank-link";
import { CATEGORY_LABEL, genrankCategoryUrl, genrankQuestionUrl } from "@/lib/genrank/links";

export const metadata = {
  ...pageMeta({
    title: `${SITE_NAME}: 국물까지 마셨는데, 다음 끼니는 뭐 먹지?`,
    description: "국물까지 마셨는데, 다음 끼니는 뭐 먹지? 바쁜 직장인·자취생이 먹은 컵라면만 누르면 다음 한 끼를 골라 드려요. 원하면 나이대·성별 기준으로 남은 하루 영양도 계산해요.",
    path: "/",
  }),
  title: { absolute: `${SITE_NAME}: 국물까지 마셨는데, 다음 끼니는 뭐 먹지?` },
};

const pages = [
  { href: pagePath.cups(), label: `컵라면 ${cupsWithPage(data).length}종 영양정보` },
  ...brandPages(data).map((b) => ({ href: pagePath.brand(b.slug), label: b.kind === "brand" ? `${b.name} 컵라면` : `${b.name} 큰컵·작은컵` })),
  ...categoryPages(data).map((c) => ({ href: pagePath.category(c.key), label: c.label })),
];

const questions = Object.entries(data.questions);
const categories = [...new Set(questions.flatMap(([, q]) => q.categories))];

export default function Home() {
  return (
    <main id="main">
      <DataFailure data={data} status={status} />
      <WeekNews data={data} />
      <Planner data={data} />
      <footer className="mx-auto max-w-7xl space-y-2 px-4 pb-28 sm:px-6 lg:px-10 text-sm text-ink-soft lg:pb-10">
        <div className="space-y-2 border-t-2 border-line/30 pt-6">
        <nav aria-label="영양정보 모아 보기" data-testid="page-links">
          <p className="font-bold">영양정보 모아 보기</p>
          <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            {pages.map((p) => (
              <li key={p.href}>
                <Link href={p.href} className="font-bold underline underline-offset-2">{p.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <CopyAddress />
        <DataStatus data={data} status={status} />
        <div data-testid="genrank-sources">
          <p>출처: GenRank.com, 질문별 AI 답변, {data.weekStart} 주 측정</p>
          <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            {questions.map(([slug, q]) => (
              <li key={slug}>
                <GenRankLink href={genrankQuestionUrl(slug)}>「{q.text}」</GenRankLink>
              </li>
            ))}
          </ul>
          <p className="mt-1">
            카테고리:{" "}
            {categories.map((c, i) => (
              <span key={c}>
                {i > 0 && ", "}
                <GenRankLink href={genrankCategoryUrl(c)}>{CATEGORY_LABEL[c] ?? c}</GenRankLink>
              </span>
            ))}
          </p>
        </div>
        <p>
          영양 정보: 식품의약품안전처 식품영양성분DB정보(공공데이터포털). 1개 무게는 DB에 등록된 판매 단위 무게 중 가장 작은 값입니다.
        </p>
        <p>레시피: 식품의약품안전처 조리식품 레시피 DB(식품안전나라 COOKRCP01). 표기 열량과 탄수화물·단백질·지방 값이 서로 맞지 않는 레시피는 뺐습니다.</p>
        <p>
          하루 기준: {KDRI_SOURCE} — 에너지 필요추정량, 단백질 권장섭취량, 나트륨 만성질환위험감소섭취량, 에너지적정비율(탄수화물 50~65%, 지방 15~30%, 포화지방 7% 미만(청소년 8% 미만), 트랜스지방 1% 미만), 콜레스테롤 300mg 미만(19세 이상), 총당류 에너지의 20% 이내, 식이섬유 충분섭취량. 나이대·성별 집단의 참고 기준으로, 개인에게 필요한 양과는 다를 수 있고 의학적 조언이 아니에요.
        </p>
        </div>
      </footer>
    </main>
  );
}
