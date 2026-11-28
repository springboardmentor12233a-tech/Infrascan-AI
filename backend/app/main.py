from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, engine
import app.models  # Register ALL models with SQLAlchemy Base (including M3/M4 models)
from app.routers import (
    assets_router,
    auth_router,
    images_router,
    inspections_router,
    users_router,
    # M3/M4 routers
    analysis_router,
    maintenance_router,
    notifications_router,
    dashboard_router,
    reports_router,
    history_router,
)


def _seed_model_version(engine):
    """Seed the default model version record from M2 evaluation results."""
    from sqlalchemy.orm import Session
    from app.models.model_version import ModelVersion
    with Session(engine) as db:
        existing = db.query(ModelVersion).filter(ModelVersion.is_default == True).first()
        if not existing:
            default_model = ModelVersion(
                model_name="YOLOv8n-seg (SDNET2018)",
                version_tag="v1.0-m2",
                model_type="segmentation",
                architecture="YOLOv8n",
                dataset="SDNET2018 (Deck, Pavement, Wall)",
                weight_file_path=None,  # Update with actual path when available
                is_active=True,
                is_default=True,
                # M2 evaluation results
                box_precision=0.8454,
                box_recall=0.7027,
                box_map50=0.7455,
                box_map50_95=0.5526,
                mask_precision=0.8425,
                mask_recall=0.6216,
                mask_map50=0.6211,
                mask_map50_95=0.2330,
                pixel_iou=0.6162,
                notes=(
                    "YOLOv8n segmentation model trained on SDNET2018 dataset. "
                    "Confidence threshold 0.25 selected as operating point (Pixel IoU: 0.6162). "
                    "Evaluated on official SDNET2018 test set. "
                    "Weights file must be placed at the path configured in the .env file."
                ),
            )
            db.add(default_model)
            db.commit()
            print("Seeded default model version record (YOLOv8n-seg M2).")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create all database tables on application startup (including M3/M4 tables)
    Base.metadata.create_all(bind=engine)
    try:
        from scripts.migrate_preprocess import run_migration
        run_migration()
    except Exception as e:
        print(f"Warning: Migration check encountered an issue: {e}")

    # Seed default model version if not present
    try:
        _seed_model_version(engine)
    except Exception as e:
        print(f"Warning: Model version seed failed: {e}")

    yield


# Initialize FastAPI application
app = FastAPI(
    title="InfraScan API",
    description=(
        "AI-powered crack detection and infrastructure inspection platform. "
        "Milestone 3 & 4 — Damage Assessment, Advanced AI, Analytics, Reporting & Integration."
    ),
    version="2.0.0",
    lifespan=lifespan,
)

# Allowed origins for frontend communication
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount API routers — M1/M2 (preserved)
app.include_router(auth_router)
app.include_router(users_router)
app.include_router(assets_router)
app.include_router(inspections_router)
app.include_router(images_router)

# Mount API routers — M3/M4 (new)
app.include_router(analysis_router)
app.include_router(maintenance_router)
app.include_router(notifications_router)
app.include_router(dashboard_router)
app.include_router(reports_router)
app.include_router(history_router)


# Health check endpoint
@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "version": "2.0.0",
        "milestones": ["M1", "M2", "M3", "M4"],
    }
