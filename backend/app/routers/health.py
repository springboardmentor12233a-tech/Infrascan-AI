"""
health.py – a single GET /health endpoint.

This is the first route we build. It lets us confirm the server is running
before we add any real logic.
"""

from fastapi import APIRouter
from app.config import settings

router = APIRouter(tags=["Health"])


@router.get("/")
@router.get("/health")
def health_check():
    """
    Returns a welcoming system status response with API documentation links.
    """
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "version": "3.0.0",
        "message": "InfraScan AI Civil Infrastructure Inspection & Damage Assessment API",
        "docs_url": "/docs",
        "redoc_url": "/redoc",
        "decision_support_notice": "AI results are decision support screening and do not replace physical professional engineer inspections."
    }
