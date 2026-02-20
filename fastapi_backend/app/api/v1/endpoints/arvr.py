from fastapi import APIRouter, Depends
from typing import List, Dict
from app.api.deps import get_current_user
from app.models.user import User

router = APIRouter()

@router.get("/trajectory/{match_id}")
async def get_trajectory_data(match_id: int):
    """
    Returns 3D trajectory points for AR overlay.
    """
    # Mock data - in real life fetch from TimeSeries DB
    return {
        "match_id": match_id,
        "shuttle_trajectory": [
            {"x": 1.0, "y": 2.0, "z": 1.5, "t": 0.0},
            {"x": 1.2, "y": 2.2, "z": 1.6, "t": 0.1},
            # ...
        ]
    }

@router.get("/replay/{decision_id}")
async def get_replay_data(decision_id: str):
    """
    Returns data to reconstruct a decision 3D scene.
    """
    return {
        "decision_id": decision_id,
        "type": "IN",
        "impact_point": {"x": 13.35, "y": 5.0, "z": 0.0},
        "confidence": 0.98,
        "camera_frames": ["url_cam_1", "url_cam_2"]
    }
