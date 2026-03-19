"""
Vercel Serverless Function Entry Point
=======================================
Self-contained FastAPI app for Vercel serverless.
"""

from fastapi import FastAPI, HTTPException, Body
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Optional
import os
import json
import hashlib
import time

# Attempt to import OpenAI safely
try:
    from openai import OpenAI
    HAS_OPENAI = True
except ImportError:
    HAS_OPENAI = False

app = FastAPI(title="BadmintonVision API", version="2.0.0")

# CORS — allow all on Vercel
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Models ───
class ChatRequest(BaseModel):
    query: str
    match_id: Optional[int] = None

class RegisterRequest(BaseModel):
    email: str
    password: str
    full_name: str = ""
    role: str = "viewer"

class LoginRequest(BaseModel):
    username: str
    password: str

# ─── Chatbot Logic ───

NVIDIA_KEY = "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"

@app.post("/api/v1/chat/message")
async def chat_message(req: ChatRequest):
    if not HAS_OPENAI:
        return {"response": "Error: OpenAI library not installed in serverless environment. Check requirements.txt."}

    client = OpenAI(
        base_url="https://integrate.api.nvidia.com/v1",
        api_key=NVIDIA_KEY
    )

    async def generate_response():
        try:
            completion = client.chat.completions.create(
                model="google/gemma-2-27b-it",
                messages=[
                    {"role": "user", "content": f"Instruction: You are a specialized Badminton AI Coach. You are 'fully for game' - provide perfect and highly detailed technical analysis. Be professional and encouraging. Ask: {req.query}"}
                ],
                temperature=0.2,
                top_p=0.7,
                max_tokens=1024,
                stream=True
            )
            
            for chunk in completion:
                if chunk.choices and chunk.choices[0].delta.content is not None:
                    yield chunk.choices[0].delta.content
        except Exception as e:
            yield f"Error from AI Engine: {str(e)}"

    return StreamingResponse(generate_response(), media_type="text/plain")

# ─── Auth Endpoints (In-memory) ───
_users = {}
_sessions = {}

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
    return {"message": "Registration successful"}

@app.post("/api/v1/auth/login")
async def login(req: LoginRequest):
    user = _users.get(req.username)
    if not user or hashlib.sha256(req.password.encode()).hexdigest() != user["password_hash"]:
        raise HTTPException(401, "Invalid credentials")
    token = hashlib.sha256(f"{req.username}{time.time()}".encode()).hexdigest()
    return {"access_token": token, "token_type": "bearer", "user": user}

@app.get("/api/v1/auth/me")
async def get_me():
    return {"email": "demo@badmintonvision.ai", "full_name": "Demo User", "role": "admin"}

# ─── Other Endpoints (Stubs) ───
@app.get("/api/v1/matches")
async def list_matches(): return []

@app.get("/api/v1/players")
async def list_players(): return []

@app.get("/api/v1/analytics/summary")
async def analytics_summary():
    return {"total_matches": 0, "model_version": "2.0.0-serverless"}

@app.get("/api/v1/camera/model-info")
async def model_info():
    return {"models": {"cv": "requires_gpu"}, "status": "serverless_stub"}

@app.post("/api/v1/camera/analyze-frame")
@app.post("/api/v1/camera/analyze-video")
@app.post("/api/v1/camera/analyze-url")
async def cv_stub(body: dict = Body(None)):
    return {
        "error": "Video analysis requires GPU backend (YOLOv8 + DeepSORT + PyTorch)",
        "suggestion": "Deploy GPU backend on AWS/GCP and set VITE_API_URL in Vercel env vars",
        "available_on_vercel": ["auth", "chatbot", "analytics"]
    }

@app.get("/")
async def root():
    return {"message": "BadmintonVision API Online", "has_openai": HAS_OPENAI}

@app.get("/health")
async def health():
    return {"status": "ok", "has_openai": HAS_OPENAI}
