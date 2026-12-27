/**
 * Shared types: GenRank.com API v2 responses (the fields this app reads),
 * the static public-page snapshot, and the curated consumables dataset.
 */

export type Language = 'ko' | 'en' | 'ja';

/* ---------------------------------- GenRank API v2 ---------------------------------- */

export interface GenRankMeta {
  api_version: string;
  language: Language;
  scope: string;
  region_id: string | null;
  methodology_version: string | null;
  week_start: string | null;
  measured_at: string | null;
  generated_at: string;
}

export interface CategoryRef {
  key: string;
  name_ko: string | null;
  name_en: string;
  name_ja: string | null;
  level: number;
  geo_mode: 'city' | 'metro' | 'country' | null;
}

export interface RankingRow {
  id: string;
  slug: string;
  name: string;
  rank: number;
  score: number;
  previous_rank: number | null;
}

export interface CategoryRankingsResponse {
  meta: GenRankMeta;
  category: CategoryRef;
  week_start: string;
  previous_week: string;
  methodology_version: string;
  total: number;
  offset: number;
  rankings: RankingRow[];
}

export interface CategoryQuestion {
  id: string;
  slug: string;
  text: string;
  status: 'active' | 'retired';
  first_measured_week?: string | null;
  weeks_measured?: number | null;
}

export interface CategoryQuestionsResponse {
  meta: GenRankMeta;
  category: CategoryRef;
  total: number;
  questions: CategoryQuestion[];
}

export interface QuestionHistoryPoint {
  week_start: string;
  entity_id?: string;
  model_id?: string | null;
  rank?: number | null;
  mentions?: number | null;
  mentioned?: boolean;
}

export interface QuestionHistoryEntity {
  id: string;
  slug: string;
  name: string;
  points: QuestionHistoryPoint[];
}

export interface QuestionHistoryResponse {
  meta: GenRankMeta;
  question: { slug: string; status?: string; text?: string };
  entities: QuestionHistoryEntity[];
}

/* ------------------ Question results (raw AI answers, 5th endpoint) ------------------ */

export interface QuestionResultsModel {
  model_id: string;
  name: string;
  provider?: string;
  weight?: number;
  web_search?: boolean;
  collection?: string;
}

export interface QuestionResultResponse {
  model_id: string;
  measured_at?: string | null;
  week_start: string;
  route?: string | null;
  search_location?: string | null;
  response_text: string;
  entities?: unknown[];
  citations?: unknown[];
  status?: 'ok' | 'empty' | 'failed' | string;
}

export interface QuestionResultItem {
  question: {
    id: string;
    slug: string;
    text: string;
    status: 'active' | 'retired' | string;
    replaced_by?: string | null;
    region_id?: string | null;
    intent?: string | null;
    topic?: string | null;
    categories: string[];
  };
  week_start: string;
  methodology_version: string;
  models: QuestionResultsModel[];
  responses: QuestionResultResponse[];
  cells_4w?: unknown;
  entities?: unknown[];
}

export interface QuestionResultsResponse {
  meta: GenRankMeta;
  results: QuestionResultItem[];
  missing?: string[];
  unchanged?: string[];
}

export interface EntitySiteLink {
  domain: string;
  rank: number;
}

export interface EntityCore {
  id: string;
  slug: string;
  name: string;
  type: string;
  description: string | null;
  aliases: string[];
  website: string | null;
  region_id: string | null;
  parent_entity_id: string | null;
  categories: CategoryRef[];
  score_summary: {
    inclusion_rate_4w: number;
    trials_4w: number;
    mentions_4w: number;
    questions: number;
  };
  site: {
    host: string;
    cited_answers: number | null;
    links: {
      release: string;
      domain: string;
      linking_domains: number;
      rank: { harmonic: number; pagerank: number; of: number };
      top: EntitySiteLink[];
      cited: { count: number; top: { domain: string; answers: number }[] } | null;
    } | null;
  } | null;
}

export interface EntityOverviewCategory extends CategoryRef {
  rank: number;
  total: number;
  score: number;
  mentions_4w: number;
  questions: number;
}

export interface EntityOverviewQuestion {
  slug: string;
  text: string;
  status: 'active' | 'retired';
  from_week: string | null;
  to_week: string | null;
  inclusion_rate_4w: number;
  mean_rank: number;
  models: {
    model_id: string;
    trials: number;
    mentions: number;
    mean_rank: number;
    cited: number | null;
  }[];
}

export interface EntityOverviewResponse {
  meta: GenRankMeta;
  entity: EntityCore;
  categories: EntityOverviewCategory[];
  questions: EntityOverviewQuestion[];
  co_mentions: {
    id: string;
    slug: string;
    name: string;
    answers: number;
    questions: number;
    surfaces: number;
  }[];
  sources: {
    domain: string;
    type: string;
    answers: number;
    questions: number;
    surfaces: number;
  }[];
  regions: {
    region_id: string;
    region_slug: string;
    category_key: string;
    question_id: string;
    rank: number;
    score: number;
    week_start: string;
  }[];
  trend: {
    category: CategoryRef;
    points: {
      week_start: string;
      methodology_version: string;
      rank: number;
      total: number;
    }[];
  }[];
  runs: {
    id: string;
    week_start: string;
    scope: 'national' | 'regional';
    language: Language | null;
    trigger_type: string;
    status: 'running' | 'completed' | 'failed';
    questions_total: number;
    questions_completed: number;
    started_at: string;
    completed_at: string | null;
  }[];
  partial: string[];
}

/* ------------------------------- Public-page snapshot ------------------------------- */

export interface SnapshotRanking {
  rank: number;
  slug: string;
  name: string;
  score: number;
}

export interface SnapshotQuestionTop {
  rank: number;
  slug: string;
  name: string;
}

export interface SnapshotQuestion {
  slug: string;
  text: string;
  score: number;
  brands: number;
  top: SnapshotQuestionTop[];
}

export interface SnapshotCategory {
  key: string;
  name: string;
  shortName: string;
  totalBrands: number;
  questionCount: number;
  rankings: SnapshotRanking[];
  questions: SnapshotQuestion[];
}

export interface SnapshotFile {
  capturedAt: string;
  edition: {
    week: string;
    weekStart: string;
    methodologyVersion: string;
    measuredPanel: string;
  };
  sourceNote: string;
  categories: SnapshotCategory[];
}

/* --------------------------------- Consumables data --------------------------------- */

export type UsagePeriod = 'day' | 'month' | 'year';

export interface ConsumableModel {
  id: string;
  name: string;
  brand: string;
  type: string | null;
  unitPrice: number | null;
  unitPriceSourceUrl: string | null;
  consumableName: string | null;
  consumablePrice: number | null;
  /** How many usage units one consumable purchase covers (e.g. 4,500 pages per ink set). */
  consumableYield: number | null;
  consumableUnit: string | null;
  consumableSourceUrl: string | null;
  checkedAt: string | null;
  priceBasis: string | null;
  assumption: string | null;
  verified: boolean;
  /** Optional explicit GenRank entity slug / display name when the model name differs from GenRank. */
  genrankSlug?: string | null;
  genrankName?: string | null;
  note?: string | null;
  /** Collection / compliance detail shown folded under a `<details>` element, kept out of the main note line. */
  collectionNote?: string | null;
}

export interface ConsumablesCategory {
  categoryKey: string;
  label: string;
  usageLabel: string;
  usageUnit: string | null;
  usagePeriod: UsagePeriod | null;
  defaultUsage: number;
  usageMin: number;
  usageMax: number;
  usageStep: number | null;
  note: string | null;
  models: ConsumableModel[];
}

export interface ConsumablesFile {
  generatedAt: string;
  currency: string;
  horizonYears: number;
  placeholder: boolean;
  notes: string | null;
  categories: ConsumablesCategory[];
}
