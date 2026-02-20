# SECTION 1 — FULL BACKEND ARCHITECTURE REDESIGN

## 1.1 New Backend Folder Structure

```
fastapi_backend/
├── app/
│   ├── main.py                          # FastAPI app, lifespan, middleware
│   ├── api/
│   │   └── v1/
│   │       ├── endpoints/
│   │       │   ├── auth.py
│   │       │   ├── camera.py            # frame/video/ws endpoints
│   │       │   ├── analytics.py
│   │       │   ├── matches.py
│   │       │   ├── players.py
│   │       │   ├── calibration.py       # NEW: homography calibration
│   │       │   └── model_admin.py       # NEW: model version CRUD
│   │       └── deps.py                  # dependency injection
│   ├── core/
│   │   ├── config.py                    # pydantic Settings
│   │   ├── database.py                  # async SQLAlchemy engine
│   │   ├── security.py                  # JWT, bcrypt
│   │   ├── events.py                    # NEW: startup/shutdown hooks
│   │   └── gpu.py                       # NEW: device selection logic
│   ├── models/                          # SQLAlchemy ORM
│   │   ├── user.py
│   │   ├── match.py
│   │   ├── rally.py                     # NEW
│   │   ├── shot_event.py                # NEW
│   │   ├── player_tracking.py           # NEW
│   │   ├── calibration.py              # NEW
│   │   └── model_registry.py           # NEW
│   ├── schemas/                         # Pydantic v2 schemas
│   │   ├── user.py
│   │   ├── match.py
│   │   ├── analysis.py                  # NEW: frame result schema
│   │   ├── calibration.py              # NEW
│   │   └── tracking.py                 # NEW
│   ├── inference/                       # NEW: ML inference layer
│   │   ├── __init__.py
│   │   ├── model_registry.py           # singleton model loader
│   │   ├── detector.py                 # YOLOv8 wrapper
│   │   ├── tracker.py                  # DeepSORT wrapper
│   │   ├── pose.py                     # RTMPose / MediaPipe
│   │   ├── shot_classifier.py          # LSTM inference
│   │   ├── court.py                    # homography module
│   │   ├── pipeline.py                 # orchestrator
│   │   └── onnx_runtime.py            # ONNX/TRT backend
│   ├── services/                        # business logic
│   │   ├── cv_engine.py                # session manager (thin)
│   │   ├── analytics_engine.py
│   │   ├── rally_detector.py           # NEW
│   │   ├── speed_calculator.py         # NEW: calibrated speed
│   │   └── heatmap_generator.py        # NEW
│   ├── workers/                         # NEW: async background
│   │   ├── __init__.py
│   │   ├── video_processor.py          # Celery/asyncio video task
│   │   └── batch_analyzer.py           # offline batch analysis
│   └── websockets/
│       └── connection_manager.py
├── models/                              # NEW: model weights dir
│   ├── yolov8_badminton.onnx
│   ├── deepsort_reid.onnx
│   ├── lstm_shot_classifier.pt
│   └── rtmpose_body.onnx
├── calibrations/                        # NEW: saved court calibrations
│   └── court_001.json
├── requirements.txt
├── Dockerfile
├── docker-compose.yml
└── .env
```

## 1.2 Service Layer Breakdown

```
Request Flow:

  HTTP/WS Request
       │
       ▼
  FastAPI Router (camera.py)
       │
       ▼
  CVEngine.analyze_frame(frame, session_id)     ← thin orchestrator
       │
       ├──► InferencePipeline.run(frame)         ← ML orchestration
       │        ├── YOLODetector.detect(frame)
       │        ├── DeepSORTTracker.update(detections)
       │        ├── PoseEstimator.estimate(crops)
       │        ├── CourtCalibrator.transform(points)
       │        ├── SpeedCalculator.compute(trail)
       │        └── LSTMClassifier.classify(sequence)
       │
       ├──► RallyDetector.update(shot_event)     ← business logic
       ├──► HeatmapGenerator.update(positions)
       └──► AnalyticsEngine.aggregate(stats)
              │
              ▼
          DB Write (async)
```

## 1.3 ML Inference Orchestration

```python
# app/inference/pipeline.py

import asyncio
import time
import numpy as np
from typing import Dict, Any, Optional
from app.inference.model_registry import registry
from app.inference.detector import YOLODetector
from app.inference.tracker import DeepSORTTracker
from app.inference.pose import PoseEstimator
from app.inference.shot_classifier import LSTMShotClassifier
from app.inference.court import CourtCalibrator

class InferencePipeline:
    """
    Orchestrates all ML models in correct dependency order.
    Thread-safe. Stateless per call (state lives in session).
    """

    def __init__(self):
        self.detector: YOLODetector = registry.get("yolo_detector")
        self.tracker: DeepSORTTracker = registry.get("deepsort_tracker")
        self.pose: PoseEstimator = registry.get("pose_estimator")
        self.shot_cls: LSTMShotClassifier = registry.get("lstm_classifier")
        self.court: CourtCalibrator = registry.get("court_calibrator")

    async def run(self, frame: np.ndarray, session: "AnalysisSession") -> Dict[str, Any]:
        t0 = time.perf_counter()

        # Stage 1: Detection (YOLOv8) — ~5ms on GPU
        detections = self.detector.detect(frame)
        # detections: List[Detection(class_id, bbox_xyxy, confidence)]

        # Stage 2: Tracking (DeepSORT) — ~2ms
        tracks = self.tracker.update(detections, frame)
        # tracks: List[Track(track_id, bbox, class_id)]

        player_tracks = [t for t in tracks if t.class_id == 0]
        shuttle_tracks = [t for t in tracks if t.class_id == 1]

        # Stage 3: Pose Estimation — ~4ms per player
        poses = []
        for pt in player_tracks[:2]:
            crop = self._crop(frame, pt.bbox)
            kps = self.pose.estimate(crop)
            poses.append({"track_id": pt.track_id, "keypoints": kps})

        # Stage 4: Court Transform — ~0.1ms
        world_positions = {}
        if self.court.is_calibrated:
            for pt in player_tracks:
                feet = self._feet_point(pt.bbox)
                world_positions[pt.track_id] = self.court.pixel_to_court(feet)
            for st in shuttle_tracks:
                center = self._center(st.bbox)
                world_positions[f"shuttle_{st.track_id}"] = self.court.pixel_to_court(center)

        # Stage 5: Shot Classification (LSTM) — ~1ms
        shot = None
        if shuttle_tracks:
            session.append_shuttle_frame(shuttle_tracks[0], poses)
            if session.has_full_sequence():
                shot = self.shot_cls.classify(session.get_sequence())

        elapsed_ms = (time.perf_counter() - t0) * 1000
        return {
            "detections": detections,
            "tracks": tracks,
            "poses": poses,
            "world_positions": world_positions,
            "shot": shot,
            "inference_ms": round(elapsed_ms, 1),
        }

    def _crop(self, frame, bbox):
        x1, y1, x2, y2 = map(int, bbox)
        return frame[max(0,y1):y2, max(0,x1):x2]

    def _feet_point(self, bbox):
        x1, y1, x2, y2 = bbox
        return ((x1 + x2) / 2, y2)

    def _center(self, bbox):
        x1, y1, x2, y2 = bbox
        return ((x1 + x2) / 2, (y1 + y2) / 2)
```

## 1.4 Async Frame Processing Pipeline

```python
# app/services/cv_engine.py (v3 — thin session manager)

import asyncio
import numpy as np
from collections import deque
from typing import Dict, Optional
from app.inference.pipeline import InferencePipeline

class AnalysisSession:
    def __init__(self, sid: str):
        self.sid = sid
        self.frame_count = 0
        self.shuttle_sequence: deque = deque(maxlen=20)  # for LSTM
        self.player_heatmaps: Dict[int, list] = {}
        self.rally_state = RallyState()
        self.speed_history: deque = deque(maxlen=300)

    def append_shuttle_frame(self, track, poses):
        self.shuttle_sequence.append({
            "position": track.center,
            "velocity": track.velocity,
            "poses": poses,
        })

    def has_full_sequence(self) -> bool:
        return len(self.shuttle_sequence) >= 20

    def get_sequence(self) -> np.ndarray:
        # shape: (20, feature_dim)
        return np.array([self._extract_features(f) for f in self.shuttle_sequence])

    def _extract_features(self, frame_data) -> list:
        # shuttle_vx, shuttle_vy, shuttle_ax, shuttle_ay, dist_to_net, + keypoints
        return [...]  # feature vector per frame


class BadmintonAnalyzerV3:
    def __init__(self):
        self.pipeline = InferencePipeline()
        self.sessions: Dict[str, AnalysisSession] = {}

    async def analyze_frame(self, frame: np.ndarray, sid: str = "default") -> dict:
        session = self.sessions.setdefault(sid, AnalysisSession(sid))
        session.frame_count += 1

        # Run inference pipeline (may offload to thread pool for CPU models)
        result = await asyncio.get_event_loop().run_in_executor(
            None, lambda: asyncio.run(self.pipeline.run(frame, session))
        )
        return self._format_response(session, result)
```

## 1.5 Model Singleton Loading System

```python
# app/inference/model_registry.py

import torch
import logging
from typing import Dict, Any

logger = logging.getLogger(__name__)

class ModelRegistry:
    """
    Singleton registry. All models loaded once at startup.
    Supports GPU/CPU fallback.
    """
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._models = {}
            cls._instance._initialized = False
        return cls._instance

    def initialize(self, config: dict):
        if self._initialized:
            return
        device = self._select_device()

        self._models["yolo_detector"] = YOLODetector(
            weights=config["yolo_weights"],
            device=device,
            conf_thresh=0.25,
            iou_thresh=0.45,
        )
        self._models["deepsort_tracker"] = DeepSORTTracker(
            reid_weights=config["reid_weights"],
            device=device,
        )
        self._models["pose_estimator"] = PoseEstimator(
            weights=config["pose_weights"],
            device=device,
        )
        self._models["lstm_classifier"] = LSTMShotClassifier(
            weights=config["lstm_weights"],
            device=device,
        )
        self._models["court_calibrator"] = CourtCalibrator()

        self._initialized = True
        logger.info(f"All models loaded on {device}")

    def get(self, name: str):
        return self._models[name]

    def _select_device(self) -> str:
        if torch.cuda.is_available():
            name = torch.cuda.get_device_name(0)
            logger.info(f"CUDA available: {name}")
            return "cuda:0"
        logger.warning("No GPU detected, falling back to CPU")
        return "cpu"

    def get_info(self) -> Dict[str, Any]:
        return {
            name: {
                "class": type(m).__name__,
                "device": getattr(m, "device", "cpu"),
            }
            for name, m in self._models.items()
        }

registry = ModelRegistry()
```

## 1.6 GPU/CPU Fallback Design

```python
# app/core/gpu.py

import torch
import onnxruntime as ort
import logging

logger = logging.getLogger(__name__)

def get_torch_device() -> torch.device:
    if torch.cuda.is_available():
        return torch.device("cuda:0")
    return torch.device("cpu")

def get_ort_providers() -> list:
    """
    Priority order:
    1. TensorRT (if available)
    2. CUDA
    3. CPU
    """
    available = ort.get_available_providers()
    providers = []
    if "TensorrtExecutionProvider" in available:
        providers.append("TensorrtExecutionProvider")
    if "CUDAExecutionProvider" in available:
        providers.append("CUDAExecutionProvider")
    providers.append("CPUExecutionProvider")
    logger.info(f"ONNX Runtime providers: {providers}")
    return providers

def get_device_summary() -> dict:
    info = {"torch_cuda": torch.cuda.is_available()}
    if torch.cuda.is_available():
        info["gpu_name"] = torch.cuda.get_device_name(0)
        info["gpu_memory_gb"] = round(torch.cuda.get_device_properties(0).total_mem / 1e9, 1)
    info["ort_providers"] = ort.get_available_providers()
    return info
```

## 1.7 Database Schema Redesign

```python
# app/models/rally.py

from sqlalchemy import Column, Integer, Float, String, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from app.core.database import Base
from datetime import datetime

class Rally(Base):
    __tablename__ = "rallies"
    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(Integer, ForeignKey("matches.id"), index=True)
    rally_number = Column(Integer)
    start_frame = Column(Integer)
    end_frame = Column(Integer)
    start_time = Column(Float)       # seconds into video
    end_time = Column(Float)
    duration_s = Column(Float)
    num_shots = Column(Integer)
    winner_track_id = Column(Integer, nullable=True)
    end_reason = Column(String)      # point, fault, let, out
    created_at = Column(DateTime, default=datetime.utcnow)
    shots = relationship("ShotEvent", back_populates="rally")


class ShotEvent(Base):
    __tablename__ = "shot_events"
    id = Column(Integer, primary_key=True, index=True)
    rally_id = Column(Integer, ForeignKey("rallies.id"), index=True)
    match_id = Column(Integer, ForeignKey("matches.id"), index=True)
    frame_number = Column(Integer)
    timestamp_s = Column(Float)
    shot_type = Column(String)        # smash, drop, clear, drive, net_shot, lob, cross_court
    confidence = Column(Float)
    player_track_id = Column(Integer)
    shuttle_speed_kmh = Column(Float)
    shuttle_position_x = Column(Float)  # court coords (meters)
    shuttle_position_y = Column(Float)
    trajectory_angle = Column(Float)
    rally = relationship("Rally", back_populates="shots")


class PlayerFrame(Base):
    """Per-frame player tracking data for heatmap generation."""
    __tablename__ = "player_frames"
    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(Integer, ForeignKey("matches.id"), index=True)
    frame_number = Column(Integer)
    track_id = Column(Integer)
    court_x = Column(Float)           # real-world meters
    court_y = Column(Float)
    pose_keypoints = Column(JSON)     # 17 keypoints [{x,y,conf}, ...]
    pose_label = Column(String)
    speed_ms = Column(Float)


class CourtCalibration(Base):
    __tablename__ = "court_calibrations"
    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(Integer, ForeignKey("matches.id"), nullable=True)
    name = Column(String)
    pixel_points = Column(JSON)       # 4 pixel coords
    court_points = Column(JSON)       # 4 real-world coords
    homography_matrix = Column(JSON)  # 3x3 flattened
    reprojection_error = Column(Float)
    created_at = Column(DateTime, default=datetime.utcnow)
```

## 1.8 Deployment Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           LOAD BALANCER (nginx)                        │
│                        ┌──────────────────────┐                        │
│                        │   SSL / Rate Limit    │                        │
│                        └──────────┬───────────┘                        │
└───────────────────────────────────┼─────────────────────────────────────┘
                                    │
              ┌─────────────────────┼─────────────────────┐
              ▼                     ▼                     ▼
     ┌────────────────┐  ┌────────────────┐  ┌────────────────┐
     │  FastAPI Pod 1 │  │  FastAPI Pod 2 │  │  FastAPI Pod N │
     │   (GPU: T4)    │  │   (GPU: T4)    │  │   (CPU only)   │
     │                │  │                │  │                │
     │ ┌────────────┐ │  │ ┌────────────┐ │  │ ┌────────────┐ │
     │ │ModelRegistry│ │  │ │ModelRegistry│ │  │ │ModelRegistry│ │
     │ │  YOLO       │ │  │ │  YOLO       │ │  │ │  YOLO(CPU) │ │
     │ │  DeepSORT   │ │  │ │  DeepSORT   │ │  │ │  DeepSORT  │ │
     │ │  LSTM       │ │  │ │  LSTM       │ │  │ │  LSTM      │ │
     │ │  Pose       │ │  │ │  Pose       │ │  │ │  Pose      │ │
     │ └────────────┘ │  │ └────────────┘ │  │ └────────────┘ │
     └───────┬────────┘  └───────┬────────┘  └───────┬────────┘
             │                   │                   │
             └───────────────────┼───────────────────┘
                                 │
              ┌──────────────────┼───────────────────┐
              ▼                  ▼                   ▼
     ┌──────────────┐   ┌──────────────┐    ┌──────────────┐
     │  PostgreSQL   │   │    Redis     │    │     S3       │
     │  (primary)    │   │  (cache +    │    │  (videos +   │
     │               │   │   pub/sub)   │    │   weights)   │
     └──────────────┘   └──────────────┘    └──────────────┘
              │
     ┌──────────────┐
     │  Prometheus   │──► Grafana Dashboard
     └──────────────┘
```

## 1.9 WebSocket Optimized Streaming Design

```python
# Key optimizations for ws:
# 1. Server-side frame decimation (process every Nth frame)
# 2. Binary frame transfer (not base64 — 33% smaller)
# 3. Result batching (send every 3 processed results)
# 4. Back-pressure handling

@router.websocket("/ws/{session_id}")
async def camera_ws(websocket: WebSocket, session_id: str):
    await websocket.accept()
    analyzer = BadmintonAnalyzerV3()
    frame_skip = 2  # process every 2nd frame
    frame_idx = 0
    result_buffer = []

    try:
        while True:
            data = await websocket.receive_bytes()  # raw JPEG bytes
            frame_idx += 1
            if frame_idx % frame_skip != 0:
                continue

            arr = np.frombuffer(data, np.uint8)
            frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
            if frame is None:
                continue

            result = await analyzer.analyze_frame(frame, session_id)
            result_buffer.append(result)

            if len(result_buffer) >= 1:
                # msgpack is 2-4x smaller than JSON
                import msgpack
                packed = msgpack.packb(result_buffer)
                await websocket.send_bytes(packed)
                result_buffer.clear()

    except WebSocketDisconnect:
        analyzer.cleanup(session_id)
```

## 1.10 Failure Handling Strategy

| Failure Mode | Detection | Recovery |
|-------------|-----------|----------|
| GPU OOM | `torch.cuda.OutOfMemoryError` | Reduce batch to 1, halve resolution, fallback to CPU |
| Model load fail | Registry init exception | Serve 503, retry with exponential backoff |
| Frame decode fail | `cv2.imdecode → None` | Skip frame, log, continue stream |
| WebSocket drop | `WebSocketDisconnect` | Cleanup session, release GPU memory |
| DB write fail | SQLAlchemy exception | Buffer to Redis, retry queue |
| Inference timeout | asyncio.wait_for > 500ms | Skip frame, log latency spike |

## 1.11 Scalability Roadmap

| Phase | Timeline | Changes |
|-------|----------|---------|
| v3.0 | Month 1-2 | YOLOv8 + DeepSORT + LSTM on single GPU server |
| v3.1 | Month 3 | PostgreSQL migration, Redis caching, Docker compose |
| v3.2 | Month 4-5 | ONNX/TensorRT optimization, batch inference |
| v3.3 | Month 6 | Kubernetes deployment, auto-scaling, model A/B testing |
| v4.0 | Month 8+ | Multi-camera support, 3D reconstruction, transformer models |
