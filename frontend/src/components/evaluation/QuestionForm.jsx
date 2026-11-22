import { Loader2, Send, Trash2 } from "lucide-react";
import { SAMPLE_QUESTIONS } from "../../data/sampleQuestions";

const MAX_CHAR_LIMIT = 2000;

/**
 * Biểu mẫu nhập câu hỏi tiếng Việt (FR-04, BR-03, BR-04, BR-05).
 * Yêu cầu chỉ được gửi lên Backend khi người dùng nhấn nút "Đánh giá câu hỏi".
 */
export function QuestionForm({ value, onChange, onSubmit, loading }) {
  const trimmedLength = value.trim().length;
  const charCount = value.length;
  const isOverLimit = charCount > MAX_CHAR_LIMIT;

  function handleFormSubmit(event) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900">Nhập câu hỏi cần đánh giá</h2>
          <p className="text-xs text-slate-500">
            Hỗ trợ câu hỏi tiếng Việt có dấu (trắc nghiệm kèm A/B/C/D hoặc câu hỏi tự luận lý luận đại cương).
          </p>
        </div>
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Xóa nội dung
          </button>
        )}
      </div>

      <form onSubmit={handleFormSubmit} className="space-y-4">
        <div>
          <textarea
            id="question_text"
            rows={6}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            disabled={loading}
            placeholder="Ví dụ: Phân tích mối quan hệ biện chứng giữa vật chất và ý thức theo quan điểm của chủ nghĩa duy vật biện chứng..."
            className={`w-full rounded-xl border px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition ${
              isOverLimit
                ? "border-rose-300 focus:border-rose-500 focus:ring-rose-100"
                : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-100"
            }`}
          />
          <div className="mt-1.5 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Giới hạn đầu vào mô hình PhoBERT: tối đa 256 tokens.
            </span>
            <span className={isOverLimit ? "font-semibold text-rose-600" : "text-slate-500"}>
              {charCount}/{MAX_CHAR_LIMIT} ký tự
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Câu hỏi mẫu từ bộ dữ liệu đại cương
          </p>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_QUESTIONS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                disabled={loading}
                onClick={() => onChange(sample.text)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50"
              >
                {sample.subject} · <span className="text-slate-500">{sample.hint}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end pt-2">
          <button
            type="submit"
            disabled={loading || trimmedLength === 0 || isOverLimit}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Đang phân tích bằng PhoBERT...</span>
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                <span>Đánh giá câu hỏi</span>
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
