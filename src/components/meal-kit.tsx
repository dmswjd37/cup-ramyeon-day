"use client";

import { useEffect, useId, useRef, useState } from "react";
import { menuText, type MealCardData } from "@/lib/plan/meal-card";
import { NOTE_TEXT, amountOf, checkedCount, ingredientGroups, linesOf, shoppingText, type Checked, type ShoppingLine, type ShoppingList } from "@/lib/plan/shopping";
import { genrankQuestionUrl } from "@/lib/genrank/links";
import type { AppData, MealItem } from "@/lib/plan/types";
import { TimeoutError, withTimeout } from "@/lib/with-timeout";
import { CARD_FILE, canShareImage, cardImage } from "./card-image";
import { EntityLink, GenRankLink, mentionData } from "./genrank-link";

const SUB = "min-h-12 rounded-xl border-2 border-ink bg-surface px-2 py-2.5 text-sm font-bold sm:text-base hover:bg-paper-deep aria-disabled:opacity-60";

/** 보통 1초 안에 끝난다. 넘기면 멈춘 것으로 보고 다시 시도하거나 글로 복사하게 한다 */
const COPY_LIMIT_MS = 5_000;
const IMAGE_LIMIT_MS = 15_000;
const IMAGE_SLOW_MS = 3_000;

/** 복사가 막힌 기기: 직접 길게 눌러 복사할 수 있게 글을 보여 준다 */
function ManualCopy({ text }: { text: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  return (
    <label className="block text-sm">
      <span className="font-bold">복사하지 못했어요. 아래 글을 직접 골라 복사해 주세요.</span>
      <textarea ref={ref} readOnly value={text} rows={Math.min(6, text.split("\n").length)} className="mt-1 w-full rounded-xl border-2 border-line bg-surface p-3" />
    </label>
  );
}

export function CopyButton({ text, label, done, className }: { text: string; label: string; done: string; className: string }) {
  // 복사한 글과 지금 글이 다르면(메뉴·체크가 바뀌면) 안내를 지운다
  const [result, setResult] = useState<{ text: string; ok: boolean } | null>(null);
  const now = result?.text === text ? result : null;
  const [busy, setBusy] = useState(false);
  const copy = async () => {
    if (busy) return;
    setBusy(true);
    const ok = await withTimeout(Promise.resolve().then(() => navigator.clipboard.writeText(text)), COPY_LIMIT_MS).then(
      () => true,
      () => false,
    );
    setResult({ text, ok });
    setBusy(false);
  };
  return (
    <div className="space-y-2">
      <button type="button" onClick={copy} aria-disabled={busy} className={className}>
        {label}
      </button>
      <p role="status" className="text-sm font-bold empty:hidden">
        {now?.ok && done}
      </p>
      {now && !now.ok && <ManualCopy text={text} />}
    </div>
  );
}

/** 제품이 어떤 질문에서 몇 개 답변에 추천됐는지 */
function Basis({ item, data }: { item: MealItem; data: AppData }) {
  const best = [...(data.products[item.productId!]?.mentions ?? [])].sort((a, b) => b.answers - a.answers)[0];
  const q = best && data.questions[best.slug];
  if (!q) return null;
  return (
    <span className="block text-sm text-ink-soft" {...mentionData(best)}>
      {item.series && `「${item.series}」로 추천 · `}AI 답변 {q.answers}개 중 {best.answers}개 · <GenRankLink href={genrankQuestionUrl(best.slug)}>「{q.text}」</GenRankLink> · <EntityLink entity={best.entity} />
    </span>
  );
}

function Line({ line, checked, onCheck, children }: { line: ShoppingLine; checked: Checked; onCheck: (l: ShoppingLine) => void; children?: React.ReactNode }) {
  const id = useId();
  const on = line.key in checked;
  const changed = on && checked[line.key] !== amountOf(line);
  return (
    <li className="border-b border-dashed border-line/40 last:border-0">
      <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center gap-3">
        <input id={id} type="checkbox" checked={on} onChange={() => onCheck(line)} className="h-5 w-5 shrink-0 accent-[#b3261e]" />
        <span className={`min-w-0 grow font-bold ${on ? "text-ink-soft line-through" : ""}`}>{line.name}</span>
        <span className="max-w-[55%] shrink-0 text-right text-sm">
          {line.uses.length === 0 ? <>{line.amount} · 1개</> : (line.amount ?? "")}
          {line.note && <span className="block text-ink-soft">{NOTE_TEXT[line.note]}</span>}
        </span>
      </label>
      {(children || changed || line.uses.length > 1) && (
        <div className="pb-1 pl-8 text-sm text-ink-soft">
          {children}
          {line.uses.length > 1 && line.uses.map((u) => `${u.menu} ${u.amount ?? "양 안 적힘"}`).join(" + ")}
          {changed && <strong className="block text-ramen-deep">메뉴가 바뀌어 필요한 양이 달라졌어요</strong>}
        </div>
      )}
    </li>
  );
}

/** 장보기 영수증 */
function Receipt({ list, items, data, checked, onCheck, shakeOn }: { shakeOn: boolean; list: ShoppingList; items: MealItem[]; data: AppData; checked: Checked; onCheck: (l: ShoppingLine) => void }) {
  const all = linesOf(list).length;
  const row = (l: ShoppingLine, children?: React.ReactNode) => (
    <Line key={l.key} line={l} checked={checked} onCheck={onCheck}>
      {children}
    </Line>
  );
  return (
    <div className="receipt bg-surface px-4 pb-7 pt-6 sm:px-6" data-testid="shopping-list">
      <p className="text-center text-lg font-black">장보기 목록</p>
      <p className="border-b-2 border-dashed border-line/60 pb-3 text-center text-sm" aria-live="polite" data-testid="shopping-progress">
        {all}개 중 {checkedCount(list, checked)}개 준비했어요
        {shakeOn && checkedCount(list, checked) > 0 && <span className="block text-ink-soft">체크해 둔 동안은 휴대폰을 흔들어도 메뉴가 바뀌지 않아요.</span>}
      </p>
      {list.products.length > 0 && (
        <>
          <h5 className="mt-4 text-sm font-black text-ramen-deep">제품</h5>
          <ul>
            {list.products.map((l) => {
              const item = items.find((i) => `p:${i.id}` === l.key)!;
              return row(l, item.productId && <Basis item={item} data={data} />);
            })}
          </ul>
        </>
      )}
      {ingredientGroups(list).map((g) => (
        <div key={g.title}>
          <h5 className="mt-4 text-sm font-black text-ramen-deep">{g.title}</h5>
          {g.note && <p className="text-sm text-ink-soft">{g.note}</p>}
          {g.lines.length > 0 && <ul>{g.lines.map((l) => row(l))}</ul>}
        </div>
      ))}
      <p className="mt-4 text-sm text-ink-soft">
        {list.recipes.length > 0 && <>재료와 양은 식약처 레시피 DB에 적힌 그대로예요. {list.water && "물은 목록에서 뺐어요. "}</>}
        {list.products.length > 0 && "파는 곳, 가격, 재고는 확인된 자료가 없어 적지 않았어요."}
      </p>
      <div className="mt-4">
        <CopyButton text={shoppingText(list, checked)} label="목록 전체 복사" done="장보기 목록을 복사했어요." className={`w-full ${SUB}`} />
      </div>
    </div>
  );
}

/** 식판 그림 저장·공유. 메뉴가 바뀌면 통째로 새로 만들어 지난 식판의 그림과 안내가 남지 않는다 */
function CardActions({ card }: { card: MealCardData }) {
  const [job, setJob] = useState<"save" | "share" | null>(null);
  const [slow, setSlow] = useState(false);
  const [message, setMessage] = useState("");
  /** 실패해서 다시 시도할 수 있는 일 */
  const [failed, setFailed] = useState<"save" | "share" | null>(null);
  const [needText, setNeedText] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const file = useRef<File | null>(null);
  const [shareable] = useState(canShareImage);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);
  const busy = job !== null;

  /** 그림을 만들고 then을 한다. 늦거나 실패해도 버튼은 다시 누를 수 있게 돌아온다 */
  const run = async (kind: "save" | "share", then: (f: File) => Promise<void> | void) => {
    if (busy) return;
    setJob(kind);
    setMessage("");
    setFailed(null);
    setNeedText(false);
    const timer = setTimeout(() => setSlow(true), IMAGE_SLOW_MS);
    const made = () => {
      clearTimeout(timer);
      setSlow(false);
    };
    try {
      file.current ??= await withTimeout(cardImage(card), IMAGE_LIMIT_MS);
    } catch (e) {
      made();
      setMessage(`${e instanceof TimeoutError ? "시간이 너무 오래 걸려" : "이 기기에서"} 그림을 만들지 못했어요. 식판은 그대로 있어요. 다시 시도하거나 메뉴를 글로 복사할 수 있어요.`);
      setFailed(kind);
      setNeedText(true);
      setJob(null);
      return;
    }
    made();
    // 공유 창은 사용자가 닫을 때까지 열려 있다. 그동안 버튼을 잠그지 않는다
    setJob(null);
    try {
      await then(file.current);
    } catch {
      setMessage("그림은 만들었지만 내려받지 못했어요. 다시 시도하거나 메뉴를 글로 복사해 주세요.");
      setFailed(kind);
      setNeedText(true);
    }
  };
  const save = () =>
    run("save", (f) => {
      const url = URL.createObjectURL(f);
      const a = document.createElement("a");
      a.href = url;
      a.download = CARD_FILE;
      document.body.append(a);
      a.click();
      a.remove();
      setPreview(url);
      // 브라우저는 내려받기가 끝났는지 알려 주지 않는다. 저장됐다고 말하지 않는다
      setMessage("내려받기를 시작했어요. 받은 파일이 없으면 아래 그림을 길게 눌러 저장해 주세요.");
    });
  const share = () =>
    run("share", async (f) => {
      try {
        await navigator.share({ files: [f], title: "컵라면 먹은 날" });
        setMessage("고른 앱으로 식판 그림을 넘겼어요.");
      } catch (e) {
        const name = e instanceof Error ? e.name : "";
        if (name === "AbortError") return setMessage("공유를 취소했어요.");
        // 공유 창이 이미 열려 있는데 또 누른 경우
        if (name === "InvalidStateError") return setMessage("공유 창이 이미 열려 있어요.");
        // 그림을 만드는 동안 누른 효력이 끝난 경우. 그림은 준비돼 있어 다시 누르면 바로 열린다
        if (name === "NotAllowedError") return setMessage("공유 창을 열지 못했어요. 「공유하기」를 한 번 더 눌러 주세요.");
        setMessage("공유하지 못했어요. 그림으로 저장하거나 메뉴를 글로 복사해 주세요.");
        setNeedText(true);
      }
    });
  const copy = <CopyButton text={menuText(card)} label="메뉴 글로 복사" done="메뉴를 글로 복사했어요." className={`w-full ${SUB}`} />;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 items-start gap-2 sm:gap-3">
        <button type="button" onClick={save} aria-disabled={busy} className={SUB}>
          {job === "save" ? "그림 만드는 중…" : "식판 이미지 저장"}
        </button>
        {shareable ? (
          <button type="button" onClick={share} aria-disabled={busy} className={SUB}>
            {job === "share" ? "그림 만드는 중…" : "공유하기"}
          </button>
        ) : (
          copy
        )}
      </div>
      <p role="status" className="text-sm font-bold empty:hidden" data-testid="card-message">
        {busy ? (slow ? "그림을 만드는 데 평소보다 오래 걸리고 있어요. 식판은 계속 볼 수 있어요." : "그림을 만들고 있어요.") : message}
      </p>
      {failed && !busy && (
        <button type="button" onClick={failed === "save" ? save : share} className={`w-full ${SUB}`}>
          다시 시도
        </button>
      )}
      {needText && shareable && copy}
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element -- 이 기기에서 방금 만든 그림이라 최적화할 원본 주소가 없다
        <img src={preview} alt={`저장한 식판 그림. ${card.compare ? "비교용 한 끼. " : ""}${card.cup.name} 다음 한 끼: ${card.foods.map((f) => f.name).join(", ")}`} className="mx-auto w-full max-w-72 rounded-2xl border border-line/40" data-testid="card-preview" />
      )}
      <p className="text-xs text-ink-soft">그림에는 컵라면, 메뉴, 영양값만 들어가요. 나이대와 성별은 넣지 않아요. 그림은 이 기기에서 만들고, 공유를 누르기 전에는 어디에도 보내지 않아요.</p>
    </div>
  );
}

/** 오늘의 한 끼 챙기기: 고른 식판을 실제로 준비하는 다음 단계 */
export function MealKit({ data, items, list, card, checked, onCheck, shakeOn }: {
  /** 흔들어서 다시 뽑기가 켜져 있는지 */
  shakeOn: boolean; data: AppData; items: MealItem[]; list: ShoppingList; card: MealCardData; checked: Checked; onCheck: (l: ShoppingLine) => void }) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  const count = linesOf(list).length;
  const ready = checkedCount(list, checked);
  return (
    <section className="space-y-4 rounded-3xl border-2 border-dashed border-ramen-deep/50 bg-sun-soft p-4 sm:p-5" aria-labelledby={`${panel}-title`} data-testid="meal-kit">
      <h4 id={`${panel}-title`} className="text-lg font-black">
        오늘의 한 끼 챙기기
      </h4>
      <button type="button" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)} className="flex w-full items-center justify-between gap-3 rounded-xl bg-ramen px-4 py-3 text-left font-black text-on-ramen shadow-[0_4px_0_var(--ramen-deep)]">
        <span>{open ? "장보기 목록 닫기" : "장보기 목록 열기"}</span>
        <span className="text-sm">
          {ready}/{count} 준비
        </span>
      </button>
      <div id={panel} hidden={!open}>
        {open && <Receipt list={list} items={items} data={data} checked={checked} onCheck={onCheck} shakeOn={shakeOn} />}
      </div>
      {list.recipes
        .filter((r) => r.steps.length > 0)
        .map((r) => (
          <details key={r.id} className="rounded-xl bg-surface px-4 py-3" data-testid="cook-steps">
            <summary className="cursor-pointer font-bold">「{r.name}」 만드는 순서</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
              {r.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
            <p className="mt-2 text-sm text-ink-soft">식약처 레시피 DB 내용 그대로예요. 만드는 법이 일부만 들어 있을 수 있어요.</p>
          </details>
        ))}
      {list.style !== "buy" && list.products.length > 0 && (
        <p className="text-sm" data-testid="heat-note">
          데워 먹는 제품의 조리 시간은 확인된 자료가 없어요. 제품 포장에 적힌 방법을 따라 주세요.
        </p>
      )}
      <CardActions key={JSON.stringify(card)} card={card} />
    </section>
  );
}
