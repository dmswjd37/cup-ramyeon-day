export class TimeoutError extends Error {
  constructor() {
    super("정한 시간 안에 끝나지 않았습니다.");
    this.name = "TimeoutError";
  }
}

/** 끝나지 않는 작업 때문에 버튼이 계속 잠기지 않게, ms가 지나면 TimeoutError로 끝낸다. 먼저 끝나면 기다리지 않는다 */
export function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise((done, fail) => {
    const timer = setTimeout(() => fail(new TimeoutError()), ms);
    work.then(done, fail).finally(() => clearTimeout(timer));
  });
}
