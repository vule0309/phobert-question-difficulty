"""Xác thực JWT từ Supabase Auth và trích xuất danh tính người dùng (BR-01, BR-02, BR-09).

Nguyên tắc bảo mật:
- Không tin vào user_id do Frontend tự gửi lên trong payload.
- Luôn trích xuất user_id từ access token đã được xác minh hợp lệ.
"""

from dataclasses import dataclass
from typing import Optional
from uuid import UUID

import httpx
from fastapi import Header, Request

from app.core.config import Settings, get_settings
from app.core.exceptions import UnauthorizedError


@dataclass(frozen=True)
class AuthenticatedUser:
    """Thông tin người dùng đã được xác thực hợp lệ ở Backend."""

    user_id: UUID
    email: str
    access_token: str


def _extract_bearer_token(authorization: Optional[str]) -> str:
    """Tách chuỗi JWT từ header Authorization: Bearer <token>."""
    if not authorization:
        raise UnauthorizedError("Thiếu thông tin xác thực. Vui lòng đăng nhập.")
    parts = authorization.strip().split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise UnauthorizedError("Định dạng token xác thực không hợp lệ.")
    return parts[1].strip()


async def _verify_with_supabase(token: str, settings: Settings) -> AuthenticatedUser:
    """Gọi Supabase Auth (/auth/v1/user) để xác minh JWT an toàn (hỗ trợ cả HS256 & ES256)."""
    if not settings.supabase_url or not settings.supabase_anon_key:
        raise UnauthorizedError("Hệ thống xác thực Supabase chưa được cấu hình.")

    url = f"{settings.supabase_url.rstrip('/')}/auth/v1/user"
    headers = {
        "apikey": settings.supabase_anon_key,
        "Authorization": f"Bearer {token}",
    }

    try:
        async with httpx.AsyncClient(timeout=settings.supabase_timeout_seconds) as client:
            response = await client.get(url, headers=headers)
    except httpx.HTTPError as exc:
        raise UnauthorizedError("Không thể xác minh phiên đăng nhập với dịch vụ xác thực.") from exc

    if response.status_code != 200:
        raise UnauthorizedError("Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.")

    payload = response.json()
    try:
        user_id = UUID(str(payload["id"]))
    except (KeyError, ValueError) as exc:
        raise UnauthorizedError("Thông tin định danh người dùng trong token không hợp lệ.") from exc

    return AuthenticatedUser(
        user_id=user_id,
        email=str(payload.get("email", "")),
        access_token=token,
    )


def _verify_local_token(token: str) -> AuthenticatedUser:
    """Xác thực token cục bộ phục vụ kiểm thử tự động (AUTH_MODE=local).

    Định dạng token test: 'local:<uuid>:<email>'
    """
    if not token.startswith("local:"):
        raise UnauthorizedError("Token cục bộ không hợp lệ.")
    parts = token.split(":", 2)
    if len(parts) != 3:
        raise UnauthorizedError("Token cục bộ sai định dạng.")
    try:
        user_id = UUID(parts[1])
    except ValueError as exc:
        raise UnauthorizedError("UUID người dùng không hợp lệ.") from exc
    return AuthenticatedUser(user_id=user_id, email=parts[2], access_token=token)


async def get_current_user(
    request: Request,
    authorization: Optional[str] = Header(default=None, alias="Authorization"),
) -> AuthenticatedUser:
    """FastAPI Dependency: Bắt buộc xác thực Bearer JWT trên mọi API được bảo vệ."""
    settings: Settings = getattr(request.app.state, "settings", get_settings())
    token = _extract_bearer_token(authorization)
    if settings.auth_mode == "local":
        return _verify_local_token(token)
    return await _verify_with_supabase(token, settings)
