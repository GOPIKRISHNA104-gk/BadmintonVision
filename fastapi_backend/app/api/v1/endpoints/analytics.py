from fastapi import APIRouter, Depends
from app.api.deps import get_current_user
from app.models.user import User
from app.services.analytics_engine import analytics_engine

router = APIRouter()

@router.get("/match/{match_id}/report")
async def get_match_report(match_id: int, current_user: User = Depends(get_current_user)):
    return await analytics_engine.generate_match_report(match_id)
