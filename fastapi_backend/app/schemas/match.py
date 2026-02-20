from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

class PlayerBase(BaseModel):
    name: str
    ranking: Optional[int] = None
    country: Optional[str] = None

class PlayerCreate(PlayerBase):
    pass

class PlayerResponse(PlayerBase):
    id: int
    class Config:
        from_attributes = True

class MatchBase(BaseModel):
    name: str
    court_id: str
    player1_id: int
    player2_id: int
    status: str = "scheduled"
    video_source_type: Optional[str] = None
    video_source_path: Optional[str] = None

class MatchCreate(MatchBase):
    start_time: Optional[datetime] = None

class MatchResponse(MatchBase):
    id: int
    score_p1: int
    score_p2: int
    start_time: datetime
    end_time: Optional[datetime]
    class Config:
        from_attributes = True

class MatchEventBase(BaseModel):
    match_id: int
    event_type: str
    detail: str

class MatchEventCreate(MatchEventBase):
    pass
