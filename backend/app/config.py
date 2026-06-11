import os

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://casa:casa@localhost:5432/casa")
SECRET_KEY = os.getenv("SECRET_KEY", "change-me-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "43200"))  # 30 giorni
VAPID_PRIVATE_KEY = os.getenv("VAPID_PRIVATE_KEY", "")
VAPID_PUBLIC_KEY = os.getenv("VAPID_PUBLIC_KEY", "")
VAPID_CLAIMS_EMAIL = os.getenv("VAPID_CLAIMS_EMAIL", "mailto:admin@example.com")
SHIFT_HORIZON_PERIODS = int(os.getenv("SHIFT_HORIZON_PERIODS", "10"))  # periodi futuri generati
MEDIA_DIR = os.getenv("MEDIA_DIR", "/code/media")
MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "30"))
