# BadmintonVision AI Backend

This is the Python/FastAPI backend for the BadmintonVision platform.

## Features

- **Authentication**: JWT-based auth with roles (Admin, Coach, Player, Official).
- **Match Management**: Create matches, track scores, manage players.
- **Live CV Engine**: Mock implementation of Real-time computer vision processing (YOLO/Pose) receiving data and broadcasting via WebSockets.
- **AR/VR Endpoints**: Serve trajectory and replay data.
- **Analytics**: Performance analysis and PowerBI ready SQL views.
- **Chatbot**: AI Coach interface.

## Tech Stack

- **Framework**: FastAPI (AsyncIO)
- **Database**: PostgreSQL (SQLAlchemy)
- **Caching/PubSub**: Redis
- **Containerization**: Docker & Docker Compose

## Setup

1. **Prerequisites**: Docker and Docker Compose installed.

2. **Run with Docker**:
   ```bash
   cd fastapi_backend
   docker-compose up --build
   ```

3. **Access API**:
   - Docs: `http://localhost:8000/docs`
   - WebSocket: `ws://localhost:8000/api/v1/matches/{match_id}/ws`

## Development

- Create a virtual environment: `python -m venv venv`
- Install deps: `pip install -r requirements.txt`
- Run locally: `uvicorn app.main:app --reload`
