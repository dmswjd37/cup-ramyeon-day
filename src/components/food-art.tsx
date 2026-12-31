/** 식판 칸에 놓는 음식 그림. 모두 장식이라 음식 이름은 그림 밖에 글자로 둔다. 무엇을 그릴지는 lib/plan/food-look.ts */
import type { ReactNode } from "react";
import type { Dish, FoodLook, Topping } from "@/lib/plan/food-look";

const GREEN = "#5f8f35";
const leaf = (d: string) => <path d={d} stroke={GREEN} strokeWidth="3" fill="none" strokeLinecap="round" />;
const at = (x: number, y: number, s: number, child: ReactNode, key?: string | number) => (
  <g key={key} transform={`translate(${x} ${y}) scale(${s})`}>
    {child}
  </g>
);

const shrimp = (
  <>
    <path d="M9 7 Q-9 12 -10 -1 Q-9 -11 4 -9" stroke="#f08a5d" strokeWidth="7" fill="none" strokeLinecap="round" />
    <path d="M-7 6 l4 -4 M-11 0 l5 -1 M-6 -8 l3 4" stroke="#fbd0b5" strokeWidth="1.8" />
    <path d="M9 7 l7 -4 l-1 8 Z" fill="#d9572b" />
  </>
);
const tentacles = (
  <>
    <path d="M-26 8 q6 -18 14 -6 t12 -6" stroke="#b5485a" strokeWidth="7" fill="none" strokeLinecap="round" />
    <path d="M-6 11 q8 -14 14 -4 t16 -8" stroke="#c95f6e" strokeWidth="7" fill="none" strokeLinecap="round" />
    <path d="M-20 0 h.1 M-10 3 h.1 M4 5 h.1 M13 7 h.1 M22 2 h.1" stroke="#f6cdd0" strokeWidth="3" strokeLinecap="round" />
  </>
);
const cap = (
  <>
    <rect x="-3.5" y="-1" width="7" height="11" rx="3" fill="#f3e3c7" />
    <path d="M-11 1 Q-11 -11 0 -11 T11 1 Z" fill="#94632f" />
  </>
);

/** 접시·덮밥·도시락에 올리는 요리. 가운데가 (0,0), 대략 ±32 × ±16 */
const DISH: Record<Dish, ReactNode> = {
  curry: (
    <>
      <ellipse rx="32" ry="13" fill="#e09a1b" />
      <rect x="-20" y="-7" width="12" height="9" rx="2" fill="#f7dc8a" />
      <rect x="4" y="0" width="11" height="8" rx="2" fill="#e2601f" />
      <rect x="8" y="-10" width="11" height="8" rx="2" fill="#f7dc8a" />
      <rect x="-9" y="2" width="9" height="7" rx="2" fill="#8a3f16" />
    </>
  ),
  jjajang: (
    <>
      <ellipse rx="32" ry="13" fill="#3a221a" />
      <rect x="-18" y="-6" width="11" height="8" rx="2" fill="#7b4a30" />
      <rect x="3" y="-8" width="11" height="8" rx="2" fill="#7b4a30" />
      <path d="M-6 6 l9 -2 M12 4 l9 -3 M-4 -8 l5 2" stroke="#9cc460" strokeWidth="3.5" strokeLinecap="round" />
    </>
  ),
  eggCustard: (
    <>
      <path d="M-30 -4 Q-28 18 -14 18 H14 Q28 18 30 -4 Z" fill="#3b332d" />
      <path d="M-28 -4 Q-24 -19 0 -18 T28 -4 Q18 4 0 4 T-28 -4 Z" fill="#f8d251" />
      <path d="M-10 -9 l5 2 M3 -12 l5 1 M11 -5 l5 -2" stroke={GREEN} strokeWidth="3" strokeLinecap="round" />
      <circle cx="-3" cy="-3" r="2.2" fill="#e2601f" />
    </>
  ),
  skewer: (
    <>
      {[-7, 7].map((y) => (
        <g key={y} transform={`rotate(-8) translate(0 ${y})`}>
          <path d="M-38 0 H38" stroke="#c49a5c" strokeWidth="2.5" />
          <rect x="-25" y="-5" width="13" height="10" rx="3" fill="#8a3f16" />
          <rect x="-10" y="-5" width="7" height="10" rx="2" fill={GREEN} />
          <rect x="-1" y="-5" width="13" height="10" rx="3" fill="#a8571f" />
          <rect x="14" y="-5" width="7" height="10" rx="2" fill="#c8361f" />
        </g>
      ))}
    </>
  ),
  pancake: (
    <>
      <ellipse cx="0" cy="3" rx="32" ry="14" fill="#c9862b" />
      <ellipse rx="32" ry="14" fill="#f0bf55" />
      <path d="M-18 -3 l9 4 M2 -7 l10 2 M-4 6 l9 -2 M14 4 l7 -3" stroke={GREEN} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M-10 -7 l6 1 M8 2 l5 1 M-20 4 l5 1" stroke="#d9622b" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  dumpling: (
    <>
      {[[-19, 2], [19, 2], [0, 5]].map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <path d="M-15 8 Q-14 -12 0 -12 T15 8 Q0 13 -15 8 Z" fill="#fbf1dc" stroke="#d3bd92" strokeWidth="1.5" />
          <path d="M-7 -4 q3 3 3 6 M0 -7 v8 M7 -4 q-3 3 -3 6" stroke="#d3bd92" strokeWidth="1.8" fill="none" />
        </g>
      ))}
    </>
  ),
  roll: (
    <>
      {[-21, 0, 21].map((x) => (
        <g key={x} transform={`translate(${x} 1)`}>
          <circle r="11.5" fill="#6f9a3f" />
          <circle r="8.5" fill="#f3e3c7" />
          <path d="M0 0 a3 3 0 1 1 -3 -3 a6 6 0 1 1 -3 8" stroke="#a4521f" strokeWidth="3" fill="none" />
        </g>
      ))}
    </>
  ),
  katsu: (
    <>
      <path d="M-31 5 Q-30 -13 -6 -13 T31 0 Q26 14 0 14 T-31 5 Z" fill="#d1892f" />
      <path d="M-17 -10 L-20 11 M-5 -13 L-7 14 M8 -12 L6 14 M20 -8 L18 11" stroke="#8f5516" strokeWidth="2.2" />
      <path d="M-24 0 q9 -7 18 0 t18 0 t12 -2" stroke="#5a2412" strokeWidth="4" fill="none" strokeLinecap="round" />
    </>
  ),
  patty: (
    <>
      {[-15, 15].map((x) => (
        <g key={x} transform={`translate(${x} ${x / 8})`}>
          <ellipse cy="3" rx="17" ry="10" fill="#54240c" />
          <ellipse rx="17" ry="10" fill="#96501f" />
          <path d="M-9 -4 l6 9 M-1 -6 l6 10 M7 -5 l4 7" stroke="#54240c" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      ))}
    </>
  ),
  fish: (
    <>
      <path d="M-33 0 Q-16 -17 8 -11 Q18 -8 23 -1 L35 -11 V11 L23 2 Q12 13 -6 13 T-33 0 Z" fill="#6f8794" />
      <path d="M-31 2 Q-12 9 21 2 Q10 13 -6 13 T-31 2 Z" fill="#dfe6e6" />
      <circle cx="-22" cy="-2" r="2.3" fill="#1a1410" />
      <path d="M-9 -9 l-4 11 M1 -10 l-4 12 M11 -7 l-3 9" stroke="#3f525c" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  eel: (
    <>
      {[-20, 0, 20].map((x) => (
        <g key={x} transform={`translate(${x} 0) rotate(-10)`}>
          <rect x="-9" y="-13" width="18" height="26" rx="4" fill="#7a3410" />
          <path d="M0 -11 V11 M-6 -6 h12 M-6 1 h12 M-6 8 h12" stroke="#c9752f" strokeWidth="1.8" />
        </g>
      ))}
    </>
  ),
  salmon: (
    <>
      {[-19, 0, 19].map((x) => (
        <g key={x} transform={`translate(${x} 0) rotate(-14)`}>
          <rect x="-10" y="-12" width="20" height="24" rx="8" fill="#f4814f" />
          <path d="M-7 -6 q7 4 14 0 M-7 1 q7 4 14 0 M-7 7 q7 4 13 0" stroke="#ffd2b8" strokeWidth="2.2" fill="none" />
        </g>
      ))}
    </>
  ),
  octopus: tentacles,
  shrimp: (
    <>
      {at(-19, 0, 1, shrimp)}
      {at(3, 2, 1, shrimp)}
      {at(24, -1, 1, shrimp)}
    </>
  ),
  scallop: (
    <>
      {[-20, 0, 20].map((x) => (
        <g key={x} transform={`translate(${x} ${x ? 0 : 3})`}>
          <ellipse cy="4" rx="11" ry="8" fill="#d9b77c" />
          <ellipse rx="11" ry="8" fill="#fff3d9" stroke="#c98f3d" strokeWidth="2" />
          <path d="M-5 -2 l9 4 M-3 2 l5 2" stroke="#c98f3d" strokeWidth="1.6" />
        </g>
      ))}
    </>
  ),
  ribs: (
    <>
      {[-19, 0, 19].map((x) => (
        <g key={x} transform={`translate(${x} 0) rotate(12)`}>
          <rect x="-3" y="-19" width="6" height="36" rx="3" fill="#f6ecd8" stroke="#d3bd92" />
          <rect x="-9" y="-9" width="18" height="21" rx="7" fill="#8a3412" />
          <path d="M-4 -4 q4 3 8 0" stroke="#d9762f" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </g>
      ))}
    </>
  ),
  wing: (
    <>
      {[-20, 8].map((x) => (
        <g key={x} transform={`translate(${x} 0) rotate(-28)`}>
          <path d="M8 0 H21" stroke="#f6ecd8" strokeWidth="5" strokeLinecap="round" />
          <circle cx="22" cy="-2.5" r="3" fill="#f6ecd8" />
          <circle cx="22" cy="2.5" r="3" fill="#f6ecd8" />
          <path d="M-15 0 Q-13 -13 0 -11 Q10 -8 13 0 Q10 8 0 11 T-15 0 Z" fill="#c8641c" />
          <path d="M-8 -4 q4 -4 9 -2" stroke="#f0a55a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </g>
      ))}
    </>
  ),
  chicken: (
    <>
      {[-21, -7, 7, 21].map((x) => (
        <g key={x} transform={`translate(${x} 0) rotate(14)`}>
          <rect x="-7" y="-13" width="13" height="26" rx="6" fill="#d9963f" />
          <rect x="-4.5" y="-10" width="9" height="20" rx="4.5" fill="#fbeacb" />
        </g>
      ))}
    </>
  ),
  steak: (
    <>
      <path d="M-31 3 Q-28 -15 -4 -13 T31 -3 Q30 13 6 13 T-31 3 Z" fill="#6e2f17" />
      <path d="M-22 1 Q-20 -8 -3 -7 T22 -2 Q20 7 4 7 T-22 1 Z" fill="#bf4a3c" />
      <path d="M-14 0 q8 -5 13 0 t13 0" stroke="#f0b7a8" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    </>
  ),
  bulgogi: (
    <>
      <path d="M-30 6 q3 -16 16 -9 q8 -12 18 -3 q14 -7 25 8 q-8 12 -30 11 T-30 6 Z" fill="#7a3b1b" />
      <path d="M-20 3 q7 -7 14 0 M-2 -2 q8 -5 13 2 M6 8 q7 -5 14 -1" stroke="#b56a3a" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M-10 9 l8 -2 M12 -4 l5 -4" stroke="#f3e3c7" strokeWidth="3" strokeLinecap="round" />
      {leaf("M-15 -5 l6 -3 M2 5 l6 1")}
    </>
  ),
  spicyPork: (
    <>
      <path d="M-30 6 q3 -16 16 -9 q8 -12 18 -3 q14 -7 25 8 q-8 12 -30 11 T-30 6 Z" fill="#b8321a" />
      <path d="M-20 3 q7 -7 14 0 M-2 -2 q8 -5 13 2 M6 8 q7 -5 14 -1" stroke="#ec7a4a" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M-8 -3 h.1 M3 3 h.1 M16 1 h.1 M-14 8 h.1" stroke="#fff3cc" strokeWidth="2.6" strokeLinecap="round" />
      {leaf("M-15 -5 l6 -3 M2 9 l6 1")}
    </>
  ),
  slices: (
    <>
      {[-20, -4, 12].map((x) => (
        <g key={x} transform={`translate(${x + 4} 0) rotate(-12)`}>
          <rect x="-11" y="-13" width="20" height="26" rx="7" fill="#c98a6b" />
          <path d="M-8 -5 h14 M-8 5 h14" stroke="#fbe9dc" strokeWidth="4" strokeLinecap="round" />
        </g>
      ))}
    </>
  ),
  sausage: (
    <>
      {[-8, 6].map((y) => (
        <g key={y} transform={`rotate(-8) translate(0 ${y})`}>
          <rect x="-26" y="-6" width="52" height="12" rx="6" fill="#d4573c" />
          <path d="M-14 -4 l5 8 M-2 -4 l5 8 M10 -4 l5 8" stroke="#8c2a17" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      ))}
    </>
  ),
  tuna: (
    <>
      <path d="M-28 6 Q-24 -13 0 -13 T28 6 Q16 13 0 13 T-28 6 Z" fill="#d8a888" />
      <path d="M-14 -1 l8 -3 M0 -6 l8 2 M6 4 l9 -2 M-12 7 l8 -1" stroke="#a87455" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M-20 1 q8 -9 14 0 t14 0 t12 -2" stroke="#fff8e0" strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  ),
  tofu: (
    <>
      {[-21, 0, 21].map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path d="M-9 -7 L-4 -12 H13 L9 -7 Z" fill="#fff" stroke="#d9b77c" />
          <path d="M9 -7 L13 -12 V6 L9 11 Z" fill="#e3c58d" />
          <rect x="-9" y="-7" width="18" height="18" rx="1.5" fill="#fdf3da" stroke="#d9a648" strokeWidth="1.6" />
          <path d="M-5 -2 q5 3 9 0" stroke="#b5672a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </g>
      ))}
    </>
  ),
  mushroom: (
    <>
      {at(-20, 1, 1.15, cap)}
      {at(20, 1, 1.15, cap)}
      {at(0, 4, 1.25, cap)}
    </>
  ),
  noodles: (
    <>
      <ellipse rx="30" ry="13" fill="#a8743a" />
      <path d="M-26 0 q9 -12 18 0 t18 0 t15 0 M-22 7 q9 -10 18 0 t18 -2 M-16 -7 q9 -5 16 0 t15 0" stroke="#dcb279" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      {leaf("M-12 3 l8 -4 M10 -5 l7 3")}
      <path d="M2 6 l8 -3" stroke="#e2601f" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  kimchi: (
    <>
      <path d="M-28 8 Q-30 -8 -14 -8 Q-4 -16 6 -8 Q24 -12 28 6 Q12 14 -4 12 T-28 8 Z" fill="#cf3a1d" />
      <path d="M-20 5 Q-14 -3 -8 5 M-2 6 Q4 -5 9 5 M14 4 Q18 -3 23 4" stroke="#fbe3c0" strokeWidth="4" fill="none" strokeLinecap="round" />
    </>
  ),
  vegetable: (
    <>
      <path d="M-30 6 Q-28 -12 -12 -7 Q-8 6 -14 11 T-30 6 Z" fill={GREEN} />
      <path d="M-13 9 Q-14 -13 2 -12 Q11 -4 5 11 Z" fill="#f0c24a" />
      <path d="M5 10 Q4 -12 18 -9 Q34 -2 28 8 Q18 14 5 10 Z" fill="#7b5230" />
      <path d="M-4 -6 l3 13 M2 -7 l1 12 M14 -3 l8 6 M-22 -3 l5 8" stroke="#fff" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />
      <circle cx="2" cy="-2" r="5" fill="#d9622b" />
    </>
  ),
  stew: (
    <>
      <ellipse rx="32" ry="13" fill="#c4691f" />
      <rect x="-22" y="-9" width="16" height="12" rx="4" fill="#8a3f16" />
      <rect x="6" y="-7" width="16" height="12" rx="4" fill="#8a3f16" />
      <circle cx="-1" cy="5" r="5" fill="#f0913a" />
      {leaf("M-8 -8 l6 2 M13 9 l6 -2")}
    </>
  ),
};

/** 국물 위 건더기. 가운데가 (0,0), 대략 ±12 × ±7 */
const TOPPING: Record<Topping, ReactNode> = {
  tofu: (
    <>
      <rect x="-12" y="-6" width="12" height="10" rx="2" fill="#fffdf6" stroke="#dccfae" />
      <rect x="1" y="-3" width="11" height="9" rx="2" fill="#fffdf6" stroke="#dccfae" />
    </>
  ),
  seaweed: <path d="M-13 0 q6 -9 12 0 t13 -2 M-10 6 q6 -6 11 0 t10 -1" stroke="#2f4a22" strokeWidth="4.5" fill="none" strokeLinecap="round" />,
  shrimp: at(0, 0, 0.8, shrimp),
  clam: (
    <>
      {[-7, 8].map((x) => (
        <g key={x} transform={`translate(${x} ${x > 0 ? 1 : 0})`}>
          <path d="M-8 4 Q-8 -8 0 -8 T8 4 Q0 8 -8 4 Z" fill="#6d5a4e" stroke="#f3e3c7" />
          <path d="M-4 3 L-2 -5 M0 4 V-6 M4 3 L2 -5" stroke="#d8c5ad" strokeWidth="1.3" />
        </g>
      ))}
    </>
  ),
  fish: (
    <>
      <path d="M-13 0 Q-4 -9 6 -4 L13 -8 V7 L6 3 Q-4 9 -13 0 Z" fill="#f1dcae" stroke="#c39a55" strokeWidth="1.4" />
      <path d="M-5 -2 l8 1 M-4 2 l7 0" stroke="#c39a55" strokeWidth="1.4" />
    </>
  ),
  crab: (
    <>
      <path d="M-9 1 L-16 -4 M-9 4 L-16 6 M9 1 L16 -4 M9 4 L16 6" stroke="#d9572b" strokeWidth="3" strokeLinecap="round" />
      <ellipse cy="1" rx="11" ry="8" fill="#e2601f" />
      <path d="M-4 -6 v-2.5 M4 -6 v-2.5" stroke="#1a1410" strokeWidth="2" strokeLinecap="round" />
      <path d="M-5 2 q5 4 10 0" stroke="#fbd0b5" strokeWidth="2" fill="none" />
    </>
  ),
  octopus: at(0, 0, 0.55, tentacles),
  meatball: (
    <>
      <circle cx="-7" cy="0" r="6.5" fill="#c99565" stroke="#8a5a30" />
      <circle cx="7" cy="1" r="6.5" fill="#dcae80" stroke="#8a5a30" />
    </>
  ),
  chicken: (
    <>
      <path d="M-12 2 Q-11 -9 0 -8 Q7 -6 9 0 Q6 7 -2 8 T-12 2 Z" fill="#f3d3a0" stroke="#c9964f" />
      <path d="M8 0 l8 -3" stroke="#fffdf6" strokeWidth="4.5" strokeLinecap="round" />
    </>
  ),
  beef: (
    <>
      <rect x="-13" y="-6" width="13" height="9" rx="3" fill="#7a3b1b" />
      <rect x="0" y="-2" width="13" height="9" rx="3" fill="#94512a" />
      <path d="M-10 -2 h7 M3 2 h7" stroke="#d3a07c" strokeWidth="1.6" />
    </>
  ),
  mushroom: at(0, 0, 0.8, cap),
  sprout: (
    <>
      <path d="M-11 5 Q-3 -8 8 -3 M-8 -4 Q2 8 11 4" stroke="#fffbe6" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <circle cx="9" cy="-3" r="3" fill="#f0c24a" />
      <circle cx="-9" cy="-5" r="3" fill="#f0c24a" />
    </>
  ),
  greens: (
    <>
      <path d="M-13 2 Q-9 -9 1 -4 Q0 6 -13 2 Z" fill={GREEN} />
      <path d="M-1 3 Q6 -8 14 -1 Q9 9 -1 3 Z" fill="#7fae45" />
      <path d="M-10 1 L-1 -3 M2 2 L11 0" stroke="#e5f0d0" strokeWidth="1.4" />
    </>
  ),
  root: (
    <>
      <ellipse cx="-6" cy="-1" rx="7" ry="5" fill="#fff3cf" stroke="#d6b565" />
      <ellipse cx="7" cy="2" rx="7" ry="5" fill="#f7d98b" stroke="#d6b565" />
    </>
  ),
  jelly: (
    <>
      <rect x="-13" y="-6" width="15" height="6" rx="1.5" fill="#8a6a4f" />
      <rect x="-3" y="1" width="16" height="6" rx="1.5" fill="#a5846a" />
    </>
  ),
  tomato: (
    <>
      <circle cx="-6" cy="0" r="6.5" fill="#f0583a" stroke="#ffd9c7" strokeWidth="1.6" />
      <path d="M1 -4 h13 q-1 11 -7 11 t-6 -11 Z" fill="#f0583a" stroke="#ffd9c7" strokeWidth="1.6" />
      <path d="M-9 -2 q3 -3 5 0 M5 -1 h5" stroke="#ffc7b0" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </>
  ),
  kimchi: at(0, 0, 0.45, <path d="M-28 8 Q-30 -8 -14 -8 Q-4 -16 6 -8 Q24 -12 28 6 Q12 14 -4 12 T-28 8 Z" fill="#cf3a1d" stroke="#fbe3c0" strokeWidth="4" />),
};

const Bowl = ({ color, children }: { color: string; children?: ReactNode }) => (
  <>
    <path d="M12 34 Q14 74 44 76 H76 Q106 74 108 34 Z" fill={color} />
    <ellipse cx="60" cy="34" rx="48" ry="15" fill={color} stroke="#fff" strokeOpacity="0.7" strokeWidth="2" />
    {children}
  </>
);

const MOUND = "M16 36 Q22 8 60 8 T104 36 Q84 46 60 46 T16 36 Z";
const GRAINS = [[36, 26], [48, 19], [60, 25], [72, 18], [84, 27], [54, 32], [70, 34], [30, 34], [92, 35], [44, 38]];
const Grains = ({ colors }: { colors: string[] }) =>
  GRAINS.map(([x, y], i) => <ellipse key={x} cx={x} cy={y} rx="4" ry="2.1" fill={colors[i % colors.length]} transform={`rotate(${x} ${x} ${y})`} />);

const RICE = {
  white: { fill: "#fffdf6", grains: ["#e8dfca"] },
  black: { fill: "#b79ab0", grains: ["#4a2a45", "#6d4763", "#e9dbe5"] },
  brown: { fill: "#e3c792", grains: ["#b58a46", "#c9a05c"] },
  mixed: { fill: "#f3e4c6", grains: ["#7a3b2b", "#c9a05c", "#4a2a45", "#8fa35a"] },
};
const BROTH = { clear: "#ecd9a0", red: "#d8492a", brown: "#b9822f", white: "#f7f0e0" };
const SOUP_BOWL = { clear: "#2f4858", red: "#2f2a26", brown: "#5c3b1e", white: "#3b332d" };
const DRINK = { choco: "#6b3a20", banana: "#f7cf3d", melon: "#9ccb5a", coffee: "#3f2a20", milktea: "#c99a6b", mint: "#6cc7ae", grain: "#dcc08a" };
/** 건더기 자리: 개수별 */
const SPOTS: [number, number][][] = [[], [[60, 34]], [[43, 33], [77, 35]], [[36, 34], [60, 30], [83, 35]]];

const PLATE = (
  <>
    <ellipse cx="60" cy="48" rx="54" ry="26" fill="#fff" stroke="#c9bfae" strokeWidth="2" />
    <ellipse cx="60" cy="46" rx="43" ry="18" fill="#f6f0e4" />
  </>
);

function pair(dishes: Dish[], x: number, y: number, one: number, two: number, gap: number) {
  return dishes.length === 1 ? at(x, y, one, DISH[dishes[0]]) : dishes.map((d, i) => at(x + (i ? gap : -gap), y + (i ? 3 : -3), two, DISH[d], d));
}

function draw(look: FoodLook): ReactNode {
  switch (look.vessel) {
    case "rice":
      return (
        <Bowl color="#8c4a00">
          <path d={MOUND} fill={RICE[look.tone].fill} stroke="#e5dcc8" />
          <Grains colors={RICE[look.tone].grains} />
        </Bowl>
      );
    case "soup":
      return (
        <Bowl color={SOUP_BOWL[look.tone]}>
          <ellipse cx="60" cy="34" rx="43" ry="12" fill={BROTH[look.tone]} />
          {look.toppings.map((t, i) => at(...SPOTS[look.toppings.length][i], look.toppings.length === 1 ? 1.25 : 0.95, TOPPING[t], t))}
          <path d="M57 42 l5 1 M71 26 l4 1" stroke={GREEN} strokeWidth="2.5" strokeLinecap="round" />
        </Bowl>
      );
    case "topped":
      return (
        <Bowl color="#b3261e">
          <path d={MOUND} fill="#fffdf6" stroke="#e5dcc8" />
          {pair(look.dishes, 60, 25, 0.95, 0.6, 18)}
        </Bowl>
      );
    case "fried":
      return (
        <>
          {PLATE}
          <path d="M20 50 Q24 14 60 14 T100 50 Q82 60 60 60 T20 50 Z" fill="#efc271" />
          <g transform="translate(0 10)">
            <Grains colors={["#fff3cf", "#d9622b", "#fff3cf", GREEN, "#c98f3d"]} />
          </g>
          {pair(look.dishes, 60, 27, 0.75, 0.55, 19)}
        </>
      );
    case "lunchbox":
      return (
        <>
          <rect x="4" y="6" width="112" height="70" rx="9" fill="#2f2a26" />
          <rect x="10" y="12" width="38" height="58" rx="5" fill="#fffdf6" />
          <path d="M29 35 h.1 M25 42 h.1 M33 43 h.1 M29 50 h.1 M24 30 h.1 M34 31 h.1" stroke="#3a3a3a" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="52" y="12" width="58" height={look.dishes.length > 1 ? 28 : 36} rx="5" fill="#f1e2c4" />
          {at(81, look.dishes.length > 1 ? 26 : 30, look.dishes.length > 1 ? 0.72 : 0.85, DISH[look.dishes[0]])}
          {look.dishes.length > 1 ? (
            <>
              <rect x="52" y="44" width="38" height="26" rx="4" fill="#f1e2c4" />
              {at(71, 57, 0.54, DISH[look.dishes[1]])}
              <rect x="94" y="44" width="16" height="26" rx="4" fill="#6f9a3f" />
            </>
          ) : (
            <>
              <rect x="52" y="52" width="27" height="18" rx="4" fill="#f5b700" />
              <rect x="83" y="52" width="27" height="18" rx="4" fill="#6f9a3f" />
            </>
          )}
        </>
      );
    case "gimbap":
      return (
        <>
          {PLATE}
          {[30, 60, 90].map((x) => (
            <g key={x}>
              <circle cx={x} cy="42" r="15" fill="#23301c" />
              <circle cx={x} cy="42" r="12" fill="#fffdf6" />
              <circle cx={x - 3} cy="39" r="4" fill="#f5b700" />
              <circle cx={x + 4} cy="41" r="3.5" fill={GREEN} />
              <circle cx={x - 1} cy="46" r="3.5" fill="#d9622b" />
            </g>
          ))}
        </>
      );
    case "salad":
      return (
        <>
          {PLATE}
          <path d="M18 48 Q12 28 34 30 Q40 12 58 22 Q78 10 86 28 Q108 28 102 48 Q80 62 60 60 T18 48 Z" fill="#8fbf4f" />
          <path d="M26 46 Q32 34 40 44 M80 32 Q88 30 92 42" stroke={GREEN} strokeWidth="4" fill="none" strokeLinecap="round" />
          <circle cx="32" cy="38" r="5" fill="#c8361f" />
          <circle cx="93" cy="47" r="5" fill="#c8361f" />
          {pair(look.dishes, 61, 41, 0.75, 0.55, 18)}
        </>
      );
    case "plate":
      return (
        <>
          {PLATE}
          {pair(look.dishes, 60, 43, 1.05, 0.68, 22)}
          <path d="M94 34 q9 -8 13 2 q-6 8 -13 -2 Z" fill="#6f9a3f" />
        </>
      );
    case "drink":
      return (
        <>
          <rect x="50" y="4" width="20" height="10" rx="3" fill="#3b332d" />
          <path d="M50 14 H70 Q82 22 82 34 V70 Q82 77 75 77 H45 Q38 77 38 70 V34 Q38 22 50 14 Z" fill={DRINK[look.tone]} stroke="#8a7d6c" strokeWidth="1.5" />
          <rect x="39" y="36" width="42" height="26" fill="#fff" />
          <path d="M48 49 q6 -7 12 0 t12 0" stroke={DRINK[look.tone]} strokeWidth="5" fill="none" strokeLinecap="round" />
        </>
      );
    case "yogurt":
      return (
        <>
          <path d="M28 28 L36 72 Q37 77 43 77 H77 Q83 77 84 72 L92 28 Z" fill="#fff" stroke="#c9bfae" strokeWidth="2" />
          <path d="M32 46 L35 62 H85 L88 46 Z" fill="#3f73a8" />
          <ellipse cx="60" cy="27" rx="34" ry="11" fill="#fffdf6" stroke="#c9bfae" strokeWidth="2" />
          <path d="M44 27 q8 -10 17 -3 t16 0" stroke="#e5dcc8" strokeWidth="4" fill="none" strokeLinecap="round" />
        </>
      );
  }
}

export function FoodArt({ look, className }: { look: FoodLook; className?: string }) {
  return (
    <svg viewBox="0 0 120 80" className={className} aria-hidden="true">
      {draw(look)}
    </svg>
  );
}
