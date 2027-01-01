/** 휴대폰 하단 막대: 지금까지 고른 것으로 채워지는 작은 컵 + 결과 보기. 큰 화면에는 옆의 「나의 컵」이 있어 나오지 않는다 */
import { MiniCup } from "./cup-art";

export function CupBar({ age, sex, cup, onDone }: { age: string | null; sex: string | null; cup: { name: string; color: string } | null; onDone: () => void }) {
  const next = !age ? "나이대" : !sex ? "성별" : !cup ? "컵라면" : null;
  const left = [age, sex, cup].filter((x) => !x).length;
  return (
    <div className="fixed inset-x-0 bottom-0 z-10 flex items-center gap-2.5 border-t-2 border-ramen-deep/20 bg-paper px-3 pb-[max(0.375rem,env(safe-area-inset-bottom))] pt-1.5 lg:hidden" data-testid="cup-bar">
      {/* 고른 것이 바뀔 때마다 key가 달라져 한 번 튄다 */}
      <div key={`${age}/${sex}/${cup?.name}`} className={left < 3 ? "cup-pop shrink-0" : "shrink-0"}>
        <MiniCup className="h-[3.25rem] w-auto" age={age && age.replace("세 이상", "+").replace("세", "")} sex={sex} lid={cup && cup.color} />
      </div>
      <p className="min-w-0 flex-1 text-sm leading-tight">
        <strong className="line-clamp-2">{cup ? cup.name : "나의 컵"}</strong>
        <span className="block text-xs text-ink-soft">{next ? `${next}${next === "성별" || next === "컵라면" ? "을" : "를"} 골라 주세요` : "다 골랐어요"}</span>
      </p>
      <button
        type="button"
        disabled={Boolean(next)}
        onClick={onDone}
        className="min-h-11 shrink-0 rounded-xl bg-ramen px-3.5 py-2.5 font-black text-on-ramen disabled:bg-[#e9c79a] disabled:text-[#5c3b1e]"
        data-testid="profile-done-mobile"
      >
        결과 보기 ↓
      </button>
    </div>
  );
}
