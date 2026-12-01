import { requestFile, requestJson } from "../../../shared/lib/apiClient";

/** GET /api/v1/health — Kiểm tra trạng thái Backend & mô hình PhoBERT */
export function fetchHealthStatus() {
  return requestJson("/api/v1/health");
}

/** POST /api/v1/evaluations — Đánh giá độ khó 1 câu hỏi (FR-04..FR-08) */
export function evaluateQuestion({ questionText, accessToken }) {
  return requestJson("/api/v1/evaluations", {
    method: "POST",
    token: accessToken,
    body: { question_text: questionText },
  });
}

export function evaluateBatch({ file, accessToken }) {
  const formData = new FormData();
  formData.append("file", file);
  return requestFile("/api/v1/evaluations/batch", { token: accessToken, formData });
}
