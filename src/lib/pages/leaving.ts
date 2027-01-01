type Click = Pick<MouseEvent, "target" | "button" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey">;

/** 이 클릭이 지금 창에서 이 사이트의 페이지를 새로 여는 것이면 그 주소. 새 창, 바깥 링크, 같은 화면 안 이동이면 null */
export function leavingHref(e: Click, here: string): string | null {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
  const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null | undefined;
  if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return null;
  const to = new URL(a.href, here);
  const from = new URL(here);
  if (to.origin !== from.origin) return null;
  // 지금 보는 페이지를 가리키는 링크는 화면이 바뀌지 않는다. 새로 불러오는 링크(머리글 로고, data-reload)만 이동으로 본다
  const same = to.pathname === from.pathname && to.search === from.search;
  return same && (to.hash || !a.hasAttribute("data-reload")) ? null : to.href;
}
