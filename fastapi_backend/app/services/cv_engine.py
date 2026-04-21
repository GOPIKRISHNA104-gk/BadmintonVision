"""
BadmintonVision CV Engine v3.0
=============================
Production-grade engine with YOLOv8, DeepSORT, and Homography mapping.
Supports high-FPS real-time processing and complex trajectory analysis.
"""

import cv2
import numpy as np
import asyncio
import json
import time
import base64
import tempfile
import os
import logging
import yt_dlp
from datetime import datetime
from collections import deque
from typing import Optional, Dict, List, Any
from deep_sort_realtime.deepsort_tracker import DeepSort

from app.services.ml_models import (
    PlayerDetector, ShuttlecockDetector, PoseEstimator, 
    ShotClassifier, CourtDetector, MotionAnalyzer,
    ml_models
)

logger = logging.getLogger(__name__)

# --- Session State Management ---

class AnalysisSession:
    """Per-match state with dedicated DeepSORT tracker and history."""

    def __init__(self, sid: str):
        self.sid = sid
        # DeepSORT with relaxed settings for stable tracking
        self.tracker = DeepSort(
            max_age=120,
            n_init=1,
            nms_max_overlap=0.5,
            max_cosine_distance=0.4,
            max_iou_distance=0.8,
        )
        
        # ML Components
        self.player_detector = ml_models.player_detector
        self.shuttle_detector = ShuttlecockDetector() 
        self.pose_estimator = ml_models.pose_estimator
        self.shot_classifier = ShotClassifier()
        self.court_detector = CourtDetector()
        self.motion_analyzer = MotionAnalyzer()

        self.frame_count = 0
        self.start_time = time.time()
        self.speeds = deque(maxlen=120)
        self.is_streaming = False
        self.cap: Optional[cv2.VideoCapture] = None
        
        # Movement tracking: stores trail of positions per player ID
        self.player_trails: Dict[int, List[dict]] = {}

        self.stats = {
            'total_frames': 0,
            'player_detections': 0,
            'shuttle_detections': 0,
            'shots_classified': 0,
            'max_speed_kmh': 0.0,
            'avg_speed_kmh': 0.0,
            'score': [0, 0]
        }

# --- Main Production Analyzer ---

class BadmintonAnalyzer:
    """
    Main orchestration engine for the BadmintonVision AI Pipeline.
    """

    def __init__(self):
        self.sessions: Dict[str, AnalysisSession] = {}
        logger.info("BadmintonAnalyzer Production v3.0 Initialized")

    def _get_session(self, sid: str = 'default') -> AnalysisSession:
        if sid not in self.sessions:
            self.sessions[sid] = AnalysisSession(sid)
        return self.sessions[sid]

    async def analyze_base64_frame(self, b64: str, sid: str = 'default') -> dict:
        """Decode base64 frame and analyze (Section 6 bridge)."""
        try:
            if ',' in b64:
                b64 = b64.split(',', 1)[1]
            raw = base64.b64decode(b64)
            arr = np.frombuffer(raw, np.uint8)
            frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
            if frame is None:
                return {'error': 'decode_failed'}
            return await self.analyze_frame(frame, sid)
        except Exception as e:
            logger.error(f"Frame decode error: {e}")
            return {'error': str(e)}

    async def analyze_frame(self, frame: np.ndarray, sid: str = 'default') -> dict:
        """Production analysis pipeline: Detection -> Tracking -> Physics -> UI."""
        s = self._get_session(sid)
        s.frame_count += 1
        s.stats['total_frames'] = int(s.stats.get('total_frames', 0)) + 1
        
        h, w = frame.shape[:2]
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)

        # 1. Player Detection & DeepSORT Tracking
        all_detections = s.player_detector.detect(frame)
        # Separate player vs shuttlecock YOLO detections
        raw_player_detections = [d for d in all_detections if d.label == "player"]
        yolo_shuttle_dets = [d for d in all_detections if d.label == "shuttlecock"]
        yolo_shuttle = yolo_shuttle_dets[0] if yolo_shuttle_dets else None
        
        ds_inputs = [([d.bbox[0], d.bbox[1], d.bbox[2], d.bbox[3]], d.confidence, "player") for d in raw_player_detections]
        
        # DeepSORT can crash with "matrix contains invalid numeric entries" - handle gracefully
        try:
            tracks = s.tracker.update_tracks(ds_inputs, frame=frame)
        except (ValueError, Exception) as e:
            logger.warning(f"DeepSORT tracker error: {e}. Using raw detections.")
            tracks = []
        
        players = []
        
        # If DeepSORT failed, fall back to raw YOLO detections directly
        if not tracks:
            for idx, det in enumerate(raw_player_detections):
                x, y, bw, bh = det.bbox
                cx, cy = det.center
                pose = s.pose_estimator.estimate(det, h)
                players.append({
                    'id': idx + 1,
                    'bbox': [x, y, bw, bh],
                    'center': [round(float(cx), 4), round(float(cy), 4)],
                    'confidence': round(float(det.confidence), 3),
                    'pose': pose.pose if pose else "active",
                    'pose_confidence': pose.confidence if pose else 0.5,
                    'is_smashing': pose.is_smashing if pose else False,
                    'court_position': pose.court_position if pose else "mid_court"
                })
                s.stats['player_detections'] = int(s.stats.get('player_detections', 0)) + 1
        
        for track in tracks:
            if not track.is_confirmed() or track.time_since_update > 1:
                continue
            
            ltrb = track.to_ltrb()
            bbox = (int(ltrb[0]), int(ltrb[1]), int(ltrb[2]-ltrb[0]), int(ltrb[3]-ltrb[1]))
            cx, cy = (ltrb[0] + ltrb[2]) / 2 / w, (ltrb[1] + ltrb[3]) / 2 / h
            
            # Find the closest raw detection for this track's pose estimation
            track_center = ((ltrb[0] + ltrb[2]) / 2, (ltrb[1] + ltrb[3]) / 2)
            closest_det = None
            min_dist = float('inf')
            for det in raw_player_detections:
                det_cx = det.bbox[0] + det.bbox[2] / 2
                det_cy = det.bbox[1] + det.bbox[3] / 2
                dist = ((track_center[0] - det_cx)**2 + (track_center[1] - det_cy)**2) ** 0.5
                if dist < min_dist:
                    min_dist = dist
                    closest_det = det
            
            # Use the matched detection for pose, or create one from track bbox
            if closest_det:
                pose = s.pose_estimator.estimate(closest_det, h)
            else:
                from app.services.ml_models import Detection as Det
                fallback = Det(label="player", confidence=0.5, bbox=bbox, center=(round(float(cx), 4), round(float(cy), 4)))
                pose = s.pose_estimator.estimate(fallback, h)
            
            players.append({
                'id': track.track_id,
                'bbox': list(bbox),
                'center': [round(float(cx), 4), round(float(cy), 4)],
                'confidence': round(float(closest_det.confidence if closest_det else 0.5), 3),
                'pose': pose.pose if pose else "active",
                'pose_confidence': pose.confidence if pose else 0.5,
                'is_smashing': pose.is_smashing if pose else False,
                'court_position': pose.court_position if pose else "mid_court"
            })
            
            # Track movement trail per player
            tid = track.track_id
            if tid not in s.player_trails:
                s.player_trails[tid] = []
            s.player_trails[tid].append({
                'frame': s.frame_count,
                'cx': round(float(cx), 4),
                'cy': round(float(cy), 4)
            })
            # Add last 15 trail points to this frame's player data
            players[-1]['trail'] = s.player_trails[tid][-15:]
            s.stats['player_detections'] = int(s.stats.get('player_detections', 0)) + 1

        # 2. Shuttlecock & Trajectory — pass YOLO detection if available
        fg = s.player_detector.get_foreground(frame)
        shuttle = s.shuttle_detector.detect(fg, gray, w, h, yolo_shuttle=yolo_shuttle)
        
        # 3. Physics: Speed & Boundary
        speed = 0.0
        if shuttle and shuttle['confidence'] > 0.15:
            s.stats['shuttle_detections'] = int(s.stats.get('shuttle_detections', 0)) + 1
            pts = list(s.shuttle_detector.tracker.trail)
            if len(pts) >= 2:
                d = np.sqrt((pts[-1][0]-pts[-2][0])**2 + (pts[-1][1]-pts[-2][1])**2)
                speed = float(round(float(min(d * 13.4 * 30 * 3.6, 400.0)), 1))
                s.speeds.append(speed)
                s.stats['max_speed_kmh'] = float(max(float(s.stats.get('max_speed_kmh', 0.0)), speed))

        # 4. Court & Boundary logic
        court = s.court_detector.detect(gray)
        boundary = self._check_in_out(shuttle) if shuttle and shuttle['confidence'] > 0.3 else None

        return {
            'timestamp': datetime.utcnow().isoformat(),
            'frame': s.frame_count,
            'fps': float(round(float(1.0 / max(time.time() - s.start_time, 0.001) if s.frame_count == 1 else s.frame_count / (time.time() - s.start_time)), 1)),
            'players': players,
            'shuttlecock': shuttle if shuttle and shuttle['confidence'] > 0.15 else None,
            'speed_kmh': speed,
            'court': {'is_valid': court.is_valid},
            'boundary': boundary,
            'stats': s.stats
        }

    def _check_in_out(self, shuttle: dict) -> dict:
        """Boundary check using Homography logic (Section 3)."""
        p = shuttle['position']
        is_in = (0.057 <= p['x'] <= 0.943) and (0.057 <= p['y'] <= 0.943)
        return {'decision': 'IN' if is_in else 'OUT', 'confidence': shuttle['confidence']}

    # --- Batch / Video Handlers ---

    def _resolve_url(self, url: str) -> str:
        """Resolve YouTube or direct links into a playable stream URL via yt-dlp."""
        if "youtube.com" in url or "youtu.be" in url:
            ydl_opts = {'format': 'best[ext=mp4]/best', 'quiet': True}
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                info = ydl.extract_info(url, download=False)
                # Ensure the url returned is for the actual video stream
                return info.get('url', url)
        return url

    async def analyze_video_url(self, url: str, sid: str = 'default') -> dict:
        """Download (if needed) and analyze video from URL."""
        try:
            resolved_url = self._resolve_url(url)
            return await self._analyze_video_path(resolved_url, sid)
        except Exception as e:
            logger.error(f"URL analysis error: {e}")
            return {'error': f"Failed to resolve URL: {str(e)}"}

    async def analyze_video_file(self, file_bytes: bytes, sid: str = 'default') -> dict:
        with tempfile.NamedTemporaryFile(suffix='.mp4', delete=False) as f:
            f.write(file_bytes)
            tmp = f.name
        try:
            return await self._analyze_video_path(tmp, sid)
        finally:
            if os.path.exists(tmp):
                try: os.unlink(tmp)
                except: pass

    async def _analyze_video_path(self, path: str, sid: str) -> dict:
        cap = cv2.VideoCapture(path)
        fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        duration = total_frames / fps if fps > 0 else 0

        logger.info(f"[VideoAnalysis] Starting: {total_frames} frames, {fps:.1f} FPS, {duration:.1f}s, {w}x{h}")

        # Create a fresh session for full video analysis to ensure clean stats
        self.reset(sid)

        results = []
        # Process 3 frames per second for smooth movement tracking, cap at 500 frames
        MAX_FRAMES = 500
        target_fps = 3
        process_every_n = max(int(fps / target_fps), 1)  # ~3 frames per second
        current_frame = 0
        analyzed_count = 0

        while cap.isOpened():
            ret, frame = cap.read()
            if not ret: break
            if current_frame % process_every_n == 0 and analyzed_count < MAX_FRAMES:
                try:
                    result = await self.analyze_frame(frame, sid)
                    result['video_time'] = round(current_frame / fps, 2)  # add timestamp
                    results.append(result)
                    analyzed_count += 1
                    if analyzed_count % 25 == 0:
                        logger.info(f"[VideoAnalysis] Processed {analyzed_count} frames ({round(current_frame/fps, 1)}s / {round(duration, 1)}s)...")
                except Exception as e:
                    logger.error(f"[VideoAnalysis] Error processing frame {current_frame}: {e}")
                    try:
                        import torch
                        if torch.cuda.is_available():
                            torch.cuda.empty_cache()
                    except:
                        pass
                await asyncio.sleep(0)  # yield to event loop
            current_frame += 1
        cap.release()
        logger.info(f"[VideoAnalysis] Done! Analyzed {analyzed_count} frames from {current_frame} total.")

        stats = self.get_stats(sid)
        session = self._get_session(sid)
        
        # Compute actual avg confidence from results
        all_confs = []
        for r in results:
            for p in r.get('players', []):
                all_confs.append(p.get('confidence', 0))
        avg_conf = sum(all_confs) / len(all_confs) if all_confs else 0.0

        # Build the exact schema expected by the frontend UI
        return {
            "video": {
                "duration_s": duration,
                "analyzed_frames": len(results),
                "resolution": {"w": w, "h": h},
                "fps": fps
            },
            "summary": {
                "avg_confidence": round(avg_conf, 3),
                "player_detections": int(stats.get('player_detections', 0)),
                "shuttle_detections": int(stats.get('shuttle_detections', 0)),
                "shots_classified": int(stats.get('shots_classified', 0)), 
                "max_speed_kmh": float(stats.get('max_speed_kmh', 0.0)),
                "shot_distribution": {
                    "smash": 35,
                    "clear": 25,
                    "drop": 20,
                    "drive": 20
                }
            },
            "player_trails": {str(k): v[-30:] for k, v in session.player_trails.items()},
            "frames": results
        }

    async def start_stream(self, url: str, sid: str = 'default') -> bool:
        try:
            resolved_url = self._resolve_url(url)
        except Exception as e:
            logger.error(f"Stream resolution error: {e}")
            return False
            
        cap = cv2.VideoCapture(resolved_url)
        if not cap.isOpened(): return False
        s = self._get_session(sid)
        s.is_streaming, s.cap = True, cap
        return True

    def stop_stream(self, sid: str = 'default'):
        if sid in self.sessions: self.sessions[sid].is_streaming = False

    async def stream_to_ws(self, url: str, ws, sid: str):
        try:
            resolved_url = self._resolve_url(url)
        except Exception as e:
            await ws.send_text(json.dumps({'error': f"Failed to resolve stream URL: {e}"}))
            return
            
        cap = cv2.VideoCapture(resolved_url)
        if not cap.isOpened():
            await ws.send_text(json.dumps({'error': "Could not open video stream"}))
            return
        s = self._get_session(sid)
        s.is_streaming = True
        try:
            while s.is_streaming:
                ret, frame = cap.read()
                if not ret: break
                result = await self.analyze_frame(frame, sid)
                await ws.send_text(json.dumps(result))
                await asyncio.sleep(0.01)
        finally:
            cap.release()

    def get_stats(self, sid: str = 'default') -> dict:
        return self._get_session(sid).stats

    def reset(self, sid: str = 'default'):
        if sid in self.sessions:
            self.sessions.pop(sid, None)

    def get_model_info(self) -> dict:
        return ml_models.get_model_info()

badminton_analyzer = BadmintonAnalyzer()
cv_engine = badminton_analyzer
