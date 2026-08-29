// Fetches and normalizes recall records from the openFDA enforcement report
// API (https://open.fda.gov/apis/food/enforcement/,
// https://open.fda.gov/apis/drug/enforcement/,
// https://open.fda.gov/apis/device/enforcement/). These are the same
// underlying FDA enforcement records that back
// https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts —
// openFDA is FDA's own structured, public, no-scraping-required API for
// this data, including the recalling firm's state.

export type RecallCategory = "Food" | "Drug" | "Device";

export interface Recall {
  id: string;
  category: RecallCategory;
  recallNumber: string;
  productDescription: string;
  reason: string;
  company: string;
  city: string | null;
  state: string | null;
  country: string | null;
  classification: string | null;
  status: string | null;
  distributionPattern: string | null;
  initiationDate: string | null; // YYYY-MM-DD
  reportDate: string | null; // YYYY-MM-DD
}

interface OpenFdaRawRecord {
  recall_number?: string;
  product_res_number?: string;
  event_id?: string;
  reason_for_recall?: string;
  product_description?: string;
  recalling_firm?: string;
  city?: string;
  state?: string;
  country?: string;
  classification?: string;
  status?: string;
  distribution_pattern?: string;
  recall_initiation_date?: string;
  report_date?: string;
}

interface OpenFdaResponse {
  meta?: { results?: { total?: number } };
  results?: OpenFdaRawRecord[];
  error?: { code?: string; message?: string };
}

const ENDPOINTS: Record<RecallCategory, string> = {
  Food: "https://api.fda.gov/food/enforcement.json",
  Drug: "https://api.fda.gov/drug/enforcement.json",
  Device: "https://api.fda.gov/device/enforcement.json",
};

function toIsoDate(raw: string | undefined): string | null {
  if (!raw || raw.length !== 8) return null;
  return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
}

function normalize(
  category: RecallCategory,
  raw: OpenFdaRawRecord,
  index: number
): Recall {
  const recallNumber = raw.recall_number ?? raw.product_res_number ?? "";
  return {
    id: `${category}-${raw.event_id ?? recallNumber ?? index}-${recallNumber}-${index}`,
    category,
    recallNumber,
    productDescription: raw.product_description?.trim() || "(No description provided)",
    reason: raw.reason_for_recall?.trim() || "Not specified",
    company: raw.recalling_firm?.trim() || "Unknown",
    city: raw.city?.trim() || null,
    state: raw.state?.trim().toUpperCase() || null,
    country: raw.country?.trim() || null,
    classification: raw.classification?.trim() || null,
    status: raw.status?.trim() || null,
    distributionPattern: raw.distribution_pattern?.trim() || null,
    initiationDate: toIsoDate(raw.recall_initiation_date),
    reportDate: toIsoDate(raw.report_date),
  };
}

export interface FetchRecallsOptions {
  /** How many records to request per category (openFDA max is 1000/request). */
  limitPerCategory?: number;
  categories?: RecallCategory[];
}

export interface FetchRecallsResult {
  recalls: Recall[];
  errors: { category: RecallCategory; message: string }[];
}

export async function fetchRecalls(
  options: FetchRecallsOptions = {}
): Promise<FetchRecallsResult> {
  const limit = options.limitPerCategory ?? 500;
  const categories = options.categories ?? (["Food", "Drug", "Device"] as const);

  const results = await Promise.all(
    categories.map(async (category) => {
      const url = `${ENDPOINTS[category]}?sort=report_date:desc&limit=${limit}`;
      try {
        const res = await fetch(url, {
          headers: { Accept: "application/json" },
          // Cache at the edge/server for a bit; recalls don't change minute-to-minute.
          next: { revalidate: 600 },
        });
        const body = (await res.json()) as OpenFdaResponse;
        if (!res.ok || body.error) {
          // openFDA returns 404 with an error body when a query matches nothing.
          if (body.error?.code === "NOT_FOUND") {
            return { category, recalls: [], error: null };
          }
          return {
            category,
            recalls: [],
            error: body.error?.message ?? `HTTP ${res.status}`,
          };
        }
        const recalls = (body.results ?? []).map((raw, i) => normalize(category, raw, i));
        return { category, recalls, error: null };
      } catch (err) {
        return {
          category,
          recalls: [],
          error: err instanceof Error ? err.message : "Unknown fetch error",
        };
      }
    })
  );

  const recalls = results.flatMap((r) => r.recalls);
  const errors = results
    .filter((r) => r.error)
    .map((r) => ({ category: r.category, message: r.error as string }));

  return { recalls, errors };
}
