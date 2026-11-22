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

export async function requestJson(path, { method = "GET", token = null, body = null } = {}) {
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
      "Không thể kết nối. Vui lòng thử lại sau.",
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
