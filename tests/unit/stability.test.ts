import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DataFailure, DataStatus } from "@/components/data-status";
import { NoMeal } from "@/components/meal-builder";
import { ReadyNotice } from "@/components/ready-notice";
import { GenRankClient } from "@/lib/genrank/client";
import { data, status } from "@/lib/pages/data";
import { leavingHref } from "@/lib/pages/leaving";
import { FAILURE_LABEL, type FailureKind } from "@/lib/refresh/types";
import { failureText, isOverdue, isWaiting } from "@/lib/refresh/view";
import { TimeoutError, withTimeout } from "@/lib/with-timeout";

describe("시간 제한", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("끝나지 않는 일은 정한 시간에 실패로 끝낸다", async () => {
    const work = withTimeout(new Promise(() => {}), 1000);
    const check = expect(work).rejects.toBeInstanceOf(TimeoutError);
    await vi.advanceTimersByTimeAsync(1000);
    await check;
  });
  it("먼저 끝나거나 실패하면 그 결과를 그대로 주고 타이머를 남기지 않는다", async () => {
    await expect(withTimeout(Promise.resolve(3), 1000)).resolves.toBe(3);
    await expect(withTimeout(Promise.reject(new Error("막힘")), 1000)).rejects.toThrow("막힘");
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("GenRank 응답 지연", () => {
  /** 머리글은 바로 오고 본문은 끝나지 않는 응답. 요청을 끊으면 본문 읽기도 끊긴다 */
  const stuckBody = (signal: AbortSignal) =>
    new Response(new ReadableStream({ start: (c) => signal.addEventListener("abort", () => c.error(new DOMException("", "AbortError"))) }));

  it("본문이 오다 멈춰도 시간 초과로 보고 다시 시도한 뒤 끝낸다", async () => {
    let calls = 0;
    const client = new GenRankClient({
      apiKey: "k",
      timeoutMs: 20,
      maxRetries: 2,
      sleep: async () => {},
      fetchImpl: async (_, init) => {
        calls++;
        return stuckBody(init!.signal!);
      },
    });
    await expect(client.getQuestionResults("a")).rejects.toMatchObject({ kind: "timeout" });
    expect(calls).toBe(3);
  });
});

describe("페이지를 떠나는 클릭", () => {
  const HERE = "https://x.test/ramen?a=1";
  const click = (href: string, attrs: string[] = [], over = {}) => {
    const a = { href: new URL(href, HERE).href, target: attrs.includes("blank") ? "_blank" : "", hasAttribute: (n: string) => attrs.includes(n) };
    return leavingHref({ target: { closest: () => a } as unknown as EventTarget, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...over }, HERE);
  };
  it("이 사이트의 다른 페이지만 센다", () => {
    expect(click("/brands/a")).toBe("https://x.test/brands/a");
    expect(click("/#cup=a")).toBe("https://x.test/#cup=a");
  });
  it("새 창, 바깥 링크, 같은 화면 안 이동, 지금 페이지는 세지 않는다", () => {
    expect(click("https://www.genrank.com/")).toBeNull();
    expect(click("/brands/a", ["blank"])).toBeNull();
    expect(click("/brands/a", [], { ctrlKey: true })).toBeNull();
    expect(click("/ramen?a=1#x")).toBeNull();
    expect(click("/ramen?a=1")).toBeNull();
    expect(leavingHref({ target: { closest: () => null } as unknown as EventTarget, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false }, HERE)).toBeNull();
  });
  it("새로 불러오는 링크는 같은 주소여도 센다", () => {
    expect(click("/ramen?a=1", ["data-reload"])).toBe(HERE);
  });
});

describe("갱신 상태 문장", () => {
  const html = (failure: typeof status.failure, stale: typeof status.stale = []) => renderToStaticMarkup(createElement(DataStatus, { data, status: { ...status, failure, stale } }));

  it("모든 실패를 쉬운 말로 적고, 내부 이름은 내보내지 않는다", () => {
    for (const kind of Object.keys(FAILURE_LABEL) as FailureKind[]) {
      const text = html({ at: "2027-01-03T03:17:00.000Z", kind }).replace(/<[^>]*>/g, "");
      expect(text).toContain(failureText(kind));
      expect(text).toContain("자동으로 다시 시도해요");
      expect(text).not.toMatch(/API|인증|키가|genrank-|food-|quota/);
    }
  });
  it("한도 초과, 응답 실패, 검증 실패를 구분한다", () => {
    expect(new Set((["genrank-quota", "genrank-unavailable", "food-quota", "food-unavailable", "invalid-data"] as const).map(failureText)).size).toBe(5);
  });
  it("정상, 일부만 확인, 실패를 구분하고 정상일 때는 첫 화면에 안내가 없다", () => {
    expect(html(null)).toContain("정상으로 끝났어요");
    expect(html(null, ["food"])).toContain("일부 자료는 전에 확인한 값");
    expect(renderToStaticMarkup(createElement(DataFailure, { data, status: { ...status, failure: null } }))).toBe("");
  });
  it("새 주가 시작되고 사흘까지는 기다리는 중, 그 뒤에는 확인되지 않은 상태다", () => {
    const at = (s: string) => Date.parse(`${s}+09:00`);
    expect([isWaiting, isOverdue].map((f) => f("2026-12-27", at("2027-01-02T23:59:00")))).toEqual([false, false]);
    expect([isWaiting, isOverdue].map((f) => f("2026-12-27", at("2027-01-03T00:00:00")))).toEqual([true, false]);
    expect([isWaiting, isOverdue].map((f) => f("2026-12-27", at("2027-01-06T00:00:00")))).toEqual([false, true]);
  });
});

describe("빈 결과와 준비 중", () => {
  it("만들 수 있는 방식이 있으면 그 방식을 권하고, 없으면 버튼을 두지 않는다", () => {
    const draw = (others: Parameters<typeof NoMeal>[0]["others"]) => renderToStaticMarkup(createElement(NoMeal, { others, onStyle: () => {} }));
    expect(draw([{ key: "buy", count: 3 }])).toContain("사서 먹을래 · 3개");
    expect(draw([])).not.toContain("<button");
    expect(draw([])).toContain("다른 컵라면을 골라도");
  });
  it("첫 HTML에는 자바스크립트 없이 누를 수 있는 다시 불러오기가 있다", () => {
    expect(renderToStaticMarkup(createElement(ReadyNotice))).toContain('<a href="/"');
  });
});
