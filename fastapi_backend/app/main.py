from contextlib import asynccontextmanager
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.database import init_db
from app.api.v1.endpoints import auth, matches, analytics, players

# Detect serverless environment (Vercel)
IS_SERVERLESS = bool(os.environ.get("VERCEL"))

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: create all DB tables automatically
    await init_db()
    yield
    # Shutdown: cleanup if needed

app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    lifespan=lifespan,
)

# Set all CORS enabled origins
# On Vercel, allow all origins since frontend + backend are on same domain
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if IS_SERVERLESS else settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Core routes (lightweight — always available)
app.include_router(auth.router, prefix=f"{settings.API_V1_STR}/auth", tags=["authentication"])
app.include_router(matches.router, prefix=f"{settings.API_V1_STR}/matches", tags=["matches"])
app.include_router(players.router, prefix=f"{settings.API_V1_STR}/players", tags=["players"])
app.include_router(analytics.router, prefix=f"{settings.API_V1_STR}/analytics", tags=["analytics"])

# Heavy CV/ML routes — only loaded when NOT on serverless (requires OpenCV, NumPy)
if not IS_SERVERLESS:
    from app.api.v1.endpoints import chatbot, arvr, camera
    app.include_router(chatbot.router, prefix=f"{settings.API_V1_STR}/chat", tags=["chatbot"])
    app.include_router(arvr.router, prefix=f"{settings.API_V1_STR}/arvr", tags=["arvr"])
    app.include_router(camera.router, prefix=f"{settings.API_V1_STR}/camera", tags=["camera"])
else:
    # Provide stub endpoints for camera routes on Vercel
    from fastapi import APIRouter
    camera_stub = APIRouter()

    @camera_stub.get("/model-info")
    async def model_info():
        return {
            "models": {
                "player_detection": {"type": "YOLOv8 (requires GPU backend)", "status": "serverless_stub"},
                "shuttlecock_tracking": {"type": "DeepSORT (requires GPU backend)", "status": "serverless_stub"},
            },
            "pipeline": "Serverless deployment — connect to GPU backend for CV analysis",
            "version": "2.0.0-serverless",
        }

    @camera_stub.post("/analyze-frame")
    @camera_stub.post("/analyze-video")
    @camera_stub.post("/analyze-url")
    async def cv_stub():
        return {
            "error": "Video analysis requires a GPU-enabled backend. This deployment runs on Vercel serverless (CPU-only, no OpenCV).",
            "suggestion": "Deploy the backend on a GPU server (AWS EC2 g4dn, Railway, Render) and set VITE_API_URL to point to it."
        }

    app.include_router(camera_stub, prefix=f"{settings.API_V1_STR}/camera", tags=["camera"])

@app.get("/")
def root():
    return {
        "message": "Welcome to BadmintonVision AI Backend",
        "environment": "vercel-serverless" if IS_SERVERLESS else "local",
        "docs": f"{settings.API_V1_STR}/openapi.json",
    }

@app.get("/health")
def health():
    return {"status": "ok", "serverless": IS_SERVERLESS}
