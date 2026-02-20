# SECTION 2 — YOLOv8 CUSTOM TRAINING FULL CODE PLAN

## 2.1 Dataset Folder Structure

```
datasets/
├── badminton_v1/
│   ├── images/
│   │   ├── train/          # 80% — ~4000 images
│   │   │   ├── match001_frame_0001.jpg
│   │   │   ├── match001_frame_0002.jpg
│   │   │   └── ...
│   │   ├── val/            # 10% — ~500 images
│   │   └── test/           # 10% — ~500 images
│   ├── labels/
│   │   ├── train/
│   │   │   ├── match001_frame_0001.txt
│   │   │   └── ...
│   │   ├── val/
│   │   └── test/
│   └── data.yaml
```

## 2.2 YOLO Annotation Format

Each `.txt` label file contains one line per object:

```
<class_id> <x_center> <y_center> <width> <height>
```

All values are normalized to `[0.0, 1.0]` relative to image dimensions.

**Example** (`match001_frame_0001.txt`):
```
0 0.4521 0.6203 0.0891 0.2814    # player at center-left
0 0.7102 0.3451 0.0765 0.2563    # player at right
1 0.5234 0.4891 0.0082 0.0091    # shuttlecock (tiny)
2 0.4680 0.5900 0.0312 0.0845    # racket near player 1
```

Class mapping:
```
0 = player
1 = shuttlecock
2 = racket
```

## 2.3 data.yaml

```yaml
# datasets/badminton_v1/data.yaml

path: ./datasets/badminton_v1
train: images/train
val: images/val
test: images/test

nc: 3
names:
  0: player
  1: shuttlecock
  2: racket

# Class-specific anchor guidance (auto-computed by YOLOv8)
# shuttlecock is extremely small — ensure mosaic + small object augmentation
```

## 2.4 Training Command (Ultralytics CLI)

```bash
# Base training
yolo detect train \
  data=datasets/badminton_v1/data.yaml \
  model=yolov8m.pt \
  epochs=150 \
  batch=16 \
  imgsz=1280 \
  device=0 \
  workers=8 \
  project=runs/badminton \
  name=yolov8m_v1 \
  patience=30 \
  lr0=0.001 \
  lrf=0.01 \
  mosaic=1.0 \
  mixup=0.15 \
  copy_paste=0.3 \
  close_mosaic=20 \
  multi_scale=True \
  save_period=10

# Resume interrupted training
yolo detect train resume model=runs/badminton/yolov8m_v1/weights/last.pt
```

## 2.5 Python Training Script

```python
# scripts/train_yolo.py

from ultralytics import YOLO
import torch
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def train():
    # Verify GPU
    assert torch.cuda.is_available(), "CUDA required for training"
    logger.info(f"GPU: {torch.cuda.get_device_name(0)}")
    logger.info(f"VRAM: {torch.cuda.get_device_properties(0).total_mem / 1e9:.1f} GB")

    # Load pretrained YOLOv8m (medium — best accuracy/speed tradeoff)
    model = YOLO("yolov8m.pt")

    # Train
    results = model.train(
        data="datasets/badminton_v1/data.yaml",
        epochs=150,
        batch=16,
        imgsz=1280,                # higher res for small shuttlecock
        device=0,
        workers=8,
        project="runs/badminton",
        name="yolov8m_v1",

        # Learning rate
        lr0=0.001,                  # initial LR
        lrf=0.01,                   # final LR = lr0 * lrf
        warmup_epochs=5,
        warmup_bias_lr=0.01,

        # Augmentation
        mosaic=1.0,
        mixup=0.15,
        copy_paste=0.3,             # critical for small object (shuttle)
        degrees=5.0,
        translate=0.1,
        scale=0.5,
        shear=2.0,
        flipud=0.0,                 # no vertical flip (unnatural)
        fliplr=0.5,
        hsv_h=0.015,
        hsv_s=0.7,
        hsv_v=0.4,
        close_mosaic=20,            # disable mosaic last 20 epochs

        # Training config
        patience=30,
        save_period=10,
        multi_scale=True,
        cos_lr=True,                # cosine LR schedule
        overlap_mask=True,
        mask_ratio=4,

        # NMS
        iou=0.45,
        conf=0.001,                 # low conf during training for full recall
    )

    # Validate
    metrics = model.val(data="datasets/badminton_v1/data.yaml", split="test")
    logger.info(f"Test mAP50: {metrics.box.map50:.4f}")
    logger.info(f"Test mAP50-95: {metrics.box.map:.4f}")

    # Export to ONNX
    model.export(format="onnx", imgsz=1280, simplify=True, opset=17)
    logger.info("Exported to ONNX")

    return results

if __name__ == "__main__":
    train()
```

## 2.6 Hyperparameters Reference

| Parameter | Value | Rationale |
|-----------|-------|-----------|
| Model | YOLOv8m | Best accuracy/speed tradeoff for sports |
| Epochs | 150 | Sufficient with pretrained weights |
| Batch Size | 16 | Fits 8GB VRAM at 1280px |
| Image Size | 1280 | Large for small shuttle detection |
| LR (initial) | 0.001 | Standard for transfer learning |
| LR (final) | 0.00001 | lr0 × lrf = 0.001 × 0.01 |
| Warmup | 5 epochs | Gradual LR ramp |
| Patience | 30 | Early stopping tolerance |
| Mosaic | 1.0 | Full mosaic for context variety |
| Mixup | 0.15 | Mild regularization |
| Copy-Paste | 0.3 | Critical for shuttlecock augmentation |

## 2.7 Data Augmentation Strategy

```
Priority augmentations for badminton:

1. COPY-PASTE (0.3)
   - Paste shuttlecock instances onto random backgrounds
   - Addresses extreme class imbalance (shuttle is 1-2 pixels)

2. MOSAIC (1.0)
   - Combines 4 images into one
   - Provides dense, varied training samples
   - Disabled last 20 epochs (close_mosaic=20) for fine detail learning

3. SCALE (0.5)
   - Random resize ±50%
   - Handles varying camera distances

4. HSV AUGMENTATION
   - H: ±0.015 (slight hue shift for different lighting)
   - S: ±0.7 (saturation for indoor/outdoor)
   - V: ±0.4 (brightness for arena lighting)

5. HORIZONTAL FLIP (0.5)
   - Court is symmetric left-right

6. NO VERTICAL FLIP
   - Players don't appear upside down

7. MULTI-SCALE TRAINING
   - Random resize between 0.5× and 1.5× of imgsz
   - Improves robustness across resolutions
```

## 2.8 Class Imbalance Handling

```
Expected distribution:
  player:       ~60% of annotations
  racket:       ~25%
  shuttlecock:  ~15% (but crucial)

Strategies:
1. Copy-paste augmentation (paste shuttle onto frames without it)
2. Focal loss (built into YOLOv8 CIoU + DFL loss)
3. Oversample frames with shuttle visible
4. Class weights via data.yaml (not natively supported — use sampling)
5. Higher image resolution (1280) to preserve shuttle detail
6. Small object anchor tuning (YOLOv8 auto-computes)
```

## 2.9 Evaluation Metrics

```
After training, YOLOv8 outputs:

  mAP50        — mean Average Precision at IoU=0.50
  mAP50-95     — mean AP averaged over IoU=[0.50:0.95:0.05]
  Precision    — TP / (TP + FP)
  Recall       — TP / (TP + FN)
  F1           — harmonic mean

Target metrics:
  player:       mAP50 > 0.95, mAP50-95 > 0.80
  shuttlecock:  mAP50 > 0.85, mAP50-95 > 0.55  (hard due to size)
  racket:       mAP50 > 0.90, mAP50-95 > 0.70

Overall:        mAP50 > 0.90
```

## 2.10 Model Export to ONNX/TensorRT

```python
# ONNX Export
from ultralytics import YOLO

model = YOLO("runs/badminton/yolov8m_v1/weights/best.pt")

# ONNX (universal)
model.export(
    format="onnx",
    imgsz=1280,
    simplify=True,
    opset=17,
    dynamic=False,        # fixed shape for TensorRT
    half=False,           # FP32 for ONNX
)
# Output: runs/badminton/yolov8m_v1/weights/best.onnx

# TensorRT (NVIDIA only — fastest)
model.export(
    format="engine",
    imgsz=1280,
    half=True,            # FP16 for TensorRT
    device=0,
    workspace=4,          # GB workspace for TRT optimization
)
# Output: runs/badminton/yolov8m_v1/weights/best.engine
```

## 2.11 Inference Integration into FastAPI

```python
# app/inference/detector.py

import numpy as np
import onnxruntime as ort
import cv2
from typing import List
from dataclasses import dataclass
from app.core.gpu import get_ort_providers

@dataclass
class Detection:
    class_id: int
    class_name: str
    confidence: float
    bbox_xyxy: tuple  # (x1, y1, x2, y2) absolute pixels

CLASS_NAMES = ["player", "shuttlecock", "racket"]

class YOLODetector:
    def __init__(self, weights: str, device: str = "cuda:0",
                 conf_thresh: float = 0.25, iou_thresh: float = 0.45):
        self.conf_thresh = conf_thresh
        self.iou_thresh = iou_thresh
        self.device = device
        self.imgsz = 1280

        providers = get_ort_providers()
        self.session = ort.InferenceSession(weights, providers=providers)
        self.input_name = self.session.get_inputs()[0].name
        self.output_name = self.session.get_outputs()[0].name

    def detect(self, frame: np.ndarray) -> List[Detection]:
        h0, w0 = frame.shape[:2]

        # Preprocess: letterbox resize + normalize
        img, ratio, (dw, dh) = self._letterbox(frame, self.imgsz)
        img = img.transpose(2, 0, 1).astype(np.float32) / 255.0
        img = np.expand_dims(img, 0)  # (1, 3, 1280, 1280)

        # Inference
        outputs = self.session.run([self.output_name], {self.input_name: img})
        preds = outputs[0]  # shape: (1, num_dets, 7) for YOLOv8

        # Parse detections
        detections = []
        for pred in preds[0]:
            x1, y1, x2, y2, conf, cls_id = pred[:6]
            if conf < self.conf_thresh:
                continue
            cls_id = int(cls_id)

            # Rescale to original frame
            x1 = (x1 - dw) / ratio
            y1 = (y1 - dh) / ratio
            x2 = (x2 - dw) / ratio
            y2 = (y2 - dh) / ratio

            detections.append(Detection(
                class_id=cls_id,
                class_name=CLASS_NAMES[cls_id],
                confidence=float(conf),
                bbox_xyxy=(float(x1), float(y1), float(x2), float(y2)),
            ))

        # NMS
        detections = self._nms(detections)
        return detections

    def _letterbox(self, img, new_shape):
        h, w = img.shape[:2]
        r = min(new_shape / h, new_shape / w)
        new_w, new_h = int(w * r), int(h * r)
        img = cv2.resize(img, (new_w, new_h))
        dw = (new_shape - new_w) // 2
        dh = (new_shape - new_h) // 2
        img = cv2.copyMakeBorder(img, dh, new_shape - new_h - dh,
                                  dw, new_shape - new_w - dw,
                                  cv2.BORDER_CONSTANT, value=(114, 114, 114))
        return img, r, (dw, dh)

    def _nms(self, dets: List[Detection]) -> List[Detection]:
        if not dets:
            return []
        boxes = np.array([d.bbox_xyxy for d in dets])
        scores = np.array([d.confidence for d in dets])
        indices = cv2.dnn.NMSBoxes(
            boxes.tolist(), scores.tolist(),
            self.conf_thresh, self.iou_thresh
        )
        if len(indices) == 0:
            return []
        return [dets[i] for i in indices.flatten()]
```

## 2.12 Real-Time Inference Optimization

| Technique | Speedup | Implementation |
|-----------|---------|----------------|
| ONNX Runtime | 1.5-2× vs PyTorch | `ort.InferenceSession` with CUDA EP |
| TensorRT FP16 | 3-5× vs PyTorch | `model.export(format="engine", half=True)` |
| Letterbox caching | ~5% | Cache pad dimensions for fixed-res stream |
| Frame skip | 2-3× | Process every 2nd frame, interpolate |
| Async inference | Overlap I/O | `run_in_executor` for blocking ops |
| Batch inference | 1.5× throughput | Collect 2-4 frames, batch forward pass |
| INT8 quantization | 2× vs FP16 | Post-training quantization with calibration set |
| Input resolution | Adjustable | 640 for speed, 1280 for accuracy |
