/** 공개 데이터 파일 바꾸기. 모두 임시 파일로 써 두고 이름만 바꾼다. 도중에 오류가 나면 바꾼 것을 되돌린다 */
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { AppData } from "../plan/types";
import type { RefreshLog, RefreshStatus } from "./types";
import { validateAppData } from "./validate";

export const FILES = { data: "src/data/app-data.json", status: "src/data/refresh-status.json", log: "data/refresh-log.json" } as const;

export interface Published {
  data: AppData;
  status: RefreshStatus;
  log: RefreshLog;
}

const text = (key: keyof Published, value: unknown) => (key === "data" ? JSON.stringify(value) : JSON.stringify(value, null, 1)) + "\n";

export async function loadPublished(root: string): Promise<Published> {
  const read = async (f: string) => JSON.parse(await readFile(path.join(root, f), "utf8"));
  return { data: await read(FILES.data), status: await read(FILES.status), log: await read(FILES.log) };
}

export async function swap(root: string, next: Partial<Published>, move: typeof rename = rename): Promise<void> {
  if (next.data) {
    const { errors } = validateAppData(next.data, (await loadPublished(root)).data);
    if (errors.length) throw new Error(`검증을 통과하지 못해 바꾸지 않습니다: ${errors[0]}`);
  }
  const keys = (Object.keys(FILES) as (keyof Published)[]).filter((k) => next[k]);
  const jobs = await Promise.all(keys.map(async (k) => ({ file: path.join(root, FILES[k]), temp: path.join(root, `${FILES[k]}.next`), before: await readFile(path.join(root, FILES[k])), after: text(k, next[k]) })));
  const moved: typeof jobs = [];
  try {
    for (const j of jobs) await writeFile(j.temp, j.after);
    for (const j of jobs) {
      await move(j.temp, j.file);
      moved.push(j);
    }
  } catch (e) {
    for (const j of moved) await writeFile(j.file, j.before);
    throw e;
  } finally {
    await Promise.all(jobs.map((j) => rm(j.temp, { force: true })));
  }
}
