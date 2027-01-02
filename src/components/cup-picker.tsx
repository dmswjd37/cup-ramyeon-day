"use client";

/** 먹은 컵라면 고르기: 찾기, 크기, 뚜껑 선반. 큰 화면(1024px 이상)에서는 전체 폭 진열대가 되고, 고르면 한 줄로 접힌다(globals.css의 shelf-) */
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { genrankEntityUrl, genrankQuestionUrl } from "@/lib/genrank/links";
import { pagePath } from "@/lib/pages/catalog";
import { cupQuestions, cupStatus, cupsForQuestion, newlyRecommended, pickableCups, priceTag, questionLabel, searchCups, tagBefore, type CupSize, type CupStatus } from "@/lib/plan/cups";
import { displayName } from "@/lib/plan/recommend";
import type { AppData, AppProduct } from "@/lib/plan/types";
import { Lid, ShelfCup, lidColor, lidName } from "./cup-art";
import { GenRankLink, NutritionSource, SourceGroup, mentionData } from "./genrank-link";

const nf = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });
const mg = (v: number | null | undefined) => (v === null || v === undefined ? "정보 없음" : `${nf.format(v)}mg`);

/** 뚜껑 색: 목록 순서로 정해 어느 화면에서나 같은 색이 되게 한다 */
export const colorOf = (data: AppData, id: string) => lidColor(Math.max(0, pickableCups(data).indexOf(id)));

/** 이번 주에 추천되지 않은 컵을 이번 주 추천처럼 보이지 않게 하는 말 */
export const statusText = (s: CupStatus) => (s.kind === "now" ? "이번 주 AI 추천" : s.kind === "before" ? `${s.week} 주에 추천` : "지난 추천 기록 없음");

/** 큰컵(1개 90g 이상)과 작은컵을 나누고 뚜껑 크기도 다르게. 휴대폰에서는 한 줄에 3~4개씩 촘촘히 놓는다 */
const SIZES: { size: CupSize; hint: string }[] = [
  { size: "큰컵", hint: "1개 90g 이상" },
  { size: "작은컵", hint: "1개 90g 미만" },
];

/** 진열대의 가격표: 어느 질문에서 AI 답변 몇 개가 추천했는지. 값은 질문 하나의 것이고 더하지 않는다 */
function PriceTag({ data, p, question }: { data: AppData; p: AppProduct; question: string | null }) {
  const tag = priceTag(p, question);
  if (!tag) return null;
  const total = data.questions[tag.slug]?.answers;
  const before = tagBefore(data, p, tag);
  return (
    <span className="shelf-tag" data-testid="price-tag" data-question={tag.slug}>
      <span className="block text-xs leading-tight">{questionLabel(data, tag.slug)}</span>
      <span className="block text-sm leading-tight">AI 답변 {total ? `${total}개 중 ` : ""}<strong className="text-base font-black">{tag.answers}개</strong></span>
      {before !== null && <span className="block text-xs font-bold leading-tight text-ramen-deep" data-testid="tag-change">지난번 {before}개 → {tag.answers}개</span>}
    </span>
  );
}

/** 가격표의 수를 낸 이름의 GenRank 원문. 질문 원문은 진열대 위쪽 공통 출처에 질문마다 한 번만 있고, 가격표의 질문 이름과 같은 글로 적는다. 컵을 고르는 버튼 밖에 둔다(큰 화면에서만, globals.css의 shelf-source) */
function TagSource({ p, question }: { p: AppProduct; question: string | null }) {
  const tag = priceTag(p, question);
  if (!tag) return null;
  return (
    <p className="shelf-source" data-testid="tag-source" {...mentionData(tag)}>
      <span className="sr-only">{displayName(p.name)} 추천 수의 GenRank 원문: </span>
      <GenRankLink href={genrankEntityUrl(tag.entity.slug)} title={`GenRank 제품 「${tag.entity.name}」`}>제품<span className="sr-only"> 「{tag.entity.name}」</span></GenRankLink>
    </p>
  );
}

function LidButton({ data, p, on, question, sourced, onPick }: { data: AppData; p: AppProduct; on: boolean; question: string | null; sourced: boolean; onPick: (id: string) => void }) {
  const name = displayName(p.name);
  const lid = lidName(name);
  const large = p.cupSize === "큰컵";
  const status = cupStatus(data, p.id);
  return (
    <li className="shelf-slot flex flex-col items-center">
      <button
        type="button"
        aria-pressed={on}
        onClick={() => onPick(p.id)}
        className={`shelf-item group flex w-full min-w-0 flex-col items-center gap-0.5 rounded-2xl p-1 text-center transition sm:gap-1 ${on ? "bg-sun-soft ring-4 ring-ramen" : "hover:bg-white/50"}`}
      >
        <span className={`shelf-cup flex items-center justify-center transition ${large ? "h-[76px] [&>svg]:size-[72px] sm:h-[100px] sm:[&>svg]:size-24" : "h-14 [&>svg]:size-[52px] sm:h-[68px] sm:[&>svg]:size-16"} ${on ? "-rotate-12 scale-105" : "group-hover:-rotate-6"}`}>
          <span className="shelf-body"><ShelfCup color={colorOf(data, p.id)} /></span>
          <Lid color={colorOf(data, p.id)} main={lid.main} sub={lid.sub} />
        </span>
        <span className="shelf-label contents">
        <span className={`shelf-name max-w-full font-bold leading-tight [overflow-wrap:anywhere] ${large ? "text-sm sm:text-base" : "text-[0.8rem] sm:text-sm"}`}>{name}</span>
        <span className="shelf-facts text-xs leading-tight text-ink-soft">
          <span className="max-sm:block">{p.nutrition?.packageAmount ? `${p.nutrition.packageAmount}g` : "무게 정보 없음"}<span className="max-sm:hidden"> ·</span></span> <span className="inline-block">나트륨 {mg(p.nutrition?.perPackage?.sodiumMg)}</span>
        </span>
        {newlyRecommended(data, p) && <span className="text-xs font-bold leading-tight text-ramen-deep" data-testid="new-cup">새로 추천됨</span>}
        {status.kind !== "now" && <span className="text-xs font-bold leading-tight text-ramen-deep">{statusText(status)}</span>}
        <PriceTag data={data} p={p} question={question} />
        </span>
      </button>
      {sourced && <TagSource p={p} question={question} />}
    </li>
  );
}

function Shelf({ id, title, hint, large, tone, children }: { id: string; title: string; hint: string; large: boolean; tone: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={`shelf rounded-3xl p-2.5 sm:p-4 ${tone}`} data-large={large}>
      <h3 id={id} className="shelf-title mb-2 flex max-[359px]:mb-0.5 flex-wrap items-baseline gap-x-2 px-1 sm:mb-3">
        <span className="text-lg font-black">{title}</span>
        <span className="text-sm text-ink-soft">{hint}</span>
      </h3>
      <ul className={`shelf-row grid gap-x-1 gap-y-1.5 sm:gap-x-2 sm:gap-y-4 ${large ? "grid-cols-3 xl:grid-cols-4" : "grid-cols-3 min-[360px]:grid-cols-4 xl:grid-cols-5"}`}>{children}</ul>
    </section>
  );
}

const Arrow = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" className="mx-auto size-6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

export function CupPicker({ data, ramenId, onPick }: { data: AppData; ramenId: string | null; onPick: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const [size, setSize] = useState<CupSize | null>(null);
  const [question, setQuestion] = useState<string | null>(null);
  const found = useMemo(() => {
    const cups = searchCups(data, query, size);
    return question ? cupsForQuestion(cups, question) : cups;
  }, [data, query, size, question]);
  const all = pickableCups(data).length;
  const narrowed = query.trim() !== "" || size !== null || question !== null;
  // 큰 화면: 처음에는 크기마다 한 줄만 놓는다. 찾거나 걸러 보면 나온 것을 모두 놓는다
  const [whole, setWhole] = useState(false);
  const brief = !whole && !narrowed;
  // 큰 화면: 컵을 고르면 한 줄로 접는다. 펼쳐 둔 것은 그 컵을 고른 동안만이라, 다른 컵을 고르면 다시 접힌다
  const [unfoldedFor, setUnfoldedFor] = useState<string | null>(null);
  const folded = ramenId !== null && unfoldedFor !== ramenId;
  const pick = (id: string) => {
    setUnfoldedFor(null);
    onPick(id);
  };
  const rowRef = useRef<HTMLDivElement>(null);
  // 접힌 줄에서 고른 컵이 보이게 옆으로만 옮긴다
  useEffect(() => {
    const row = rowRef.current;
    const on = row?.querySelector('[aria-pressed="true"]');
    if (!folded || !row || !on || row.scrollWidth <= row.clientWidth) return;
    const [r, o] = [row.getBoundingClientRect(), on.getBoundingClientRect()];
    if (o.left < r.left || o.right > r.right) row.scrollLeft += o.left - r.left - (r.width - o.width) / 2;
  }, [folded, ramenId]);
  const slide = (way: 1 | -1) => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rowRef.current?.scrollBy({ left: way * rowRef.current.clientWidth * 0.8, behavior: reduce ? "auto" : "smooth" });
  };
  const now = found.filter((p) => data.ramen.includes(p.id));
  const past = found.filter((p) => !data.ramen.includes(p.id));
  const reset = () => {
    setQuery("");
    setSize(null);
    setQuestion(null);
    setWhole(true); // 「전체 목록 보기」이므로 큰 화면에서도 한 줄로 줄이지 않는다
    document.getElementById("cup-search")?.focus();
  };
  // 컵라면 목록이 나온 GenRank 질문들(답변 많은 순)
  const questions = useMemo(() => cupQuestions(data), [data]);
  // 지금 보이는 가격표의 수가 나온 질문들
  const tagged = questions.map((q) => q.slug).filter((s) => now.some((p) => priceTag(p, question)?.slug === s));
  const picked = ramenId ? data.products[ramenId] : null;
  const lids = (list: AppProduct[]) => list.map((p) => <LidButton key={p.id} data={data} p={p} on={p.id === ramenId} question={question} sourced={!folded} onPick={pick} />);
  return (
    <section aria-labelledby="cup-list" className="shelf-unit space-y-2 sm:space-y-4 lg:space-y-3" data-testid="cup-picker" data-folded={folded} data-brief={brief}>
      <div className="pc-col space-y-2 max-[359px]:space-y-1 sm:space-y-4 lg:flex lg:items-center lg:gap-4 lg:space-y-0">
      <h2 id="cup-list" tabIndex={-1} className="min-w-0 text-lg font-black leading-tight outline-none sm:text-2xl lg:flex-1 lg:text-xl">
        <span className={folded ? "lg:hidden" : undefined}>먹은 컵라면을 눌러 주세요</span>
        {folded && picked && <span className="hidden lg:inline">고른 컵라면 <span className="text-ramen-deep">{displayName(picked.name)}</span></span>}
      </h2>
      {all > 0 && (
        <div className="flex gap-1.5 sm:gap-3 lg:w-[30rem] lg:shrink-0" role="search" aria-label="컵라면 찾기">
          <div className="relative min-w-0 flex-1">
            <label htmlFor="cup-search" className="sr-only">제품이나 브랜드 이름으로 찾기</label>
            {/* 글자 16px 이상: 아이폰이 입력할 때 화면을 확대하지 않는다 */}
            <input
              id="cup-search"
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              maxLength={40}
              value={query}
              placeholder="제품·브랜드"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur(); // 휴대폰 자판을 내려 결과를 보여 준다
              }}
              className="h-11 w-full rounded-xl border-2 border-line/60 bg-surface pl-2.5 pr-9 text-base placeholder:text-ink-soft"
            />
            {query && (
              <button type="button" onClick={() => { setQuery(""); document.getElementById("cup-search")?.focus(); }} aria-label="찾는 말 지우기" className="absolute right-0 top-0 grid h-11 w-10 place-items-center">
                <svg viewBox="0 0 20 20" className="h-4 w-4" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M4 4 L16 16 M16 4 L4 16" /></svg>
              </button>
            )}
          </div>
          <div className="flex gap-1 sm:gap-1.5" role="group" aria-label="컵 크기">
            {([null, "큰컵", "작은컵"] as const).map((x) => (
              <button
                key={x ?? "all"}
                type="button"
                aria-pressed={size === x}
                onClick={() => setSize(x)}
                className={`min-h-11 whitespace-nowrap rounded-xl border-2 px-1.5 text-sm font-bold min-[360px]:px-2.5 sm:px-4 sm:text-base ${size === x ? "border-ramen-deep bg-ramen text-on-ramen" : "border-line/40 bg-surface hover:border-ramen-deep"}`}
              >
                {x ?? "전체"}
              </button>
            ))}
          </div>
        </div>
      )}
      {picked && (
        <button type="button" aria-expanded={!folded} aria-controls="cup-shelf" onClick={() => setUnfoldedFor(folded ? ramenId : null)} className="hidden min-h-11 shrink-0 rounded-xl border-2 border-ink bg-surface px-4 font-bold hover:bg-paper-deep lg:block" data-testid="shelf-toggle">
          {folded ? "진열대 펼치기 ↓" : "진열대 접기 ↑"}
        </button>
      )}
      </div>
      {questions.length > 0 && !folded && (
        <div className="pc-col hidden space-y-1.5 lg:block" data-testid="question-filter">
          <div className="flex flex-wrap items-center gap-1.5 xl:gap-2" role="group" aria-labelledby="ask-title">
            <p id="ask-title" className="mr-1 font-bold">AI에게 물어본 질문</p>
            {[null, ...questions].map((q) => (
              <button
                key={q?.slug ?? "all"}
                type="button"
                aria-pressed={question === (q?.slug ?? null)}
                title={q ? data.questions[q.slug]?.text : undefined}
                onClick={() => setQuestion(q?.slug ?? null)}
                className={`min-h-11 rounded-full border-2 px-2.5 text-sm font-bold xl:px-4 ${question === (q?.slug ?? null) ? "border-ink bg-sun text-ink" : "border-line/40 bg-surface hover:border-ramen-deep"}`}
              >
                {q ? <>{questionLabel(data, q.slug)} <span className="font-normal">{q.cups}종</span></> : "모든 질문"}
              </button>
            ))}
          </div>
          <p className="text-sm leading-snug" data-testid="question-basis">
            {question ? (
              <>
                가격표는 <strong>「{data.questions[question]?.text ?? question}」</strong>에 나온 AI 답변 {data.questions[question]?.answers}개 중 추천한 답변 수예요.
              </>
            ) : (
              <>가격표는 그 컵이 가장 많이 나온 질문 하나의 추천 답변 수예요. 질문끼리 더하지 않았어요.</>
            )}{" "}
            <span className="text-ink-soft">AI가 말한 이름으로 센 수라 컵 크기는 구분하지 않고, 맛이나 건강 순위도 아니에요.</span>
          </p>
        </div>
      )}
      <p role="status" className="pc-col text-sm empty:hidden" data-testid="search-count">
        {narrowed && found.length > 0 && (
          <>
            {all}종 중 <strong>{found.length}종</strong>이 있어요.{question && <span className="hidden lg:inline"> (질문: {questionLabel(data, question)})</span>}{" "}
            <button type="button" onClick={reset} className="min-h-11 font-bold underline underline-offset-2">전체 목록 보기</button>
          </>
        )}
      </p>
      <div className="shelf-frame">
      {!folded && tagged.length > 0 && (
        <SourceGroup data={data} questions={tagged} className={`shelf-group ${tagged.length > 3 ? "shelf-group-long" : tagged.length > 1 ? "shelf-group-some" : ""}`}>
          질문{" "}
          {tagged.map((s, i) => (
            <span key={s}>
              {i > 0 && ", "}
              <GenRankLink href={genrankQuestionUrl(s)} title={`GenRank 질문 「${data.questions[s]?.text ?? s}」`}>{questionLabel(data, s)}<span className="sr-only"> 「{data.questions[s]?.text ?? s}」</span></GenRankLink>
            </span>
          ))}
        </SourceGroup>
      )}
      {folded && <button type="button" aria-label="앞쪽 컵라면 보기" onClick={() => slide(-1)} className="shelf-slide"><Arrow d="M15 5 L8 12 L15 19" /></button>}
      <div id="cup-shelf" ref={rowRef} className="shelf-list space-y-3 sm:space-y-6" data-testid="ramen-list">
        {data.ramen.length === 0 && (
          <div role="status" className="space-y-2 rounded-3xl border-2 border-ink bg-sun-soft p-4" data-testid="no-cups">
            <p className="font-black">{all ? "이번 주 AI 추천에서 확인된 컵라면이 없어요." : "이번 주에는 고를 수 있는 컵라면이 없어요."}</p>
            <p>{data.weekStart} 주 추천에서 영양값까지 확인된 컵 제품이 없었어요. 오류가 아니라 자료가 없는 거예요.{all > 0 && " 전에 확인한 컵라면은 아래에서 고를 수 있어요."}</p>
            <p>
              <Link href={pagePath.cups()} className="font-bold underline underline-offset-2">컵라면 영양정보 보기</Link>
            </p>
          </div>
        )}
        {SIZES.map((g) => {
          const list = now.filter((p) => p.cupSize === g.size);
          return (
            list.length > 0 && (
              <Shelf key={g.size} id={`cup-${g.size}`} title={g.size} hint={`${g.hint} · ${list.length}종`} large={g.size === "큰컵"} tone={g.size === "큰컵" ? "bg-[#f6e3c4]" : "bg-paper-deep/60"}>
                {lids(list)}
              </Shelf>
            )
          );
        })}
        {past.length > 0 && (
          <Shelf id="cup-past" title="이번 주 추천에는 없는 컵라면" hint={`${past.length}종 · 영양값은 확인했어요`} large tone="border-2 border-dashed border-line/40">
            {lids(past)}
          </Shelf>
        )}
        {all > 0 && found.length === 0 && (
          <div role="status" className="space-y-2 rounded-3xl border-2 border-ink bg-sun-soft p-4" data-testid="no-match">
            <p className="font-black [overflow-wrap:anywhere]">
              {query.trim() ? `「${query.trim()}」` : ""}{size ? ` ${size}` : ""} 검색 결과가 없어요.
            </p>
            <p>이름을 짧게 적거나 브랜드로 찾아보세요. 영양값을 확인한 {all}종만 있어서, 없는 제품은 포장에 적힌 나트륨과 열량을 확인해 주세요.</p>
            <button type="button" onClick={reset} className="min-h-11 rounded-xl bg-ramen px-5 py-2.5 font-black text-on-ramen shadow-[0_4px_0_var(--ramen-deep)]">
              전체 목록 보기
            </button>
          </div>
        )}
      </div>
      {folded && <button type="button" aria-label="뒤쪽 컵라면 보기" onClick={() => slide(1)} className="shelf-slide"><Arrow d="M9 5 L16 12 L9 19" /></button>}
      </div>
      {!folded && !narrowed && all > 0 && (
        <p className="pc-col hidden justify-center lg:flex">
          <button type="button" aria-expanded={whole} aria-controls="cup-shelf" onClick={() => setWhole(!whole)} className="min-h-11 rounded-xl border-2 border-ink bg-surface px-6 font-bold hover:bg-paper-deep" data-testid="shelf-whole">
            {whole ? "한 줄씩만 보기 ↑" : `컵라면 ${all}종 모두 보기 ↓`}
          </button>
        </p>
      )}
      <details className={`pc-col text-sm ${folded ? "lg:hidden" : ""}`} data-testid="not-listed">
        <summary className="cursor-pointer font-bold">먹은 컵라면이 여기에 없나요?</summary>
        <div className="space-y-2 pb-2">
          <p>AI가 추천한 적이 있고 식약처 영양값까지 확인된 컵라면만 고를 수 있어요. 다른 제품의 값으로 대신 계산하지 않아요.</p>
          <p>목록에 없는 컵라면은 포장에 적힌 나트륨과 열량을 확인해 주세요. 목록은 새 측정 주가 나오면 바뀌어요.</p>
        </div>
      </details>
      {data.ramen.length > 0 && (
        <div className={`pc-col space-y-1 ${folded ? "lg:hidden" : ""}`} data-testid="ramen-questions">
          {/* 큰 화면에서는 진열대 위쪽의 공통 출처가 같은 일을 한다 */}
          <p className="text-xs leading-relaxed text-ink-soft sm:text-sm lg:hidden">
            이번 주 컵라면 {data.ramen.length}종이 추천된 질문:{" "}
            {questions.map(({ slug: s }, i) => (
              <span key={s}>
                {i > 0 && ", "}
                <GenRankLink href={genrankQuestionUrl(s)}>「{data.questions[s]?.text ?? s}」</GenRankLink>
              </span>
            ))}
          </p>
          <SourceGroup data={data} questions={questions.map((q) => q.slug)} className="lg:hidden" />
          <NutritionSource />
        </div>
      )}
    </section>
  );
}
