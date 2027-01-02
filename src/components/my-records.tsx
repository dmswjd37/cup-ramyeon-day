"use client";

/** 다시 왔을 때: 최근 고른 컵라면, 저장한 식판, 내 컵라면의 이번 주 소식. 모두 이 기기에만 있다 */
import { useMemo, useState } from "react";
import { MAX_TRAYS, checkTray, cupNews, dropRecent, dropSeen, dropTray, findByName, savedTotal, type SavedTray, type TrayCheck } from "@/lib/keep/records";
import { cupStatus, entityNamed, topMention } from "@/lib/plan/cups";
import { AGE_LABEL } from "@/lib/plan/kdri";
import { MEAL_STYLES } from "@/lib/plan/meal";
import { displayName } from "@/lib/plan/recommend";
import type { AppData } from "@/lib/plan/types";
import { Lid, lidColor, lidName } from "./cup-art";
import { colorOf, statusText } from "./cup-picker";
import { SourceGroup, SourceLinks, TopSource } from "./genrank-link";
import { SEX_LABEL } from "./product-panel";
import { clearRecords, updateRecords, useRecords, useRecordsAtOpen, type Stored } from "./use-records";

const nf = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });
const TEXT_BUTTON = "min-h-11 shrink-0 px-2 text-sm font-bold underline underline-offset-2";
const BUTTON = "min-h-11 rounded-xl border-2 border-ink bg-surface px-4 py-2 text-sm font-bold hover:bg-paper-deep";

export const KEEP_NOTICE: Partial<Record<Stored["state"], string>> = {
  blocked: "이 브라우저가 저장을 막고 있어서, 기록은 이 화면을 닫으면 사라져요. 나머지 기능은 그대로 쓸 수 있어요.",
  full: "저장 공간이 모자라서, 새 기록은 이 화면을 닫으면 사라져요. 기록을 지우면 다시 저장할 수 있어요.",
  broken: "전에 저장한 기록을 읽지 못했어요. 새로 저장하면 그때부터 다시 저장돼요.",
  repaired: "저장한 기록 중 읽지 못한 것은 뺐어요. 나머지는 그대로예요.",
  newer: "다른 버전에서 저장한 기록이라 읽지 못했어요. 기록은 지우지 않았고, 이번에 고른 것은 화면을 닫으면 사라져요.",
};

function TrayItem({ tray, check, onOpen }: { tray: SavedTray; check: TrayCheck; onOpen: () => void }) {
  const foods = (["main", "base", "side"] as const).flatMap((s) => tray.foods[s] ?? []);
  const total = savedTotal(tray);
  return (
    <li className="space-y-1.5 rounded-2xl bg-surface p-3" data-testid="saved-tray" data-open={check.now !== null}>
      <p className="font-bold leading-snug">{foods.map((f) => f.name).join(" + ")}</p>
      <p className="text-sm text-ink-soft">
        {displayName(tray.cup.name)} 먹은 날 · {tray.savedOn} 저장({tray.weekStart} 주 자료)
        <br />
        저장할 때 컵라면과 합친 나트륨 {nf.format(tray.cup.sodiumMg + total.sodiumMg)}mg
      </p>
      {check.changes.length > 0 ? (
        <ul className="list-disc space-y-0.5 pl-5 text-sm" data-testid="tray-changes">
          {check.changes.map((c) => <li key={c}>{c}</li>)}
        </ul>
      ) : (
        <p className="text-sm">지금 자료와 견줘 달라진 것이 없어요.</p>
      )}
      {!check.now && <p className="text-sm font-bold">지금 자료로는 이 식판을 다시 펼칠 수 없어요. 저장할 때의 내용만 보여 드려요.</p>}
      <div className="flex flex-wrap items-center gap-2">
        {check.now && <button type="button" onClick={onOpen} className={BUTTON}>이 식판 펼치기<span className="sr-only">: {foods.map((f) => f.name).join(", ")}</span></button>}
        <button type="button" onClick={() => updateRecords((r) => dropTray(r, tray.id))} className={TEXT_BUTTON}>지우기<span className="sr-only">: {foods.map((f) => f.name).join(", ")}</span></button>
      </div>
    </li>
  );
}

export function MyRecords({ data, ramenId, onPick, onOpenTray }: { data: AppData; ramenId: string | null; onPick: (id: string) => void; onOpenTray: (tray: SavedTray, now: NonNullable<TrayCheck["now"]>) => void }) {
  const { records, state } = useRecords();
  const first = useRecordsAtOpen();
  const recent = first.recent.filter((n) => records.recent.includes(n));
  const [asking, setAsking] = useState(false);
  const trays = useMemo(() => records.trays.map((tray) => ({ tray, check: checkTray(data, tray) })), [data, records.trays]);
  // 소식은 최근 고른 컵과 저장한 식판의 컵을 함께 본다
  const names = [...new Set([...recent, ...records.trays.map((t) => t.cup.name)])];
  const news = names.map((name) => ({ name, ...cupNews(data, name) }));
  const changed = news.filter((n) => n.changes.length).length + trays.filter((t) => t.check.changes.length).length;
  const notice = KEEP_NOTICE[state];
  // 처음 온 사람이 고르는 동안에는 나오지 않는다(목록을 아래로 밀지 않게)
  const empty = !recent.length && !records.trays.length && !(first.reference && records.reference) && !(first.style && records.style) && !(first.seen && records.seen);
  if (empty && !(notice && state !== "blocked")) return null;
  return (
    <section aria-label="내 기록" className="space-y-1 rounded-2xl border-2 border-line/30 px-3 pt-2" data-testid="my-records">
      {notice && <p role="status" className="pb-2 text-sm" data-testid="keep-notice">{notice}</p>}
      {recent.length > 0 && (
        <div className="flex items-center gap-2">
          <p id="recent-title" className="shrink-0 text-sm font-bold leading-tight">최근<br className="min-[360px]:hidden" /> 먹은 컵</p>
          <ul aria-labelledby="recent-title" className="flex min-w-0 grow gap-2 overflow-x-auto p-1" data-testid="recent-cups">
            {recent.map((name) => {
              const cup = findByName(data, name);
              const lid = lidName(displayName(name));
              return (
                <li key={name} className="shrink-0">
                  <button
                    type="button"
                    disabled={!cup}
                    aria-pressed={cup ? cup.id === ramenId : undefined}
                    onClick={() => cup && onPick(cup.id)}
                    className={`flex min-h-11 items-center gap-1.5 rounded-full border-2 py-1 pl-1.5 pr-3 text-sm font-bold ${cup && cup.id === ramenId ? "border-ramen-deep bg-sun-soft" : "border-line/40 bg-surface hover:border-ramen-deep disabled:border-dashed disabled:bg-transparent disabled:text-ink-soft"}`}
                  >
                    <Lid color={cup ? colorOf(data, cup.id) : lidColor(3)} main={lid.main} size={30} />
                    {displayName(name)}
                    {!cup && <span className="font-normal">(지금 자료에 없음)</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {!empty && (
        <details data-testid="records-details">
          <summary className="cursor-pointer text-sm font-bold">
            {[records.trays.length > 0 && `저장한 식판 ${records.trays.length}개`, changed > 0 ? `달라진 소식 ${changed}건` : "내 컵라면 소식과 기록"].filter(Boolean).join(" · ")}
          </summary>
          <div className="space-y-4 pb-3">
            {trays.length > 0 && (
              <div>
                <h2 className="font-black">저장한 식판</h2>
                <ul className="mt-1 space-y-2">
                  {trays.map(({ tray, check }) => <TrayItem key={tray.id} tray={tray} check={check} onOpen={() => check.now && onOpenTray(tray, check.now)} />)}
                </ul>
                {trays.length >= MAX_TRAYS && <p className="mt-1 text-sm">{MAX_TRAYS}개까지 저장할 수 있어요. 하나를 지우면 새로 넣을 수 있어요.</p>}
              </div>
            )}
            {news.length > 0 && (
              <div data-testid="my-news">
                <h2 className="font-black">내 컵라면의 이번 주</h2>
                <p className="text-sm text-ink-soft">
                  {data.news ? `${data.news.previousWeek} 주와 ${data.weekStart} 주를 견줬어요. 추천 수는 맛이나 건강에 더 좋다는 뜻이 아니에요.` : `${data.weekStart} 주 자료예요. 견줄 지난주 자료가 아직 없어서 달라진 점은 알 수 없어요.`}
                </p>
                {news.some((n) => n.cup?.mentions.length) && <SourceGroup data={data} questions={news.flatMap((n) => (n.cup && topMention(n.cup)?.slug) || [])} className="mt-1" />}
                <ul className="mt-1 divide-y divide-line/25">
                  {news.map(({ name, cup, changes }) => (
                    <li key={name} className="flex items-start justify-between gap-2 py-2">
                      <div className="min-w-0 text-sm">
                        <p><strong>{displayName(name)}</strong> · {cup ? (cupStatus(data, cup.id).kind === "now" ? "이번 주 AI 추천에 있어요" : `이번 주 AI 추천에는 없어요(${statusText(cupStatus(data, cup.id))})`) : "지금 자료에 없는 컵라면이에요"}</p>
                        {cup && <TopSource data={data} p={cup} />}
                        {changes.map(({ text, source }) => (
                          <p key={text}>
                            {text}
                            {source && <> · <SourceLinks data={data} question={source.question} entity={entityNamed(data, source.name)} /></>}
                          </p>
                        ))}
                        {cup && data.news && !changes.length && <p className="text-ink-soft">지난번과 달라진 점이 없어요.</p>}
                      </div>
                      {recent.includes(name) && <button type="button" onClick={() => updateRecords((r) => dropRecent(r, name))} className={TEXT_BUTTON}>지우기<span className="sr-only">: 최근 먹은 컵 {displayName(name)}</span></button>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {records.reference && (
              <p className="flex items-center justify-between gap-2 text-sm">
                <span>저장해 둔 기준: <strong>{AGE_LABEL[records.reference.age]} {SEX_LABEL[records.reference.sex]}</strong></span>
                <button type="button" onClick={() => updateRecords((r) => ({ ...r, reference: null }))} className={TEXT_BUTTON}>지우기<span className="sr-only">: 저장해 둔 기준</span></button>
              </p>
            )}
            {records.style && (
              <p className="flex items-center justify-between gap-2 text-sm">
                <span>저장해 둔 먹는 방식: <strong>{MEAL_STYLES.find((s) => s.key === records.style)!.label}</strong></span>
                <button type="button" onClick={() => updateRecords((r) => ({ ...r, style: undefined }))} className={TEXT_BUTTON}>지우기<span className="sr-only">: 저장해 둔 먹는 방식</span></button>
              </p>
            )}
            {records.seen && (
              <p className="flex items-center justify-between gap-2 text-sm" data-testid="seen-record">
                <span>식판에서 본 메뉴 <strong>{records.seen.length}가지</strong>: 다음에는 다른 메뉴부터 보여 줘요. 먹은 기록이 아니에요.</span>
                <button type="button" onClick={() => updateRecords(dropSeen)} className={TEXT_BUTTON}>지우기<span className="sr-only">: 식판에서 본 메뉴</span></button>
              </p>
            )}
            <div className="space-y-2 border-t border-line/25 pt-2 text-sm">
              <p>기록은 이 기기의 브라우저에만 있고 서버로 보내지 않아요.</p>
              {asking ? (
                <div className="flex flex-wrap items-center gap-2" role="group" aria-label="기록을 모두 지울까요?">
                  <span className="font-bold">모두 지울까요? 되돌릴 수 없어요.</span>
                  <button type="button" onClick={() => { setAsking(false); clearRecords(); document.getElementById("cup-list")?.focus(); }} className={BUTTON}>모두 지우기</button>
                  <button type="button" onClick={() => setAsking(false)} className={TEXT_BUTTON}>그만두기</button>
                </div>
              ) : (
                <button type="button" onClick={() => setAsking(true)} className={BUTTON}>기록 모두 지우기</button>
              )}
            </div>
          </div>
        </details>
      )}
    </section>
  );
}
