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
  const headers = new Headers({ Accept: "application/json" });
  if (body !== null) {
    headers.set("Content-Type", "application/json");
  }
  const response = await request(path, {
    method,
    token,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  return response.json().catch(() => null);
}

export async function requestFile(path, { token, formData }) {
  const response = await request(path, { method: "POST", token, body: formData });
  return response.blob();
}

async function request(path, { method, token, body, headers = new Headers() }) {
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response;
  try {
    response = await fetch(`${env.apiBaseUrl}${path}`, {
      method,
      headers,
      body,
    });
  } catch {
    throw new ApiError(
      "Không thể kết nối. Vui lòng thử lại sau.",
      { status: 0, errorCode: "NETWORK_ERROR" }
    );
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(
      data?.message || `Yêu cầu thất bại (HTTP ${response.status}).`,
      {
        status: response.status,
        errorCode: data?.error_code || `HTTP_${response.status}`,
      }
    );
  }

  return response;
}
