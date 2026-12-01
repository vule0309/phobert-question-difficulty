"""Tầng nghiệp vụ điều phối đánh giá câu hỏi và lịch sử (FR-04 đến FR-09, BR-03..BR-12)."""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from threading import Lock
from uuid import UUID

from starlette.concurrency import run_in_threadpool

from app.core.config import Settings
from app.core.exceptions import (
    DatabaseUnavailableError,
    InvalidQuestionError,
    QuestionTooLongError,
)
from app.core.security import AuthenticatedUser
from app.inference.phobert_service import PhoBERTClassifierService, PredictionResult

from . import batch_file
from .labels import DifficultyLabel
from .repository import EvaluationRepository
from .schemas import (
    EvaluationHistoryResponse,
    EvaluationResponse,
)

logger = logging.getLogger(__name__)

EXPORT_LABELS = {
    DifficultyLabel.EASY: "easy",
    DifficultyLabel.MEDIUM: "medium",
    DifficultyLabel.HARD: "hard",
}


class EvaluationService:
    """Điều phối luồng nghiệp vụ: Kiểm tra đầu vào -> Suy luận PhoBERT -> Lưu lịch sử."""

    def __init__(
        self,
        settings: Settings,
        classifier: PhoBERTClassifierService,
        repository: EvaluationRepository,
    ) -> None:
        self._settings = settings
        self._classifier = classifier
        self._repository = repository
        self._prediction_lock = Lock()

    def _validate_question(self, raw_question: str) -> str:
        """Kiểm tra BR-03 (không rỗng/toàn khoảng trắng) và BR-05 (giới hạn ký tự)."""
        stripped = raw_question.strip() if isinstance(raw_question, str) else ""
        if not stripped:
            raise InvalidQuestionError("Nội dung câu hỏi không được để trống hoặc chỉ chứa khoảng trắng.")
        if len(stripped) > self._settings.max_char_length:
            raise QuestionTooLongError(
                f"Nội dung câu hỏi dài {len(stripped)} ký tự, vượt quá giới hạn {self._settings.max_char_length} ký tự."
            )
        return stripped

    def _predict_question(self, raw_question: str) -> tuple[str, PredictionResult]:
        question = self._validate_question(raw_question)
        # Hai luồng dùng chung tokenizer và bộ tách từ của một mô hình.
        with self._prediction_lock:
            return question, self._classifier.predict(question)

    def evaluate_batch(self, filename: str, content: bytes) -> bytes:
        questions = batch_file.read_questions(filename, content)
        results = []
        for question in questions:
            try:
                _, prediction = self._predict_question(question)
            except (InvalidQuestionError, QuestionTooLongError) as exc:
                results.append((question, None, None, exc.message))
            else:
                label = EXPORT_LABELS[prediction.predicted_label]
                results.append((question, label, prediction.confidence, None))
        return batch_file.write_results(results)

    async def evaluate_question(
        self,
        user: AuthenticatedUser,
        raw_question: str,
    ) -> EvaluationResponse:
        """Thực hiện toàn bộ luồng đánh giá câu hỏi (FR-04..FR-08).

        Quy tắc nghiệp vụ quan trọng:
        - BR-11: Nếu mô hình suy luận lỗi -> ném ModelUnavailableError (503), KHÔNG lưu lịch sử.
        - BR-12: Nếu suy luận thành công nhưng lưu lịch sử thất bại -> vẫn trả 200 OK
          với `history_saved=False` và `id=None` để không làm mất kết quả suy luận.
        """
        validated_text, prediction = await run_in_threadpool(self._predict_question, raw_question)

        # Bước 2: Lưu kết quả vào bảng public.evaluations gắn với user.user_id từ JWT
        saved_id = None
        history_saved = False
        created_at = datetime.now(timezone.utc)

        try:
            saved_record = await self._repository.save_evaluation(
                user=user,
                question_text=validated_text,
                predicted_label=prediction.predicted_label,
                confidence=prediction.confidence,
            )
            saved_id = saved_record.id
            created_at = saved_record.created_at
            history_saved = True
        except DatabaseUnavailableError as exc:
            logger.warning("Suy luận thành công nhưng lưu lịch sử thất bại cho user %s: %s", user.user_id, exc)
            history_saved = False

        return EvaluationResponse(
            id=saved_id,
            question_text=validated_text,
            predicted_label=prediction.predicted_label,
            confidence=prediction.confidence,
            probabilities=prediction.probabilities,
            history_saved=history_saved,
            created_at=created_at,
        )

    async def get_user_history(self, user: AuthenticatedUser) -> EvaluationHistoryResponse:
        """Lấy lịch sử đánh giá cá nhân của người dùng đang đăng nhập (FR-09, BR-08)."""
        items = await self._repository.list_by_user(user)
        return EvaluationHistoryResponse(items=items)

    async def delete_user_history(self, user: AuthenticatedUser, evaluation_id: UUID | None = None) -> None:
        await self._repository.delete_by_user(user, evaluation_id)
