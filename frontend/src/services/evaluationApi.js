import { env } from "../config/env";

/**
 * Lỗi chuẩn hóa từ Backend FastAPI theo schema:
 *   { "error_code": "...", "message": "..." }
 */
export class ApiError extends Error {
  constructor(message, { status = 0, errorCode = "NETWORK_ERROR" } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errorCode = errorCode;
  }
}

async function requestJson(path, { method = "GET", token = null, body = null } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== null) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${env.apiBaseUrl}${path}`, {
      method,
      headers,
      body: body !== null ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      "Không thể kết nối tới máy chủ Backend FastAPI. Hãy kiểm tra dịch vụ đang chạy.",
      { status: 0, errorCode: "NETWORK_ERROR" }
    );
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      data?.message || `Yêu cầu thất bại (HTTP ${response.status}).`,
      {
        status: response.status,
        errorCode: data?.error_code || `HTTP_${response.status}`,
      }
    );
  }

  return data;
}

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

/** GET /api/v1/evaluations — Lấy lịch sử đánh giá cá nhân (FR-09) */
export function fetchEvaluationHistory({ accessToken }) {
  return requestJson("/api/v1/evaluations", {
    method: "GET",
    token: accessToken,
  });
}
