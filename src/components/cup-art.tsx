/** 컵라면 그림: 뚜껑 버튼과 "나의 컵". 모두 장식이라 글자 정보는 그림 밖에도 따로 둔다 */
import type { CSSProperties } from "react";

const MAKERS = /^(농심|오뚜기|팔도|삼양식품|삼양|풀무원|CJ|비비고)\s+/;

/** 뚜껑에 쓸 짧은 이름: 제조사 뺀 첫 낱말 + 나머지 */
export function lidName(name: string): { main: string; sub: string } {
  const bare = name.replace(MAKERS, "").trim();
  // "큰컵 불닭볶음면"처럼 앞에 붙은 크기 말은 뒤로 보낸다
  const size = bare.match(/^(큰컵|컵)\s+/);
  const [main, ...rest] = bare.slice(size ? size[0].length : 0).split(/\s+/);
  return { main, sub: [...rest, ...(size ? [size[1]] : [])].join(" ") };
}

/** 흰 글자 대비 4.5:1 이상인 어두운 색만 쓴다 */
const LID_COLORS = ["#b3261e", "#8c4a00", "#7a1f3d", "#2f2a26", "#a0361a", "#5c3b1e", "#8c1d17", "#3d4a1f"];
export const lidColor = (i: number) => LID_COLORS[i % LID_COLORS.length];

export function Lid({ color, main, sub, size = 92 }: { color: string; main: string; sub?: string; size?: number }) {
  const rays = Array.from({ length: 16 }, (_, i) => i * 22.5);
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className="drop-shadow-md">
      <circle cx="50" cy="50" r="47" fill={color} />
      <g opacity="0.18">
        {rays.map((a) => (
          <path key={a} d="M50 50 L50 6 A44 44 0 0 1 66.8 9.3 Z" fill="#fff" transform={`rotate(${a} 50 50)`} />
        ))}
      </g>
      <circle cx="50" cy="50" r="47" fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="3" strokeDasharray="2 3" />
      <circle cx="50" cy="50" r="34" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.5" />
      {/* 뜯는 꼭지 */}
      <path d="M82 70 l14 8 a4 4 0 0 1 -2 7 l-15 -4 z" fill="#f5e6c8" stroke="#00000033" />
      <text x="50" y={sub ? 49 : 56} textAnchor="middle" fontSize={main.length > 4 ? 13 : 17} fontWeight="800" fill="#fff">
        {main.length > 6 ? main.slice(0, 6) : main}
      </text>
      {sub && (
        <text x="50" y="64" textAnchor="middle" fontSize="8.5" fill="#fff" opacity="0.95">
          {sub.length > 9 ? sub.slice(0, 9) + "…" : sub}
        </text>
      )}
    </svg>
  );
}

/** 진열대에 놓인 컵의 몸통. 앞에 뚜껑을 겹쳐 놓는다 */
export function ShelfCup({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 120 76" aria-hidden="true">
      <path d="M6 0 H114 L102 76 H18 Z" fill={color} />
      <path d="M6 0 H114 L102 76 H18 Z" fill="#00000030" />
      <path d="M14.6 54 H105.4 L102.6 72 H17.4 Z" fill="#fff8e6" />
      <path d="M22 63 q6.3 -7 12.6 0 t12.6 0 t12.6 0 t12.6 0 t12.6 0 t12.6 0" fill="none" stroke="#e9ad3f" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** 하단 막대의 작은 컵: 고른 나이대·성별 스티커와 뚜껑만 크게 그린다 */
export function MiniCup({ age, sex, lid, className }: { age: string | null; sex: string | null; lid: string | null; className?: string }) {
  const sticker = (x: number, w: number, label: string | null) => label && (
    <g>
      <rect x={x} y="52" width={w} height="24" rx="5" fill="#ffb300" stroke="#8c1d17" strokeWidth="1.5" />
      <text x={x + w / 2} y="69" textAnchor="middle" fontSize="15" fontWeight="800" fill="#3d2410">
        {label}
      </text>
    </g>
  );
  return (
    <svg viewBox="0 0 130 112" className={className} aria-hidden="true">
      <path d="M12 26 H118 L106 102 Q65 110 24 102 Z" fill="#c2321f" />
      <path d="M22 90 q8 -7 16 0 t16 0 t16 0 t16 0 t16 0" fill="none" stroke="#f5d27a" strokeWidth="3" />
      {sticker(20, 50, age)}
      {sticker(73, 38, sex)}
      <ellipse cx="65" cy="26" rx="56" ry="13" fill="#e9dcc2" stroke="#8c1d17" strokeWidth="3" />
      {lid && (
        <g>
          <ellipse cx="65" cy="20" rx="55" ry="12" fill={lid} stroke="#fff8e6" strokeWidth="2" />
          <path d="M112 18 l13 -5 a4 4 0 0 1 2 7 l-13 5 z" fill="#f5e6c8" stroke="#00000033" />
        </g>
      )}
    </svg>
  );
}

const STRANDS = Array.from({ length: 13 }, (_, i) => 90 + i * 10);
/** 위에서 아래로 구불구불 이어지는 면 한 가닥 */
const strand = (x: number, i: number) => `M${x} 0 ${Array.from({ length: 16 }, (_, n) => `q${(n + i) % 2 ? 7 : -7} 20 0 40`).join(" ")}`;

/** 뚜껑이 열린 컵에서 젓가락이 끌어올리는 면 */
function RisingNoodles({ topY }: { topY: number }) {
  return (
    <g>
      <clipPath id="cup-mouth">
        {/* 컵 입구 위쪽만 보이게: 면이 컵 안에서 나오는 것처럼 */}
        <path d={`M-300 -900 H600 V${topY} H250 A100 14 0 0 1 50 ${topY} H-300 Z`} />
      </clipPath>
      <ellipse cx="150" cy={topY} rx="100" ry="14" fill="#ffb300" />
      <g clipPath="url(#cup-mouth)">
        <g className="noodles-up">
          {STRANDS.map((x, i) => (
            <path key={x} d={strand(x, i)} fill="none" stroke="#c98f1f" strokeWidth="9" strokeLinecap="round" />
          ))}
          {STRANDS.map((x, i) => (
            <path key={x} d={strand(x, i)} fill="none" stroke={i % 2 ? "#ffe08a" : "#fff0b8"} strokeWidth="6" strokeLinecap="round" />
          ))}
          <path d="M84 18 L232 -84 M84 31 L243 -70" stroke="#5c3b1e" strokeWidth="9" strokeLinecap="round" />
        </g>
      </g>
    </g>
  );
}

/**
 * 나의 컵. stickers: 고른 값(나이·성별), lid: 고른 라면 뚜껑, soup: 하루 기준 대비 나트륨 비율(1 = 100%). 국물은 컵 높이(100%)에서 멈추고 숫자는 실제 비율 그대로 적는다, opening: 뚜껑이 열리고 면이 올라간 상태
 */
export function Cup({
  title,
  stickers,
  lid,
  soup,
  opening = false,
  className,
}: {
  title: string;
  stickers: { label: string; on: boolean }[];
  lid?: { color: string; main: string } | null;
  soup?: number | null;
  opening?: boolean;
  className?: string;
}) {
  const ratio = soup === null || soup === undefined ? null : Math.max(0, soup);
  const level = ratio === null ? null : Math.min(1, ratio);
  // 컵 몸통: 위 폭 220, 아래 폭 170, 높이 170 (x 40~260, y 70~240)
  const topY = 78;
  const botY = 240;
  const soupY = level === null ? null : botY - (botY - topY - 8) * level;
  const xAt = (y: number) => 40 + ((y - topY) / (botY - topY)) * 25;
  const style: CSSProperties = { transition: "all 600ms ease" };
  return (
    <svg viewBox="0 10 300 260" className={`overflow-visible ${className ?? ""}`} aria-hidden="true">
      <defs>
        <clipPath id="cup-body">
          <path d={`M40 ${topY} L260 ${topY} L235 ${botY} Q150 ${botY + 12} 65 ${botY} Z`} />
        </clipPath>
        <pattern id="noodle" width="26" height="12" patternUnits="userSpaceOnUse">
          <path d="M0 6 q6.5 -6 13 0 t13 0" fill="none" stroke="#f5d27a" strokeWidth="2.4" />
        </pattern>
      </defs>
      {/* 몸통 */}
      <path d={`M40 ${topY} L260 ${topY} L235 ${botY} Q150 ${botY + 12} 65 ${botY} Z`} fill="#c2321f" />
      <g clipPath="url(#cup-body)">
        <rect x="0" y="200" width="300" height="60" fill="url(#noodle)" opacity="0.9" />
        {soupY !== null && (
          <g style={style}>
            <rect x="0" y={soupY} width="300" height={botY - soupY + 20} fill="#ffb300" opacity="0.92" />
            <path d={`M${xAt(soupY)} ${soupY} q20 -6 40 0 t40 0 t40 0 t40 0 t40 0 t40 0`} fill="none" stroke="#fff3cc" strokeWidth="3" />
          </g>
        )}
        <path d={`M40 ${topY} L260 ${topY} L255 104 L45 104 Z`} fill="#8c1d17" opacity="0.35" />
      </g>
      {/* 라벨: 결과 화면(soup 있음)에서는 국물 높이와 비율을 보여 주고 라벨은 숨긴다 */}
      {ratio !== null ? (
        <g>
          <text x="150" y="168" textAnchor="middle" fontSize="44" fontWeight="900" fill="#fff" stroke="#5c1410" strokeWidth="5" paintOrder="stroke">
            {Math.round(ratio * 100)}%
          </text>
          <text x="150" y="192" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff" stroke="#5c1410" strokeWidth="3" paintOrder="stroke">
            나트륨 · {title}
          </text>
        </g>
      ) : (
      <g>
      <rect x="78" y="112" width="144" height="92" rx="10" fill="#fff8e6" stroke="#8c1d17" strokeWidth="2" transform="rotate(-3 150 158)" />
      <text x="150" y="140" textAnchor="middle" fontSize="11" fill="#6b3a12" transform="rotate(-3 150 158)">
        나의 하루 · 한 컵
      </text>
      <text x="150" y="166" textAnchor="middle" fontSize="22" fontWeight="800" fill="#8c1d17" transform="rotate(-3 150 158)">
        {title.length > 7 ? title.slice(0, 7) + "…" : title}
      </text>
      <g transform="rotate(-3 150 158)">
        {stickers.map((s, i) => {
          const w = 40;
          const x = 150 - (stickers.length * (w + 6) - 6) / 2 + i * (w + 6);
          return (
            <g key={i}>
              <rect x={x} y="176" width={w} height="20" rx="4" fill={s.on ? "#ffb300" : "#fff"} stroke="#8c1d17" strokeDasharray={s.on ? undefined : "3 2"} />
              <text x={x + w / 2} y="190" textAnchor="middle" fontSize="9" fontWeight={s.on ? 800 : 400} fill="#3d2410">
                {s.label}
              </text>
            </g>
          );
        })}
      </g>
      </g>
      )}
      {/* 테두리와 뚜껑 */}
      <ellipse cx="150" cy={topY} rx="112" ry="20" fill="#e9dcc2" stroke="#8c1d17" strokeWidth="3" />
      {opening && <RisingNoodles topY={topY} />}
      {lid ? (
        <g style={opening ? undefined : style} className={opening ? "lid-open" : undefined}>
          <ellipse cx="150" cy={topY - 4} rx="108" ry="18" fill={lid.color} />
          <text x="150" y={topY + 1} textAnchor="middle" fontSize="15" fontWeight="800" fill="#fff">
            {lid.main}
          </text>
          <path d="M252 70 l26 -8 a5 5 0 0 1 3 9 l-25 9 z" fill="#f5e6c8" stroke="#00000033" />
        </g>
      ) : level !== null ? (
        <g>
          {/* 뚜껑 연 컵: 위에서 본 국물과 김 */}
          <ellipse cx="150" cy={topY} rx="100" ry="14" fill="#ffb300" />
          <path d={`M95 ${topY - 2} q25 -6 50 0 t50 0 t50 0`} fill="none" stroke="#f5d27a" strokeWidth="3" />
          {[110, 150, 190].map((x) => (
            <path key={x} d={`M${x} ${topY - 18} q-8 -12 0 -24 t0 -24`} fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="4" strokeLinecap="round" />
          ))}
        </g>
      ) : (
        <text x="150" y={topY + 5} textAnchor="middle" fontSize="13" fill="#8c1d17">
          뚜껑을 골라 주세요
        </text>
      )}
    </svg>
  );
}
