<p align="center">
  <img src="https://img.shields.io/badge/BadmintonVision-v2.0-22E58A?style=for-the-badge&logo=opencv&logoColor=white" alt="Version"/>
  <img src="https://img.shields.io/badge/Python-3.10+-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python"/>
  <img src="https://img.shields.io/badge/React-18+-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React"/>
  <img src="https://img.shields.io/badge/FastAPI-0.100+-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI"/>
  <img src="https://img.shields.io/badge/OpenCV-4.x-5C3EE8?style=for-the-badge&logo=opencv&logoColor=white" alt="OpenCV"/>
</p>

# 🏸 BadmintonVision — SPORTTWIN

> **AI-Powered Badminton Match Analysis Platform** — Real-time player detection, shuttlecock tracking, shot classification, and biomechanical analysis using computer vision and machine learning.

---

## 📋 Table of Contents

- [Overview](#-overview)
- [Features](#-features)
- [Architecture](#-architecture)
- [Tech Stack](#-tech-stack)
- [ML Pipeline](#-ml-pipeline)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [API Reference](#-api-reference)
- [Frontend Pages](#-frontend-pages)
- [Authentication](#-authentication)
- [Configuration](#-configuration)
- [Contributing](#-contributing)
- [License](#-license)

---

## 🎯 Overview

**BadmintonVision (SPORTTWIN)** is a full-stack sports analytics platform that uses computer vision and machine learning to analyze badminton matches in real-time. It supports multiple input sources — **live camera feeds**, **video file uploads**, and **video URLs** (including YouTube) — and provides comprehensive analysis including player tracking, shuttlecock trajectory mapping, shot classification, pose estimation, and in/out boundary decisions.

### What Makes It Special

| Feature | Description |
|---------|-------------|
| 🎥 **Multi-Source Input** | Camera, file upload, and URL (YouTube/RTSP/direct) |
| 🧠 **6 ML Models** | All OpenCV-based, no GPU required |
| ⚡ **Real-Time Analysis** | WebSocket-powered frame-by-frame processing |
| 📊 **Rich Analytics** | Shot distribution, speed tracking, activity heat maps |
| 🔐 **Auth System** | JWT-based login & registration with role-based access |
| 🎨 **Premium UI** | Dark glassmorphism design with smooth animations |

---

## ✨ Features

### 🎥 Video Analysis Engine
- **Live Camera** — Stream device camera feed via WebSocket for real-time analysis
- **Video Upload** — Upload MP4/MOV/AVI files for comprehensive match breakdown
- **Video URL** — Analyze any video URL (YouTube, direct links, RTSP streams)
- **YouTube Support** — Automatic URL resolution via `yt-dlp` integration

### 🧠 Computer Vision & ML
- **Player Detection** — MOG2 background subtraction + contour analysis (up to 2 players)
- **Shuttlecock Tracking** — Blob detection with Kalman filter for smooth trajectory
- **Pose Estimation** — Geometric heuristic-based body pose classification
- **Shot Classification** — Rule-based engine detecting 7 shot types (smash, drop, clear, drive, net shot, lob, cross-court)
- **Court Detection** — Canny edge + Hough line transform for court boundary mapping
- **Motion Analysis** — Farneback dense optical flow for activity level detection

### 📊 Analytics Dashboard
- **Global Dashboard** — Performance metrics, win streaks, session trends
- **Player Biometrics** — Radar charts, injury risk, conditioning status
- **AR Analysis** — Augmented reality digital twin engine visualization
- **Session History** — Match archive with tactical data streams

### 🔐 Authentication
- **Login** — JWT-based secure authentication
- **Registration** — New user signup with role selection (Player/Coach/Official)
- **Roles** — Admin, Coach, Player, Official

---

## 🏗 Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React + Vite)                  │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────────┐   │
│  │  Login/  │ │Dashboard │ │ Video    │ │  AR / Settings   │   │
│  │ Register │ │          │ │ Analysis │ │  / Biometrics     │   │
│  └──────────┘ └──────────┘ └──────────┘ └──────────────────┘   │
│       │            │            │ WebSocket + REST               │
└───────┼────────────┼────────────┼───────────────────────────────┘
        │            │            │
┌───────┼────────────┼────────────┼───────────────────────────────┐
│       ▼            ▼            ▼        BACKEND (FastAPI)       │
│  ┌─────────┐ ┌──────────┐ ┌──────────┐                         │
│  │  Auth   │ │Analytics │ │  Camera  │                         │
│  │ Router  │ │  Router  │ │  Router  │                         │
│  └────┬────┘ └────┬─────┘ └────┬─────┘                         │
│       │           │            │                                │
│  ┌────▼────────────▼────────────▼─────┐                         │
│  │          Service Layer             │                         │
│  │  ┌───────────────────────────────┐ │                         │
│  │  │      BadmintonAnalyzer        │ │                         │
│  │  │  ┌─────────┐ ┌─────────────┐ │ │                         │
│  │  │  │ML Models│ │Frame Decode │ │ │                         │
│  │  │  └─────────┘ └─────────────┘ │ │                         │
│  │  └───────────────────────────────┘ │                         │
│  └────────────────────────────────────┘                         │
│                    │                                            │
│  ┌─────────────────▼──────────────────┐                         │
│  │         SQLite Database            │                         │
│  │  users | players | matches | events│                         │
│  └────────────────────────────────────┘                         │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🛠 Tech Stack

### Frontend
| Technology | Purpose |
|-----------|---------|
| **React 18** | UI library with hooks |
| **TypeScript** | Type-safe development |
| **Vite** | Fast build tooling |
| **Tailwind CSS** | Utility-first styling |
| **Framer Motion** | Smooth animations |
| **Recharts** | Data visualization charts |
| **Lucide React** | Icon library |

### Backend
| Technology | Purpose |
|-----------|---------|
| **FastAPI** | Async API framework |
| **Uvicorn** | ASGI server |
| **SQLAlchemy** | Async ORM (SQLite) |
| **Pydantic** | Data validation |
| **OpenCV** | Computer vision processing |
| **NumPy** | Numerical computations |
| **WebSockets** | Real-time communication |

### ML Pipeline
| Model | Technique | Purpose |
|-------|-----------|---------|
| **PlayerDetector** | MOG2 + Contour Analysis | Detect up to 2 players |
| **ShuttlecockTracker** | Blob Detection + Kalman Filter | Track shuttlecock trajectory |
| **PoseEstimator** | Geometric Aspect-Ratio | Classify body posture |
| **ShotClassifier** | Trajectory Rule Engine | Identify 7 shot types |
| **CourtDetector** | Canny + Hough Lines | Detect court boundaries |
| **MotionAnalyzer** | Farneback Optical Flow | Measure activity level |

---

## 🧠 ML Pipeline

### How It Works

```
Video Frame → Decode → Grayscale
                ↓
    ┌───────────┼───────────┐
    ▼           ▼           ▼
 Player    Shuttlecock   Court
Detection   Tracking   Detection
    ↓           ↓           ↓
   Pose     Shot Type   Boundary
Estimation Classification Decision
    ↓           ↓           ↓
    └───────────┼───────────┘
                ↓
        Motion Analysis
                ↓
        JSON Response
```

### Model Details

#### 1. Player Detection (MOG2 + Contour)
- Uses **MOG2 background subtraction** with learning rate 0.005
- Applied morphological operations (dilate → erode) for noise reduction
- Filters contours by minimum area (500px) and aspect ratio
- Returns up to 2 player detections with confidence scores

#### 2. Shuttlecock Tracking (Blob + Kalman)
- **SimpleBlobDetector** configured for small, bright objects
- **Kalman filter** (4-state: x, y, dx, dy) for trajectory smoothing
- Maintains position trail for shot classification
- Handles detection loss with Kalman prediction

#### 3. Pose Estimation (Geometric)
- Classifies based on bounding box aspect ratio and vertical position
- Poses: `overhead_smash`, `ready_stance`, `lunge`, `defensive`, `neutral`
- Lightweight alternative to full skeleton estimation

#### 4. Shot Classification (Rule Engine)
- Analyzes shuttlecock trail trajectory, speed, and displacement
- 7 shot types: **smash**, **drop**, **clear**, **drive**, **net_shot**, **lob**, **cross_court**
- Uses trajectory angle, total distance, and average speed as features

#### 5. Court Detection (Hough Lines)
- **Canny edge detection** → **Hough Line Transform**
- Identifies horizontal lines for net position
- Validates court with minimum 4 detected lines
- Results cached to avoid redundant computation

#### 6. Motion Analysis (Optical Flow)
- **Farneback dense optical flow** between consecutive frames
- Calculates average magnitude and dominant direction
- Activity levels: `idle`, `positioning`, `active_play`, `high_action`

---

## 📁 Project Structure

```
BadmintonVision/
├── client/                          # Frontend React Application
│   └── src/
│       ├── App.tsx                  # Main app with all components
│       ├── index.css                # Global styles + Tailwind
│       └── main.tsx                 # Entry point
│
├── fastapi_backend/                 # Backend Python Application
│   ├── app/
│   │   ├── main.py                  # FastAPI app initialization
│   │   ├── api/v1/endpoints/
│   │   │   ├── auth.py              # Login & Registration endpoints
│   │   │   ├── camera.py            # Video analysis endpoints
│   │   │   ├── analytics.py         # Match analytics
│   │   │   ├── arvr.py              # AR/VR analysis
│   │   │   ├── chatbot.py           # AI chatbot
│   │   │   ├── matches.py           # Match management
│   │   │   └── players.py           # Player management
│   │   ├── core/
│   │   │   ├── config.py            # App settings (Pydantic)
│   │   │   ├── database.py          # SQLAlchemy async setup
│   │   │   └── security.py          # JWT & password hashing
│   │   ├── models/
│   │   │   ├── user.py              # User SQLAlchemy model
│   │   │   ├── player.py            # Player model
│   │   │   └── match.py             # Match & MatchEvent models
│   │   ├── schemas/
│   │   │   ├── user.py              # User Pydantic schemas
│   │   │   ├── player.py            # Player schemas
│   │   │   └── match.py             # Match schemas
│   │   ├── services/
│   │   │   ├── cv_engine.py         # BadmintonAnalyzer main engine
│   │   │   ├── ml_models.py         # 6 ML model classes
│   │   │   └── analytics_engine.py  # Match report generation
│   │   └── websockets/
│   │       └── connection_manager.py # WebSocket management
│   ├── requirements.txt             # Python dependencies
│   └── .env                         # Environment variables
│
├── package.json                     # Node.js dependencies
├── vite.config.ts                   # Vite configuration
├── tsconfig.json                    # TypeScript configuration
└── README.md                        # This file
```

---

## 🚀 Getting Started

### Prerequisites

- **Python 3.10+**
- **Node.js 18+** and **npm**
- **Git**

### 1. Clone the Repository

```bash
git clone https://github.com/your-username/BadmintonVision.git
cd BadmintonVision/BadmintonVision
```

### 2. Install Backend Dependencies

```bash
cd fastapi_backend
pip install -r requirements.txt
```

### 3. Install Frontend Dependencies

```bash
cd ..
npm install
```

### 4. Start the Backend

```bash
cd fastapi_backend
uvicorn app.main:app --reload --port 8000
```

The API will be available at `http://localhost:8000`

### 5. Start the Frontend

```bash
# From the BadmintonVision root directory
npm run dev
```

The app will open at `http://localhost:5173`

### 6. Open the App

1. Navigate to `http://localhost:5173`
2. Wait for the splash screen animation
3. **Login** with default credentials or **Register** a new account
4. Navigate to **Video Analysis** to start analyzing matches!

---

## 📡 API Reference

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/auth/register` | Register a new user |
| `POST` | `/api/v1/auth/login` | Login and get JWT token |

#### Register Request
```json
{
  "email": "player@sporttwin.ai",
  "password": "securepassword",
  "full_name": "John Smith",
  "role": "player"
}
```

#### Login Request (form-data)
```
username: player@sporttwin.ai
password: securepassword
```

---

### Camera & Video Analysis

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/camera/analyze-frame` | Analyze a single base64 frame |
| `POST` | `/api/v1/camera/analyze-video` | Upload and analyze a video file |
| `POST` | `/api/v1/camera/analyze-url` | Analyze video from URL |
| `POST` | `/api/v1/camera/start-stream` | Start RTSP/HTTP stream analysis |
| `POST` | `/api/v1/camera/stop-stream` | Stop active stream |
| `GET`  | `/api/v1/camera/stats/{id}` | Get session statistics |
| `GET`  | `/api/v1/camera/model-info` | Get ML model information |
| `POST` | `/api/v1/camera/reset/{id}` | Reset analysis session |
| `WS`   | `/api/v1/camera/ws/{id}` | WebSocket real-time analysis |

#### Analyze Frame
```json
POST /api/v1/camera/analyze-frame
{
  "frame": "data:image/jpeg;base64,...",
  "session_id": "session_123"
}
```

#### Analyze Video URL
```json
POST /api/v1/camera/analyze-url
{
  "url": "https://www.youtube.com/watch?v=...",
  "session_id": "session_123"
}
```

#### WebSocket Protocol
```json
// Client → Server
{ "type": "frame", "data": "<base64>" }
{ "type": "stream_url", "url": "rtsp://..." }
{ "type": "stop" }

// Server → Client (per frame)
{
  "frame": 42,
  "timestamp": 1.4,
  "fps": 15.2,
  "confidence": 0.85,
  "players": [...],
  "shuttlecock": { "position": [0.5, 0.6], "trail": [...] },
  "shot_type": { "type": "smash", "confidence": 0.92, "speed_kmh": 350.0 },
  "motion": { "magnitude": 4.2, "activity": "active_play" },
  "court": { "lines": [...], "net_y": 0.5, "is_valid": true },
  "boundary": { "decision": "IN", "confidence": 0.88 }
}
```

---

### Other Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/analytics/report` | Generate match report |
| `GET`  | `/api/v1/players/` | List all players |
| `POST` | `/api/v1/players/` | Create a player |
| `GET`  | `/api/v1/matches/` | List all matches |
| `POST` | `/api/v1/matches/` | Create a match |

---

## 🖥 Frontend Pages

### 1. Splash Screen
Animated loading screen with glow effects and progress indicator.

### 2. Login / Register
- **Login** — Email + password with "Remember Me" option
- **Register** — Full name, email, password, confirm password, role selector (Player/Coach/Official)
- Smooth animated toggle between Login and Register
- Real backend API integration

### 3. Global Dashboard
Performance overview with real-time metrics, session trends, radar charts, and win streak data.

### 4. Video Analysis Engine ⭐
The main analysis page with three input modes:
- **📷 Live Camera** — WebSocket-powered real-time analysis
- **📁 Video Upload** — Drag-and-drop with progress bar
- **🔗 Video URL** — YouTube/direct/RTSP link analysis

Right panel shows:
- ML Pipeline status (6 models with live indicators)
- Live analysis HUD (players, shuttle, speed, shot type)
- Detected player cards with pose and confidence
- Shot distribution bar chart
- Export Report / Reset Session actions

### 5. Player Biometrics
Radar skill matrix, conditioning status, injury risk probability, and career volume metrics.

### 6. AR Analysis
Augmented reality digital twin engine visualization with 3D court rendering.

### 7. System Config
Settings panel for theme, notification, and system configuration.

---

## 🔐 Authentication

### User Roles
| Role | Description |
|------|-------------|
| `admin` | Full system access |
| `coach` | Team management + analysis |
| `player` | Personal stats + analysis |
| `official` | Match officiating tools |

### Security
- **Password Hashing** — bcrypt via passlib
- **JWT Tokens** — Configurable expiration (default 30 min)
- **CORS** — Configured for localhost development

---

## ⚙️ Configuration

### Environment Variables (`fastapi_backend/.env`)

```env
DATABASE_URL=sqlite+aiosqlite:///./badminton_vision.db
SECRET_KEY=your-secret-key-here
ACCESS_TOKEN_EXPIRE_MINUTES=30
BACKEND_CORS_ORIGINS=["http://localhost:5173","http://localhost:3000"]
```

### Key Configuration Files

| File | Description |
|------|-------------|
| `fastapi_backend/.env` | Backend environment variables |
| `fastapi_backend/app/core/config.py` | Pydantic settings |
| `vite.config.ts` | Frontend build configuration |
| `tsconfig.json` | TypeScript compiler options |
| `tailwind.config.ts` | Tailwind CSS theme |

---

## 🤝 Contributing

1. **Fork** the repository
2. **Create** a feature branch (`git checkout -b feature/amazing-feature`)
3. **Commit** your changes (`git commit -m 'Add amazing feature'`)
4. **Push** to the branch (`git push origin feature/amazing-feature`)
5. **Open** a Pull Request

### Development Tips

- Run backend with `--reload` for hot reloading
- Frontend auto-reloads with Vite HMR
- Use `/api/v1/camera/model-info` to verify ML models are loaded
- WebSocket endpoint useful for debugging: `ws://localhost:8000/api/v1/camera/ws/test`

---

## 📄 License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

---

<p align="center">
  <strong>Built with ❤️ for Badminton Athletes & Coaches</strong><br>
  <sub>Powered by OpenCV • FastAPI • React • Machine Learning</sub>
</p>
