import { readFile } from "node:fs/promises";
import path from "node:path";
import type { BuildConfig, CupConfig, MealConfig } from "./build";

export async function readJson<T>(root: string, file: string): Promise<T> {
  return JSON.parse(await readFile(path.join(root, file), "utf8")) as T;
}

export async function loadBuildConfig(root: string): Promise<BuildConfig> {
  const [cups, meal, brands, discovery, insight] = await Promise.all([
    readJson<{ cups: CupConfig[] }>(root, "config/cup-ramen.json"),
    readJson<MealConfig>(root, "config/meal-candidates.json"),
    readJson<{ brands: string[] }>(root, "config/brands.json"),
    readJson<{ lowCalorieQuestion: string }>(root, "config/discovery.json"),
    readJson<BuildConfig["insight"]>(root, "config/ai-insight.json"),
  ]);
  return { cups: cups.cups, meal, brands: brands.brands, lowCalorieQuestion: discovery.lowCalorieQuestion, insight };
}

export async function loadQuestions(root: string): Promise<{ language: string; slugs: string[] }> {
  const q = await readJson<{ language: string; buttons: { questions: string[] }[]; mealQuestions?: { groups: { questions: string[] }[] } }>(root, "config/questions.json");
  return { language: q.language, slugs: [...new Set([...q.buttons.flatMap((b) => b.questions), ...(q.mealQuestions?.groups.flatMap((g) => g.questions) ?? [])])] };
}
