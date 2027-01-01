/**
 * 공유 이미지(1200×630). 글자 그림은 화면의 컵·뚜껑·음식 그림과 같은 모양이다.
 * 이미지 도구(satori)가 SVG 안의 글자를 그리지 못해, 글자는 그림 위에 따로 얹는다.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { Fragment, isValidElement, type ReactElement, type ReactNode } from "react";
import { FoodArt } from "@/components/food-art";
import { lidColor, lidName } from "@/components/cup-art";
import { data } from "@/lib/pages/data";
import { foodLook } from "@/lib/plan/food-look";
import { displayName } from "@/lib/plan/recommend";
import type { AppProduct, MealItem } from "@/lib/plan/types";
import { SITE_NAME } from "./site";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// 비동기로 읽으면 빌드 때 만들지 못하고 요청마다 그리는 이미지가 생긴다
const medium = readFileSync(join(process.cwd(), "src/assets/fonts/Pretendard-Medium.otf"));
const bold = readFileSync(join(process.cwd(), "src/assets/fonts/Pretendard-ExtraBold.otf"));

const color = (p: AppProduct) => lidColor(Math.max(0, data.ramen.indexOf(p.id)));

/** 뚜껑: 화면의 Lid와 같은 그림 */
function OgLid({ p, px }: { p: AppProduct; px: number }) {
  const { main, sub } = lidName(displayName(p.name));
  return (
    <div style={{ display: "flex", position: "relative", width: px, height: px, alignItems: "center", justifyContent: "center" }}>
      <svg viewBox="0 0 100 100" width={px} height={px} style={{ position: "absolute", top: 0, left: 0 }}>
        <circle cx="50" cy="50" r="47" fill={color(p)} />
        {Array.from({ length: 16 }, (_, i) => (
          <path key={i} d="M50 50 L50 6 A44 44 0 0 1 66.8 9.3 Z" fill="#fff" opacity="0.1" transform={`rotate(${i * 22.5} 50 50)`} />
        ))}
        <circle cx="50" cy="50" r="47" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="2 3" />
        <circle cx="50" cy="50" r="34" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.5" />
        <path d="M82 70 l14 8 a4 4 0 0 1 -2 7 l-15 -4 z" fill="#f5e6c8" />
      </svg>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", color: "#fff", fontWeight: 800, lineHeight: 1.15 }}>
        <span style={{ fontSize: px * (main.length > 4 ? 0.12 : 0.17) }}>{main}</span>
        {sub && <span style={{ fontSize: px * 0.085 }}>{sub}</span>}
      </div>
    </div>
  );
}

/** 컵: 화면의 Cup과 같은 몸통·면 무늬·뚜껑 */
function OgCup({ p }: { p: AppProduct }) {
  const { main, sub } = lidName(displayName(p.name));
  return (
    <div style={{ display: "flex", position: "relative", width: 450, height: 390 }}>
      <svg viewBox="0 10 300 260" width={450} height={390}>
        <path d="M40 78 L260 78 L235 240 Q150 252 65 240 Z" fill="#c2321f" />
        <path d="M40 78 L260 78 L255 104 L45 104 Z" fill="#8c1d17" opacity="0.35" />
        {[212, 224, 236].map((y) => (
          <path key={y} d={`M${70 + (y - 212) / 6} ${y} q6.5 -6 13 0 t13 0 t13 0 t13 0 t13 0 t13 0 t13 0 t13 0 t13 0 t13 0 t13 0 t13 0`} fill="none" stroke="#f5d27a" strokeWidth="2.4" />
        ))}
        <rect x="74" y="112" width="152" height="90" rx="10" fill="#fff8e6" stroke="#8c1d17" strokeWidth="2" />
        <ellipse cx="150" cy="78" rx="112" ry="20" fill="#e9dcc2" stroke="#8c1d17" strokeWidth="3" />
        <ellipse cx="150" cy="74" rx="108" ry="18" fill={color(p)} />
        <path d="M252 70 l26 -8 a5 5 0 0 1 3 9 l-25 9 z" fill="#f5e6c8" />
      </svg>
      <div style={{ position: "absolute", top: 153, left: 111, width: 228, height: 135, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#8c1d17", fontWeight: 800, lineHeight: 1.2 }}>
        <span style={{ fontSize: main.length > 6 ? 27 : 38 }}>{main}</span>
        {sub && <span style={{ fontSize: 24 }}>{sub}</span>}
        <span style={{ fontSize: 22, marginTop: 6, color: "#3d2410", fontWeight: 500 }}>
          {`${p.cupSize} ${p.nutrition!.packageAmount}${p.nutrition!.unit}`}
        </span>
      </div>
    </div>
  );
}

/** satori는 SVG 안의 React 컴포넌트를 풀지 못한다. 태그만 남을 때까지 먼저 푼다(훅이 없는 그림만 가능) */
function flat(node: ReactNode): ReactNode {
  if (Array.isArray(node)) return node.map(flat);
  if (!isValidElement(node)) return node;
  const el = node as ReactElement<{ children?: ReactNode }>;
  if (typeof el.type === "function") return flat((el.type as (p: unknown) => ReactNode)(el.props));
  if ((el.type as unknown) === Fragment) return flat(el.props.children);
  return { ...el, props: { ...el.props, children: flat(el.props.children) } } as ReactElement;
}

function OgFood({ item }: { item: MealItem }) {
  const svg = flat(<FoodArt look={foodLook(item)} />) as ReactElement<Record<string, unknown>>;
  return { ...svg, props: { ...svg.props, width: 192, height: 128 } } as ReactElement;
}

export interface OgContent {
  /** 제목 위 한 줄: 무슨 페이지인지 */
  kicker: string;
  title: string;
  /** 확인된 숫자만. 값이 없으면 넣지 않는다 */
  facts: { label: string; value: string }[];
  cup?: AppProduct;
  lids?: AppProduct[];
  foods?: MealItem[];
}

export function ogImage({ kicker, title, facts, cup, lids = [], foods = [] }: OgContent) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#fbf7ef", color: "#1a1410", fontFamily: "Pretendard", fontWeight: 800, wordBreak: "keep-all" }}>
        <div style={{ width: 510, height: 630, display: "flex", position: "relative", alignItems: "center", justifyContent: "center", background: "#f8cf6a" }}>
          <svg width={510} height={630} viewBox="0 0 510 630" style={{ position: "absolute", top: 0, left: 0 }}>
            {Array.from({ length: 16 }, (_, i) => (
              <path key={i} d={`M0 ${15 + i * 40} q20 -16 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0`} fill="none" stroke="#e9ad3f" strokeWidth="5" />
            ))}
          </svg>
          {cup ? (
            <OgCup p={cup} />
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", width: 470, alignItems: "center", justifyContent: "center" }}>
              {lids.length > 0
                ? lids.slice(0, 4).map((p) => (
                    <div key={p.id} style={{ display: "flex", margin: 10 }}>
                      <OgLid p={p} px={lids.length > 1 ? 205 : 340} />
                    </div>
                  ))
                : foods.slice(0, 4).map((f) => (
                    <div key={f.id} style={{ display: "flex", margin: 8, padding: 8, borderRadius: 24, background: "#fffdf6" }}>
                      {OgFood({ item: f })}
                    </div>
                  ))}
            </div>
          )}
        </div>
        <div style={{ width: 690, height: 630, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "52px 48px" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 30, color: "#8c1d17" }}>{kicker}</span>
            <span style={{ fontSize: title.length > 26 ? 50 : title.length > 14 ? 58 : 70, lineHeight: 1.22, marginTop: 14 }}>{title}</span>
          </div>
          <div style={{ display: "flex" }}>
            {facts.map((f) => (
              <div key={f.label} style={{ display: "flex", flexDirection: "column", marginRight: 16, padding: "16px 22px", border: "4px solid #1a1410", borderRadius: 22, background: "#fff3cc" }}>
                <span style={{ fontSize: 26, fontWeight: 500 }}>{f.label}</span>
                <span style={{ fontSize: 44, color: "#8c1d17" }}>{f.value}</span>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28 }}>
            <span style={{ color: "#b3261e" }}>{SITE_NAME}</span>
            <span style={{ fontWeight: 500, fontSize: 24, color: "#4a3f36" }}>{cup && data.resting.includes(cup.id) ? "식약처 영양값" : `식약처 영양값 · GenRank ${data.weekStart} 주`}</span>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Pretendard", data: medium, weight: 500, style: "normal" },
        { name: "Pretendard", data: bold, weight: 800, style: "normal" },
      ],
    },
  );
}

const nf = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });
/** 값이 있는 것만 숫자 칸으로 만든다 */
export const fact = (label: string, value: number | null | undefined, unit: string) => (value == null ? [] : [{ label, value: `${nf.format(value)}${unit}` }]);
