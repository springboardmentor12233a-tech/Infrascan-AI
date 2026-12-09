"""
InfraScan Demo Data Seeder
Populates database with realistic civil infrastructure assets, registered AI models,
and role-based test users.
"""

import sys
import os
from datetime import date, datetime, timedelta, timezone

# Add backend directory to sys.path so app modules can be imported
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(__file__)), "backend"))

from app.core.database import SessionLocal, init_db
from app.models.user import User
from app.models.asset import InfrastructureAsset
from app.models.ai_model import AIModel
from app.models.inspection import Inspection
from app.models.image import InspectionImage
from app.models.finding import DamageFinding
from app.models.maintenance import MaintenanceTask
import hashlib

def hash_pw(pw: str) -> str:
    # Deterministic simple hash for test seed accounts
    return hashlib.sha256(pw.encode()).hexdigest()

def seed_database():
    print("Initializing database tables...")
    init_db()
    db = SessionLocal()

    try:
        # 1. Seed Users if not present
        if db.query(User).count() == 0:
            print("Seeding initial users across engineering roles...")
            users = [
                User(
                    email="admin@infrascan.civil",
                    hashed_password=hash_pw("Admin@123"),
                    full_name="Sarah Jenkins (Admin)",
                    role="Administrator",
                    department="Civil Systems Administration"
                ),
                User(
                    email="engineer@infrascan.civil",
                    hashed_password=hash_pw("Engineer@123"),
                    full_name="Dr. Alan Torres, PE",
                    role="Civil Engineer",
                    department="Structural Evaluation Division"
                ),
                User(
                    email="inspector@infrascan.civil",
                    hashed_password=hash_pw("Inspector@123"),
                    full_name="Marcus Vance",
                    role="Infrastructure Inspector",
                    department="Field Inspection Unit"
                ),
                User(
                    email="maintenance@infrascan.civil",
                    hashed_password=hash_pw("Maint@123"),
                    full_name="Elena Rostova",
                    role="Maintenance Engineer",
                    department="Repair & Asset Remediation"
                ),
                User(
                    email="manager@infrascan.civil",
                    hashed_password=hash_pw("Manager@123"),
                    full_name="David Chen",
                    role="Infrastructure Manager",
                    department="Municipal Infrastructure Board"
                )
            ]
            db.add_all(users)
            db.commit()

        # 2. Seed AI Model Registry
        if db.query(AIModel).count() == 0:
            print("Registering AI models and supported classes...")
            models = [
                AIModel(
                    model_name="OpenCV Geometric & Morphological Filter Engine",
                    version="v1.0-cv",
                    model_type="HYBRID",
                    framework="OpenCV + Adaptive Morphological Processing",
                    supported_classes="Crack, No visible damage",
                    accuracy_score=0.912,
                    is_active=True
                ),
                AIModel(
                    model_name="ResNet50 Crack Classifier (SDNET2018 Baseline)",
                    version="v1.1-resnet",
                    model_type="CLASSIFICATION",
                    framework="PyTorch / Torchvision",
                    supported_classes="Crack, No visible damage",
                    accuracy_score=0.938,
                    is_active=True
                ),
                AIModel(
                    model_name="U-Net Concrete Crack Segmentation Engine",
                    version="v2.0-unet",
                    model_type="SEGMENTATION",
                    framework="PyTorch / U-Net",
                    supported_classes="Crack",
                    accuracy_score=0.884,
                    is_active=True
                ),
                AIModel(
                    model_name="SegFormer Infrastructure Surface Damage Analyzer",
                    version="v2.5-segformer",
                    model_type="MULTI_CLASS_SEGMENTATION",
                    framework="HuggingFace Transformers",
                    supported_classes="Crack, Concrete spalling, Corrosion, Pothole",
                    accuracy_score=0.825,
                    is_active=False
                )
            ]
            db.add_all(models)
            db.commit()

        # 3. Seed Realistic Indian Civil Infrastructure Assets
        if db.query(InfrastructureAsset).count() == 0:
            print("Seeding Indian infrastructure assets...")
            assets = [
                InfrastructureAsset(
                    asset_code="BR-101-BWSL",
                    name="Bandra-Worli Sea Link Viaduct & Cable Spans",
                    asset_type="Bridge",
                    location_name="Mahim Bay - Worli Corridor, Mumbai, Maharashtra",
                    latitude=19.0368,
                    longitude=72.8172,
                    construction_year=2009,
                    material_type="Prestressed Concrete & High-Tensile Steel",
                    department="Maharashtra State Road Development Corp (MSRDC)",
                    inspection_frequency_months=6,
                    status="OPERATIONAL"
                ),
                InfrastructureAsset(
                    asset_code="OV-404-CMRL",
                    name="Chennai Metro Elevated Viaduct & Pier Cap Structure",
                    asset_type="Concrete structure",
                    location_name="Anna Salai - Guindy Transit Corridor, Chennai, Tamil Nadu",
                    latitude=13.0067,
                    longitude=80.2025,
                    construction_year=2018,
                    material_type="Reinforced Concrete",
                    department="Chennai Metro Rail Limited (CMRL)",
                    inspection_frequency_months=3,
                    status="REQUIRES_INSPECTION"
                ),
                InfrastructureAsset(
                    asset_code="TUN-09-ATAL",
                    name="Atal Tunnel Highway Tube (Pir Panjal Range)",
                    asset_type="Tunnel",
                    location_name="Leh-Manali Highway, Rohtang Pass, Himachal Pradesh",
                    latitude=32.3644,
                    longitude=77.1725,
                    construction_year=2020,
                    material_type="Reinforced Concrete & Steel Rib Lining",
                    department="Border Roads Organisation (BRO)",
                    inspection_frequency_months=6,
                    status="OPERATIONAL"
                ),
                InfrastructureAsset(
                    asset_code="RET-22-PAMBAN",
                    name="Pamban Coastal Retaining Wall & Marine Abutment",
                    asset_type="Retaining wall",
                    location_name="Palk Strait Marine Corridor, Rameswaram, Tamil Nadu",
                    latitude=9.2827,
                    longitude=79.2001,
                    construction_year=2014,
                    material_type="Reinforced Concrete (Marine Grade)",
                    department="Southern Railway & Coastal Works Division",
                    inspection_frequency_months=6,
                    status="UNDER_MAINTENANCE"
                ),
                InfrastructureAsset(
                    asset_code="RD-580-BLR",
                    name="Bengaluru Electronic City Elevated Expressway Pavement",
                    asset_type="Road",
                    location_name="Hosur Road Freight Corridor (NH-44), Bengaluru, Karnataka",
                    latitude=12.8500,
                    longitude=77.6650,
                    construction_year=2010,
                    material_type="High-Grade Asphalt & Concrete Base",
                    department="National Highways Authority of India (NHAI)",
                    inspection_frequency_months=6,
                    status="OPERATIONAL"
                ),
                InfrastructureAsset(
                    asset_code="DAM-SS-GUJ",
                    name="Sardar Sarovar Concrete Gravity Dam Spillway #14",
                    asset_type="Dam",
                    location_name="Narmada River Basin, Kevadia, Gujarat",
                    latitude=21.8294,
                    longitude=73.7483,
                    construction_year=2017,
                    material_type="Mass Reinforced Concrete",
                    department="Sardar Sarovar Narmada Nigam Limited (SSNNL)",
                    inspection_frequency_months=6,
                    status="OPERATIONAL"
                ),
                InfrastructureAsset(
                    asset_code="BR-HOWRAH-WB",
                    name="Howrah Bridge Cantilever Base & Anchor Pier",
                    asset_type="Bridge",
                    location_name="Hooghly River Crossing, Kolkata, West Bengal",
                    latitude=22.5851,
                    longitude=88.3468,
                    construction_year=1943,
                    material_type="High-Tensile Steel & Reinforced Concrete Caissons",
                    department="Kolkata Port Trust & PWD West Bengal",
                    inspection_frequency_months=3,
                    status="REQUIRES_INSPECTION"
                ),
                InfrastructureAsset(
                    asset_code="BR-CHENAB-JK",
                    name="Chenab Arch Rail Bridge Abutment Structure",
                    asset_type="Bridge",
                    location_name="Udhampur-Srinagar-Baramulla Rail Link, Reasi, J&K",
                    latitude=33.1518,
                    longitude=74.8824,
                    construction_year=2022,
                    material_type="High-Grade Steel & Concrete Plinths",
                    department="Northern Railway Construction Division",
                    inspection_frequency_months=6,
                    status="OPERATIONAL"
                )
            ]
            db.add_all(assets)
            db.commit()

        # 4. Seed a baseline inspection and findings
        if db.query(Inspection).count() == 0:
            print("Seeding initial inspections and maintenance tasks...")
            bay_bridge = db.query(InfrastructureAsset).filter_by(asset_code="BR-101-BAY").first()
            inspector = db.query(User).filter_by(email="inspector@infrascan.civil").first()

            if bay_bridge and inspector:
                past_date = date.today() - timedelta(days=14)
                inspection = Inspection(
                    asset_id=bay_bridge.id,
                    inspector_id=inspector.id,
                    inspection_date=past_date,
                    status="COMPLETED",
                    weather_conditions="Dry, 19°C, Wind 12 km/h",
                    notes="Visual inspection of Pier 4 deck underside and bearing shelf. Surface cracks observed on west face.",
                    overall_condition_rating="Fair"
                )
                db.add(inspection)
                db.commit()
                db.refresh(inspection)

                # Add sample inspection image record
                sample_image = InspectionImage(
                    inspection_id=inspection.id,
                    file_name="demo_bridge_pier_crack.jpg",
                    file_path="uploads/demo_bridge_pier_crack.jpg",
                    file_size=245800,
                    width=1920,
                    height=1080,
                    blur_score=185.4,
                    is_blurry=False,
                    brightness_score=134.2
                )
                db.add(sample_image)
                db.commit()
                db.refresh(sample_image)

                # Add sample finding
                finding = DamageFinding(
                    inspection_image_id=sample_image.id,
                    damage_category="Crack",
                    confidence=0.94,
                    severity="Medium",
                    crack_type="Transverse",
                    crack_length_px=340.5,
                    avg_crack_width_px=4.8,
                    max_crack_width_px=8.2,
                    crack_area_px=1634.0,
                    crack_density_pct=0.078,
                    orientation_angle=78.5,
                    is_calibrated=False,
                    is_demo_prediction=True,
                    notes="Transverse crack detected near pier shear key. No immediate rebar exposure visible; requires periodic monitoring."
                )
                db.add(finding)
                db.commit()
                db.refresh(finding)

                # Add maintenance task
                task = MaintenanceTask(
                    finding_id=finding.id,
                    asset_id=bay_bridge.id,
                    assigned_to_id=inspector.id,
                    priority="Medium Priority",
                    title="Install Crack Monitoring Gauge on Pier 4",
                    description="Install tell-tale or optical displacement gauge to track transverse crack movement across quarterly thermal cycle.",
                    status="OPEN",
                    due_date=date.today() + timedelta(days=30)
                )
                db.add(task)
                db.commit()

        print("Database seeding completed successfully!")
    finally:
        db.close()

if __name__ == "__main__":
    seed_database()
