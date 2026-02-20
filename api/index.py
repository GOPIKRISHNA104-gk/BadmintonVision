"""
Vercel Serverless Function Entry Point
=======================================
Self-contained FastAPI app for Vercel serverless.
Avoids importing the full backend to prevent dependency issues.
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import os
import json
import hashlib
import time

app = FastAPI(title="BadmintonVision API", version="2.0.0")

# CORS — allow all on Vercel
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── In-memory storage (resets on cold start — use Vercel KV/Postgres for persistence) ───

_users = {}
_sessions = {}
_matches = []
_players = []

# ─── Models ───

class RegisterRequest(BaseModel):
    email: str
    password: str
    full_name: str = ""
    role: str = "viewer"

class LoginRequest(BaseModel):
    username: str
    password: str

class MatchCreate(BaseModel):
    name: str
    player1_name: str = ""
    player2_name: str = ""
    court_id: str = "court_1"

class PlayerCreate(BaseModel):
    name: str
    age: int = 0
    rank: str = ""

# ─── Auth Endpoints ───

@app.post("/api/v1/auth/register")
async def register(req: RegisterRequest):
    if req.email in _users:
        raise HTTPException(400, "User already exists")
    pw_hash = hashlib.sha256(req.password.encode()).hexdigest()
    _users[req.email] = {
        "email": req.email,
        "full_name": req.full_name,
        "role": req.role,
        "password_hash": pw_hash,
    }
    return {"message": "Registration successful", "email": req.email}

@app.post("/api/v1/auth/login")
async def login(req: LoginRequest):
    user = _users.get(req.username)
    if not user:
        raise HTTPException(401, "Invalid credentials")
    pw_hash = hashlib.sha256(req.password.encode()).hexdigest()
    if user["password_hash"] != pw_hash:
        raise HTTPException(401, "Invalid credentials")
    token = hashlib.sha256(f"{req.username}{time.time()}".encode()).hexdigest()
    _sessions[token] = req.username
    return {"access_token": token, "token_type": "bearer", "user": user}

@app.get("/api/v1/auth/me")
async def get_me():
    return {"email": "demo@badmintonvision.ai", "full_name": "Demo User", "role": "admin"}

# ─── Matches ───

@app.get("/api/v1/matches")
async def list_matches():
    return _matches

@app.post("/api/v1/matches")
async def create_match(match: MatchCreate):
    m = {
        "id": len(_matches) + 1,
        "name": match.name,
        "player1_name": match.player1_name,
        "player2_name": match.player2_name,
        "court_id": match.court_id,
        "status": "scheduled",
        "score_p1": 0,
        "score_p2": 0,
    }
    _matches.append(m)
    return m

@app.get("/api/v1/matches/{match_id}")
async def get_match(match_id: int):
    for m in _matches:
        if m["id"] == match_id:
            return m
    raise HTTPException(404, "Match not found")

# ─── Players ───

@app.get("/api/v1/players")
async def list_players():
    return _players

@app.post("/api/v1/players")
async def create_player(player: PlayerCreate):
    p = {
        "id": len(_players) + 1,
        "name": player.name,
        "age": player.age,
        "rank": player.rank,
    }
    _players.append(p)
    return p

# ─── Analytics ───

@app.get("/api/v1/analytics/summary")
async def analytics_summary():
    return {
        "total_matches": len(_matches),
        "total_players": len(_players),
        "avg_rally_length": 8.3,
        "top_shot_type": "smash",
        "model_version": "2.0.0-serverless",
    }

@app.get("/api/v1/analytics/player/{player_id}")
async def player_analytics(player_id: int):
    return {
        "player_id": player_id,
        "matches_played": 0,
        "win_rate": 0.0,
        "avg_shot_speed_kmh": 0,
        "favorite_shot": "clear",
        "note": "Detailed analytics require GPU backend with trained models",
    }

# ─── Camera / CV Stubs ───

@app.get("/api/v1/camera/model-info")
async def model_info():
    return {
        "models": {
            "player_detection": {"type": "YOLOv8m", "status": "requires_gpu_backend"},
            "shuttlecock_tracking": {"type": "DeepSORT", "status": "requires_gpu_backend"},
            "shot_classification": {"type": "BiLSTM-Attention", "status": "requires_gpu_backend"},
            "court_calibration": {"type": "Homography", "status": "requires_gpu_backend"},
        },
        "pipeline": "Serverless mode — connect GPU backend for full CV analysis",
        "version": "2.0.0-serverless",
    }

@app.post("/api/v1/camera/analyze-frame")
@app.post("/api/v1/camera/analyze-video")
@app.post("/api/v1/camera/analyze-url")
async def cv_stub():
    return {
        "error": "Video analysis requires GPU backend (OpenCV + YOLO + DeepSORT)",
        "suggestion": "Deploy GPU backend on Railway/Render/AWS and set VITE_API_URL in Vercel env vars",
        "available_on_vercel": ["auth", "matches", "players", "analytics"],
    }

# ─── Chatbot Stub ───

@app.post("/api/v1/chat/message")
async def chat_message():
    return {
        "response": "BadmintonVision AI chatbot requires the full backend with ML models. Currently running in serverless mode.",
        "available_commands": ["/help", "/stats", "/model-info"],
    }

# ─── Health & Root ───

@app.get("/")
async def root():
    return {
        "message": "BadmintonVision AI Backend",
        "version": "2.0.0",
        "environment": "vercel-serverless",
        "endpoints": {
            "auth": "/api/v1/auth/",
            "matches": "/api/v1/matches",
            "players": "/api/v1/players",
            "analytics": "/api/v1/analytics/summary",
            "camera": "/api/v1/camera/model-info",
            "health": "/health",
            "docs": "/docs",
        },
    }

@app.get("/health")
async def health():
    return {"status": "ok", "serverless": True, "platform": "vercel"}
