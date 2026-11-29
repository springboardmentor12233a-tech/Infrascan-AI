"""
database.py – SQLAlchemy engine + session factory.

Supports both PostgreSQL and SQLite via DATABASE_URL.
SQLite needs the connect_args tweak so it works in multi-threaded FastAPI.
"""

from pathlib import Path
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import settings

# ── Engine setup ─────────────────────────────────────────────────────────────
# SQLite needs check_same_thread=False because FastAPI runs requests on
# multiple threads. PostgreSQL does not need this argument.
connect_args = {}
db_url = settings.DATABASE_URL
if db_url.startswith("sqlite"):
    connect_args = {"check_same_thread": False}
    # Resolve relative paths like sqlite:///./infrascan.db or sqlite:///infrascan.db to backend/infrascan.db
    if db_url in ("sqlite:///./infrascan.db", "sqlite:///infrascan.db") or db_url.startswith("sqlite:///./"):
        backend_dir = Path(__file__).resolve().parent.parent
        abs_db = (backend_dir / "infrascan.db").resolve()
        db_url = f"sqlite:///{abs_db.as_posix()}"

engine = create_engine(
    db_url,
    connect_args=connect_args,
    echo=settings.DEBUG,   # prints SQL to console when DEBUG=true – great for learning
)

# ── Session factory ───────────────────────────────────────────────────────────
# Each request gets its own session, opened and closed in the dependency below.
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


# ── Base class for all models ─────────────────────────────────────────────────
class Base(DeclarativeBase):
    pass


# ── FastAPI dependency ────────────────────────────────────────────────────────
def get_db():
    """
    Yields a database session and closes it when the request is done.
    Usage in a router:  db: Session = Depends(get_db)
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
