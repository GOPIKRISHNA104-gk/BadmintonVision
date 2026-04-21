from fastapi import APIRouter, Depends
from fastapi.responses import FileResponse
from app.api.deps import get_current_user
from app.models.user import User
from app.services.analytics_engine import analytics_engine

router = APIRouter()

@router.get("/match/{match_id}/report", response_class=FileResponse)
async def get_match_report(match_id: int, current_user: User = Depends(get_current_user)):
    pdf_path = await analytics_engine.generate_match_report(match_id)
    return FileResponse(pdf_path, media_type='application/pdf', filename=f"Match_Report_{match_id}.pdf")
