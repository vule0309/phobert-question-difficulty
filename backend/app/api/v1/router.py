"""Tổng hợp toàn bộ router thuộc phiên bản API /api/v1."""

from fastapi import APIRouter

from app.api.v1 import evaluations, health

api_v1_router = APIRouter(prefix="/api/v1")
api_v1_router.include_router(health.router)
api_v1_router.include_router(evaluations.router)
