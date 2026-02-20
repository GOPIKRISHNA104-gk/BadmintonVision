# BadmintonVision v3.0 — Production ML Upgrade Blueprint

## Document Index

| # | Section | File | Status |
|---|---------|------|--------|
| 1 | Backend Architecture Redesign | [SECTION_1_ARCHITECTURE.md](./SECTION_1_ARCHITECTURE.md) | ✅ |
| 2 | YOLOv8 Custom Training Plan | [SECTION_2_YOLOV8.md](./SECTION_2_YOLOV8.md) | ✅ |
| 3 | DeepSORT Integration | [SECTION_3_DEEPSORT.md](./SECTION_3_DEEPSORT.md) | ✅ |
| 4 | Homography IN/OUT Math | [SECTION_4_HOMOGRAPHY.md](./SECTION_4_HOMOGRAPHY.md) | ✅ |
| 5 | Dataset Labeling Format | [SECTION_5_DATASETS.md](./SECTION_5_DATASETS.md) | ✅ |
| 6 | LSTM Shot Classifier (PyTorch) | [SECTION_6_LSTM.md](./SECTION_6_LSTM.md) | ✅ |
| 7 | Benchmarking & Accuracy | [SECTION_7_BENCHMARKING.md](./SECTION_7_BENCHMARKING.md) | ✅ |
| 8 | Deployment & Scalability | [SECTION_8_DEPLOYMENT.md](./SECTION_8_DEPLOYMENT.md) | ✅ |

## Current State (v2.0)
- MOG2 contour player detection (~85%)
- Blob + Kalman shuttle tracking (~80%)
- Geometric pose heuristic (~75%)
- Rule-based shot classifier
- Hough line court detection
- Farneback optical flow

## Target State (v3.0)
- YOLOv8 detection (95%+ mAP)
- DeepSORT multi-object tracking (IDF1 > 90%)
- MediaPipe/RTMPose keypoints (17-point skeleton)
- LSTM temporal shot classifier (93%+ accuracy)
- Homography-calibrated court (sub-cm boundary)
- ONNX/TensorRT optimized inference (<15ms/frame)
