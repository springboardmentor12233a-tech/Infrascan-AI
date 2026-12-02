
from pathlib import Path

from sqlalchemy import (
    create_engine,
    Column,
    Integer,
    String,
    Float,
    DateTime,
    inspect,
    text,
)

from sqlalchemy.orm import declarative_base, sessionmaker
from datetime import datetime


# ---------------- Database Configuration ----------------

DATABASE_PATH = Path(__file__).resolve().parent / "infrascan.db"

DATABASE_URL = f"sqlite:///{DATABASE_PATH.as_posix()}"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)

Base = declarative_base()


# ---------------- Infrastructure Assets ----------------

class InfrastructureAsset(Base):
    __tablename__ = "infrastructure_assets"

    id = Column(Integer, primary_key=True, index=True)

    name = Column(String(150), nullable=False)

    asset_type = Column(String(50), nullable=False)

    location = Column(String(200), nullable=False)

    latitude = Column(Float, nullable=True)

    longitude = Column(Float, nullable=True)

    # Owner of the asset
    owner_id = Column(Integer, nullable=True, index=True)


# ---------------- Assessment Results ----------------

class AssessmentResult(Base):
    __tablename__ = "assessment_results"

    id = Column(Integer, primary_key=True, index=True)

    image_name = Column(String(255), nullable=False)

    prediction = Column(String(50), nullable=False)

    confidence = Column(Float, nullable=False)

    created_at = Column(DateTime, default=datetime.utcnow)

    # Milestone 3 fields
    asset_id = Column(Integer, nullable=True, index=True)

    model_name = Column(String(100), nullable=True)

    severity = Column(String(50), nullable=True)

    maintenance_priority = Column(String(50), nullable=True)

    # Owner of the assessment
    owner_id = Column(Integer, nullable=True, index=True)


# ---------------- Users ----------------

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)

    name = Column(String(150), nullable=False)

    email = Column(
        String(255),
        unique=True,
        nullable=False,
        index=True,
    )

    hashed_password = Column(String(255), nullable=False)

    # Role-based access control
    role = Column(
        String(20),
        nullable=False,
        default="user",
    )


# ---------------- Create Tables ----------------

Base.metadata.create_all(bind=engine)


# ---------------- Safe Migration Helper ----------------

def add_missing_columns(table_name, new_columns):

    existing_columns = {
        column["name"]
        for column in inspect(engine).get_columns(table_name)
    }

    with engine.begin() as connection:

        for column_name, column_type in new_columns.items():

            if column_name not in existing_columns:

                connection.execute(
                    text(
                        f"ALTER TABLE {table_name} "
                        f"ADD COLUMN {column_name} {column_type}"
                    )
                )


# ---------------- Assessment Table Migration ----------------

add_missing_columns(
    "assessment_results",
    {
        "asset_id": "INTEGER",
        "model_name": "VARCHAR(100)",
        "severity": "VARCHAR(50)",
        "maintenance_priority": "VARCHAR(50)",
        "owner_id": "INTEGER",
    },
)


# ---------------- Infrastructure Asset Migration ----------------

add_missing_columns(
    "infrastructure_assets",
    {
        "latitude": "FLOAT",
        "longitude": "FLOAT",
        "owner_id": "INTEGER",
    },
)


# ---------------- User Table Migration ----------------

add_missing_columns(
    "users",
    {
        "role": "VARCHAR(20) NOT NULL DEFAULT 'user'",
    },
)
