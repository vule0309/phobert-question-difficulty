"""Endpoint kiểm tra trạng thái hệ thống và mô hình PhoBERT."""

from fastapi import APIRouter, Request

from app.core.config import get_settings
from app.schemas.evaluation import HealthResponse

router = APIRouter(tags=["System Health"])


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Kiểm tra trạng thái máy chủ, mô hình PhoBERT và cấu hình Supabase",
)
async def check_health(request: Request) -> HealthResponse:
    settings = get_settings()
    classifier = request.app.state.classifier
    return HealthResponse(
        status="healthy" if classifier.is_loaded else "degraded",
        phobert_loaded=classifier.is_loaded,
        model_mode=classifier.model_mode,
        model_name=classifier.model_name,
        device=classifier.device,
        supabase_configured=bool(settings.supabase_url and settings.supabase_anon_key),
        max_token_length=classifier.max_length,
    )
