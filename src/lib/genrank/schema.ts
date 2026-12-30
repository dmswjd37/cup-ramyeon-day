/**
 * GenRank API v2 응답 검증 스키마.
 * 같이가자(gatchigil)에서 가져옴. 2026-12-28~29 실제 인증 호출 응답에서 확인한 필드만 정의한다.
 * 관측 시 null이었던 필드는 nullable, 일부 응답에만 있을 수 있는 필드는 optional로 둔다.
 * 정의하지 않은 필드는 제거된다(원본은 비공개 raw 저장소에 그대로 보존).
 */
import { z } from "zod";

const nullableString = z.string().nullable();

export const metaSchema = z.object({
  api_version: z.string(),
  language: z.string(),
  scope: z.string(),
  region_id: nullableString,
  methodology_version: nullableString,
  week_start: nullableString,
  measured_at: nullableString.optional(),
  generated_at: z.string(),
});

export const categoryQuestionSchema = z.object({
  id: z.string(),
  slug: z.string(),
  text: z.string(),
  status: z.string(),
  region_id: nullableString,
  retired_at: nullableString.optional(),
  replaced_by: nullableString.optional(),
  first_measured_week: nullableString.optional(),
  weeks_measured: z.number().nullable().optional(),
});

export const categoryQuestionsResponseSchema = z.object({
  meta: metaSchema,
  category: z.object({
    key: z.string(),
    name_ko: nullableString,
    level: z.number().nullable().optional(),
  }),
  total: z.number(),
  questions: z.array(categoryQuestionSchema).default([]),
});

export const modelSchema = z.object({
  model_id: z.string(),
  name: z.string(),
  provider: nullableString.optional(),
  weight: z.number().nullable().optional(),
  web_search: z.boolean().nullable().optional(),
  collection: nullableString.optional(),
});

export const responseEntitySchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  rank: z.number().nullable(),
  role: z.string(),
});

export const citationSchema = z.object({
  url: z.string(),
  domain: nullableString.optional(),
  title: nullableString.optional(),
  type: nullableString.optional(),
});

export const modelResponseSchema = z.object({
  model_id: z.string(),
  measured_at: nullableString,
  week_start: nullableString,
  route: nullableString.optional(),
  search_location: nullableString.optional(),
  response_text: nullableString,
  entities: z.array(responseEntitySchema).nullable().transform((v) => v ?? []),
  citations: z.array(citationSchema).nullable().transform((v) => v ?? []),
  status: z.string(),
});

export const questionSchema = z.object({
  id: z.string(),
  slug: z.string(),
  text: z.string(),
  status: z.string(),
  replaced_by: nullableString.optional(),
  region_id: nullableString,
  intent: nullableString.optional(),
  topic: nullableString.optional(),
  categories: z.array(z.string()).default([]),
});

export const questionResultSchema = z.object({
  question: questionSchema,
  week_start: nullableString,
  methodology_version: nullableString,
  models: z.array(modelSchema).default([]),
  responses: z.array(modelResponseSchema).default([]),
  entities: z.array(z.object({ id: z.string(), slug: z.string(), name: z.string() })).default([]),
  /** 최근 4주 모델별 언급 집계(2026-12-29 실제 응답에서 확인) */
  cells_4w: z
    .object({
      from_week: nullableString,
      to_week: nullableString,
      cells: z
        .array(
          z.object({
            entity_id: z.string(),
            model_id: z.string(),
            trials: z.number(),
            mentions: z.number(),
            mean_rank: z.number().nullable(),
            cited: z.unknown().optional(),
          }),
        )
        .default([]),
    })
    .nullable()
    .optional(),
});

export const questionResultsResponseSchema = questionResultSchema.extend({ meta: metaSchema });

export const batchResultsResponseSchema = z.object({
  meta: metaSchema,
  results: z.array(questionResultSchema),
  missing: z.array(z.unknown()).default([]),
  unchanged: z.array(z.unknown()).default([]),
});

export const entityDetailResponseSchema = z.object({
  meta: metaSchema,
  entity: z.object({
    id: z.string(),
    slug: z.string(),
    name: z.string(),
    type: nullableString.optional(),
    description: nullableString.optional(),
    aliases: z.array(z.string()).nullable().optional(),
    website: nullableString.optional(),
    region_id: nullableString.optional(),
    region: z
      .object({ id: z.string().optional(), slug: z.string().optional(), name_ko: nullableString.optional() })
      .passthrough()
      .nullable()
      .optional(),
    parent_entity_id: nullableString.optional(),
  }),
});

export const apiErrorSchema = z.object({ error: z.string(), code: z.string().optional() });

export type Meta = z.infer<typeof metaSchema>;
export type CategoryQuestionsResponse = z.infer<typeof categoryQuestionsResponseSchema>;
export type QuestionResult = z.infer<typeof questionResultSchema>;
export type QuestionResultsResponse = z.infer<typeof questionResultsResponseSchema>;
export type BatchResultsResponse = z.infer<typeof batchResultsResponseSchema>;
export type ModelResponse = z.infer<typeof modelResponseSchema>;
export type EntityDetailResponse = z.infer<typeof entityDetailResponseSchema>;
