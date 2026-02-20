"""
BadmintonVision CV Engine v2
============================
Production-grade badminton analysis engine powered by modular ML models.

Supports:
  - Single frame analysis (base64 or raw)
  - Video file upload analysis
  - RTSP / HTTP video stream analysis
  - Video URL analysis (YouTube / direct links)
  - WebSocket real-time streaming
"""

import cv2
import numpy as np
import asyncio
import json
import time
import base64
import tempfile
import os
import re
import logging
from datetime import datetime
from collections import deque, Counter
from typing import Optional, Dict, List, Any

from app.services.ml_models import (
    PlayerDetector, ShuttlecockDetector, PoseEstimator,
    ShotClassifier, CourtDetector, MotionAnalyzer,
    ml_models,
)
from app.websockets.connection_manager import manager

logger = logging.getLogger(__name__)


# ─── Session state ───────────────────────────────────────────────────────────

class AnalysisSession:
    """Per-session state with dedicated model instances."""

    def __init__(self, sid: str):
        self.sid = sid
        self.player_detector = PlayerDetector()
        self.shuttle_detector = ShuttlecockDetector()
        self.pose_estimator = PoseEstimator()
        self.shot_classifier = ShotClassifier()
        self.court_detector = CourtDetector()
        self.motion_analyzer = MotionAnalyzer()

        self.frame_count = 0
        self.start_time = time.time()
        self.speeds: deque = deque(maxlen=120)
        self.is_streaming = False
        self.cap: Optional[cv2.VideoCapture] = None

        self.stats = {
            'total_frames': 0,
            'player_detections': 0,
            'shuttle_detections': 0,
            'shots_classified': 0,
            'rallies': 0,
            'max_speed_kmh': 0.0,
            'avg_speed_kmh': 0.0,
            'score': [0, 0],
            'shot_distribution': {},
            'poses_detected': {},
        }


# ─── Main Analyzer ───────────────────────────────────────────────────────────

class BadmintonAnalyzer:
    """
    Production-grade badminton analysis engine using modular ML models.
    """

    def __init__(self):
        self.sessions: Dict[str, AnalysisSession] = {}
        logger.info("BadmintonAnalyzer v2 initialized")

    def _get_session(self, sid: str = 'default') -> AnalysisSession:
        if sid not in self.sessions:
            self.sessions[sid] = AnalysisSession(sid)
        return self.sessions[sid]

    # ──────────────────────────────────────────────────────────────────────
    # Frame input helpers
    # ──────────────────────────────────────────────────────────────────────

    async def analyze_base64_frame(self, b64: str, sid: str = 'default') -> dict:
        """Decode base64 frame and analyze."""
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

    # ──────────────────────────────────────────────────────────────────────
    # Core analysis pipeline
    # ──────────────────────────────────────────────────────────────────────

    async def analyze_frame(self, frame: np.ndarray, sid: str = 'default') -> dict:
        """Full analysis pipeline on a single frame."""
        s = self._get_session(sid)
        s.frame_count += 1
        s.stats['total_frames'] += 1

        h, w = frame.shape[:2]
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        fg = s.player_detector.get_foreground(frame)

        # 1. players
        player_detections = s.player_detector.detect(frame)
        players = []
        for i, det in enumerate(player_detections):
            pose = s.pose_estimator.estimate(det, h)
            side = 'near' if det.center[1] > 0.5 else 'far'
            players.append({
                'id': i + 1,
                'bbox': list(det.bbox),
                'center': list(det.center),
                'side': side,
                'pose': pose.pose,
                'pose_confidence': pose.confidence,
                'is_smashing': pose.is_smashing,
                'is_lunging': pose.is_lunging,
                'court_position': pose.court_position,
                'confidence': det.confidence,
            })
            s.stats['player_detections'] += 1
            s.stats['poses_detected'][pose.pose] = s.stats['poses_detected'].get(pose.pose, 0) + 1

        # 2. shuttlecock
        shuttle_result = s.shuttle_detector.detect(fg, gray, w, h)
        if shuttle_result:
            s.stats['shuttle_detections'] += 1

        # 3. motion
        motion = s.motion_analyzer.analyze(gray)

        # 4. shot classification
        shot = None
        if shuttle_result:
            trail = s.shuttle_detector.tracker.trail
            classification = s.shot_classifier.classify(trail, s.speeds)
            if classification:
                shot = {
                    'type': classification.shot_type,
                    'confidence': classification.confidence,
                    'trajectory_angle': classification.trajectory_angle,
                }
                s.stats['shots_classified'] += 1
                dist = s.stats['shot_distribution']
                dist[classification.shot_type] = dist.get(classification.shot_type, 0) + 1

        # 5. speed
        speed = self._calc_speed(s)

        # 6. court
        court = s.court_detector.detect(gray)

        # 7. boundary
        boundary = self._boundary_check(shuttle_result, w, h)

        elapsed = max(time.time() - s.start_time, 0.001)
        fps = s.frame_count / elapsed
        confidence = self._overall_confidence(players, shuttle_result, court, s)

        return {
            'timestamp': datetime.utcnow().isoformat(),
            'frame': s.frame_count,
            'fps': round(fps, 1),
            'resolution': {'w': w, 'h': h},
            'players': players,
            'shuttlecock': shuttle_result,
            'shot_type': shot,
            'speed_kmh': speed,
            'motion': motion,
            'court': {
                'lines_count': len(court.lines),
                'net_detected': court.net_y is not None,
                'is_valid': court.is_valid,
            },
            'boundary': boundary,
            'rally': {
                'count': s.shot_classifier.rally_count,
                'length': s.shot_classifier.rally_length,
            },
            'score': s.stats['score'],
            'confidence': round(confidence, 3),
            'stats': s.stats,
        }

    # ──────────────────────────────────────────────────────────────────────
    # Speed
    # ──────────────────────────────────────────────────────────────────────

    def _calc_speed(self, s: AnalysisSession) -> float:
        trail = list(s.shuttle_detector.tracker.trail)
        if len(trail) < 2:
            return 0.0
        a, b = trail[-2], trail[-1]
        d = ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** 0.5
        kmh = min(d * 13.4 * 30 * 3.6, 500)
        s.speeds.append(kmh)
        s.stats['max_speed_kmh'] = round(max(s.stats['max_speed_kmh'], kmh), 1)
        if s.speeds:
            s.stats['avg_speed_kmh'] = round(float(np.mean(list(s.speeds))), 1)
        return round(kmh, 1)

    # ──────────────────────────────────────────────────────────────────────
    # Boundary check
    # ──────────────────────────────────────────────────────────────────────

    def _boundary_check(self, shuttle: Optional[dict], w: int, h: int) -> Optional[dict]:
        if shuttle is None:
            return None
        if shuttle.get('height_m', 1) > 0.3:
            return None
        p = shuttle['position']
        inside = 0.075 <= p['x'] <= 0.925 and 0.057 <= p['y'] <= 0.943
        return {
            'decision': 'IN' if inside else 'OUT',
            'confidence': shuttle['confidence'],
            'margin': round(min(
                p['x'] - 0.075, 0.925 - p['x'],
                p['y'] - 0.057, 0.943 - p['y'],
            ), 4),
        }

    # ──────────────────────────────────────────────────────────────────────
    # Confidence
    # ──────────────────────────────────────────────────────────────────────

    def _overall_confidence(self, players, shuttle, court, s: AnalysisSession) -> float:
        c = 0.40
        if players:
            c += 0.15
        if len(players) == 2:
            c += 0.10
        if shuttle:
            c += 0.18
            if not shuttle.get('is_predicted', False):
                c += 0.05
        if court.is_valid:
            c += 0.08
        c += min(0.04, s.frame_count / 2000)
        return min(c, 0.98)

    # ──────────────────────────────────────────────────────────────────────
    # Video file analysis
    # ──────────────────────────────────────────────────────────────────────

    async def analyze_video_file(self, file_bytes: bytes, sid: str = 'default') -> dict:
        """Analyze a complete video file (uploaded bytes)."""
        with tempfile.NamedTemporaryFile(suffix='.mp4', delete=False) as f:
            f.write(file_bytes)
            tmp = f.name
        try:
            return await self._analyze_video_path(tmp, sid)
        finally:
            try:
                os.unlink(tmp)
            except Exception:
                pass

    async def analyze_video_url(self, url: str, sid: str = 'default') -> dict:
        """Analyze a video from URL (direct link, YouTube, etc.)."""
        resolved_url = self._resolve_video_url(url)
        return await self._analyze_video_path(resolved_url, sid)

    def _resolve_video_url(self, url: str) -> str:
        """Try to resolve video URLs. For YouTube, attempt yt-dlp if available."""
        # Direct video URLs
        if any(url.lower().endswith(ext) for ext in ['.mp4', '.avi', '.mov', '.mkv', '.webm']):
            return url
        # RTSP/HTTP streams
        if url.startswith('rtsp://') or url.startswith('http://') or url.startswith('https://'):
            # Try yt-dlp for YouTube URLs
            if 'youtube.com' in url or 'youtu.be' in url:
                try:
                    import subprocess
                    result = subprocess.run(
                        ['yt-dlp', '-f', 'best[height<=720]', '-g', url],
                        capture_output=True, text=True, timeout=30,
                    )
                    if result.returncode == 0 and result.stdout.strip():
                        return result.stdout.strip()
                except Exception as e:
                    logger.warning(f"yt-dlp failed: {e}, using URL directly")
            return url
        return url

    async def _analyze_video_path(self, path: str, sid: str) -> dict:
        """Analyze video from file path or URL using OpenCV."""
        loop = asyncio.get_running_loop()
        cap = await loop.run_in_executor(None, cv2.VideoCapture, path)
        if not cap.isOpened():
            return {'error': 'cannot_open_video', 'url': path}

        total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        fps = cap.get(cv2.CAP_PROP_FPS) or 30
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        duration = total / max(fps, 1)

        # Sample up to 120 frames evenly
        step = max(1, total // 120) if total > 0 else 1
        results = []
        idx = 0

        while cap.isOpened():
            ret, frame = cap.read()
            if not ret:
                break
            if idx % step == 0:
                r = await self.analyze_frame(frame, sid)
                results.append(r)
            idx += 1

        cap.release()
        s = self._get_session(sid)

        # Build summary
        shot_counts = s.stats.get('shot_distribution', {})
        total_shots = max(sum(shot_counts.values()), 1)
        shot_pcts = {k: round(v / total_shots * 100, 1) for k, v in shot_counts.items()}

        avg_conf = round(
            sum(r['confidence'] for r in results) / max(len(results), 1), 3
        )

        return {
            'video': {
                'frames': total,
                'fps': fps,
                'duration_s': round(duration, 2),
                'resolution': {'w': width, 'h': height},
                'analyzed_frames': len(results),
            },
            'summary': {
                'player_detections': s.stats['player_detections'],
                'shuttle_detections': s.stats['shuttle_detections'],
                'shots_classified': s.stats['shots_classified'],
                'max_speed_kmh': s.stats['max_speed_kmh'],
                'avg_speed_kmh': s.stats['avg_speed_kmh'],
                'shot_distribution': shot_pcts,
                'poses_detected': s.stats.get('poses_detected', {}),
                'avg_confidence': avg_conf,
                'rallies': s.shot_classifier.rally_count,
            },
            'timeline': results[-20:],  # last 20 analyzed frames
        }

    # ──────────────────────────────────────────────────────────────────────
    # Stream helpers
    # ──────────────────────────────────────────────────────────────────────

    async def start_stream(self, url: str, sid: str = 'default') -> bool:
        resolved = self._resolve_video_url(url)
        loop = asyncio.get_running_loop()
        cap = await loop.run_in_executor(None, cv2.VideoCapture, resolved)
        if not cap.isOpened():
            return False
        s = self._get_session(sid)
        s.is_streaming = True
        s.cap = cap
        return True

    def stop_stream(self, sid: str = 'default'):
        if sid in self.sessions:
            self.sessions[sid].is_streaming = False

    async def stream_to_ws(self, url: str, ws, sid: str):
        resolved = self._resolve_video_url(url)
        loop = asyncio.get_running_loop()
        cap = await loop.run_in_executor(None, cv2.VideoCapture, resolved)
        if not cap.isOpened():
            await ws.send_text(json.dumps({'error': 'cannot_open_stream'}))
            return
        s = self._get_session(sid)
        s.is_streaming = True
        fps = cap.get(cv2.CAP_PROP_FPS) or 30
        delay = 1.0 / fps
        try:
            while s.is_streaming:
                ret, frame = await loop.run_in_executor(None, cap.read)
                if not ret:
                    break
                result = await self.analyze_frame(frame, sid)
                await ws.send_text(json.dumps(result))
                await asyncio.sleep(delay)
        except Exception as e:
            logger.error(f"Stream error: {e}")
        finally:
            cap.release()
            s.is_streaming = False

    # ──────────────────────────────────────────────────────────────────────
    # Stats & reset
    # ──────────────────────────────────────────────────────────────────────

    def get_stats(self, sid: str = 'default') -> dict:
        return self._get_session(sid).stats

    def reset(self, sid: str = 'default'):
        if sid in self.sessions:
            del self.sessions[sid]

    def get_model_info(self) -> dict:
        return ml_models.get_model_info()


# Singleton
badminton_analyzer = BadmintonAnalyzer()


# ─── Legacy CVEngine (backward compat with matches.py) ──────────────────────

class CVEngine:
    def __init__(self):
        pass

    async def start_stream_processing(self, match_id: str, source_type: str, source_path: str):
        if source_type in ['file', 'url']:
            asyncio.create_task(self._process_video_source(match_id, source_path))

    async def _process_video_source(self, match_id: str, source_path: str):
        loop = asyncio.get_running_loop()
        cap = await loop.run_in_executor(None, cv2.VideoCapture, source_path)
        if not cap.isOpened():
            return
        fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
        delay = 1.0 / fps
        while cap.isOpened():
            ret, frame = await loop.run_in_executor(None, cap.read)
            if not ret:
                break
            await self.process_video_feed(match_id)
            await asyncio.sleep(delay)
        cap.release()
        await manager.broadcast(json.dumps({'type': 'status', 'data': 'Video processing complete'}), match_id)

    async def process_video_feed(self, match_id: str, frame_data: bytes = None):
        import random
        result = {
            'timestamp': datetime.utcnow().timestamp(),
            'shuttle_pos': {'x': random.uniform(0, 13.4), 'y': random.uniform(0, 6.1), 'z': random.uniform(0, 5)},
            'players': [
                {'id': 1, 'pose': 'forehand_smash', 'pos': {'x': 2.5, 'y': 3.0}},
                {'id': 2, 'pose': 'defensive_stance', 'pos': {'x': 10.5, 'y': 3.0}},
            ],
            'event': None,
        }
        if result['shuttle_pos']['z'] <= 0.05:
            is_in = self.check_boundary(result['shuttle_pos']['x'], result['shuttle_pos']['y'])
            result['event'] = 'bounce'
            result['decision'] = 'IN' if is_in else 'OUT'
            await manager.broadcast(json.dumps({'type': 'decision', 'data': result}), match_id)
        await manager.broadcast(json.dumps({'type': 'telemetry', 'data': result}), match_id)
        return result

    def check_boundary(self, x: float, y: float) -> bool:
        return 0 <= x <= 13.4 and 0 <= y <= 6.1


cv_engine = CVEngine()
