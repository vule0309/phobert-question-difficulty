import { Activity } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertBanner } from "../../shared/ui/AlertBanner";
import { QuestionForm } from "./components/QuestionForm";
import { ResultCard } from "./components/ResultCard";
import { useAuth } from "../auth/AuthContext";
import { ApiError } from "../../shared/lib/apiClient";
import { evaluateQuestion, fetchHealthStatus } from "./api/evaluationApi";

/**
 * Trang Đánh giá độ khó câu hỏi (FR-04, FR-05, FR-06, FR-07, FR-08).
 */
export function EvaluatePage() {
  const { accessToken, signOut } = useAuth();
  const navigate = useNavigate();

  const [questionText, setQuestionText] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    fetchHealthStatus()
      .then((data) => setHealth(data))
      .catch(() => setHealth(null));
  }, []);

  async function handleEvaluate() {
    setError("");
    const trimmed = questionText.trim();
    if (!trimmed) {
      setError("Vui lòng nhập nội dung câu hỏi trước khi đánh giá.");
      return;
    }

    setLoading(true);
    try {
      const response = await evaluateQuestion({
        questionText: trimmed,
        accessToken,
      });
      setResult(response);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        // BR-10: Phiên xác thực hết hạn / không hợp lệ -> đăng xuất và yêu cầu đăng nhập lại
        await signOut();
        navigate("/login", { replace: true });
        return;
      }
      if (err instanceof ApiError && err.errorCode === "QUESTION_TOO_LONG") {
        setError("Câu hỏi quá dài. Hãy rút ngắn nội dung rồi thử lại.");
      } else if (err instanceof ApiError && err.errorCode === "INVALID_QUESTION") {
        setError("Vui lòng nhập câu hỏi cần đánh giá.");
      } else {
        setError("Chưa thể đánh giá câu hỏi lúc này. Vui lòng thử lại sau.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Đánh giá độ khó câu hỏi
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Xem câu hỏi lý luận đại cương của bạn thuộc mức Dễ, Trung bình hay Khó.
          </p>
        </div>

        {health && (
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 shadow-xs">
            <Activity
              className={`h-3.5 w-3.5 ${
                health.phobert_loaded ? "text-emerald-500" : "text-amber-500"
              }`}
            />
            <span>
              {health.phobert_loaded ? "Sẵn sàng đánh giá" : "Tạm thời chưa thể đánh giá"}
            </span>
          </div>
        )}
      </div>

      {error && <AlertBanner variant="error" title="Không thể đánh giá" message={error} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <QuestionForm
            value={questionText}
            onChange={setQuestionText}
            onSubmit={handleEvaluate}
            loading={loading}
          />
        </div>
        <div className="lg:col-span-5">
          <ResultCard result={result} />
        </div>
      </div>
    </div>
  );
}
