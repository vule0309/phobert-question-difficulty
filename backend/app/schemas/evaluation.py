"""Pydantic v2 Schemas cho hợp đồng giao tiếp API (vu/Thiet_ke_API.docx & vu/Dac_ta_he_thong.docx)."""

from datetime import datetime
from enum import Enum
from typing import Dict, List, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class DifficultyLabel(str, Enum):
    """Ba nhãn độ khó chuẩn theo đặc tả hệ thống (BR-06)."""

    EASY = "Dễ"
    MEDIUM = "Trung bình"
    HARD = "Khó"


class EvaluationCreateRequest(BaseModel):
    """Payload đầu vào cho POST /api/v1/evaluations (FR-04).

    Lưu ý bảo mật (BR-09):
    Không khai báo trường user_id và từ chối trường dư (extra='forbid')
    để đảm bảo danh tính chỉ được xác định từ JWT hợp lệ.
    """

    model_config = ConfigDict(extra="forbid")

    question_text: str = Field(
        ...,
        description="Nội dung câu hỏi tiếng Việt thuộc nhóm môn lý luận đại cương.",
        examples=["Phân tích mối quan hệ biện chứng giữa vật chất và ý thức."],
    )


class EvaluationResponse(BaseModel):
    """Kết quả trả về của POST /api/v1/evaluations (FR-07, FR-08, BR-12)."""

    id: Optional[UUID] = Field(
        default=None,
        description="UUID bản ghi lịch sử nếu lưu thành công; null nếu lưu thất bại.",
    )
    question_text: str = Field(..., description="Nội dung câu hỏi đã gửi đánh giá.")
    predicted_label: DifficultyLabel = Field(..., description="Nhãn độ khó dự đoán (Dễ / Trung bình / Khó).")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Điểm tin cậy Softmax của lớp dự đoán [0, 1].")
    probabilities: Dict[str, float] = Field(
        ...,
        description="Phân bố điểm Softmax cho cả ba mức: Dễ, Trung bình, Khó.",
    )
    history_saved: bool = Field(
        ...,
        description="Trạng thái lưu lịch sử vào cơ sở dữ liệu (true/false).",
    )
    created_at: datetime = Field(..., description="Thời điểm đánh giá (ISO 8601 UTC).")


class EvaluationHistoryItem(BaseModel):
    """Một bản ghi trong danh sách lịch sử đánh giá (FR-09, bảng public.evaluations)."""

    id: UUID
    question_text: str
    predicted_label: DifficultyLabel
    confidence: float = Field(..., ge=0.0, le=1.0)
    created_at: datetime


class EvaluationHistoryResponse(BaseModel):
    """Phản hồi của GET /api/v1/evaluations."""

    items: List[EvaluationHistoryItem] = Field(default_factory=list)


class ErrorResponse(BaseModel):
    """Schema lỗi thống nhất toàn hệ thống (Mục 6 — Thiet_ke_API.docx)."""

    error_code: str
    message: str


class HealthResponse(BaseModel):
    """Phản hồi của GET /api/v1/health."""

    status: str
    phobert_loaded: bool
    model_mode: str
    model_name: str
    device: str
    supabase_configured: bool
    max_token_length: int
