# SECTION 7 — BENCHMARKING & ACCURACY STRATEGY

## 7.1 Evaluation Metrics by Task

### Detection (YOLOv8)

| Metric | Formula | Target |
|--------|---------|--------|
| **mAP@50** | Mean AP at IoU ≥ 0.50 | > 0.92 |
| **mAP@50:95** | Mean AP at IoU=[0.50:0.95:0.05] averaged | > 0.70 |
| **Precision** | TP / (TP + FP) | > 0.90 |
| **Recall** | TP / (TP + FN) | > 0.88 |
| **F1** | 2 × (P × R) / (P + R) | > 0.89 |
| **Inference FPS** | Frames processed per second | > 60 (GPU) |

Per-class targets:
```
player:       mAP50 > 0.95,  mAP50-95 > 0.82
shuttlecock:  mAP50 > 0.85,  mAP50-95 > 0.55
racket:       mAP50 > 0.90,  mAP50-95 > 0.70
```

### Tracking (DeepSORT)

| Metric | Description | Target |
|--------|-------------|--------|
| **MOTA** | Multi-Object Tracking Accuracy = 1 − (FN + FP + IDSW) / GT | > 85% |
| **IDF1** | ID F1-score: measures identity preservation | > 90% |
| **IDSW** | Identity switches per sequence | < 5 per rally |
| **MT** | Mostly Tracked: tracks covering > 80% of GT | > 90% |
| **ML** | Mostly Lost: tracks covering < 20% of GT | < 5% |
| **FPS** | Including tracking overhead | > 45 (GPU) |

```
MOTA = 1 - (FN + FP + IDSW) / GT_detections

IDF1 = 2 × IDTP / (2 × IDTP + IDFP + IDFN)
  where IDTP = correctly ID-associated detections
```

### Pose Estimation

| Metric | Description | Target |
|--------|-------------|--------|
| **PCK@0.2** | % of keypoints within 20% of head size | > 85% |
| **OKS AP** | Object Keypoint Similarity Average Precision | > 0.75 |
| **Mean Per-Joint Error** | Average pixel distance per keypoint | < 15px |

### Shot Classification (LSTM)

| Metric | Description | Target |
|--------|-------------|--------|
| **Accuracy** | Overall correct predictions | > 93% |
| **Macro F1** | F1 averaged across all 7 shot types | > 0.90 |
| **Per-class Recall** | Recall for each shot type | > 0.85 for all |
| **Top-2 Accuracy** | Correct in top 2 predictions | > 98% |

## 7.2 mAP Calculation Explained

```
Step 1: For each class, rank all detections by confidence (descending)

Step 2: Match each detection to ground truth using IoU threshold
        - Detection matches GT if IoU ≥ threshold AND GT not already matched
        - Matched → TP, Unmatched detection → FP, Unmatched GT → FN

Step 3: Compute Precision-Recall curve
        For each detection (in confidence order):
          Precision = cumulative_TP / (cumulative_TP + cumulative_FP)
          Recall    = cumulative_TP / total_GT

Step 4: Average Precision = area under PR curve (11-point interpolation)
        AP = (1/11) × Σ max(Precision at Recall ≥ r) for r ∈ {0, 0.1, ..., 1.0}

Step 5: mAP = mean of AP across all classes
        mAP@50 uses IoU ≥ 0.50
        mAP@50:95 averages over IoU thresholds [0.50, 0.55, ..., 0.95]
```

## 7.3 Confusion Matrix Interpretation for Shot Classification

```
Expected confusion patterns:

High confusion pairs (need extra training data):
  - smash ↔ clear         (both high trajectory, differ in speed)
  - drop ↔ net_shot       (both short, differ in origin position)
  - drive ↔ cross_court   (both flat, differ in lateral displacement)
  - lob ↔ clear           (both high arc, differ in speed/distance)

Low confusion (distinctive signatures):
  - smash vs net_shot     (extreme speed difference)
  - clear vs net_shot     (extreme trajectory difference)

Mitigation:
  1. Add speed as primary discriminator for smash vs clear
  2. Add player position (near/far court) for drop vs net
  3. Add lateral displacement for drive vs cross_court
```

## 7.4 Ablation Testing Strategy

```
Ablation Study Plan:

1. Detection backbone:
   YOLOv8n vs YOLOv8s vs YOLOv8m vs YOLOv8l
   Measure: mAP vs FPS tradeoff

2. Input resolution:
   640 vs 960 vs 1280 vs 1920
   Measure: shuttle mAP (small object sensitivity)

3. Tracker type:
   SORT vs DeepSORT vs ByteTrack vs BoT-SORT
   Measure: MOTA, IDF1, IDSW

4. LSTM features:
   a) Shuttle-only features (6D)
   b) + Player pose (11D)
   c) + Motion features (13D)
   Measure: Shot accuracy improvement per feature group

5. LSTM architecture:
   LSTM vs GRU vs Transformer (small)
   1-layer vs 2-layer
   Unidirectional vs Bidirectional
   Measure: Accuracy, latency, parameter count

6. Sequence length:
   10 vs 15 vs 20 vs 30 frames
   Measure: Accuracy (diminishing returns expected after 20)

7. Court calibration:
   No calibration vs 4-point vs 8-point
   Measure: IN/OUT accuracy, speed error
```

## 7.5 Overfitting Detection

```
Indicators:
  1. Train accuracy >> Val accuracy by > 5%
  2. Val loss increasing while train loss decreasing
  3. Same predictions for different input sequences
  4. Per-class val accuracy variance > 15%

Prevention:
  1. Dropout (0.3 LSTM, 0.2 FC)
  2. Label smoothing (0.05)
  3. Weight decay (1e-4)
  4. Early stopping (patience=20)
  5. Data augmentation (time-shift, speed perturbation)
  6. Gradient clipping (max_norm=1.0)

Monitoring:
  - Plot train/val loss curves every 5 epochs
  - Track per-class accuracy independently
  - Monitor gradient norm distribution
```

## 7.6 Model Versioning Strategy

```
models/
├── registry.json              # version manifest
├── v1.0.0/
│   ├── yolov8m_badminton.onnx
│   ├── lstm_shot_classifier.pt
│   ├── deepsort_reid.onnx
│   └── metadata.json          # training date, dataset version, metrics
├── v1.1.0/
│   └── ...
└── v2.0.0/
    └── ...

# registry.json
{
  "active": "v1.1.0",
  "models": {
    "v1.0.0": {
      "date": "2025-06-01",
      "dataset": "badminton_v1",
      "metrics": {
        "yolo_mAP50": 0.91,
        "lstm_accuracy": 0.89,
        "tracking_MOTA": 0.82
      }
    },
    "v1.1.0": {
      "date": "2025-07-15",
      "dataset": "badminton_v2",
      "metrics": {
        "yolo_mAP50": 0.94,
        "lstm_accuracy": 0.93,
        "tracking_MOTA": 0.87
      },
      "changelog": "Added 2000 shuttle images, retrained LSTM with pose features"
    }
  }
}

# Model promotion flow:
#   Train → Validate → Shadow test (run in parallel with active) →
#   A/B test (5% traffic) → Canary (25%) → Full rollout
```

## 7.7 Benchmark Execution Script

```python
# scripts/benchmark.py

import time
import numpy as np
from app.inference.detector import YOLODetector
from app.inference.tracker import DeepSORTTracker

def benchmark_detection(detector, num_frames=500):
    """Benchmark detection latency and throughput."""
    frame = np.random.randint(0, 255, (1080, 1920, 3), dtype=np.uint8)
    
    # Warmup
    for _ in range(10):
        detector.detect(frame)
    
    # Benchmark
    latencies = []
    for _ in range(num_frames):
        t0 = time.perf_counter()
        detector.detect(frame)
        latencies.append((time.perf_counter() - t0) * 1000)
    
    return {
        "mean_ms": round(np.mean(latencies), 2),
        "p50_ms": round(np.percentile(latencies, 50), 2),
        "p95_ms": round(np.percentile(latencies, 95), 2),
        "p99_ms": round(np.percentile(latencies, 99), 2),
        "fps": round(1000 / np.mean(latencies), 1),
    }
```
