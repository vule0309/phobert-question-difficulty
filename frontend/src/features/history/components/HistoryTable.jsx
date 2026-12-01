import { Search, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { DifficultyBadge } from "../../../shared/ui/DifficultyBadge";

/**
 * Bảng danh sách lịch sử đánh giá cá nhân (FR-09, BR-08).
 * Hỗ trợ tìm kiếm & lọc phía giao diện và xem chi tiết câu hỏi.
 */
export function HistoryTable({ items, onDelete }) {
  const [keyword, setKeyword] = useState("");
  const [labelFilter, setLabelFilter] = useState("ALL");
  const [selectedItem, setSelectedItem] = useState(null);

  const filteredItems = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return items.filter((item) => {
      const matchLabel = labelFilter === "ALL" || item.predicted_label === labelFilter;
      const matchKeyword = !q || item.question_text.toLowerCase().includes(q);
      return matchLabel && matchKeyword;
    });
  }, [items, keyword, labelFilter]);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tìm nhanh theo nội dung câu hỏi..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {["ALL", "Dễ", "Trung bình", "Khó"].map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setLabelFilter(option)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                labelFilter === option
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {option === "ALL" ? "Tất cả" : option}
            </button>
          ))}
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-semibold text-slate-700">
            {items.length === 0
              ? "Bạn chưa có lịch sử đánh giá nào."
              : "Không tìm thấy câu hỏi phù hợp với bộ lọc hiện tại."}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {items.length === 0
              ? "Vào mục Đánh giá câu hỏi để đánh giá câu hỏi đầu tiên."
              : "Thử thay đổi từ khóa tìm kiếm hoặc chọn lại mức độ khó."}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3">Câu hỏi</th>
                <th className="px-4 py-3">Độ khó</th>
                <th className="px-4 py-3 text-right">Độ tin cậy</th>
                <th className="px-4 py-3 text-right">Thời điểm</th>
                <th scope="col" className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredItems.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => setSelectedItem(item)}
                  className="cursor-pointer transition hover:bg-indigo-50/40"
                >
                  <td className="max-w-md px-4 py-3.5">
                    <p className="line-clamp-2 font-medium text-slate-800">{item.question_text}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5">
                    <DifficultyBadge label={item.predicted_label} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold text-slate-900">
                    {(item.confidence * 100).toFixed(1)}%
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right text-xs text-slate-500">
                    {new Date(item.created_at).toLocaleString("vi-VN")}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onDelete(item);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Xóa
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          onClick={() => setSelectedItem(null)}
        >
          <div
            className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Chi tiết đánh giá</h3>
                <p className="text-xs text-slate-400">
                  {new Date(selectedItem.created_at).toLocaleString("vi-VN")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Đóng chi tiết"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
                <DifficultyBadge label={selectedItem.predicted_label} size="lg" />
                <div className="text-right">
                  <p className="text-xs text-slate-500">Điểm tin cậy</p>
                  <p className="text-lg font-extrabold text-slate-900">
                    {(selectedItem.confidence * 100).toFixed(2)}%
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Nội dung câu hỏi
                </p>
                <p className="mt-1.5 whitespace-pre-line rounded-xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-800">
                  {selectedItem.question_text}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
