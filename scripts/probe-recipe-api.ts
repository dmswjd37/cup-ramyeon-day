/**
 * 식품안전나라 COOKRCP01(조리식품 레시피 DB) 응답 형식 확인용. 키는 출력하지 않는다.
 * 원본은 data/food/private/recipe/probe-*.json 에만 저장(Git 제외).
 * 사용: npx tsx scripts/probe-recipe-api.ts [시작=1] [끝=5]
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadEnvConfig } from "@next/env";

const root = path.resolve(__dirname, "..");
loadEnvConfig(root, false, { info: () => {}, error: console.error });

async function main() {
  const key = process.env.FOODSAFETY_API_KEY?.trim();
  if (!key) throw new Error("FOODSAFETY_API_KEY가 .env.local에 없습니다.");
  const [start = "1", end = "5"] = process.argv.slice(2);
  const url = `http://openapi.foodsafetykorea.go.kr/api/${encodeURIComponent(key)}/COOKRCP01/json/${start}/${end}`;
  const res = await fetch(url);
  const text = await res.text();
  const dir = path.join(root, "data/food/private/recipe");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, `probe-${start}-${end}.json`), text);
  console.log("HTTP", res.status, "길이", text.length);
  let j: { COOKRCP01?: { RESULT?: unknown; total_count?: string; row?: Record<string, string>[] }; RESULT?: unknown };
  try {
    j = JSON.parse(text);
  } catch {
    console.log("JSON 아님(앞 200자, 키 제거):", text.slice(0, 200).replaceAll(key, "***"));
    return;
  }
  const body = j.COOKRCP01 ?? { RESULT: j.RESULT, total_count: undefined, row: undefined };
  console.log("RESULT", JSON.stringify(body.RESULT), "total_count", body.total_count);
  const rows: Record<string, string>[] = body.row ?? [];
  console.log("행", rows.length);
  if (!rows.length) return;
  const keys = Object.keys(rows[0]);
  console.log("필드", keys.length, keys.join(","));
  // 필드별 채워진 비율
  const fill = keys.map((k) => `${k}:${rows.filter((r) => String(r[k] ?? "").trim() !== "").length}`);
  console.log("채움", fill.join(" "));
  for (const r of rows.slice(0, 3)) {
    console.log("---", r.RCP_SEQ, r.RCP_NM, "|", r.RCP_WAY2, "|", r.RCP_PAT2, "| 중량", JSON.stringify(r.INFO_WGT), "| kcal", r.INFO_ENG, "탄", r.INFO_CAR, "단", r.INFO_PRO, "지", r.INFO_FAT, "나", r.INFO_NA);
    console.log("    재료:", (r.RCP_PARTS_DTLS ?? "").replace(/\s+/g, " ").slice(0, 160));
    const steps = keys.filter((k) => /^MANUAL\d+$/.test(k) && String(r[k]).trim());
    console.log("    단계", steps.length, "|", String(r.MANUAL01 ?? "").slice(0, 80), "| 이미지", String(r.ATT_FILE_NO_MAIN ?? "").slice(0, 80));
  }
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
