/** 먹은 컵라면과 그 뒤에 남은 하루 나트륨 */
import type { AppData, AppProduct } from "./types";

export interface EatenRamen {
  ramen: AppProduct;
  eaten: { sodiumMg: number; energyKcal: number | null };
  remainingSodiumMg: number;
}

/** sodiumLimitMg: 그 사람의 나트륨 만성질환위험감소섭취량(src/lib/plan/kdri.ts) */
export function eatRamen(data: AppData, ramenId: string, sodiumLimitMg: number): EatenRamen {
  const ramen = data.products[ramenId];
  const eaten = ramen?.nutrition?.perPackage;
  // 0mg은 실제 값이다. 값이 없을 때(null)만 막는다
  if (!eaten || eaten.sodiumMg === null) throw new Error("영양 정보가 있는 라면을 골라 주세요.");
  return { ramen, eaten: { sodiumMg: eaten.sodiumMg, energyKcal: eaten.energyKcal }, remainingSodiumMg: Math.round(sodiumLimitMg - eaten.sodiumMg) };
}

/** "농심 얼큰한 너구리 (120g X 20개)" → "농심 얼큰한 너구리" */
export const displayName = (name: string) => name.replace(/\s*\([^)]*\d+\s*개[^)]*\)\s*$/, "").trim();
