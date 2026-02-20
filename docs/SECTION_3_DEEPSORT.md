# SECTION 3 — DEEPSORT INTEGRATION CODE PLAN

## 3.1 DeepSORT Architecture

```
DeepSORT Pipeline:

  YOLO Detections (per frame)
         │
         ▼
  ┌─────────────────────────────┐
  │    Kalman Filter Predict    │ ← predict next position for each track
  └──────────┬──────────────────┘
             │
  ┌──────────▼──────────────────┐
  │   Hungarian Assignment      │ ← match predictions to detections
  │   (IoU + appearance cost)   │
  └──────────┬──────────────────┘
             │
  ┌──────────▼──────────────────┐
  │  Re-ID Embedding Match      │ ← cosine distance on CNN features
  │  (128-d appearance vector)  │
  └──────────┬──────────────────┘
             │
  ┌──────────▼──────────────────┐
  │   Kalman Filter Update      │ ← correct state with matched detection
  └──────────┬──────────────────┘
             │
             ▼
  Confirmed Tracks with persistent IDs
```

**Key components:**

1. **Kalman Filter** — 8-state `(x, y, a, h, vx, vy, va, vh)` where `a` = aspect ratio, `h` = height. Predicts next bounding box.
2. **Hungarian Algorithm** — Optimal bipartite matching between predicted tracks and new detections using combined cost matrix.
3. **Re-ID CNN** — 128-dimensional appearance embedding extracted from detection crop. Enables re-identification after occlusion.
4. **Track lifecycle** — `tentative → confirmed → deleted`. Track confirmed after 3 consecutive matches.

## 3.2 Required Dependencies

```txt
# Add to requirements.txt
deep-sort-realtime==1.3.2    # production DeepSORT wrapper
# OR for research-grade:
# git+https://github.com/nwojke/deep_sort.git

torch>=2.0.0
torchvision>=0.15.0
onnxruntime-gpu>=1.16.0
numpy>=1.24.0
scipy>=1.10.0
```

## 3.3 Integration Code

```python
# app/inference/tracker.py

import numpy as np
from typing import List, Dict, Any, Optional
from dataclasses import dataclass, field
from deep_sort_realtime.deepsort_tracker import DeepSort
from app.inference.detector import Detection

@dataclass
class Track:
    track_id: int
    class_id: int
    class_name: str
    bbox_xyxy: tuple        # (x1, y1, x2, y2)
    confidence: float
    is_confirmed: bool
    age: int                # frames since creation
    hits: int               # total matched frames
    time_since_update: int  # frames since last match
    center: tuple = field(default_factory=tuple)
    velocity: tuple = field(default_factory=lambda: (0.0, 0.0))


class DeepSORTTracker:
    """
    Multi-object tracker wrapping DeepSORT.
    Maintains separate tracker instances per object class.
    """

    def __init__(self, reid_weights: str = None, device: str = "cuda:0",
                 max_age: int = 30, n_init: int = 3,
                 max_cosine_distance: float = 0.3):
        self.device = device

        # Separate trackers per class for independent ID spaces
        self.player_tracker = DeepSort(
            max_age=max_age,
            n_init=n_init,
            max_cosine_distance=max_cosine_distance,
            max_iou_distance=0.7,
            embedder="mobilenet",          # built-in ReID model
            embedder_gpu=(device != "cpu"),
        )

        self.shuttle_tracker = DeepSort(
            max_age=15,                    # shuttle moves fast, lose quickly
            n_init=2,
            max_cosine_distance=0.5,       # shuttle looks similar everywhere
            max_iou_distance=0.5,
            embedder="mobilenet",
            embedder_gpu=(device != "cpu"),
        )

        self.racket_tracker = DeepSort(
            max_age=20,
            n_init=2,
            max_cosine_distance=0.4,
            max_iou_distance=0.6,
            embedder="mobilenet",
            embedder_gpu=(device != "cpu"),
        )

        self._trackers = {
            0: self.player_tracker,
            1: self.shuttle_tracker,
            2: self.racket_tracker,
        }
        self._class_names = {0: "player", 1: "shuttlecock", 2: "racket"}
        self._prev_tracks: Dict[int, Track] = {}

    def update(self, detections: List[Detection], frame: np.ndarray) -> List[Track]:
        """
        Update all trackers with new detections.
        Returns merged list of confirmed tracks.
        """
        all_tracks = []

        for class_id, tracker in self._trackers.items():
            # Filter detections for this class
            class_dets = [d for d in detections if d.class_id == class_id]

            # Format for deep_sort_realtime: list of ([x1,y1,w,h], conf, class)
            ds_dets = []
            for d in class_dets:
                x1, y1, x2, y2 = d.bbox_xyxy
                ds_dets.append(([x1, y1, x2 - x1, y2 - y1], d.confidence, d.class_name))

            # Update tracker
            raw_tracks = tracker.update_tracks(ds_dets, frame=frame)

            for rt in raw_tracks:
                if not rt.is_confirmed():
                    continue
                ltrb = rt.to_ltrb()  # [x1, y1, x2, y2]
                tid = rt.track_id

                # Compute velocity from previous frame
                center = ((ltrb[0] + ltrb[2]) / 2, (ltrb[1] + ltrb[3]) / 2)
                velocity = (0.0, 0.0)
                prev_key = (class_id, tid)
                if prev_key in self._prev_tracks:
                    pc = self._prev_tracks[prev_key].center
                    velocity = (center[0] - pc[0], center[1] - pc[1])

                track = Track(
                    track_id=tid,
                    class_id=class_id,
                    class_name=self._class_names[class_id],
                    bbox_xyxy=tuple(ltrb),
                    confidence=rt.det_conf if rt.det_conf else 0.5,
                    is_confirmed=True,
                    age=rt.age,
                    hits=rt.hits,
                    time_since_update=rt.time_since_update,
                    center=center,
                    velocity=velocity,
                )
                all_tracks.append(track)
                self._prev_tracks[prev_key] = track

        return all_tracks

    def reset(self):
        for tracker in self._trackers.values():
            tracker.delete_all_tracks()
        self._prev_tracks.clear()
```

## 3.4 Player ID Consistency

```python
# Strategies for maintaining consistent player IDs across a match:

# 1. Court-side assignment (near/far)
def assign_player_sides(tracks: List[Track], net_y: float) -> Dict[int, str]:
    """
    After tracking, assign 'near'/'far' based on position relative to net.
    Even if IDs swap, court side remains consistent.
    """
    sides = {}
    for t in tracks:
        if t.class_name != "player":
            continue
        cy = t.center[1]
        sides[t.track_id] = "near" if cy > net_y else "far"
    return sides

# 2. Appearance feature caching
# DeepSORT stores a gallery of ReID embeddings per track.
# Max gallery size = 100 (configurable via max_age).
# After 30 frames of occlusion, track is deleted and re-created.
# To extend: increase max_age to 60+ for badminton (rallies can be long).

# 3. Jersey color matching (optional enhancement)
def extract_dominant_color(crop: np.ndarray) -> tuple:
    """HSV histogram peak for jersey color."""
    hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV)
    hist = cv2.calcHist([hsv], [0], None, [18], [0, 180])
    dominant_hue = int(np.argmax(hist)) * 10
    return dominant_hue
```

## 3.5 Shuttle Trajectory Persistence

```python
class ShuttleTrajectoryManager:
    """
    Maintains shuttle trajectory across brief tracking losses.
    Uses Kalman prediction to bridge gaps.
    """

    def __init__(self, max_gap_frames: int = 8):
        self.max_gap = max_gap_frames
        self.trail: list = []           # [(x, y, frame_idx), ...]
        self.gap_count: int = 0
        self.kalman = cv2.KalmanFilter(4, 2)
        self._init_kalman()
        self.active = False

    def update(self, shuttle_track: Optional[Track], frame_idx: int):
        if shuttle_track is not None:
            cx, cy = shuttle_track.center
            self.trail.append((cx, cy, frame_idx))
            if len(self.trail) > 120:
                self.trail = self.trail[-120:]
            self._kalman_correct(cx, cy)
            self.gap_count = 0
            self.active = True
            return (cx, cy)
        else:
            self.gap_count += 1
            if self.gap_count <= self.max_gap and self.active:
                pred = self._kalman_predict()
                self.trail.append((pred[0], pred[1], frame_idx))
                return pred
            if self.gap_count > self.max_gap:
                self.active = False
            return None

    def get_trail(self, last_n: int = 30) -> list:
        return [(x, y) for x, y, _ in self.trail[-last_n:]]

    def _init_kalman(self):
        self.kalman.measurementMatrix = np.eye(2, 4, dtype=np.float32)
        self.kalman.transitionMatrix = np.array([
            [1, 0, 1, 0],
            [0, 1, 0, 1],
            [0, 0, 1, 0],
            [0, 0, 0, 1],
        ], np.float32)
        self.kalman.processNoiseCov = np.eye(4, dtype=np.float32) * 0.05

    def _kalman_correct(self, x, y):
        self.kalman.correct(np.array([[x], [y]], dtype=np.float32))

    def _kalman_predict(self):
        p = self.kalman.predict()
        return (float(p[0][0]), float(p[1][0]))
```

## 3.6 Handling Occlusion

| Scenario | Solution |
|----------|----------|
| Player behind net post | ReID embedding gallery (cosine similarity < 0.3 thresholds re-association) |
| Shuttle behind player | Kalman prediction bridges up to 8 frames of loss |
| Both players overlap | IoU cascade matching + appearance features differentiate |
| Camera motion | Background motion compensation (optional: global flow subtraction) |
| Fast shuttle (motion blur) | Lower IoU threshold (0.3) for shuttle tracker, rely more on Kalman |

## 3.7 Integration into cv_engine.py

```python
# Replace the existing per-session model creation with tracker-aware sessions:

class AnalysisSessionV3:
    def __init__(self, sid: str, pipeline: InferencePipeline):
        self.sid = sid
        self.pipeline = pipeline
        self.frame_count = 0
        self.shuttle_mgr = ShuttleTrajectoryManager(max_gap_frames=8)
        self.player_sides: Dict[int, str] = {}

    async def process_frame(self, frame: np.ndarray) -> dict:
        self.frame_count += 1
        result = await self.pipeline.run(frame, self)

        # Post-process: assign sides, update trajectory
        player_tracks = [t for t in result["tracks"] if t.class_id == 0]
        shuttle_tracks = [t for t in result["tracks"] if t.class_id == 1]

        net_y = self.pipeline.court.net_y or (frame.shape[0] / 2)
        self.player_sides = assign_player_sides(player_tracks, net_y)

        shuttle_pos = self.shuttle_mgr.update(
            shuttle_tracks[0] if shuttle_tracks else None,
            self.frame_count,
        )

        return self._format(result, shuttle_pos)
```

## 3.8 Performance Benchmarks

| Component | Time (GPU) | Time (CPU) |
|-----------|-----------|-----------|
| YOLOv8m inference (1280px) | 8-12ms | 80-150ms |
| DeepSORT ReID embedding | 2-3ms | 15-25ms |
| DeepSORT matching + Kalman | 0.5-1ms | 0.5-1ms |
| **Total detection + tracking** | **~15ms** | **~180ms** |
| Target FPS | 60+ FPS | 5-6 FPS |
