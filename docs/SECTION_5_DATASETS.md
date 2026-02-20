# SECTION 5 — DATASET LABELING FORMAT

## 5.1 Player/Shuttle/Racket Detection (YOLO format)

```
datasets/badminton_detection/
├── images/
│   ├── train/
│   │   ├── match001_f0001.jpg     # 1920×1080
│   │   └── ...
│   ├── val/
│   └── test/
├── labels/
│   ├── train/
│   │   ├── match001_f0001.txt     # YOLO format
│   │   └── ...
│   ├── val/
│   └── test/
└── data.yaml

# Label format (each line):
# <class_id> <x_center> <y_center> <width> <height>
# All values normalized [0, 1]

# Example: match001_f0001.txt
0 0.3516 0.6842 0.0731 0.2912    # player 1
0 0.6912 0.3102 0.0654 0.2415    # player 2
1 0.5012 0.4523 0.0065 0.0078    # shuttlecock
2 0.3812 0.6200 0.0298 0.0712    # racket 1
2 0.7100 0.2900 0.0256 0.0654    # racket 2
```

## 5.2 Pose Keypoint JSON Schema

```json
{
  "image_id": "match001_f0001",
  "width": 1920,
  "height": 1080,
  "annotations": [
    {
      "person_id": 1,
      "bbox": [320, 540, 140, 314],
      "keypoints": [
        {"name": "nose",           "x": 390, "y": 560, "visible": 2},
        {"name": "left_eye",       "x": 385, "y": 555, "visible": 2},
        {"name": "right_eye",      "x": 395, "y": 555, "visible": 2},
        {"name": "left_ear",       "x": 378, "y": 558, "visible": 1},
        {"name": "right_ear",      "x": 402, "y": 558, "visible": 1},
        {"name": "left_shoulder",  "x": 365, "y": 590, "visible": 2},
        {"name": "right_shoulder", "x": 415, "y": 590, "visible": 2},
        {"name": "left_elbow",     "x": 340, "y": 620, "visible": 2},
        {"name": "right_elbow",    "x": 440, "y": 560, "visible": 2},
        {"name": "left_wrist",     "x": 330, "y": 650, "visible": 2},
        {"name": "right_wrist",    "x": 460, "y": 540, "visible": 2},
        {"name": "left_hip",       "x": 375, "y": 680, "visible": 2},
        {"name": "right_hip",      "x": 405, "y": 680, "visible": 2},
        {"name": "left_knee",      "x": 370, "y": 760, "visible": 2},
        {"name": "right_knee",     "x": 410, "y": 750, "visible": 2},
        {"name": "left_ankle",     "x": 365, "y": 840, "visible": 2},
        {"name": "right_ankle",    "x": 415, "y": 830, "visible": 2}
      ],
      "pose_label": "overhead_smash"
    }
  ]
}

// visible: 0=not labeled, 1=labeled but occluded, 2=labeled and visible
```

## 5.3 LSTM Sequence Dataset Structure

```
datasets/shot_sequences/
├── sequences/
│   ├── smash_001.npz        # numpy compressed
│   ├── smash_002.npz
│   ├── drop_001.npz
│   ├── clear_001.npz
│   └── ...
├── metadata.csv
└── split.json

# Each .npz file contains:
#   features: shape (20, 13)  — 20 frames, 13 features per frame
#   label: integer class index
#   meta: dict with source info

# Feature vector per frame (13 dimensions):
# [0]  shuttle_vx         — shuttle velocity x (m/s)
# [1]  shuttle_vy         — shuttle velocity y (m/s)
# [2]  shuttle_ax         — shuttle acceleration x (m/s²)
# [3]  shuttle_ay         — shuttle acceleration y (m/s²)
# [4]  shuttle_x          — shuttle court x position (normalized)
# [5]  shuttle_y          — shuttle court y position (normalized)
# [6]  dist_to_net        — shuttle distance to net (meters)
# [7]  player_wrist_y     — hitting player wrist height (normalized)
# [8]  player_elbow_angle — arm extension angle (radians)
# [9]  player_court_x     — player x position (normalized)
# [10] player_court_y     — player y position (normalized)
# [11] player_speed       — player movement speed (m/s)
# [12] frame_motion_mag   — overall frame motion magnitude
```

## 5.4 Rally-Level Labeling Structure

```json
{
  "match_id": "match001",
  "rally_number": 15,
  "start_frame": 4200,
  "end_frame": 4580,
  "start_time_s": 140.0,
  "end_time_s": 152.67,
  "duration_s": 12.67,
  "winner": "near",
  "end_reason": "point",
  "serving_side": "far",
  "score_before": [10, 8],
  "score_after": [11, 8],
  "shots": [
    {
      "frame": 4210,
      "type": "clear",
      "player_side": "far",
      "shuttle_speed_kmh": 180,
      "shuttle_court_pos": [3.1, 1.2],
      "landing_pos": [2.8, 12.1]
    },
    {
      "frame": 4245,
      "type": "smash",
      "player_side": "near",
      "shuttle_speed_kmh": 350,
      "shuttle_court_pos": [3.5, 11.8],
      "landing_pos": [2.0, 2.5]
    }
  ]
}
```

## 5.5 Example CSV for Temporal Features

```csv
match_id,rally,frame,shuttle_vx,shuttle_vy,shuttle_ax,shuttle_ay,shuttle_x,shuttle_y,dist_net,wrist_y,elbow_angle,player_x,player_y,player_speed,motion_mag,shot_label
match001,15,4200,0.0,0.0,0.0,0.0,3.05,12.1,5.4,0.65,2.1,2.8,12.0,0.1,0.5,clear
match001,15,4201,0.8,-2.1,0.8,-2.1,3.08,11.9,5.2,0.62,1.9,2.8,12.0,0.3,1.2,clear
match001,15,4202,1.5,-4.0,0.7,-1.9,3.12,11.5,4.8,0.58,1.7,2.9,11.9,0.5,2.1,clear
...
```

## 5.6 Homography Calibration Labeling

```json
{
  "calibration_id": "court_001",
  "match_id": "match001",
  "camera_position": "overhead_elevated",
  "image_file": "calibration_frame_001.jpg",
  "resolution": [1920, 1080],
  "pixel_points": [
    {"label": "TL_doubles", "x": 210, "y": 95},
    {"label": "TR_doubles", "x": 1710, "y": 95},
    {"label": "BR_doubles", "x": 1540, "y": 985},
    {"label": "BL_doubles", "x": 380, "y": 985}
  ],
  "court_points": [
    {"label": "TL_doubles", "x": 0.0, "y": 0.0},
    {"label": "TR_doubles", "x": 6.10, "y": 0.0},
    {"label": "BR_doubles", "x": 6.10, "y": 13.40},
    {"label": "BL_doubles", "x": 0.0, "y": 13.40}
  ],
  "additional_points": [
    {"label": "net_left", "pixel": [280, 540], "court": [0.0, 6.70]},
    {"label": "net_right", "pixel": [1640, 540], "court": [6.10, 6.70]}
  ]
}
```

## 5.7 Minimum Dataset Size Recommendations

| Task | Min Images | Recommended | Annotations Per Image |
|------|-----------|-------------|----------------------|
| Player detection | 2,000 | 5,000+ | 2 players per frame |
| Shuttle detection | 3,000 | 8,000+ | 1 shuttle (when visible) |
| Racket detection | 1,500 | 4,000+ | 1-2 rackets |
| Pose keypoints | 1,000 | 3,000+ | 17 keypoints per player |
| Shot classification | 500 sequences | 2,000+ | 20-frame sequences |
| Rally labeling | 200 rallies | 1,000+ | Full shot sequence |
| Court calibration | 50 per venue | 200+ | 4-8 points per image |

## 5.8 Train/Val/Test Split Strategy

```
Split Ratio: 80% / 10% / 10%

Splitting Rules:
1. Split by MATCH, not by frame
   - All frames from match001 go to same split
   - Prevents data leakage (consecutive frames are near-identical)

2. Stratified by venue
   - Each split has proportional indoor/outdoor frames

3. Stratified by player
   - Prevents model memorizing specific player appearances

Example:
  Matches 001-040 → train (80%)
  Matches 041-045 → val   (10%)
  Matches 046-050 → test  (10%)
```

## 5.9 Annotation Tools Recommendation

| Tool | Use Case | License |
|------|----------|---------|
| **CVAT** | YOLO boxes, keypoints, video tracking | MIT |
| **Label Studio** | Multi-modal, team annotation | Apache 2.0 |
| **Roboflow** | YOLO training pipeline, augmentation | Freemium |
| **VGG Image Annotator (VIA)** | Lightweight polygon/keypoint | BSD |
| **DarkLabel** | Fast video bounding box annotation | Free |

Recommended workflow:
1. **CVAT** for bounding box + keypoint annotation (supports video interpolation)
2. **Roboflow** for augmentation pipeline and format conversion
3. Custom scripts for sequence extraction (temporal shots)
