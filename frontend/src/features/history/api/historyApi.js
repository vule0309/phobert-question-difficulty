import { requestJson } from "../../../shared/lib/apiClient";

/** GET /api/v1/evaluations — Lấy lịch sử đánh giá cá nhân (FR-09) */
export function fetchEvaluationHistory({ accessToken }) {
  return requestJson("/api/v1/evaluations", {
    method: "GET",
    token: accessToken,
  });
}
