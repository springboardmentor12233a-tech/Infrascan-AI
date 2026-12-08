import requests
from sqlalchemy import create_engine, text
from app.config import settings

for path in ("/health", "/docs"):
    response = requests.get(f"http://127.0.0.1:8000{path}", timeout=10)
    print(path, response.status_code, len(response.content), response.text[:250] if path == "/health" else "swagger-ui" in response.text)
try:
    engine = create_engine(settings.DATABASE_URL, connect_args={"connect_timeout": 5})
    with engine.connect() as conn:
        print("DATABASE", conn.execute(text("select current_database(), current_user")).one())
except Exception as exc:
    print("DATABASE_ERROR", repr(exc))
