import { requestJson } from "../../../shared/lib/apiClient";

/** GET /api/v1/evaluations — Lấy lịch sử đánh giá cá nhân (FR-09) */
export function fetchEvaluationHistory({ accessToken }) {
  return requestJson("/api/v1/evaluations", {
    method: "GET",
    token: accessToken,
  });
}

export function deleteEvaluation({ evaluationId, accessToken }) {
  return requestJson(`/api/v1/evaluations/${encodeURIComponent(evaluationId)}`, {
    method: "DELETE",
    token: accessToken,
  });
}

export function deleteAllEvaluations({ accessToken }) {
  return requestJson("/api/v1/evaluations", {
    method: "DELETE",
    token: accessToken,
  });
}
