/**
 * 라면 1개를 먹은 뒤 항목별 상태(넉넉/빠듯/거의 없음/넘었어요)와 결과 제목 문장.
 * 상한이 있는 항목은 "라면이 쓴 몫 = 라면 값 ÷ 하루 상한"(범위 항목은 범위의 위쪽 끝)으로 본다.
 * 단백질은 권장섭취량(채우는 기준)이라 상한으로 보지 않고, 남은 양을 따로 센다.
 */
import type { DailyTargets } from "./kdri";
import type { NutritionValues } from "./types";

export type Level = "넉넉" | "빠듯" | "거의 없음" | "넘었어요";

export interface LimitStatus {
  key: "energyKcal" | "carbG" | "fatG" | "satFatG" | "transFatG" | "cholesterolMg" | "sodiumMg";
  label: string;
  /** 라면이 쓴 몫(0~). 1보다 크면 이미 넘음 */
  used: number;
  level: Level;
}

export interface NutrientStatus {
  limits: LimitStatus[];
  /** 하루 권장섭취량까지 남은 단백질(g). 0이면 권장량 이상. 값이 없으면 null */
  proteinMoreG: number | null;
  headline: string;
}

/** 남은 몫 50% 이상 넉넉, 20~50% 빠듯, 0~20% 거의 없음, 기준보다 많으면 넘었어요. 나누는 선은 화면용으로 정한 값이다 */
export function levelOf(used: number): Level {
  const left = 1 - used;
  if (left < 0) return "넘었어요";
  if (left < 0.2) return "거의 없음";
  if (left < 0.5) return "빠듯";
  return "넉넉";
}

/** 받침이 있으면 "은", 없으면 "는" */
export const topicJosa = (word: string) => {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0 ? "은" : "는";
};

const PHRASE: Record<Level, string> = { 넉넉: "넉넉", 빠듯: "빠듯해요", "거의 없음": "거의 안 남았어요", 넘었어요: "이미 넘었어요" };

export function nutrientStatus(v: NutritionValues, t: DailyTargets): NutrientStatus {
  const caps: { key: LimitStatus["key"]; label: string; max: number | null }[] = [
    { key: "energyKcal", label: "열량", max: t.energyKcal },
    { key: "carbG", label: "탄수화물", max: t.carbG.max },
    { key: "fatG", label: "지방", max: t.fatG.max },
    { key: "satFatG", label: "포화지방", max: t.satFatGMax },
    { key: "transFatG", label: "트랜스지방", max: t.transFatGMax },
    { key: "cholesterolMg", label: "콜레스테롤", max: t.cholesterolMgMax },
    { key: "sodiumMg", label: "나트륨", max: t.sodiumMgMax },
  ];
  const limits: LimitStatus[] = [];
  for (const c of caps) {
    const x = v[c.key];
    if (x == null || c.max === null || c.max <= 0) continue;
    const used = x / c.max;
    limits.push({ key: c.key, label: c.label, used, level: levelOf(used) });
  }
  const proteinMoreG = v.proteinG === null ? null : Math.max(0, Math.round((t.proteinG - v.proteinG) * 10) / 10);

  // 제목: 가장 빠듯한 항목과 열량(가장 익숙한 기준)을 한 문장으로
  // 열량은 평균 필요량이라 "빠듯·거의 없음"으로 말하지 않는다
  const worst = limits.filter((l) => l.key !== "energyKcal").sort((a, b) => b.used - a.used)[0];
  const best = limits.find((l) => l.key === "energyKcal");
  let headline: string;
  if (!worst) headline = "남은 하루를 계산할 영양 정보가 부족해요";
  else if (worst.level === "넉넉") headline = "아직 다 넉넉해요";
  else {
    const tail = `${worst.label}${topicJosa(worst.label)} ${PHRASE[worst.level]}`;
    headline = best && best.level === "넉넉" && best.key !== worst.key ? `${best.label}${topicJosa(best.label)} 넉넉, ${tail}` : tail;
  }
  return { limits, proteinMoreG, headline };
}
