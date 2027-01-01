"use client";

/** 먹은 컵라면 고르기: 찾기, 크기, 뚜껑 선반 */
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { genrankQuestionUrl } from "@/lib/genrank/links";
import { pagePath } from "@/lib/pages/catalog";
import { cupStatus, pickableCups, searchCups, type CupSize, type CupStatus } from "@/lib/plan/cups";
import { displayName } from "@/lib/plan/recommend";
import type { AppData, AppProduct } from "@/lib/plan/types";
import { Lid, lidColor, lidName } from "./cup-art";
import { GenRankLink } from "./genrank-link";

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

function LidButton({ data, p, on, onPick }: { data: AppData; p: AppProduct; on: boolean; onPick: (id: string) => void }) {
  const name = displayName(p.name);
  const lid = lidName(name);
  const large = p.cupSize === "큰컵";
  const status = cupStatus(data, p.id);
  return (
    <li className="flex justify-center">
      <button
        type="button"
        aria-pressed={on}
        onClick={() => onPick(p.id)}
        className={`group flex w-full min-w-0 flex-col items-center gap-0.5 rounded-2xl p-1 text-center transition sm:gap-1 ${on ? "bg-sun-soft ring-4 ring-ramen" : "hover:bg-white/50"}`}
      >
        <span className={`flex items-center justify-center transition ${large ? "h-[76px] [&>svg]:size-[72px] sm:h-[100px] sm:[&>svg]:size-24" : "h-14 [&>svg]:size-[52px] sm:h-[68px] sm:[&>svg]:size-16"} ${on ? "-rotate-12 scale-105" : "group-hover:-rotate-6"}`}>
          <Lid color={colorOf(data, p.id)} main={lid.main} sub={lid.sub} />
        </span>
        <span className={`max-w-full font-bold leading-tight [overflow-wrap:anywhere] ${large ? "text-sm sm:text-base" : "text-[0.8rem] sm:text-sm"}`}>{name}</span>
        <span className="text-xs leading-tight text-ink-soft">
          <span className="max-sm:block">{p.nutrition?.packageAmount ? `${p.nutrition.packageAmount}g` : "무게 정보 없음"}<span className="max-sm:hidden"> ·</span></span> <span className="inline-block">나트륨 {mg(p.nutrition?.perPackage?.sodiumMg)}</span>
        </span>
        {status.kind !== "now" && <span className="text-xs font-bold leading-tight text-ramen-deep">{statusText(status)}</span>}
      </button>
    </li>
  );
}

function Shelf({ id, title, hint, large, tone, children }: { id: string; title: string; hint: string; large: boolean; tone: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={`rounded-3xl p-2.5 sm:p-4 ${tone}`}>
      <h3 id={id} className="mb-2 flex flex-wrap items-baseline gap-x-2 px-1 sm:mb-3">
        <span className="text-lg font-black">{title}</span>
        <span className="text-sm text-ink-soft">{hint}</span>
      </h3>
      <ul className={`grid gap-x-1 gap-y-1.5 sm:gap-x-2 sm:gap-y-4 ${large ? "grid-cols-3 xl:grid-cols-4" : "grid-cols-3 min-[360px]:grid-cols-4 xl:grid-cols-5"}`}>{children}</ul>
    </section>
  );
}

export function CupPicker({ data, ramenId, onPick }: { data: AppData; ramenId: string | null; onPick: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const [size, setSize] = useState<CupSize | null>(null);
  const found = useMemo(() => searchCups(data, query, size), [data, query, size]);
  const all = pickableCups(data).length;
  const narrowed = query.trim() !== "" || size !== null;
  const now = found.filter((p) => data.ramen.includes(p.id));
  const past = found.filter((p) => !data.ramen.includes(p.id));
  const reset = () => {
    setQuery("");
    setSize(null);
    document.getElementById("cup-search")?.focus();
  };
  // 컵라면 목록이 나온 GenRank 질문들(답변 많은 순)
  const questions = useMemo(() => {
    const n = new Map<string, number>();
    for (const id of data.ramen) for (const m of data.products[id].mentions) n.set(m.slug, Math.max(n.get(m.slug) ?? 0, m.answers));
    return [...n.keys()].sort((a, b) => (n.get(b) ?? 0) - (n.get(a) ?? 0));
  }, [data]);
  const lids = (list: AppProduct[]) => list.map((p) => <LidButton key={p.id} data={data} p={p} on={p.id === ramenId} onPick={onPick} />);
  return (
    <section aria-labelledby="cup-list" className="space-y-2 sm:space-y-4" data-testid="cup-picker">
      <h2 id="cup-list" tabIndex={-1} className="text-lg font-black leading-tight outline-none sm:text-2xl">먹은 컵라면을 눌러 주세요</h2>
      {all > 0 && (
        <div className="flex gap-1.5 sm:gap-3" role="search" aria-label="컵라면 찾기">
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
      <p role="status" className="text-sm empty:hidden" data-testid="search-count">
        {narrowed && found.length > 0 && (
          <>
            {all}종 중 <strong>{found.length}종</strong>이 있어요.{" "}
            <button type="button" onClick={reset} className="min-h-11 font-bold underline underline-offset-2">전체 목록 보기</button>
          </>
        )}
      </p>
      <div className="space-y-3 sm:space-y-6" data-testid="ramen-list">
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
      <details className="text-sm" data-testid="not-listed">
        <summary className="cursor-pointer font-bold">먹은 컵라면이 여기에 없나요?</summary>
        <div className="space-y-2 pb-2">
          <p>AI가 추천한 적이 있고 식약처 영양값까지 확인된 컵라면만 고를 수 있어요. 다른 제품의 값으로 대신 계산하지 않아요.</p>
          <p>목록에 없는 컵라면은 포장에 적힌 나트륨과 열량을 확인해 주세요. 목록은 새 측정 주가 나오면 바뀌어요.</p>
        </div>
      </details>
      {data.ramen.length > 0 && (
        <p className="text-xs leading-relaxed text-ink-soft sm:text-sm" data-testid="ramen-questions">
          GenRank {data.weekStart} 주 질문{" "}
          {questions.map((s, i) => (
            <span key={s}>
              {i > 0 && ", "}
              <GenRankLink href={genrankQuestionUrl(s)}>「{data.questions[s]?.text ?? s}」</GenRankLink>
            </span>
          ))}
          에서 AI가 추천한 라면의 컵 제품 {data.ramen.length}개예요. 영양 정보는 식약처 DB의 컵 제품 값이에요.
        </p>
      )}
    </section>
  );
}
