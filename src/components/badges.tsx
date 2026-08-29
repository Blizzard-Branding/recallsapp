import type { RecallCategory } from "@/lib/openfda";

const CATEGORY_STYLES: Record<RecallCategory, string> = {
  Food: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  Drug: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  Device: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300",
};

export function CategoryBadge({ category }: { category: RecallCategory }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${CATEGORY_STYLES[category]}`}
    >
      {category}
    </span>
  );
}

const CLASS_STYLES: Record<string, string> = {
  "Class I": "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  "Class II": "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  "Class III": "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

export function ClassificationBadge({
  classification,
}: {
  classification: string | null;
}) {
  const style =
    (classification && CLASS_STYLES[classification]) ??
    "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${style}`}
    >
      {classification ?? "Unclassified"}
    </span>
  );
}

const STATUS_STYLES: Record<string, string> = {
  Ongoing: "bg-yellow-100 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-300",
  Completed: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300",
  Terminated: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

export function StatusBadge({ status }: { status: string | null }) {
  const style =
    (status && STATUS_STYLES[status]) ??
    "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${style}`}
    >
      {status ?? "Unknown"}
    </span>
  );
}
