import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Cup } from "@/components/cup-art";

const draw = (soup: number | null) => renderToStaticMarkup(createElement(Cup, { title: "컵", stickers: [], lid: null, soup }));
/** 그림 속 숫자와 국물 윗면의 y(작을수록 높다) */
const read = (soup: number) => {
  const svg = draw(soup);
  return { label: svg.match(/>(-?\d+%)</)![1], y: Number(svg.match(/<rect x="0" y="([\d.]+)" width="300" height="[\d.]+" fill="#ffb300"/)![1]) };
};
const EMPTY = 240; // 국물 0%
const FULL = 86; // 국물 100%: 컵 입구(78)보다 아래라 넘치지 않는다

describe("컵 그림의 나트륨 비율", () => {
  it.each([
    [0, 0, "0%"],
    [0.25, 0.25, "25%"],
    [0.67, 0.67, "67%"],
    [0.99, 0.99, "99%"],
    [1, 1, "100%"],
    [1.01, 1, "101%"],
    [1.05, 1, "105%"],
    [1.3, 1, "130%"],
  ])("비율 %f: 국물 높이 %f, 숫자 %s", (soup, height, label) => {
    const cup = read(soup);
    expect(cup.label).toBe(label);
    expect(cup.y).toBeCloseTo(EMPTY - (EMPTY - FULL) * height, 6);
    expect(cup.y).toBeGreaterThanOrEqual(FULL);
  });

  it("본문·차트처럼 정수로 반올림한다", () => {
    expect(read(1890.6 / 1800).label).toBe("105%");
    expect(read(0.994).label).toBe("99%");
    expect(read(0.995).label).toBe("100%");
    expect(read(1.004).label).toBe("100%");
    expect(read(1.005001).label).toBe("101%");
  });

  it("비율이 없으면 숫자와 국물을 그리지 않는다", () => {
    expect(draw(null)).not.toMatch(/\d%<|height="[\d.]+" fill="#ffb300"/);
  });
});
