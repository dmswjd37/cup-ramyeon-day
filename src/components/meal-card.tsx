/** 저장·공유하는 식판 그림(SVG). 화면의 식판·음식 그림을 그대로 쓴다. 그림 파일 안에서는 CSS가 없으므로 색을 직접 적는다 */
import { HOME_QR, HOME_URL, amountText, plus, textWidth, wrap, type MealCardData } from "@/lib/plan/meal-card";
import { Lid, lidName } from "./cup-art";
import { FoodArt } from "./food-art";

export const CARD = { width: 1080, height: 1560 };
const INK = "#1a1410";
const SOFT = "#4a3f36";
const DEEP = "#8c1d17";

function Lines({ lines, x, y, size, color = INK, weight = 800, anchor = "middle" }: { lines: string[]; x: number; y: number; size: number; color?: string; weight?: number; anchor?: "start" | "middle" }) {
  return (
    <text x={x} y={y} fontSize={size} fontWeight={weight} fill={color} textAnchor={anchor}>
      {lines.map((l, i) => (
        <tspan key={i} x={x} dy={i ? size * 1.25 : 0}>
          {l}
        </tspan>
      ))}
    </text>
  );
}

/** 서비스 첫 화면 주소의 QR 코드. 읽히도록 둘레에 흰 여백 4칸을 둔다 */
function HomeQr({ x, y, size }: { x: number; y: number; size: number }) {
  const n = HOME_QR.length + 8;
  const cells = HOME_QR.flatMap((row, r) => [...row].map((c, i) => (c === "1" ? `M${i + 4} ${r + 4}h1v1h-1z` : ""))).join("");
  return (
    <svg x={x} y={y} width={size} height={size} viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges">
      <rect width={n} height={n} fill="#ffffff" />
      <path d={cells} fill="#000000" />
    </svg>
  );
}

/** 식판 한 칸: 칸 이름, 음식 그림, 메뉴 이름 */
function Well({ food, x, y, w, h, art, size }: { food: MealCardData["foods"][number]; x: number; y: number; w: number; h: number; art: number; size: number }) {
  const names = wrap(food.name, (w - 40) / size, 3);
  const mid = x + w / 2;
  // 2칸 식판은 그림이 커서 칸 이름 아래에 둔다
  const top = y + (h > 400 ? 72 : 24);
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="34" fill="#f3f5f6" stroke="#aab2b8" strokeWidth="3" />
      <path d={`M${x + 34} ${y + 5} H${x + w - 34}`} stroke="#8d969c" strokeOpacity="0.5" strokeWidth="6" strokeLinecap="round" />
      <Lines lines={[food.label]} x={x + 26} y={y + 46} size={28} color={DEEP} anchor="start" />
      <svg x={mid - art * 0.75} y={top} width={art * 1.5} height={art} viewBox="0 0 120 80">
        <FoodArt look={food.look} />
      </svg>
      <Lines lines={names} x={mid} y={top + art + (y + h - top - art - names.length * size * 1.25) / 2 + size * 0.9} size={size} />
    </g>
  );
}

export function MealCard({ card }: { card: MealCardData }) {
  const { cup, meal, foods } = card;
  const lid = lidName(cup.name);
  const at = (slot: string) => foods.find((f) => f.slot === slot);
  const [main, base, side] = [at("main"), at("base"), at("side")];
  const rows = [
    ["열량", "kcal", meal.energyKcal, plus(cup.energyKcal, meal.energyKcal)],
    ["단백질", "g", meal.proteinG, plus(cup.proteinG, meal.proteinG)],
    ["나트륨", "mg", meal.sodiumMg, plus(cup.sodiumMg, meal.sodiumMg)],
  ] as const;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={CARD.width} height={CARD.height} viewBox={`0 0 ${CARD.width} ${CARD.height}`} fontFamily='Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif'>
      <defs>
        <linearGradient id="card-steel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e3e7ea" />
          <stop offset="0.45" stopColor="#c3cacf" />
          <stop offset="1" stopColor="#dde2e5" />
        </linearGradient>
      </defs>
      <rect width={CARD.width} height={CARD.height} fill="#fff3cc" />
      <rect width={CARD.width} height="104" fill="#b3261e" />
      <Lines lines={["컵라면 먹은 날"]} x={56} y={69} size={46} color="#ffffff" weight={900} anchor="start" />

      <g transform="translate(56 132)">
        <Lid color={DEEP} main={lid.main} sub={lid.sub} size={176} />
      </g>
      <Lines lines={["컵라면"]} x={264} y={172} size={28} color={DEEP} anchor="start" />
      <Lines lines={wrap(cup.name, 760 / 46, 2)} x={264} y={224} size={46} weight={900} anchor="start" />
      <Lines lines={[`나트륨 ${amountText(cup.sodiumMg, "mg")} · 열량 ${amountText(cup.energyKcal, "kcal")}`]} x={264} y={textWidth(cup.name) * 46 > 760 ? 326 : 274} size={30} color={SOFT} weight={600} anchor="start" />

      <Lines lines={["다음 한 끼"]} x={56} y={392} size={44} weight={900} anchor="start" />
      {card.compare && (
        <g>
          <rect x="764" y="344" width="260" height="62" rx="31" fill={INK} />
          <Lines lines={["비교용 한 끼"]} x={894} y={387} size={34} color="#ffffff" />
        </g>
      )}

      <rect x="40" y="430" width="1000" height="590" rx="60" fill="#8d969c" />
      <rect x="40" y="422" width="1000" height="586" rx="60" fill="url(#card-steel)" stroke="#9aa3a9" strokeWidth="2" />
      {base ? (
        <>
          {main && <Well food={main} x={64} y={446} w={952} h={286} art={160} size={42} />}
          <Well food={base} x={64} y={750} w={467} h={234} art={112} size={34} />
          {side && <Well food={side} x={549} y={750} w={467} h={234} art={112} size={34} />}
        </>
      ) : (
        <>
          {main && <Well food={main} x={64} y={446} w={560} h={538} art={290} size={42} />}
          {side && <Well food={side} x={642} y={446} w={374} h={538} art={200} size={36} />}
        </>
      )}

      {rows.map(([label, unit, one, both], i) => (
        <g key={label}>
          <Lines lines={[label]} x={212 + i * 328} y={1068} size={28} color={SOFT} weight={700} />
          <Lines lines={[amountText(one, unit)]} x={212 + i * 328} y={1120} size={46} weight={900} />
          <Lines lines={[`컵라면과 합쳐 ${amountText(both, unit)}`]} x={212 + i * 328} y={1162} size={26} color={SOFT} weight={600} />
        </g>
      ))}

      {card.compare && (
        <g>
          <rect x="40" y="1186" width="1000" height="98" rx="20" fill="#ffffff" stroke={INK} strokeWidth="3" />
          <Lines lines={wrap(`비교용이에요. ${card.compare}`, 940 / 28, 2)} x={540} y={textWidth(`비교용이에요. ${card.compare}`) * 28 > 940 ? 1225 : 1244} size={28} />
        </g>
      )}
      {/* 서비스 주소와 출처 */}
      <path d="M40 1312 H1040" stroke={DEEP} strokeOpacity="0.35" strokeWidth="3" strokeDasharray="12 10" />
      <Lines lines={["나도 해 보기"]} x={56} y={1376} size={28} color={DEEP} anchor="start" />
      <Lines lines={[HOME_URL.replace(/^https:\/\/|\/$/g, "")]} x={56} y={1426} size={42} weight={900} anchor="start" />
      <Lines lines={card.rounding ? [...card.sources, card.rounding] : card.sources} x={56} y={1478} size={22} color={SOFT} weight={600} anchor="start" />
      <HomeQr x={839} y={1338} size={185} />
    </svg>
  );
}
