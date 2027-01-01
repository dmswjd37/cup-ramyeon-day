/** 외부 API 호출을 세는 fetch. 보내기 직전에 세고 바로 알리므로, 도중에 멈춰도 몇 번 불렀는지 남는다 */
import type { CallCount, Calls } from "./types";

export class CallLimitError extends Error {}

export function countedFetch(count: CallCount, onChange: () => void, timeoutMs: number, impl: typeof fetch = fetch): typeof fetch {
  return async (input, init) => {
    if (count.attempts >= count.max) throw new CallLimitError(`이번 실행의 호출 상한(${count.max}회)에 닿았습니다.`);
    count.attempts++;
    onChange();
    try {
      const res = await impl(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(timeoutMs) });
      if (!res.ok) count.failed++;
      return res;
    } catch (e) {
      count.failed++;
      throw e;
    } finally {
      onChange();
    }
  };
}

export const newCalls = (max: Record<keyof Calls, number>): Calls => ({
  genrank: { attempts: 0, failed: 0, max: max.genrank },
  food: { attempts: 0, failed: 0, max: max.food },
  recipes: { attempts: 0, failed: 0, max: max.recipes },
});

/** 로그와 오류 문장에서 키를 지운다. 주소에 들어가는 인코딩된 모양도 지운다 */
export function redactor(keys: (string | undefined)[]): (text: string) => string {
  const secrets = [...new Set(keys.flatMap((k) => (k?.trim() ? [k.trim(), encodeURIComponent(k.trim()), safeDecode(k.trim())] : [])))].filter((s) => s.length >= 4).sort((a, b) => b.length - a.length);
  return (text) => secrets.reduce((t, s) => t.split(s).join("***"), text);
}

function safeDecode(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
