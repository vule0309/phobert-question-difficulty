"""Tổng hợp toàn bộ router thuộc phiên bản API /api/v1."""

from fastapi import APIRouter

from app.api.v1.health import router as health_router
from app.modules.evaluations.router import router as evaluations_router

api_v1_router = APIRouter(prefix="/api/v1")
api_v1_router.include_router(health_router)
api_v1_router.include_router(evaluations_router)
