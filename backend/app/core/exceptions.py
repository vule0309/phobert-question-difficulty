"""Định nghĩa ngoại lệ nghiệp vụ chuẩn hóa theo đặc tả API (vu/Thiet_ke_API.docx).

Mọi lỗi trả về cho Frontend đều tuân thủ schema JSON:
    {"error_code": "...", "message": "..."}
"""

from fastapi import status


class AppError(Exception):
    """Ngoại lệ nền cho toàn bộ lỗi có kiểm soát trong hệ thống."""

    def __init__(self, status_code: int, error_code: str, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.error_code = error_code
        self.message = message


class UnauthorizedError(AppError):
    """401 Unauthorized — Thiếu JWT, JWT không hợp lệ hoặc đã hết hạn (BR-01, BR-02, BR-10)."""

    def __init__(self, message: str = "Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.") -> None:
        super().__init__(status.HTTP_401_UNAUTHORIZED, "UNAUTHORIZED", message)


class InvalidQuestionError(AppError):
    """400 Bad Request — Câu hỏi rỗng, chỉ chứa khoảng trắng hoặc không hợp lệ (BR-03)."""

    def __init__(self, message: str = "Nội dung câu hỏi không được để trống.") -> None:
        super().__init__(status.HTTP_400_BAD_REQUEST, "INVALID_QUESTION", message)


class QuestionTooLongError(AppError):
    """400 Bad Request — Câu hỏi vượt quá giới hạn ký tự hoặc token của PhoBERT (BR-05)."""

    def __init__(self, message: str = "Nội dung câu hỏi vượt quá độ dài tối đa cho phép của mô hình.") -> None:
        super().__init__(status.HTTP_400_BAD_REQUEST, "QUESTION_TOO_LONG", message)


class ModelUnavailableError(AppError):
    """503 Service Unavailable — Mô hình PhoBERT chưa sẵn sàng hoặc lỗi suy luận (BR-11)."""

    def __init__(self, message: str = "Mô hình AI tạm thời không sẵn sàng để đánh giá câu hỏi.") -> None:
        super().__init__(status.HTTP_503_SERVICE_UNAVAILABLE, "MODEL_UNAVAILABLE", message)


class DatabaseUnavailableError(AppError):
    """503 Service Unavailable — Không thể truy vấn cơ sở dữ liệu lịch sử (FR-09)."""

    def __init__(self, message: str = "Không thể kết nối cơ sở dữ liệu để truy vấn lịch sử.") -> None:
        super().__init__(status.HTTP_503_SERVICE_UNAVAILABLE, "DATABASE_UNAVAILABLE", message)
