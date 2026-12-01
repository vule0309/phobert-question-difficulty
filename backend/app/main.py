"""Entrypoint chính của Backend FastAPI — Quản lý Lifespan Singleton & Exception Handlers.

Chạy phát triển cục bộ:
    uvicorn app.main:app --reload --port 8000
Truy cập Swagger UI:
    http://localhost:8000/docs
"""

from contextlib import asynccontextmanager
import logging
from typing import AsyncIterator

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_v1_router
from app.core.config import Settings, get_settings
from app.core.exceptions import AppError
from app.inference.phobert_service import PhoBERTClassifierService
from app.modules.evaluations.repository import EvaluationRepository
from app.modules.evaluations.service import EvaluationService

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)


def create_app(custom_settings: Settings | None = None) -> FastAPI:
    """Factory khởi tạo ứng dụng FastAPI (dễ dàng tiêm cấu hình khi chạy Pytest)."""
    settings = custom_settings or get_settings()

    @asynccontextmanager
    async def lifespan(application: FastAPI) -> AsyncIterator[None]:
        classifier = PhoBERTClassifierService(settings)
        classifier.load()
        repository = EvaluationRepository(settings)
        evaluation_service = EvaluationService(
            settings=settings,
            classifier=classifier,
            repository=repository,
        )

        application.state.settings = settings
        application.state.classifier = classifier
        application.state.repository = repository
        application.state.evaluation_service = evaluation_service
        yield

    application = FastAPI(
        title=settings.app_name,
        description=(
            "API Hệ thống Đánh giá Độ khó Câu hỏi các môn Lý luận Đại cương bằng PhoBERT.\n"
            "Khoa Khoa học Máy tính — Trường ĐH CNTT & Truyền thông Việt - Hàn (VKU)."
        ),
        version=settings.app_version,
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @application.exception_handler(AppError)
    async def app_error_handler(_request: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"error_code": exc.error_code, "message": exc.message},
        )

    @application.exception_handler(RequestValidationError)
    async def validation_error_handler(_request: Request, exc: RequestValidationError) -> JSONResponse:
        first_err = exc.errors()[0] if exc.errors() else {}
        field_name = ".".join(str(p) for p in first_err.get("loc", []))
        detail = first_err.get("msg", "Dữ liệu gửi lên không đúng cấu trúc JSON yêu cầu.")
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "error_code": "VALIDATION_ERROR",
                "message": f"Dữ liệu không hợp lệ ({field_name}): {detail}" if field_name else detail,
            },
        )

    application.include_router(api_v1_router)
    return application


app = create_app()
