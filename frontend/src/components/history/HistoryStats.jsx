export function HistoryStats({ items }) {
  const total = items.length;
  const easy = items.filter((x) => x.predicted_label === "Dễ").length;
  const medium = items.filter((x) => x.predicted_label === "Trung bình").length;
  const hard = items.filter((x) => x.predicted_label === "Khó").length;

  const cards = [
    { label: "Tổng câu đã đánh giá", value: total, tone: "text-slate-900" },
    { label: "Mức Dễ", value: easy, tone: "text-emerald-600" },
    { label: "Mức Trung bình", value: medium, tone: "text-amber-600" },
    { label: "Mức Khó", value: hard, tone: "text-rose-600" },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm"
        >
          <p className="text-xs font-medium text-slate-500">{card.label}</p>
          <p className={`mt-1 text-2xl font-extrabold ${card.tone}`}>{card.value}</p>
        </div>
      ))}
    </div>
  );
}
