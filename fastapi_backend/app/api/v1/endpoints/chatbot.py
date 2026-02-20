from fastapi import APIRouter, Depends
from pydantic import BaseModel
from typing import Optional
from app.api.deps import get_current_user
from app.models.user import User
from app.services.chatbot_service import chatbot_service

router = APIRouter()

class ChatRequest(BaseModel):
    query: str
    match_context_id: Optional[int] = None

class ChatResponse(BaseModel):
    response: str
    suggested_drills: Optional[list] = []

@router.post("/ask", response_model=ChatResponse)
async def ask_coach(
    request: ChatRequest,
    current_user: User = Depends(get_current_user)
):
    response_text = await chatbot_service.get_response(
        user_id=current_user.id,
        query=request.query,
        context={"match_id": request.match_context_id}
    )
    return ChatResponse(response=response_text)
