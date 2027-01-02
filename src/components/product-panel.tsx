"use client";

/** 고른 컵라면의 제품 정보(누구에게나 같은 값)와, 그 아래에서 묻는 나이대·성별 기준 */
import type { ReactNode, Ref } from "react";
import { genrankQuestionUrl } from "@/lib/genrank/links";
import { cupStatus } from "@/lib/plan/cups";
import type { LowCalorieFinding, SizePair } from "@/lib/plan/discovery";
import { AGE_GROUPS, AGE_LABEL, type AgeGroup, type Sex } from "@/lib/plan/kdri";
import { displayName } from "@/lib/plan/recommend";
import type { AppData, AppProduct } from "@/lib/plan/types";
import { Cup, lidName } from "./cup-art";
import { colorOf } from "./cup-picker";
import { CupNote } from "./discovery";
import { EntityLink, GenRankLink, NutritionSource, SourceGroup, mentionData } from "./genrank-link";

export const SEX_LABEL: Record<Sex, string> = { male: "남성", female: "여성" };
const nf = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });
const amount = (v: number | null | undefined, unit: string) => (v === null || v === undefined ? "정보 없음" : `${nf.format(v)}${unit}`);

/** 하단 막대에 쓰는 짧은 값 */
export const shortFacts = (p: AppProduct) => [`나트륨 ${amount(p.nutrition?.perPackage?.sodiumMg, "mg")}`, `열량 ${amount(p.nutrition?.perPackage?.energyKcal, "kcal")}`];

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-11 whitespace-nowrap rounded-xl border-2 px-0.5 py-2 text-[0.8rem] font-bold tracking-tight transition min-[360px]:text-sm min-[390px]:text-[0.95rem] ${on ? "border-ramen-deep bg-ramen text-on-ramen shadow-[0_3px_0_var(--ramen-deep)]" : "border-line/40 bg-surface hover:border-ramen-deep"}`}
    >
      {children}
    </button>
  );
}

export interface ReferenceProps {
  age: AgeGroup | null;
  sex: Sex | null;
  onAge: (x: AgeGroup) => void;
  onSex: (x: Sex) => void;
  /** 저장해 둔 기준을 그대로 쓰는 중이면 접어 둔다 */
  folded: boolean;
  onUnfold: () => void;
  remember: boolean;
  onRemember: (on: boolean) => void;
  /** 저장하지 못했을 때의 안내 */
  note: string | null;
  /** 고른 기준과 저장한 기준을 지우고 기본 추천으로 돌아간다 */
  onClear: () => void;
}

/** 나이대·성별. 고르지 않은 값을 짐작하지 않는다 */
export function ReferencePicker({ age, sex, onAge, onSex, folded, onUnfold, remember, onRemember, note, onClear }: ReferenceProps) {
  if (folded && age && sex)
    return (
      <p className="flex flex-wrap items-center justify-between gap-x-3 rounded-2xl bg-surface py-1 pl-4 pr-2 text-ink" data-testid="reference">
        <span><strong>{AGE_LABEL[age]} {SEX_LABEL[sex]}</strong> 기준 <span className="text-sm text-ink-soft">저장해 둔 설정</span></span>
        <span className="flex">
          <button type="button" onClick={onUnfold} className="min-h-11 px-2 font-bold underline underline-offset-2">바꾸기</button>
          <button type="button" onClick={onClear} className="min-h-11 px-2 font-bold underline underline-offset-2">지우기<span className="sr-only">: 나이대·성별 기준</span></button>
        </span>
      </p>
    );
  return (
    <div className="space-y-2 rounded-2xl bg-surface p-2.5 text-ink sm:p-4" data-testid="reference">
      <p className="text-sm leading-snug"><strong className="text-base">누구의 하루와 견줄까요?</strong> 참고값이라 덜 먹거나 끼니를 거르라는 기준이 아니에요.</p>
      <fieldset data-reference="age">
        <legend className="mb-1 text-sm font-bold">나이대</legend>
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
          {AGE_GROUPS.map((x) => (
            <Chip key={x} on={age === x} onClick={() => onAge(x)}>{AGE_LABEL[x]}</Chip>
          ))}
        </div>
      </fieldset>
      <fieldset data-reference="sex">
        <legend className="mb-1 text-sm font-bold">영양 기준 성별</legend>
        <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
          {(["female", "male"] as const).map((x) => (
            <Chip key={x} on={sex === x} onClick={() => onSex(x)}>{SEX_LABEL[x]}</Chip>
          ))}
        </div>
      </fieldset>
      <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
        <input type="checkbox" checked={remember} onChange={(e) => onRemember(e.target.checked)} className="h-5 w-5 shrink-0 accent-[#b3261e]" data-testid="remember" />
        <span><strong>다음에도 이 기준 쓰기</strong> <span className="text-ink-soft">이 기기에만 저장해요</span></span>
      </label>
      <p role="status" className="text-sm empty:hidden" data-testid="remember-note">{note}</p>
      {(age || sex) && <button type="button" onClick={onClear} className="min-h-11 text-sm font-bold underline underline-offset-2" data-testid="reference-clear">기준 지우고 기본 추천 보기</button>}
    </div>
  );
}

/** 「내 기준으로 맞추기」: 원하는 사람만 펼쳐 나이대·성별을 고른다. 고르기 전에도 식판은 나와 있다 */
export function FitToMe({ open, onToggle, ...reference }: ReferenceProps & { open: boolean; onToggle: () => void }) {
  return (
    <div className="space-y-2" data-testid="fit-to-me">
      {!(reference.folded && reference.age && reference.sex) && (
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border-2 border-ink bg-surface px-4 py-2 text-left text-ink hover:bg-paper-deep"
          data-testid="fit-toggle"
        >
          <span className="leading-snug">
            <strong className="block">{reference.age && reference.sex ? `${AGE_LABEL[reference.age]} ${SEX_LABEL[reference.sex]} 기준으로 맞췄어요` : "내 기준으로 맞추기"}</strong>
            <span className="block text-sm text-ink-soft">{reference.age && reference.sex ? "눌러서 바꾸거나 지울 수 있어요" : "나이대·성별을 고르면 하루 기준과 견줘 다시 골라요"}</span>
          </span>
          <svg viewBox="0 0 24 24" className={`size-5 shrink-0 ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 9 L12 16 L19 9" /></svg>
        </button>
      )}
      {(open || reference.folded) && <ReferencePicker {...reference} />}
    </div>
  );
}

/** 고른 컵라면: 컵 그림과 1개에 든 양. 휴대폰에서는 식판 바로 위에 짧게 나온다 */
export function ProductHead({
  data,
  ramen,
  age,
  sex,
  opening,
  still,
  cupRef,
  onOther,
}: {
  data: AppData;
  ramen: AppProduct;
  age: AgeGroup | null;
  sex: Sex | null;
  /** 뚜껑이 열린 상태 */
  opening: boolean;
  /** 전에 연 컵이라 움직임 없이 열린 채로 보여 준다 */
  still: boolean;
  cupRef: Ref<HTMLDivElement>;
  /** 휴대폰: 목록으로 돌아가 다른 컵을 고른다 */
  onOther: () => void;
}) {
  const n = ramen.nutrition;
  const v = n?.perPackage;
  const facts = [
    ["탄수화물", amount(v?.carbG, "g")],
    ["단백질", amount(v?.proteinG, "g")],
    ["지방", amount(v?.fatG, "g")],
  ];
  return (
    <div className="seat-head noodle-bg grid overflow-clip grid-cols-[5rem_minmax(0,1fr)] items-center gap-3 rounded-3xl px-3 py-2 text-[#3d2410] sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-6 sm:px-6 sm:py-4 lg:p-0 xl:grid-cols-[11rem_minmax(0,1fr)]" data-testid="product-panel">
      <div ref={cupRef} className={`pointer-events-none relative self-end ${still ? "cup-still" : ""}`} data-testid="my-cup" data-opening={opening} data-still={still}>
        <Cup
          className="w-full"
          opening={opening}
          title={lidName(displayName(ramen.name)).main}
          stickers={[
            { label: age ? AGE_LABEL[age].replace("세 이상", "+").replace("세", "") : "나이", on: Boolean(age) },
            { label: sex ? SEX_LABEL[sex] : "성별", on: Boolean(sex) },
          ]}
          lid={{ color: colorOf(data, ramen.id), main: lidName(displayName(ramen.name)).main }}
        />
      </div>
      <div className="relative min-w-0">
        <div className="flex items-start justify-between gap-2">
          <h2 id="product" tabIndex={-1} className="min-w-0 text-lg font-black leading-tight text-ramen-deep outline-none sm:text-3xl" data-testid="product-title">{displayName(ramen.name)}</h2>
          <button type="button" onClick={onOther} className="-my-2 min-h-11 shrink-0 text-sm font-bold underline underline-offset-2 lg:hidden" data-testid="other-cup">다른 컵 ↑</button>
        </div>
        <div data-testid="product-facts">
          <p className="text-sm font-bold leading-snug">1개{n?.packageAmount ? `(${n.packageAmount}${n.unit})` : ""}에 든 양</p>
          <dl className="flex flex-wrap gap-x-4 sm:mt-1 sm:gap-x-5">
            <div className="max-sm:flex max-sm:items-baseline max-sm:gap-1.5">
              <dt className="text-sm">나트륨</dt>
              <dd className="text-lg font-black leading-tight sm:text-3xl">{amount(v?.sodiumMg, "mg")}</dd>
            </div>
            <div className="max-sm:flex max-sm:items-baseline max-sm:gap-1.5">
              <dt className="text-sm">열량</dt>
              <dd className="text-lg font-black leading-tight sm:text-3xl">{amount(v?.energyKcal, "kcal")}</dd>
            </div>
          </dl>
          <dl className="mt-0.5 flex flex-wrap gap-x-3 text-sm max-[389px]:hidden sm:mt-1">
            {facts.map(([label, value]) => (
              <div key={label} className="flex gap-1">
                <dt>{label}</dt>
                <dd className="font-bold">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}

/** 이 컵의 추천 여부, 질문별 추천 기록, 다른 크기와의 차이 */
export function ProductMore({ data, ramen, pairs, low }: { data: AppData; ramen: AppProduct; pairs: SizePair[]; low: LowCalorieFinding | null }) {
  const status = cupStatus(data, ramen.id);
  const n = ramen.nutrition;
  return (
    <div className="space-y-3">
      <div className="space-y-1 rounded-2xl bg-white/60 px-3 py-2 text-sm leading-snug text-ink" data-testid="cup-status" data-status={status.kind}>
        <p>
        {status.kind === "now" && <>이번 주({data.weekStart}) <strong>AI 추천</strong> 제품이에요.</>}
        {status.kind === "before" && <><strong>이번 주 AI 추천에는 없어요.</strong> {status.week} 주에 추천됐어요.</>}
        {status.kind === "unknown" && <><strong>이번 주 AI 추천에는 없어요.</strong> 전에 추천됐는지는 확인할 수 없어요.</>}
        </p>
        <NutritionSource>DB{n?.updatedAt && ` ${n.updatedAt} 수정`} · 누가 먹어도 같은 제품 정보예요.</NutritionSource>
      </div>
      {ramen.mentions.length > 0 && (
        <div className="hidden rounded-2xl bg-surface px-4 py-2.5 text-sm text-ink lg:block" data-testid="cup-mentions">
          <p><strong>AI 추천 기록</strong> <span className="text-ink-soft">질문마다 따로 센 수</span></p>
          <SourceGroup data={data} questions={ramen.mentions.map((m) => m.slug)} />
          <ul className="mt-1">
            {ramen.mentions.map((m) => (
              <li key={m.slug} className="flex items-baseline justify-between gap-3" {...mentionData(m)}>
                <span><GenRankLink href={genrankQuestionUrl(m.slug)}>「{data.questions[m.slug]?.text ?? m.slug}」</GenRankLink> · <EntityLink data={data} entity={m.entity} /></span>
                <span className="shrink-0">AI 답변 {data.questions[m.slug]?.answers}개 중 <strong>{m.answers}개</strong></span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="rounded-2xl bg-white/60 px-4 pb-2.5 text-ink empty:hidden">
        <CupNote cup={ramen} pairs={pairs} low={low} />
      </div>
    </div>
  );
}
