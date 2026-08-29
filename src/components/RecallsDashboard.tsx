"use client";

import { useEffect, useMemo, useState } from "react";
import type { Recall, RecallCategory } from "@/lib/openfda";
import { US_STATES, stateName } from "@/lib/states";
import { CategoryBadge, ClassificationBadge, StatusBadge } from "@/components/badges";

type SortKey = "date" | "state" | "classification" | "company" | "category";
type SortDir = "asc" | "desc";

const CATEGORIES: RecallCategory[] = ["Food", "Drug", "Device"];
const CLASSIFICATIONS = ["Class I", "Class II", "Class III"];
const CLASS_RANK: Record<string, number> = {
  "Class I": 0,
  "Class II": 1,
  "Class III": 2,
};
const PAGE_SIZE = 25;

interface ApiResponse {
  recalls: Recall[];
  errors: { category: RecallCategory; message: string }[];
  fetchedAt: string;
}

function bestDate(r: Recall): string {
  return r.initiationDate ?? r.reportDate ?? "";
}

function sortValue(r: Recall, key: SortKey): string | number {
  switch (key) {
    case "date":
      return bestDate(r);
    case "state":
      return r.state ?? "￿"; // push blanks to the end
    case "classification":
      return r.classification ? CLASS_RANK[r.classification] ?? 99 : 99;
    case "company":
      return r.company.toLowerCase();
    case "category":
      return r.category;
  }
}

export default function RecallsDashboard() {
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<Set<RecallCategory>>(
    new Set(CATEGORIES)
  );
  const [classFilter, setClassFilter] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/recalls")
      .then(async (res) => {
        if (!res.ok) throw new Error(`Request failed (HTTP ${res.status})`);
        return (await res.json()) as ApiResponse;
      })
      .then((json) => {
        if (!cancelled) setData(json);
      })
      .catch((err) => {
        if (!cancelled)
          setLoadError(err instanceof Error ? err.message : "Failed to load recalls");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const statesWithData = useMemo(() => {
    if (!data) return new Set<string>();
    return new Set(data.recalls.map((r) => r.state).filter((s): s is string => !!s));
  }, [data]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.recalls.filter((r) => {
      if (!categoryFilter.has(r.category)) return false;
      if (stateFilter && r.state !== stateFilter) return false;
      if (classFilter && r.classification !== classFilter) return false;
      if (q) {
        const haystack = `${r.productDescription} ${r.company} ${r.reason} ${r.recallNumber}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [data, query, stateFilter, categoryFilter, classFilter]);

  const sorted = useMemo(() => {
    const copy = [...filtered];
    copy.sort((a, b) => {
      const av = sortValue(a, sortKey);
      const bv = sortValue(b, sortKey);
      let cmp: number;
      if (typeof av === "number" && typeof bv === "number") {
        cmp = av - bv;
      } else {
        cmp = String(av).localeCompare(String(bv));
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [filtered, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const clampedPage = Math.min(page, totalPages);
  const pageItems = sorted.slice((clampedPage - 1) * PAGE_SIZE, clampedPage * PAGE_SIZE);

  function resetPage() {
    setPage(1);
  }

  function toggleCategory(cat: RecallCategory) {
    setCategoryFilter((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) {
        if (next.size > 1) next.delete(cat);
      } else {
        next.add(cat);
      }
      return next;
    });
    resetPage();
  }

  function handleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "date" ? "desc" : "asc");
    }
    resetPage();
  }

  function sortIndicator(key: SortKey) {
    if (key !== sortKey) return "";
    return sortDir === "asc" ? " ▲" : " ▼";
  }

  const stats = useMemo(() => {
    const classI = filtered.filter((r) => r.classification === "Class I").length;
    return {
      total: filtered.length,
      states: new Set(filtered.map((r) => r.state).filter(Boolean)).size,
      classI,
    };
  }, [filtered]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          FDA Recalls Dashboard
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
          Food, drug, and medical device recalls, market withdrawals, and safety
          alerts sourced from the FDA&apos;s public{" "}
          <a
            href="https://open.fda.gov/apis/"
            target="_blank"
            rel="noreferrer"
            className="underline decoration-dotted underline-offset-2 hover:text-slate-900 dark:hover:text-slate-200"
          >
            openFDA enforcement API
          </a>{" "}
          — the same records behind the FDA&apos;s{" "}
          <a
            href="https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts"
            target="_blank"
            rel="noreferrer"
            className="underline decoration-dotted underline-offset-2 hover:text-slate-900 dark:hover:text-slate-200"
          >
            Recalls, Market Withdrawals, &amp; Safety Alerts
          </a>{" "}
          page. Sort or filter by state to see what&apos;s affecting your area.
        </p>
      </header>

      {loadError && (
        <div className="mb-6 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          Couldn&apos;t load recall data: {loadError}. Try refreshing the page.
        </div>
      )}

      {data && data.errors.length > 0 && (
        <div className="mb-6 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300">
          Some categories failed to load ({data.errors.map((e) => e.category).join(", ")}
          ). Showing the rest.
        </div>
      )}

      {loading ? (
        <LoadingSkeleton />
      ) : (
        <>
          <div className="mb-6 grid grid-cols-3 gap-3 sm:max-w-md">
            <StatCard label="Recalls shown" value={stats.total.toLocaleString()} />
            <StatCard label="States affected" value={stats.states.toLocaleString()} />
            <StatCard label="Class I (most severe)" value={stats.classI.toLocaleString()} accent />
          </div>

          <div className="mb-6 flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:flex-wrap sm:items-end">
            <div className="flex-1 min-w-[200px]">
              <label htmlFor="search" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Search
              </label>
              <input
                id="search"
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  resetPage();
                }}
                placeholder="Product, company, or reason…"
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-slate-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label htmlFor="state" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                State
              </label>
              <select
                id="state"
                value={stateFilter}
                onChange={(e) => {
                  setStateFilter(e.target.value);
                  resetPage();
                }}
                className="w-full min-w-[160px] rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-slate-500 dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="">All states</option>
                {US_STATES.filter((s) => statesWithData.has(s.code)).map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="classification" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Classification
              </label>
              <select
                id="classification"
                value={classFilter}
                onChange={(e) => {
                  setClassFilter(e.target.value);
                  resetPage();
                }}
                className="w-full min-w-[140px] rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-slate-500 dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="">All classes</option>
                {CLASSIFICATIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Category
              </span>
              <div className="flex gap-1.5">
                {CATEGORIES.map((cat) => {
                  const active = categoryFilter.has(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      aria-pressed={active}
                      className={`rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
                        active
                          ? "border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900"
                          : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400 dark:hover:bg-slate-900"
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {sorted.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-12 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
              No recalls match your filters.
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 md:block">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                    <tr>
                      <SortableTh label="Date" sortKey="date" current={sortKey} onSort={handleSort} indicator={sortIndicator} />
                      <SortableTh label="Type" sortKey="category" current={sortKey} onSort={handleSort} indicator={sortIndicator} />
                      <th className="px-4 py-3 font-medium">Product</th>
                      <SortableTh label="Company" sortKey="company" current={sortKey} onSort={handleSort} indicator={sortIndicator} />
                      <SortableTh label="State" sortKey="state" current={sortKey} onSort={handleSort} indicator={sortIndicator} />
                      <SortableTh label="Class" sortKey="classification" current={sortKey} onSort={handleSort} indicator={sortIndicator} />
                      <th className="px-4 py-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {pageItems.map((r) => (
                      <tr key={r.id} className="align-top hover:bg-slate-50 dark:hover:bg-slate-900/60">
                        <td className="whitespace-nowrap px-4 py-3 text-slate-500 dark:text-slate-400">
                          {bestDate(r) || "—"}
                        </td>
                        <td className="px-4 py-3">
                          <CategoryBadge category={r.category} />
                        </td>
                        <td className="max-w-md px-4 py-3">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {r.productDescription}
                          </div>
                          <div className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                            {r.reason}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{r.company}</td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {r.state ? (
                            <span title={stateName(r.state) ?? undefined}>{r.state}</span>
                          ) : (
                            <span className="text-slate-400">{r.country ?? "—"}</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <ClassificationBadge classification={r.classification} />
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={r.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <ul className="flex flex-col gap-3 md:hidden">
                {pageItems.map((r) => (
                  <li
                    key={r.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="mb-2 flex flex-wrap items-center gap-1.5">
                      <CategoryBadge category={r.category} />
                      <ClassificationBadge classification={r.classification} />
                      <StatusBadge status={r.status} />
                    </div>
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {r.productDescription}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{r.reason}</div>
                    <div className="mt-3 flex flex-wrap justify-between gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span>{r.company}</span>
                      <span>
                        {r.state ? `${stateName(r.state) ?? r.state}` : r.country ?? "—"}
                      </span>
                      <span>{bestDate(r) || "—"}</span>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="mt-6 flex items-center justify-between text-sm text-slate-600 dark:text-slate-400">
                <span>
                  Showing {(clampedPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(clampedPage * PAGE_SIZE, sorted.length)} of {sorted.length}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={clampedPage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-md border border-slate-300 px-3 py-1.5 disabled:opacity-40 dark:border-slate-700"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={clampedPage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="rounded-md border border-slate-300 px-3 py-1.5 disabled:opacity-40 dark:border-slate-700"
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}

          {data && (
            <p className="mt-8 text-xs text-slate-400 dark:text-slate-500">
              Data refreshed {new Date(data.fetchedAt).toLocaleString()} · Source:{" "}
              <a
                href="https://open.fda.gov/apis/"
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                openFDA
              </a>
              . &quot;State&quot; reflects the recalling firm&apos;s location, not necessarily
              every state a product shipped to — check each recall&apos;s distribution
              pattern for details.
            </p>
          )}
        </>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
      <div
        className={`text-xl font-semibold ${
          accent ? "text-red-600 dark:text-red-400" : "text-slate-900 dark:text-slate-100"
        }`}
      >
        {value}
      </div>
      <div className="text-xs text-slate-500 dark:text-slate-400">{label}</div>
    </div>
  );
}

function SortableTh({
  label,
  sortKey,
  current,
  onSort,
  indicator,
}: {
  label: string;
  sortKey: SortKey;
  current: SortKey;
  onSort: (key: SortKey) => void;
  indicator: (key: SortKey) => string;
}) {
  return (
    <th className="px-4 py-3 font-medium">
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`whitespace-nowrap hover:text-slate-900 dark:hover:text-slate-100 ${
          current === sortKey ? "text-slate-900 dark:text-slate-100" : ""
        }`}
      >
        {label}
        {indicator(sortKey)}
      </button>
    </th>
  );
}

function LoadingSkeleton() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="grid grid-cols-3 gap-3 sm:max-w-md">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 rounded-xl bg-slate-100 dark:bg-slate-900" />
        ))}
      </div>
      <div className="h-24 rounded-xl bg-slate-100 dark:bg-slate-900" />
      <div className="space-y-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-12 rounded-lg bg-slate-100 dark:bg-slate-900" />
        ))}
      </div>
    </div>
  );
}
