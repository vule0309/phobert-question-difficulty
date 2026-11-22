const STYLE_BY_LABEL = {
  "Dễ": "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200",
  "Trung bình": "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200",
  "Khó": "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200",
};

const DOT_BY_LABEL = {
  "Dễ": "bg-emerald-500",
  "Trung bình": "bg-amber-500",
  "Khó": "bg-rose-500",
};

export function DifficultyBadge({ label, size = "md" }) {
  const tone = STYLE_BY_LABEL[label] || "bg-slate-100 text-slate-700 ring-1 ring-slate-200";
  const dot = DOT_BY_LABEL[label] || "bg-slate-400";
  const sizeClass =
    size === "lg"
      ? "px-3.5 py-1.5 text-sm font-semibold"
      : "px-2.5 py-1 text-xs font-semibold";

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full ${tone} ${sizeClass}`}>
      <span className={`h-2 w-2 rounded-full ${dot}`} />
      {label}
    </span>
  );
}
