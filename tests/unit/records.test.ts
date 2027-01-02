import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EMPTY, MAX_RECENT, MAX_TRAYS, addRecent, addTray, checkTray, cupNews, dropRecent, dropTray, readRecords, savedTotal, toTray, writeRecords, type Records, type SavedTray } from "@/lib/keep/records";
import { cupStatus, pickableCups, searchCups } from "@/lib/plan/cups";
import { mealOptions, type Meal } from "@/lib/plan/meal";
import type { AppData } from "@/lib/plan/types";

const data = JSON.parse(readFileSync("tests/fixtures/app-data.json", "utf8")) as AppData;
const copy = () => structuredClone(data);
const cupOf = (d: AppData, name: string) => Object.values(d.products).find((p) => p.cupSize && p.name === name)!;
const names = (d: AppData, q: string, size: "큰컵" | "작은컵" | null = null) => searchCups(d, q, size).map((p) => p.name);
/** 이번 주 추천에서 빠진 컵 */
const rest = (d: AppData, name: string, week?: string) => {
  const p = cupOf(d, name);
  d.ramen = d.ramen.filter((id) => id !== p.id);
  d.resting = [p.id];
  p.mentions = [];
  if (week) p.lastRecommended = week;
  return p;
};
const options = mealOptions(data, "simple", 0);
const meal: Meal = { main: options.main.find((i) => i.bowl)!, base: null, side: options.side[0] };
const tray = (d = data) => toTray(d, cupOf(d, "신라면 큰사발"), "simple", meal, "2027-01-02");

describe("컵라면 찾기", () => {
  it("제품명, 브랜드, 크기로 찾고 띄어쓰기는 보지 않는다", () => {
    expect(names(data, "너구리")).toEqual(["너구리 큰사발"]);
    expect(names(data, "신라면큰사발")).toContain("신라면 큰사발");
    expect(names(data, "불닭 볶음면")).toContain("큰컵 불닭볶음면");
    expect(names(data, "신라면 큰 사발")).toContain("신라면 큰사발");
    expect(names(data, "팔도").length).toBeGreaterThan(1);
    expect(names(data, "오뚜기")).toContain("진짬뽕컵");
    expect(names(data, "농심")).not.toContain("진짬뽕컵");
    expect(names(data, "신라면", "작은컵").every((n) => cupOf(data, n).cupSize === "작은컵")).toBe(true);
    expect(names(data, "신라면 작은컵")).toContain("신라면컵");
  });
  it("빈 말이면 모두, 없으면 빈 목록", () => {
    expect(names(data, "  ")).toHaveLength(pickableCups(data).length);
    expect(names(data, "없는라면")).toEqual([]);
  });
});

describe("이번 주 추천과 지난 추천을 나눈다", () => {
  it("이번 주 / 지난 주 / 확인할 수 없음", () => {
    const d = copy();
    expect(cupStatus(d, cupOf(d, "진짬뽕컵").id)).toEqual({ kind: "now" });
    const p = rest(d, "진짬뽕컵", "2026-12-20");
    expect(cupStatus(d, p.id)).toEqual({ kind: "before", week: "2026-12-20" });
    delete p.lastRecommended;
    expect(cupStatus(d, p.id)).toEqual({ kind: "unknown" });
    expect(names(d, "진짬뽕")).toEqual(["진짬뽕컵"]);
  });
});

describe("기기에 둔 기록 읽기", () => {
  const full: Records = { recent: ["신라면컵"], reference: { age: "30-49", sex: "male" }, trays: [tray()] };
  it("쓴 것을 그대로 읽는다", () => {
    expect(readRecords(writeRecords(full))).toEqual({ records: full, state: "ok" });
    expect(readRecords(null)).toEqual({ records: EMPTY, state: "ok" });
  });
  it("깨졌거나 모르는 형식이면 비우고 알린다", () => {
    for (const raw of ["", "{", "null", "[]", "3", '{"recent":["신라면컵"]}', '{"v":"1"}']) expect(readRecords(raw), raw).toEqual({ records: EMPTY, state: "broken" });
  });
  it("더 새 버전의 기록은 읽지 않는다", () => {
    expect(readRecords(JSON.stringify({ v: 2, recent: ["신라면컵"] }))).toEqual({ records: EMPTY, state: "newer" });
  });
  it("일부만 깨졌으면 나머지는 살린다", () => {
    const bad = [{ ...tray(), id: "x", cup: { name: "a", sodiumMg: "많음", energyKcal: 1, listed: true } }, { ...tray(), id: "y", foods: {} }, { ...tray(), id: "z", style: "eat" }, null];
    const r = readRecords(JSON.stringify({ v: 1, recent: ["신라면컵", 3, "신라면컵", ""], reference: { age: "20대", sex: "male" }, trays: [...bad, tray()] }));
    expect(r).toEqual({ records: { recent: ["신라면컵"], reference: null, trays: [tray()] }, state: "repaired" });
    expect(readRecords(JSON.stringify({ v: 1, recent: "신라면컵" }))).toEqual({ records: EMPTY, state: "repaired" });
  });
});

describe("기록 고치기", () => {
  it("최근 컵: 중복 없이 가장 최근 것이 앞, 수를 넘으면 오래된 것부터 빠진다", () => {
    let r = EMPTY;
    for (const n of ["a", "b", "a"]) r = addRecent(r, n);
    expect(r.recent).toEqual(["a", "b"]);
    for (let i = 0; i < 10; i++) r = addRecent(r, `c${i}`);
    expect(r.recent).toHaveLength(MAX_RECENT);
    expect(r.recent[0]).toBe("c9");
    expect(dropRecent(r, "c9").recent).not.toContain("c9");
  });
  it("식판: 같은 것은 한 번만, 가득 차면 몰래 지우지 않는다. 나이대·성별은 들어가지 않는다", () => {
    const one = addTray(EMPTY, tray());
    expect(addTray(one, tray())).toBe(one);
    let r = EMPTY;
    for (let i = 0; i < MAX_TRAYS; i++) r = addTray(r, { ...tray(), id: String(i) });
    expect(addTray(r, tray())).toBe(r);
    expect(dropTray(r, "3").trays).toHaveLength(MAX_TRAYS - 1);
    expect(JSON.stringify(tray())).not.toMatch(/male|19-29|age|sex/);
  });
});

describe("저장한 식판과 지금 자료 견주기", () => {
  it("그대로면 달라진 점이 없고 다시 펼칠 수 있다", () => {
    const c = checkTray(data, tray());
    expect(c.changes).toEqual([]);
    expect(c.now?.picks).toEqual({ main: meal.main!.id, side: meal.side!.id });
    expect(savedTotal(tray()).sodiumMg).toBeCloseTo(meal.main!.values.sodiumMg! + meal.side!.values.sodiumMg!);
  });
  it("영양값이 바뀌면 전후를 적는다. 반올림해 같으면 적지 않는다", () => {
    const d = copy();
    cupOf(d, "신라면 큰사발").nutrition!.perPackage!.sodiumMg! += 0.01;
    d.meal.items.find((i) => i.id === meal.main!.id)!.values.sodiumMg! += 100;
    const { changes, now } = checkTray(d, tray());
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatch(/나트륨 값이 바뀌었어요: [\d,]+mg → [\d,]+mg/);
    expect(now).not.toBeNull();
  });
  it("메뉴나 컵이 없어지면 다른 것으로 채우지 않고 펼치지 않는다", () => {
    const d = copy();
    d.meal.items = d.meal.items.filter((i) => i.id !== meal.side!.id);
    expect(checkTray(d, tray())).toMatchObject({ now: null, changes: [expect.stringContaining("지금 뽑을 수 있는 메뉴에 없어요")] });
    const gone: SavedTray = { ...tray(), cup: { ...tray().cup, name: "없어진 컵라면" } };
    expect(checkTray(data, gone)).toMatchObject({ now: null, changes: [expect.stringContaining("지금 자료에 없는 컵라면")] });
    const blank = copy();
    cupOf(blank, "신라면 큰사발").nutrition!.perPackage!.sodiumMg = null;
    expect(checkTray(blank, tray())).toMatchObject({ now: null, changes: [expect.stringContaining("확인할 수 없어요")] });
  });
  it("이번 주 추천에서 빠진 컵은 알리되 펼칠 수 있다", () => {
    const d = copy();
    rest(d, "신라면 큰사발", "2026-12-20");
    const c = checkTray(d, tray());
    expect(c.changes).toEqual([expect.stringContaining("이번 주 AI 추천에는 나오지 않았어요")]);
    expect(c.now).not.toBeNull();
  });
});

describe("내 컵라면 소식", () => {
  it("추천 답변 수와 영양값은 이전 주와 견준 자료에서만 적는다", () => {
    const [answers, value] = cupNews(data, "신라면컵").changes;
    expect(answers.text).toMatch(/답변: 6개 중 4개 → 2개$/);
    expect(answers.source).toMatchObject({ name: "농심 신라면" });
    // 식약처 값의 변화에는 GenRank 출처를 붙이지 않는다
    expect(value).toEqual({ text: "식약처 영양값이 바뀌었어요: 나트륨 1,350mg → 1,290mg" });
    expect(cupNews(data, "진짬뽕컵").changes).toEqual([{ text: "이번 주 AI 추천에 새로 나왔어요." }]);
    // 우리가 목록을 고쳐 들어온 것은 AI 추천 변화라고 하지 않는다
    expect(cupNews(data, "너구리 큰사발").changes).toEqual([]);
  });
  it("견줄 주가 없거나 모르는 컵이면 변화를 만들지 않는다", () => {
    expect(cupNews({ ...data, news: null }, "신라면컵").changes).toEqual([]);
    expect(cupNews(data, "없어진 컵라면")).toEqual({ cup: null, changes: [] });
  });
});
