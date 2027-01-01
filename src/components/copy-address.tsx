"use client";

import { useSyncExternalStore } from "react";
import { CopyButton } from "./meal-kit";

const never = () => () => {};

/** 서비스 첫 화면 주소만 복사한다. 고른 컵라면·나이대·식단은 주소에 없다 */
export function CopyAddress() {
  const address = useSyncExternalStore(never, () => `${window.location.origin}/`, () => "");
  return <CopyButton text={address} label="이 서비스 주소 복사" done="주소를 복사했어요. 고른 내용은 들어 있지 않아요." className="min-h-11 rounded-xl border-2 border-ink bg-surface px-4 py-2 font-bold text-ink hover:bg-paper-deep" />;
}
