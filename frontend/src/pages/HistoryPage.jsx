import { Loader2, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertBanner } from "../components/common/AlertBanner";
import { HistoryStats } from "../components/history/HistoryStats";
import { HistoryTable } from "../components/history/HistoryTable";
import { useAuth } from "../context/AuthContext";
import { ApiError, fetchEvaluationHistory } from "../services/evaluationApi";

/**
 * Trang Lịch sử đánh giá cá nhân (FR-09, BR-08).
 */
export function HistoryPage() {
  const { accessToken, signOut } = useAuth();
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadHistory = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const data = await fetchEvaluationHistory({ accessToken });
      setItems(Array.isArray(data?.items) ? data.items : []);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        await signOut();
        navigate("/login", { replace: true });
        return;
      }
      setError(err.message || "Không thể tải lịch sử đánh giá.");
    } finally {
      setLoading(false);
    }
  }, [accessToken, signOut, navigate]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Lịch sử đánh giá cá nhân
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Danh sách các câu hỏi đã đánh giá thuộc tài khoản của bạn (bảo vệ bằng Supabase RLS).
          </p>
        </div>

        <button
          type="button"
          onClick={loadHistory}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {error && <AlertBanner variant="error" title="Lỗi truy vấn lịch sử" message={error} />}

      <HistoryStats items={items} />

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
          Đang tải lịch sử đánh giá...
        </div>
      ) : (
        <HistoryTable items={items} />
      )}
    </div>
  );
}
