from typing import Annotated, List, Any
from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import shutil
import os

from app.core.database import get_db
from app.api.deps import get_current_user
from app.models.match import Match, MatchEvent
from app.schemas.match import MatchCreate, MatchResponse, MatchEventCreate
from app.models.user import User
from app.websockets.connection_manager import manager
from app.services.cv_engine import cv_engine
import json

router = APIRouter()

@router.get("/", response_model=List[MatchResponse])
async def read_matches(
    db: Annotated[AsyncSession, Depends(get_db)],
    skip: int = 0,
    limit: int = 100,
):
    result = await db.execute(select(Match).offset(skip).limit(limit))
    return result.scalars().all()

@router.post("/", response_model=MatchResponse)
async def create_match(
    match_in: MatchCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: User = Depends(get_current_user),
):
    match = Match(**match_in.model_dump())
    db.add(match)
    await db.commit()
    await db.refresh(match)
    return match

@router.get("/{match_id}", response_model=MatchResponse)
async def read_match(match_id: int, db: Annotated[AsyncSession, Depends(get_db)]):
    match = await db.get(Match, match_id)
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    return match
    
@router.post("/{match_id}/upload_video")
async def upload_video(
    match_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: User = Depends(get_current_user),
    file: UploadFile = File(...),
):
    match = await db.get(Match, match_id)
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")

    upload_dir = f"uploads/matches/{match_id}"
    os.makedirs(upload_dir, exist_ok=True)
    file_path = f"{upload_dir}/{file.filename}"
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    match.video_source_type = "file"
    match.video_source_path = file_path
    db.add(match)
    await db.commit()
    await db.refresh(match)
    
    return {"filename": file.filename, "path": file_path}

@router.post("/{match_id}/start_processing")
async def start_processing(
    match_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    match = await db.get(Match, match_id)
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    
    if match.video_source_type in ["url", "file"] and match.video_source_path:
         await cv_engine.start_stream_processing(str(match_id), match.video_source_type, match.video_source_path)
         return {"message": "Processing started", "source": match.video_source_path}
    elif match.video_source_type == "camera":
         return {"message": "Ready to receive camera stream via WebSocket"}
    else:
         raise HTTPException(status_code=400, detail="No valid video source configured")

@router.websocket("/{match_id}/ws")
async def websocket_endpoint(websocket: WebSocket, match_id: str):
    await manager.connect(websocket, match_id)
    try:
        while True:
            data = await websocket.receive_text()
            # If client sends data (e.g., coach override, or simple pong)
            # For simulation, we might trigger a "process_frame" if we receive metadata
            # await cv_engine.process_video_feed(match_id)
            pass
    except WebSocketDisconnect:
        manager.disconnect(websocket, match_id)
