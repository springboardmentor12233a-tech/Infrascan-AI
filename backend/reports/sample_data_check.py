from sqlalchemy import create_engine, text
from app.config import settings
engine = create_engine(settings.DATABASE_URL)
with engine.connect() as conn:
    for table in ("users", "infrastructure_assets"):
        print(table, conn.execute(text(f"select count(*) from {table}")).scalar())
