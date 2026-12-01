import { Loader2, Trash2 } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AlertBanner } from "../../../shared/ui/AlertBanner";
import styles from "./DeleteHistoryDialog.module.css";

export function DeleteHistoryDialog({ item, deleting, error, onCancel, onConfirm }) {
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    cancelRef.current.focus({ preventScroll: true });
    return () => dialog.close();
  }, []);

  return createPortal(
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-labelledby="delete-history-title"
      aria-describedby="delete-history-description"
      onCancel={(event) => {
        event.preventDefault();
        if (!deleting) onCancel();
      }}
      className={styles.dialog}
    >
      <div className={styles.content}>
        <div className={styles.header}>
          <div className={styles.icon}>
            <Trash2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 id="delete-history-title" className="font-bold text-slate-900">
              {item ? "Xóa câu hỏi khỏi lịch sử?" : "Xóa toàn bộ lịch sử đánh giá?"}
            </h2>
            <p id="delete-history-description" className={styles.description}>
              {item
                ? "Câu hỏi và kết quả dự đoán sẽ bị xóa vĩnh viễn."
                : "Mọi câu hỏi và kết quả trong lịch sử của bạn sẽ bị xóa vĩnh viễn, kể cả những câu đang bị ẩn bởi bộ lọc."}
            </p>
          </div>
        </div>

        {item && (
          <div className={styles.question}>
            <p className="line-clamp-3 break-words text-sm text-slate-700">{item.question_text}</p>
          </div>
        )}
        {error && <AlertBanner variant="error" message={error} />}
      </div>
      <div role="status" className="sr-only">{deleting ? "Đang xóa lịch sử" : ""}</div>

      <div className={styles.actions}>
        <button
          ref={cancelRef}
          type="button"
          onClick={onCancel}
          disabled={deleting}
          className={styles.cancel}
        >
          Hủy
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={deleting}
          className={styles.confirm}
        >
          {deleting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          )}
          {deleting ? "Đang xóa…" : item ? "Xác nhận xóa" : "Xóa tất cả"}
        </button>
      </div>
    </dialog>,
    document.body,
  );
}
