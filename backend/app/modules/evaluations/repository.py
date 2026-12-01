"""Tầng truy xuất dữ liệu (Repository) cho bảng public.evaluations (FR-08, FR-09, BR-07, BR-08).

Hỗ trợ hai chế độ:
  1. `supabase` (chuẩn sản phẩm): Gọi Supabase PostgREST kèm Bearer JWT của chính người dùng
     để Row Level Security (`auth.uid() = user_id`) được thực thi trực tiếp tại PostgreSQL.
  2. `local` (dev/test offline): Lưu vào SQLite cục bộ theo đúng schema bảng evaluations.
"""

from __future__ import annotations

import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
from typing import List
from uuid import UUID, uuid4

import httpx

from app.core.config import Settings
from app.core.exceptions import DatabaseUnavailableError
from app.core.security import AuthenticatedUser

from .labels import DifficultyLabel
from .schemas import EvaluationHistoryItem


class EvaluationRepository:
    """Truy xuất lịch sử đánh giá gắn chặt với user_id của tài khoản đã xác thực."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        if self._settings.db_mode == "local":
            self._init_sqlite()

    def _init_sqlite(self) -> None:
        db_path = Path(self._settings.local_sqlite_path)
        db_path.parent.mkdir(parents=True, exist_ok=True)
        with sqlite3.connect(db_path) as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS evaluations (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    question_text TEXT NOT NULL,
                    predicted_label TEXT NOT NULL,
                    confidence REAL NOT NULL,
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_evaluations_user_created
                ON evaluations (user_id, created_at DESC)
                """
            )
            conn.commit()

    async def save_evaluation(
        self,
        user: AuthenticatedUser,
        question_text: str,
        predicted_label: DifficultyLabel,
        confidence: float,
    ) -> EvaluationHistoryItem:
        """Lưu 1 bản ghi lịch sử đánh giá mới thuộc về user.user_id."""
        if self._settings.db_mode == "local":
            return self._save_sqlite(user, question_text, predicted_label, confidence)
        return await self._save_supabase(user, question_text, predicted_label, confidence)

    async def list_by_user(self, user: AuthenticatedUser) -> List[EvaluationHistoryItem]:
        """Truy vấn danh sách lịch sử đánh giá chỉ thuộc về user.user_id, mới nhất trước."""
        if self._settings.db_mode == "local":
            return self._list_sqlite(user)
        return await self._list_supabase(user)

    async def delete_by_user(self, user: AuthenticatedUser, evaluation_id: UUID | None = None) -> None:
        """Xóa bản ghi của tài khoản. Bỏ qua ID để xóa toàn bộ lịch sử của tài khoản."""
        if self._settings.db_mode == "local":
            self._delete_sqlite(user, evaluation_id)
        else:
            await self._delete_supabase(user, evaluation_id)

    # ------------------------------------------------------------------
    # Triển khai Supabase PostgREST (Chuẩn sản phẩm + Row Level Security)
    # ------------------------------------------------------------------
    def _supabase_headers(self, user: AuthenticatedUser, prefer: str = "") -> dict[str, str]:
        headers = {
            "apikey": self._settings.supabase_anon_key,
            "Authorization": f"Bearer {user.access_token}",
            "Content-Type": "application/json",
        }
        if prefer:
            headers["Prefer"] = prefer
        return headers

    async def _save_supabase(
        self,
        user: AuthenticatedUser,
        question_text: str,
        predicted_label: DifficultyLabel,
        confidence: float,
    ) -> EvaluationHistoryItem:
        if not self._settings.supabase_url or not self._settings.supabase_anon_key:
            raise DatabaseUnavailableError("Supabase chưa được cấu hình.")

        url = f"{self._settings.supabase_url.rstrip('/')}/rest/v1/evaluations"
        payload = {
            "user_id": str(user.user_id),
            "question_text": question_text,
            "predicted_label": predicted_label.value,
            "confidence": confidence,
        }

        try:
            async with httpx.AsyncClient(timeout=self._settings.supabase_timeout_seconds) as client:
                response = await client.post(
                    url,
                    json=payload,
                    headers=self._supabase_headers(user, prefer="return=representation"),
                )
        except httpx.HTTPError as exc:
            raise DatabaseUnavailableError("Không thể kết nối tới Supabase để lưu lịch sử.") from exc

        if response.status_code not in (200, 201):
            raise DatabaseUnavailableError(f"Supabase từ chối lưu lịch sử (HTTP {response.status_code}).")

        rows = response.json()
        if not rows:
            raise DatabaseUnavailableError("Supabase không trả về bản ghi sau khi lưu.")

        row = rows[0]
        return EvaluationHistoryItem(
            id=UUID(str(row["id"])),
            question_text=row["question_text"],
            predicted_label=DifficultyLabel(row["predicted_label"]),
            confidence=float(row["confidence"]),
            created_at=datetime.fromisoformat(row["created_at"].replace("Z", "+00:00")),
        )

    async def _list_supabase(self, user: AuthenticatedUser) -> List[EvaluationHistoryItem]:
        if not self._settings.supabase_url or not self._settings.supabase_anon_key:
            raise DatabaseUnavailableError("Supabase chưa được cấu hình.")

        url = f"{self._settings.supabase_url.rstrip('/')}/rest/v1/evaluations"
        params = {
            "select": "id,question_text,predicted_label,confidence,created_at",
            "user_id": f"eq.{user.user_id}",
            "order": "created_at.desc",
        }

        try:
            async with httpx.AsyncClient(timeout=self._settings.supabase_timeout_seconds) as client:
                response = await client.get(url, params=params, headers=self._supabase_headers(user))
        except httpx.HTTPError as exc:
            raise DatabaseUnavailableError("Không thể kết nối cơ sở dữ liệu để truy vấn lịch sử.") from exc

        if response.status_code != 200:
            raise DatabaseUnavailableError(f"Truy vấn lịch sử thất bại (HTTP {response.status_code}).")

        return [
            EvaluationHistoryItem(
                id=UUID(str(row["id"])),
                question_text=row["question_text"],
                predicted_label=DifficultyLabel(row["predicted_label"]),
                confidence=float(row["confidence"]),
                created_at=datetime.fromisoformat(row["created_at"].replace("Z", "+00:00")),
            )
            for row in response.json()
        ]

    async def _delete_supabase(self, user: AuthenticatedUser, evaluation_id: UUID | None) -> None:
        if not self._settings.supabase_url or not self._settings.supabase_anon_key:
            raise DatabaseUnavailableError("Supabase chưa được cấu hình.")

        url = f"{self._settings.supabase_url.rstrip('/')}/rest/v1/evaluations"
        params = {"user_id": f"eq.{user.user_id}"}
        if evaluation_id is not None:
            params["id"] = f"eq.{evaluation_id}"

        try:
            async with httpx.AsyncClient(timeout=self._settings.supabase_timeout_seconds) as client:
                response = await client.delete(
                    url,
                    params=params,
                    headers=self._supabase_headers(user, prefer="return=minimal"),
                )
            response.raise_for_status()
        except httpx.HTTPError as exc:
            raise DatabaseUnavailableError("Không thể xóa lịch sử trên Supabase.") from exc

    # ------------------------------------------------------------------
    # Triển khai SQLite cục bộ (Phục vụ Pytest / chạy thử offline)
    # ------------------------------------------------------------------
    def _save_sqlite(
        self,
        user: AuthenticatedUser,
        question_text: str,
        predicted_label: DifficultyLabel,
        confidence: float,
    ) -> EvaluationHistoryItem:
        record_id = uuid4()
        now = datetime.now(timezone.utc)
        try:
            with sqlite3.connect(self._settings.local_sqlite_path) as conn:
                conn.execute(
                    """
                    INSERT INTO evaluations (id, user_id, question_text, predicted_label, confidence, created_at)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (
                        str(record_id),
                        str(user.user_id),
                        question_text,
                        predicted_label.value,
                        confidence,
                        now.isoformat(),
                    ),
                )
                conn.commit()
        except sqlite3.Error as exc:
            raise DatabaseUnavailableError("Lỗi khi ghi bản ghi lịch sử cục bộ.") from exc

        return EvaluationHistoryItem(
            id=record_id,
            question_text=question_text,
            predicted_label=predicted_label,
            confidence=confidence,
            created_at=now,
        )

    def _list_sqlite(self, user: AuthenticatedUser) -> List[EvaluationHistoryItem]:
        try:
            with sqlite3.connect(self._settings.local_sqlite_path) as conn:
                cursor = conn.execute(
                    """
                    SELECT id, question_text, predicted_label, confidence, created_at
                    FROM evaluations
                    WHERE user_id = ?
                    ORDER BY created_at DESC
                    """,
                    (str(user.user_id),),
                )
                rows = cursor.fetchall()
        except sqlite3.Error as exc:
            raise DatabaseUnavailableError("Lỗi khi truy vấn lịch sử cục bộ.") from exc

        return [
            EvaluationHistoryItem(
                id=UUID(row[0]),
                question_text=row[1],
                predicted_label=DifficultyLabel(row[2]),
                confidence=float(row[3]),
                created_at=datetime.fromisoformat(row[4]),
            )
            for row in rows
        ]

    def _delete_sqlite(self, user: AuthenticatedUser, evaluation_id: UUID | None) -> None:
        query = "DELETE FROM evaluations WHERE user_id = ?"
        params = (str(user.user_id),)
        if evaluation_id is not None:
            query += " AND id = ?"
            params += (str(evaluation_id),)

        try:
            with closing(sqlite3.connect(self._settings.local_sqlite_path)) as conn, conn:
                conn.execute(query, params)
        except sqlite3.Error as exc:
            raise DatabaseUnavailableError("Lỗi khi xóa lịch sử cục bộ.") from exc
