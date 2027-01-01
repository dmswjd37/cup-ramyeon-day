/**
 * 공개 사이트가 방금 올린 데이터로 바뀌었는지 확인한다. 배포를 시작하지는 않는다.
 * 사용: SITE_URL=https://... npx tsx scripts/check-deploy.ts --collected=수집시각 [--minutes=10]
 */
const option = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);

async function main() {
  const site = process.env.SITE_URL?.trim().replace(/\/+$/, "");
  const collected = option("collected");
  if (!collected) throw new Error("--collected가 필요합니다.");
  if (!site) {
    console.log("::warning::SITE_URL 변수가 없어 배포를 확인하지 못했습니다. 데이터는 main에 올라갔습니다.");
    return;
  }
  const until = Date.now() + Number(option("minutes") ?? 10) * 60_000;
  let last = "";
  do {
    try {
      const [home, map] = await Promise.all(["/", "/sitemap.xml"].map((p) => fetch(site + p, { signal: AbortSignal.timeout(15_000), headers: { "User-Agent": "cup-ramyeon-day/0.1" } })));
      const html = await home.text();
      if (home.ok && map.ok && html.includes(`data-collected-at="${collected}"`)) return console.log("공개 사이트가 새 데이터로 바뀐 것을 확인했습니다.");
      last = home.ok && map.ok ? "아직 이전 데이터" : `응답 ${home.status}/${map.status}`;
    } catch (e) {
      last = e instanceof Error ? e.message : String(e);
    }
    await new Promise((r) => setTimeout(r, Math.min(20_000, Math.max(0, until - Date.now()))));
  } while (Date.now() < until);
  throw new Error(`시간 안에 새 데이터가 공개되지 않았습니다(${last}). Vercel의 배포 기록을 확인하세요. 배포가 실패하면 이전 화면이 그대로 남습니다.`);
}

main().catch((e) => {
  console.log(`::error::${e instanceof Error ? e.message : e}`);
  process.exit(1);
});
