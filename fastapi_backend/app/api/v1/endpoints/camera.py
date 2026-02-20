from fastapi import APIRouter, WebSocket, WebSocketDisconnect, UploadFile, File
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import Optional
import json
import asyncio

from app.services.cv_engine import badminton_analyzer

router = APIRouter()


class FrameRequest(BaseModel):
    frame: str  # base64-encoded JPEG
    session_id: Optional[str] = "default"


class StreamRequest(BaseModel):
    url: str
    session_id: Optional[str] = "default"


class VideoUrlRequest(BaseModel):
    url: str
    session_id: Optional[str] = "default"


@router.post("/analyze-frame")
async def analyze_frame(req: FrameRequest):
    """Analyze a single base64-encoded video frame."""
    return await badminton_analyzer.analyze_base64_frame(req.frame, req.session_id)


@router.post("/start-stream")
async def start_stream(req: StreamRequest):
    """Start analyzing an RTSP / HTTP video stream."""
    ok = await badminton_analyzer.start_stream(req.url, req.session_id)
    if ok:
        return {"status": "started", "session_id": req.session_id}
    return JSONResponse(status_code=400, content={"error": "Failed to open stream URL"})


@router.post("/stop-stream")
async def stop_stream(session_id: str = "default"):
    badminton_analyzer.stop_stream(session_id)
    return {"status": "stopped"}


@router.post("/analyze-video")
async def analyze_video(file: UploadFile = File(...)):
    """Upload and analyze a complete video file."""
    contents = await file.read()
    result = await badminton_analyzer.analyze_video_file(contents)
    return result


@router.post("/analyze-url")
async def analyze_video_url(req: VideoUrlRequest):
    """Analyze a video from URL (YouTube, direct link, RTSP, etc.)."""
    result = await badminton_analyzer.analyze_video_url(req.url, req.session_id)
    if 'error' in result:
        return JSONResponse(status_code=400, content=result)
    return result


@router.get("/stats/{session_id}")
async def get_stats(session_id: str = "default"):
    return badminton_analyzer.get_stats(session_id)


@router.get("/model-info")
async def get_model_info():
    """Return information about loaded ML models."""
    return badminton_analyzer.get_model_info()


@router.post("/reset/{session_id}")
async def reset_session(session_id: str = "default"):
    badminton_analyzer.reset(session_id)
    return {"status": "reset"}


@router.websocket("/ws/{session_id}")
async def camera_ws(websocket: WebSocket, session_id: str):
    """
    WebSocket for real-time camera analysis.

    Client sends:
      { "type": "frame", "data": "<base64>" }
      { "type": "stream_url", "url": "rtsp://..." }
      { "type": "stop" }

    Server replies with analysis JSON per frame.
    """
    await websocket.accept()
    try:
        while True:
            raw = await websocket.receive_text()
            msg = json.loads(raw)

            if msg.get("type") == "frame":
                result = await badminton_analyzer.analyze_base64_frame(
                    msg["data"], session_id
                )
                await websocket.send_text(json.dumps(result))

            elif msg.get("type") == "stream_url":
                asyncio.create_task(
                    badminton_analyzer.stream_to_ws(msg["url"], websocket, session_id)
                )

            elif msg.get("type") == "stop":
                badminton_analyzer.stop_stream(session_id)

    except WebSocketDisconnect:
        badminton_analyzer.stop_stream(session_id)
    except Exception:
        badminton_analyzer.stop_stream(session_id)
