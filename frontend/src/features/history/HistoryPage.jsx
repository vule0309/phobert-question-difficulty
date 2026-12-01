import { Loader2, RefreshCw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertBanner } from "../../shared/ui/AlertBanner";
import { DeleteHistoryDialog } from "./components/DeleteHistoryDialog";
import { HistoryStats } from "./components/HistoryStats";
import { HistoryTable } from "./components/HistoryTable";
import { useAuth } from "../auth/AuthContext";
import { ApiError } from "../../shared/lib/apiClient";
import { deleteAllEvaluations, deleteEvaluation, fetchEvaluationHistory } from "./api/historyApi";

/**
 * Trang Lịch sử đánh giá cá nhân (FR-09, BR-08).
 */
export function HistoryPage() {
  const { accessToken, signOut } = useAuth();
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [notice, setNotice] = useState("");
  const loadVersion = useRef(0);
  const heading = useRef(null);

  const handleUnauthorized = useCallback(async () => {
    await signOut();
    navigate("/login", { replace: true });
  }, [signOut, navigate]);

  const loadHistory = useCallback(async () => {
    const version = ++loadVersion.current;
    setError("");
    setLoading(true);
    try {
      const data = await fetchEvaluationHistory({ accessToken });
      if (version !== loadVersion.current) return;
      setItems(Array.isArray(data?.items) ? data.items : []);
    } catch (err) {
      if (version !== loadVersion.current) return;
      if (err instanceof ApiError && err.status === 401) {
        await handleUnauthorized();
        return;
      }
      setError("Chưa thể tải lịch sử đánh giá. Vui lòng thử lại.");
    } finally {
      if (version === loadVersion.current) setLoading(false);
    }
  }, [accessToken, handleUnauthorized]);

  useEffect(() => {
    loadHistory();
    return () => {
      loadVersion.current += 1;
    };
  }, [loadHistory]);

  function requestDelete(item) {
    setDeleteError("");
    setDeleteTarget({ item });
  }

  async function handleDelete() {
    if (!deleteTarget || deleting) return;

    const { item } = deleteTarget;
    setDeleting(true);
    setDeleteError("");
    setNotice("");
    try {
      if (item) {
        await deleteEvaluation({ evaluationId: item.id, accessToken });
      } else {
        await deleteAllEvaluations({ accessToken });
      }

      // Bỏ qua kết quả tải lịch sử đã bắt đầu trước khi xóa xong.
      loadVersion.current += 1;
      setLoading(false);
      setItems((currentItems) => item ? currentItems.filter(({ id }) => id !== item.id) : []);
      setDeleteTarget(null);
      setNotice(item ? "Đã xóa câu hỏi khỏi lịch sử." : "Đã xóa toàn bộ lịch sử đánh giá.");
      requestAnimationFrame(() => heading.current?.focus());
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        await handleUnauthorized();
      } else {
        setDeleteError("Chưa thể xóa lịch sử đánh giá. Vui lòng thử lại.");
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 ref={heading} tabIndex={-1} className="text-2xl font-extrabold tracking-tight text-slate-900">
            Lịch sử đánh giá cá nhân
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Xem lại các câu hỏi bạn đã đánh giá.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadHistory}
            disabled={loading || deleting}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            Làm mới
          </button>
          <button
            type="button"
            onClick={() => requestDelete(null)}
            disabled={loading || deleting || items.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-rose-700 transition enabled:hover:bg-rose-50 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Xóa tất cả
          </button>
        </div>
      </div>

      {error && <AlertBanner variant="error" title="Không thể tải lịch sử" message={error} />}
      {notice && <AlertBanner variant="success" title={notice} />}

      <HistoryStats items={items} />

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
          Đang tải lịch sử đánh giá...
        </div>
      ) : (
        <HistoryTable items={items} onDelete={requestDelete} />
      )}

      {deleteTarget && (
        <DeleteHistoryDialog
          item={deleteTarget.item}
          deleting={deleting}
          error={deleteError}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}
