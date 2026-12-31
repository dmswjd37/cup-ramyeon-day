import { expect, test } from "vitest";
import { createGravityFilter, createShakeDetector } from "@/lib/motion/shake";

/** 60Hz로 1.5초 동안 좌우로 움직일 때 몇 번 흔든 것으로 보는지 */
const count = (peak: number, hz: number, gravity = false) => {
  const isShake = createShakeDetector();
  const filter = createGravityFilter();
  let n = 0;
  for (let i = 0; i < 90; i++) {
    const t = (i * 1000) / 60;
    const a = { x: peak * Math.sin((2 * Math.PI * hz * t) / 1000), y: 0, z: gravity ? 9.8 : 0 };
    if (isShake(gravity ? filter(a) : a, t)) n++;
  }
  return n;
};

test("세게 흔들면 한 번으로 센다(중력이 섞인 값도)", () => {
  expect(count(22, 4)).toBe(1);
  expect(count(22, 4, true)).toBe(1);
});

test("가만히 두거나 걷는 정도로는 세지 않는다", () => {
  expect(count(0, 1, true)).toBe(0);
  expect(count(8, 2)).toBe(0);
});

test("한 번 툭 친 것은 세지 않는다", () => {
  const isShake = createShakeDetector();
  expect([25, 18, -15, -4, 0].map((x, i) => isShake({ x, y: 0, z: 0 }, i * 16))).not.toContain(true);
});
