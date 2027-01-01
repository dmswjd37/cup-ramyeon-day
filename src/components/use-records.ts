"use client";

/** 이 기기에 둔 기록(src/lib/keep/records.ts)을 읽고 쓴다. 저장이 막히거나 가득 차도 화면은 그대로 쓰고, 이번에 연 동안만 기억한다 */
import { useSyncExternalStore } from "react";
import { EMPTY, RECORDS_KEY, isEmpty, readRecords, writeRecords, type ReadState, type Records } from "@/lib/keep/records";

/** blocked: 브라우저가 저장을 막음 / full: 저장 공간이 모자람 */
export interface Stored {
  records: Records;
  state: ReadState | "blocked" | "full";
}

const START: Stored = { records: EMPTY, state: "ok" };
const listeners = new Set<() => void>();
/** 쓰지 못했을 때 이 창에서만 쓰는 기록 */
let memory: Stored | null = null;
let cache: { raw: string | null; stored: Stored } | null = null;

function read(): Stored {
  if (memory) return memory;
  try {
    const raw = window.localStorage.getItem(RECORDS_KEY);
    if (!cache || cache.raw !== raw) cache = { raw, stored: readRecords(raw) };
    return cache.stored;
  } catch {
    return (memory = { records: EMPTY, state: "blocked" });
  }
}

const emit = () => listeners.forEach((f) => f());

function subscribe(f: () => void) {
  listeners.add(f);
  // 다른 탭에서 지우거나 바꾼 것도 따라간다
  const other = (e: StorageEvent) => {
    if (e.key !== null && e.key !== RECORDS_KEY) return;
    memory = null;
    f();
  };
  window.addEventListener("storage", other);
  return () => {
    listeners.delete(f);
    window.removeEventListener("storage", other);
  };
}

export const useRecords = () => useSyncExternalStore(subscribe, read, () => START);

export function updateRecords(change: (r: Records) => Records): Stored {
  const now = read();
  const records = change(now.records);
  if (records === now.records) return now;
  // 더 새 버전이 적은 기록은 덮어쓰지 않는다
  if (now.state === "newer") memory = { records, state: "newer" };
  else
    try {
      if (isEmpty(records)) window.localStorage.removeItem(RECORDS_KEY);
      else window.localStorage.setItem(RECORDS_KEY, writeRecords(records));
      memory = null;
    } catch (e) {
      const full = e instanceof DOMException && (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED");
      memory = { records, state: full ? "full" : "blocked" };
    }
  emit();
  return read();
}

export function clearRecords() {
  memory = null;
  try {
    window.localStorage.removeItem(RECORDS_KEY);
  } catch {
    memory = { records: EMPTY, state: "blocked" };
  }
  emit();
}

// 첫 화면의 「최근」 줄은 화면을 연 때의 것으로 고정한다. 고를 때마다 바뀌면 누르려던 컵이 손가락 아래에서 움직인다
let atOpen: Records = EMPTY;
const opened = () => {
  atOpen = read().records;
  return () => {};
};
export const useRecordsAtOpen = () => useSyncExternalStore(opened, () => atOpen, () => EMPTY);
