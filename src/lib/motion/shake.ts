/** 흔들기 판정: 세게(STRONG) 움직인 방향이 짧은 시간 안에 여러 번 뒤집히면 흔든 것으로 본다. 걷기·들어 올리기·한 번 툭 치기는 세지 않는다 */
const STRONG = 13; // m/s², 중력 제외
const FLIPS = 2;
const WINDOW_MS = 900;
const COOLDOWN_MS = 1200;

type Vec = { x: number; y: number; z: number };

/** 센서 값을 차례로 넣으면 흔든 순간에 한 번 true */
export function createShakeDetector() {
  let last: Vec | null = null;
  let flips: number[] = [];
  let quietUntil = -Infinity;
  return (a: Vec, now: number): boolean => {
    if (now < quietUntil || Math.hypot(a.x, a.y, a.z) < STRONG) return false;
    if (last && a.x * last.x + a.y * last.y + a.z * last.z < 0) flips.push(now);
    last = a;
    flips = flips.filter((t) => now - t <= WINDOW_MS);
    if (flips.length < FLIPS) return false;
    last = null;
    flips = [];
    quietUntil = now + COOLDOWN_MS;
    return true;
  };
}

/** 중력을 뺀 값을 주지 않는 기기용: 천천히 변하는 성분(중력)을 빼 준다 */
export function createGravityFilter() {
  let g: Vec | null = null;
  return (a: Vec): Vec => {
    g = g ? { x: g.x * 0.9 + a.x * 0.1, y: g.y * 0.9 + a.y * 0.1, z: g.z * 0.9 + a.z * 0.1 } : a;
    return { x: a.x - g.x, y: a.y - g.y, z: a.z - g.z };
  };
}
