/** 휴대폰 하단 막대: 컵라면을 고르는 즉시 그 제품의 나트륨·열량을 보여 주고 다음으로 데려간다. 고르면 바로 식판으로 가므로, 목록으로 되돌아왔을 때 보인다. 큰 화면에는 나오지 않는다 */
import { MiniCup } from "./cup-art";

export function CupBar({ age, sex, cup, onDone }: { age: string | null; sex: string | null; cup: { name: string; color: string; facts: string[] }; onDone: () => void }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-10 flex items-center gap-2.5 border-t-2 border-ramen-deep/20 bg-paper px-3 pb-[max(0.375rem,env(safe-area-inset-bottom))] pt-1.5 lg:hidden" data-testid="cup-bar">
      {/* 고른 것이 바뀔 때마다 key가 달라져 한 번 튄다 */}
      <div key={cup.name} className="cup-pop shrink-0 max-[359px]:hidden">
        <MiniCup className="h-[3.25rem] w-auto" age={age && age.replace("세 이상", "+").replace("세", "")} sex={sex} lid={cup.color} />
      </div>
      <p role="status" className="min-w-0 flex-1 text-sm leading-tight">
        <strong className="line-clamp-1">{cup.name}</strong>
        <span className="flex flex-wrap gap-x-2 text-xs">{cup.facts.map((f) => <span key={f} className="whitespace-nowrap">{f}</span>)}</span>
      </p>
      <button type="button" onClick={onDone} className="min-h-11 shrink-0 rounded-xl bg-ramen px-3 py-2.5 font-black text-on-ramen" data-testid="profile-done-mobile">
        다음 끼니 보기 ↓
      </button>
    </div>
  );
}
