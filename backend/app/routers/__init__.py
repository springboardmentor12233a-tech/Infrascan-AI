from app.routers.auth import router as auth_router
from app.routers.users import router as users_router
from app.routers.assets import router as assets_router
from app.routers.inspections import router as inspections_router
from app.routers.images import router as images_router

# M3/M4 routers
from app.routers.analysis import router as analysis_router
from app.routers.maintenance import router as maintenance_router
from app.routers.notifications import router as notifications_router
from app.routers.dashboard import router as dashboard_router
from app.routers.reports import router as reports_router
from app.routers.history import router as history_router

__all__ = [
    "auth_router",
    "users_router",
    "assets_router",
    "inspections_router",
    "images_router",
    "analysis_router",
    "maintenance_router",
    "notifications_router",
    "dashboard_router",
    "reports_router",
    "history_router",
]
