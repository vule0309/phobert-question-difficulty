import { Download, Loader2 } from "lucide-react";
import { useState } from "react";
import { ApiError } from "../../../shared/lib/apiClient";
import { AlertBanner } from "../../../shared/ui/AlertBanner";
import { evaluateBatch } from "../api/evaluationApi";

const SAMPLE_FILE = `data:text/csv;charset=utf-8,${encodeURIComponent(
  "\uFEFFcau_hoi\r\nTriết học là gì?\r\nPhân tích mối quan hệ giữa vật chất và ý thức.\r\n",
)}`;

export function BatchEvaluationForm({ accessToken, onUnauthorized }) {
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function handleFileChange(event) {
    setFile(event.target.files[0] ?? null);
    setError("");
    setResult(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!file || loading) return;

    setLoading(true);
    setError("");
    setResult(null);
    try {
      const workbook = await evaluateBatch({ file, accessToken });
      setResult(workbook);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        await onUnauthorized();
        return;
      }
      setError(err instanceof ApiError ? err.message : "Chưa thể đánh giá file. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }

  function handleDownload() {
    const url = URL.createObjectURL(result);
    const link = document.createElement("a");
    link.href = url;
    link.download = "ket-qua-danh-gia.xlsx";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <form onSubmit={handleSubmit} className="space-y-4" aria-busy={loading}>
        <div className="space-y-2">
          <label htmlFor="batch-file" className="block text-base font-bold text-slate-900">
            Chọn file câu hỏi
          </label>
          <p id="batch-file-help" className="text-sm text-slate-600">
            Dùng Excel (.xlsx) hoặc CSV UTF-8 (.csv). Đặt tên cột là{" "}
            <code className="rounded bg-slate-100 px-1">cau_hoi</code> và ghi mỗi câu hỏi trên một dòng.
            Với Excel, hệ thống đọc trang tính đầu tiên. Tối đa 100 dòng và 2 MB mỗi file.
          </p>
          <a
            href={SAMPLE_FILE}
            download="mau-cau-hoi.csv"
            className="inline-block text-sm font-semibold text-indigo-700 hover:underline"
          >
            Tải file mẫu (.csv)
          </a>
        </div>
        <input
          id="batch-file"
          type="file"
          accept=".xlsx,.csv"
          aria-describedby="batch-file-help"
          onChange={handleFileChange}
          disabled={loading}
          className="block w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:font-semibold file:text-slate-700 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={!file || loading}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {loading ? "Đang xử lý…" : "Đánh giá hàng loạt"}
        </button>
      </form>

      <div role="status" className="sr-only">{loading ? "Đang xử lý file" : ""}</div>
      {error && <AlertBanner variant="error" title="Không thể đánh giá file" message={error} />}
      {result && (
        <div className="space-y-3 border-t border-slate-200 pt-5">
          <AlertBanner variant="success" title="Đã hoàn thành đánh giá" />
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Tải file kết quả (.xlsx)
          </button>
          <p className="text-sm text-slate-600">Hãy tải kết quả trước khi rời trang.</p>
        </div>
      )}
    </section>
  );
}
