/** 나이대·성별: 이 브라우저(LocalStorage)에만 저장. 서버·공유 링크로 보내지 않는다 */
import { AGE_GROUPS, type AgeGroup, type Sex } from "./kdri";

export interface Profile {
  sex: Sex;
  age: AgeGroup;
}

const KEY = "hankki.profile";
const listeners = new Set<() => void>();
let cached: { raw: string | null; value: Profile | null } = { raw: null, value: null };

function parse(raw: string | null): Profile | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<Profile>;
    if ((v.sex === "male" || v.sex === "female") && AGE_GROUPS.includes(v.age as AgeGroup)) return { sex: v.sex, age: v.age as AgeGroup };
  } catch {}
  return null;
}

export function getProfile(): Profile | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {}
  if (raw !== cached.raw) cached = { raw, value: parse(raw) };
  return cached.value;
}

export const getServerProfile = (): Profile | null => null;

export function saveProfile(p: Profile | null) {
  try {
    if (p) localStorage.setItem(KEY, JSON.stringify(p));
    else localStorage.removeItem(KEY);
  } catch {}
  listeners.forEach((l) => l());
}

export function subscribeProfile(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => e.key === KEY && l();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}
