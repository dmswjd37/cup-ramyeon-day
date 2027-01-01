"use client";

/** 식판 다시 뽑기의 안내와 효과: 흔들기 안내, 음식 그림 바꿔 놓기, 식판 움직임, 「새 식판이 나왔어요!」 알림 */
import { useEffect, useState, type ReactNode, type RefObject } from "react";
import { foodLook } from "@/lib/plan/food-look";
import type { MealItem } from "@/lib/plan/types";
import { FoodArt } from "./food-art";
import type { Shake } from "./use-shake";

/** 다시 뽑아 식판이 실제로 바뀐 일. n은 바뀔 때마다 커지고, inView는 그때 식판 위쪽이 화면에 보였는지 */
export type Drawn = { n: number; by: "shake" | "button"; inView: boolean };

const MOVE: Record<Drawn["by"], { frames: Keyframe[]; ms: number }> = {
  // 흔들기: 좌우로 점점 작게
  shake: {
    frames: [0, -8, 7, -5, 3, 0].map((x) => ({ transform: `translateX(${x}px) rotate(${x / 8}deg)` })),
    ms: 420,
  },
  // 버튼: 식판을 한 번 내려놓는 느낌
  button: { frames: [{ transform: "none" }, { transform: "translateY(4px) scale(0.985)", offset: 0.35 }, { transform: "none" }], ms: 320 },
};

/** 새로 뽑을 때 식판을 한 번 움직인다. 연달아 뽑으면 앞의 움직임을 멈추고 새로 시작하고, 움직임 줄이기에서는 움직이지 않는다 */
export function useTrayMove(tray: RefObject<HTMLElement | null>, drawn: Drawn | null) {
  useEffect(() => {
    if (!drawn || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const { frames, ms } = MOVE[drawn.by];
    const move = tray.current?.animate(frames, { duration: ms, easing: "ease-out" });
    return () => move?.cancel();
  }, [tray, drawn]);
}

/** 먼저 있던 음식이 사라지고 새 음식이 놓인다. 먼저 있던 그림은 겹쳐 두어 자리를 차지하지 않는다 */
export function SwapFood({ item, className }: { item: MealItem; className: string }) {
  const [art, setArt] = useState<{ now: MealItem; old: MealItem | null }>({ now: item, old: null });
  if (art.now.id !== item.id) setArt({ now: item, old: art.now });
  return (
    <div className="relative">
      {art.old && (
        <div key={`old-${art.old.id}`} className="food-out absolute inset-0" onAnimationEnd={() => setArt((a) => ({ ...a, old: null }))}>
          <FoodArt look={foodLook(art.old)} className={className} />
        </div>
      )}
      <div key={item.id} className={art.old ? "food-in food-next" : "food-in"}>
        <FoodArt look={foodLook(item)} className={className} />
      </div>
    </div>
  );
}

const NOTICE_MS = 1800;

/** 바뀐 것을 잠깐 알린다. 식판이 보이면 제목 아래 안내 자리에 대신 나오고(음식과 버튼을 가리지 않는다), 차트나 장보기를 보던 중이면 화면 위쪽에 띄운다. 아래 내용을 밀지 않고, 낭독기에는 새 메뉴 이름까지 읽어 준다 */
export function DrawNotice({ drawn, menu }: { drawn: Drawn | null; menu: string }) {
  const [gone, setGone] = useState<Drawn | null>(null);
  useEffect(() => {
    if (!drawn) return;
    const timer = setTimeout(() => setGone(drawn), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [drawn]);
  const on = drawn !== null && drawn !== gone;
  return (
    <div role="status" data-over={on && drawn.inView} className={`peer pointer-events-none z-20 flex ${drawn?.inView ? "absolute inset-0 items-center" : "fixed inset-x-0 top-[4.75rem] justify-center"}`} data-testid="draw-notice">
      {on && (
        <p key={drawn.n} className="notice-in whitespace-nowrap rounded-full border-2 border-ramen-deep bg-sun px-3 py-0.5 text-sm font-black text-ink shadow-[0_2px_0_var(--ramen-deep)] sm:text-base">
          새 식판이 나왔어요!<span className="sr-only"> {menu}</span>
        </p>
      )}
    </div>
  );
}

/** 좌우로 흔드는 휴대폰 그림. 화면에는 면 물결과 컵라면 */
function ShakePhone({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 56 48" className={className} aria-hidden="true">
      <path d="M8 15 q-5 9 0 18 M48 15 q5 9 0 18" fill="none" stroke="#b3261e" strokeWidth="3" strokeLinecap="round" />
      <path d="M14 19 q-3 5 0 10 M42 19 q3 5 0 10" fill="none" stroke="#f5b700" strokeWidth="3" strokeLinecap="round" />
      <g transform="rotate(10 28 24)">
        <rect x="17" y="4" width="22" height="40" rx="5" fill="#8c1d17" />
        <rect x="19.5" y="8" width="17" height="31" rx="2" fill="#f8cf6a" />
        <path d="M21 13 q2.5 -3 5 0 t5 0 t4 0 M21 18 q2.5 -3 5 0 t5 0 t4 0" fill="none" stroke="#fff8e6" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M21.5 24 h13 l-2 11 h-9 Z" fill="#b3261e" />
        <path d="M20.5 24 h15" stroke="#fff8e6" strokeWidth="2.4" strokeLinecap="round" />
      </g>
    </svg>
  );
}

const AGAIN = <span className="whitespace-nowrap">「다시 뽑기」를</span>;

/** 제목 아래의 한 끼 뽑는 법. 기기와 센서 상태에 맞는 방법만 알린다. 상태가 바뀌어도 식판이 밀리지 않게 높이를 잡아 둔다 */
export function DrawHint({ shake, paused }: { shake: Shake; paused: boolean }) {
  // 알림이 이 자리에 나오는 동안에는 비켜 준다
  const box = "peer-data-[over=true]:opacity-0 flex items-center gap-1.5 text-left text-[0.8rem] font-bold leading-tight text-ink-soft max-[359px]:min-h-12 sm:text-sm";
  const line = `${box} mt-0.5 min-h-9`;
  const phone = <ShakePhone className="h-8 w-9 shrink-0" />;
  // 답을 받으면 이 버튼이 안내로 바뀌므로 초점을 아래 스위치로 옮긴다
  const allow = async () => {
    await shake.toggle();
    document.getElementById("shake-switch")?.focus({ preventScroll: true });
  };
  let content: ReactNode;
  if (!shake.available) content = <span>{AGAIN} 누르면 새 식판이 나와요.</span>;
  else if (shake.asking) content = <>{phone}<span>움직임 센서를 허용할지 묻고 있어요. 「허용」을 눌러 주세요.</span></>;
  else if (shake.denied) content = <span>움직임 센서가 허용되지 않았어요. {AGAIN} 눌러 주세요.</span>;
  else if (shake.silent) content = <span>움직임 센서 값이 들어오지 않아요. {AGAIN} 눌러 주세요.</span>;
  else if (shake.on && paused) content = "장보기 목록을 체크해 둬서 흔들기를 잠시 멈췄어요.";
  else if (shake.on) content = <><span className="phone-wiggle">{phone}</span><span>휴대폰을 좌우로 흔들어 새 식판을 뽑아보세요!</span></>;
  else if (shake.needsPermission)
    return (
      <button type="button" onClick={allow} className={`${box} -mb-1 -mt-0.5 min-h-11 max-[359px]:mb-0 max-[359px]:mt-0.5`} data-testid="draw-hint">
        {phone}
        <span className="underline underline-offset-2">눌러서 허용하면 휴대폰을 흔들어 뽑을 수 있어요</span>
      </button>
    );
  else content = <span>흔들기를 꺼 뒀어요. {AGAIN} 눌러 주세요.</span>;
  return <p className={line} data-testid="draw-hint">{content}</p>;
}
