import os
from typing import List, Union
from pydantic import AnyHttpUrl, validator
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "BadmintonVision Backend"
    API_V1_STR: str = "/api/v1"
    
    # DATABASE - SQLite (no external DB needed)
    DATABASE_URL: str = ""

    @validator("DATABASE_URL", pre=True)
    def assemble_db_connection(cls, v: str | None) -> str:
        if v:
            return v
        # On Vercel, use /tmp (only writable directory in serverless)
        if os.environ.get("VERCEL"):
            return "sqlite+aiosqlite:////tmp/badmintonvision.db"
        # Local: use SQLite file in the fastapi_backend directory
        base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
        db_path = os.path.join(base_dir, "badmintonvision.db")
        return f"sqlite+aiosqlite:///{db_path}"

    # SECURITY
    SECRET_KEY: str = "YOUR_SUPER_SECRET_KEY_CHANGE_IN_PRODUCTION"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    
    # AI/ML API KEYS (Added for v3.0)
    ROBOFLOW_API_KEY: str = ""
    WANDB_API_KEY: str = ""
    NVIDIA_NGC_API_KEY: str = ""
    NVIDIA_API_KEY: str = ""
    SPORTS_DATA_API_KEY: str = ""
    PINECONE_API_KEY: str = ""
    VITE_API_URL: str = ""
    DEBUG: bool = True
    
    # CORS
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:5175",
        "http://localhost:5000",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
        "http://127.0.0.1:5175",
    ]

    @validator("BACKEND_CORS_ORIGINS", pre=True)
    def assemble_cors_origins(cls, v: List[str]) -> List[str]:
        # Auto-add Vercel deployment URL if present
        vercel_url = os.environ.get("VERCEL_URL")
        if vercel_url:
            v.append(f"https://{vercel_url}")
        # Allow all .vercel.app subdomains
        v.append("https://*.vercel.app")
        return v

    class Config:
        case_sensitive = True
        env_file = ".env"
        extra = "allow"

settings = Settings()
