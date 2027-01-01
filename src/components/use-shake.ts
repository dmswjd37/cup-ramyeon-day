"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { createGravityFilter, createShakeDetector } from "@/lib/motion/shake";

type WithPermission = { requestPermission?: () => Promise<"granted" | "denied"> };

const never = () => () => {};
/** 휴대폰·태블릿이고 움직임 센서를 쓸 수 있는 주소(https)인지 */
const readTouch = () => typeof DeviceMotionEvent !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
const permission = () => (DeviceMotionEvent as unknown as WithPermission).requestPermission;

export interface Shake {
  /** 이 기기에서 흔들기를 쓸 수 있는지. 아니면 스위치를 보이지 않는다 */
  available: boolean;
  on: boolean;
  denied: boolean;
  toggle: () => void;
}

/** 휴대폰을 흔들면 onShake. area가 화면에 보일 때만 반응하고, enabled가 false면 센서를 읽지 않는다. 센서 값은 이 자리에서만 쓰고 저장하거나 보내지 않는다 */
export function useShake(area: RefObject<HTMLElement | null>, onShake: (() => void) | null, enabled: boolean): Shake {
  const touch = useSyncExternalStore(never, readTouch, () => false);
  const [choice, setChoice] = useState<boolean | null>(null);
  const [denied, setDenied] = useState(false);
  // 허용 없이도 값이 들어오면(안드로이드) 처음부터 켜진 것으로 본다. 아이폰은 허용하기 전에는 값이 오지 않는다
  const [sensed, setSensed] = useState(false);
  const on = choice ?? sensed;

  const latest = useRef(onShake);
  useEffect(() => {
    latest.current = onShake;
  });

  useEffect(() => {
    if (!enabled || !touch || choice === false) return;
    const isShake = createShakeDetector();
    const withoutGravity = createGravityFilter();
    const onMotion = (e: DeviceMotionEvent) => {
      const raw = e.acceleration?.x != null ? e.acceleration : e.accelerationIncludingGravity;
      if (raw?.x == null || raw.y == null || raw.z == null) return;
      setSensed(true);
      const v = { x: raw.x, y: raw.y, z: raw.z };
      if (!isShake(raw === e.acceleration ? v : withoutGravity(v), e.timeStamp)) return;
      const box = area.current?.getBoundingClientRect();
      if (!latest.current || !box || box.bottom < 64 || box.top > window.innerHeight) return;
      navigator.vibrate?.(60);
      latest.current();
    };
    window.addEventListener("devicemotion", onMotion);
    return () => window.removeEventListener("devicemotion", onMotion);
  }, [enabled, touch, choice, area]);

  const toggle = async () => {
    if (on) return setChoice(false);
    if (!sensed && permission()) {
      // 허용 창은 누른 순간에만 띄울 수 있다
      const answer = await permission()!.call(DeviceMotionEvent).catch(() => "denied" as const);
      setDenied(answer !== "granted");
      if (answer !== "granted") return;
    }
    setChoice(true);
  };

  return { available: touch && (sensed || Boolean(permission())), on, denied, toggle };
}
