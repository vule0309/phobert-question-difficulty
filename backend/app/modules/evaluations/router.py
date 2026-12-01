"""Endpoints nghiệp vụ đánh giá độ khó câu hỏi & lịch sử cá nhân (vu/Thiet_ke_API.docx).

Danh sách endpoints chuẩn theo đặc tả:
  - POST /api/v1/evaluations : Đánh giá 1 câu hỏi bằng PhoBERT và tự động lưu lịch sử (FR-04..FR-08)
  - GET  /api/v1/evaluations : Lấy lịch sử đánh giá của tài khoản đang đăng nhập (FR-09)
"""

from uuid import UUID

from fastapi import APIRouter, Depends, File, Request, Response, UploadFile, status

from app.core.security import AuthenticatedUser, get_current_user

from .batch_file import MAX_FILE_BYTES, XLSX_MEDIA_TYPE
from .schemas import (
    ErrorResponse,
    EvaluationCreateRequest,
    EvaluationHistoryResponse,
    EvaluationResponse,
)
from .service import EvaluationService

router = APIRouter(prefix="/evaluations", tags=["Evaluations"])


def _get_evaluation_service(request: Request) -> EvaluationService:
    return request.app.state.evaluation_service


@router.post(
    "",
    response_model=EvaluationResponse,
    summary="Đánh giá độ khó một câu hỏi lý luận đại cương",
    responses={
        400: {"model": ErrorResponse, "description": "Câu hỏi rỗng hoặc vượt giới hạn độ dài/token"},
        401: {"model": ErrorResponse, "description": "Thiếu hoặc sai Bearer JWT"},
        422: {"model": ErrorResponse, "description": "Sai cấu trúc JSON theo schema"},
        503: {"model": ErrorResponse, "description": "Mô hình PhoBERT chưa sẵn sàng hoặc lỗi suy luận"},
    },
)
async def create_evaluation(
    payload: EvaluationCreateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: EvaluationService = Depends(_get_evaluation_service),
) -> EvaluationResponse:
    """Thực hiện luồng FR-04 -> FR-08 khi người dùng nhấn nút 'Đánh giá câu hỏi'."""
    return await service.evaluate_question(
        user=current_user,
        raw_question=payload.question_text,
    )


@router.post(
    "/batch",
    response_class=Response,
    summary="Đánh giá độ khó câu hỏi từ file Excel hoặc CSV",
    responses={
        200: {
            "description": "File Excel kết quả",
            "content": {XLSX_MEDIA_TYPE: {"schema": {"type": "string", "format": "binary"}}},
        },
        400: {"model": ErrorResponse},
        401: {"model": ErrorResponse},
        413: {"model": ErrorResponse},
        503: {"model": ErrorResponse},
    },
)
def create_batch_evaluation(
    file: UploadFile = File(...),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: EvaluationService = Depends(_get_evaluation_service),
) -> Response:
    content = file.file.read(MAX_FILE_BYTES + 1)
    result = service.evaluate_batch(file.filename or "", content)
    return Response(
        content=result,
        media_type=XLSX_MEDIA_TYPE,
        headers={
            "Content-Disposition": 'attachment; filename="ket-qua-danh-gia.xlsx"',
            "Cache-Control": "no-store",
        },
    )


@router.get(
    "",
    response_model=EvaluationHistoryResponse,
    summary="Lấy danh sách lịch sử đánh giá của người dùng hiện tại",
    responses={
        401: {"model": ErrorResponse, "description": "Thiếu hoặc sai Bearer JWT"},
        503: {"model": ErrorResponse, "description": "Không thể kết nối cơ sở dữ liệu"},
    },
)
async def list_evaluations(
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: EvaluationService = Depends(_get_evaluation_service),
) -> EvaluationHistoryResponse:
    """Thực hiện luồng FR-09: chỉ trả về lịch sử thuộc tài khoản đang đăng nhập."""
    return await service.get_user_history(user=current_user)


@router.delete(
    "/{evaluation_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
    summary="Xóa một bản ghi lịch sử của tài khoản hiện tại",
    responses={401: {"model": ErrorResponse}, 503: {"model": ErrorResponse}},
)
async def delete_evaluation(
    evaluation_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: EvaluationService = Depends(_get_evaluation_service),
) -> None:
    await service.delete_user_history(current_user, evaluation_id)


@router.delete(
    "",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
    summary="Xóa toàn bộ lịch sử của tài khoản hiện tại",
    responses={401: {"model": ErrorResponse}, 503: {"model": ErrorResponse}},
)
async def delete_all_evaluations(
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: EvaluationService = Depends(_get_evaluation_service),
) -> None:
    await service.delete_user_history(current_user)
