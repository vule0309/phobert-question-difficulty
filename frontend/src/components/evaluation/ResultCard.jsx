import { CheckCircle2, Clock, Database, ShieldAlert } from "lucide-react";
import { DifficultyBadge } from "../common/DifficultyBadge";

const BAR_COLOR = {
  "Dễ": "bg-emerald-500",
  "Trung bình": "bg-amber-500",
  "Khó": "bg-rose-500",
};

/**
 * Hiển thị kết quả phân loại độ khó, điểm tin cậy Softmax và trạng thái lưu lịch sử
 * (FR-07, FR-08, BR-12).
 */
export function ResultCard({ result }) {
  if (!result) {
    return (
      <section className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/70 p-8 text-center">
        <p className="text-sm font-semibold text-slate-700">Chưa có kết quả đánh giá</p>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
          Nhập câu hỏi vào khung bên trái và nhấn nút <strong>“Đánh giá câu hỏi”</strong> để hệ thống
          tiền xử lý tiếng Việt và phân loại độ khó bằng PhoBERT.
        </p>
      </section>
    );
  }

  const confidencePct = Math.round(result.confidence * 1000) / 10;
  const probs = result.probabilities || {
    "Dễ": result.predicted_label === "Dễ" ? result.confidence : 0,
    "Trung bình": result.predicted_label === "Trung bình" ? result.confidence : 0,
    "Khó": result.predicted_label === "Khó" ? result.confidence : 0,
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Kết quả phân loại độ khó
          </p>
          <div className="mt-2 flex items-center gap-3">
            <DifficultyBadge label={result.predicted_label} size="lg" />
            <span className="text-2xl font-extrabold text-slate-900">{confidencePct}%</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Điểm tin cậy Softmax của lớp dự đoán (không đồng nghĩa xác suất đúng tuyệt đối).
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
            result.history_saved
              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
              : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
          }`}
        >
          {result.history_saved ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Đã lưu vào lịch sử</span>
            </>
          ) : (
            <>
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Chưa lưu được lịch sử</span>
            </>
          )}
        </div>
      </div>

      {!result.history_saved && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
          <Database className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Mô hình đã phân loại thành công nhưng không thể lưu bản ghi vào cơ sở dữ liệu Supabase lúc này.
          </span>
        </div>
      )}

      <div className="mt-5 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Phân bố điểm Softmax 3 lớp
        </p>
        {["Dễ", "Trung bình", "Khó"].map((label) => {
          const val = Number(probs[label] ?? 0);
          const pct = Math.min(100, Math.max(0, Math.round(val * 1000) / 10));
          return (
            <div key={label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">{label}</span>
                <span className="font-semibold text-slate-900">{pct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${BAR_COLOR[label]}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-5 rounded-xl bg-slate-50 p-3.5">
        <p className="text-xs font-semibold text-slate-500">Nội dung câu hỏi đã đánh giá</p>
        <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-800">
          {result.question_text}
        </p>
        {result.created_at && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-400">
            <Clock className="h-3.5 w-3.5" />
            {new Date(result.created_at).toLocaleString("vi-VN")}
          </p>
        )}
      </div>
    </section>
  );
}
