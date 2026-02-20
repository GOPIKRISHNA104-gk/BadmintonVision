from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Float
from sqlalchemy.orm import relationship
from app.core.database import Base
from datetime import datetime

class Player(Base):
    __tablename__ = "players"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    ranking = Column(Integer)
    country = Column(String)
    # Relationships can be added here

class Match(Base):
    __tablename__ = "matches"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String)
    start_time = Column(DateTime, default=datetime.utcnow)
    end_time = Column(DateTime, nullable=True)
    status = Column(String, default="scheduled") # scheduled, live, completed, paused
    court_id = Column(String)
    video_source_type = Column(String, nullable=True) # camera, url, file
    video_source_path = Column(String, nullable=True) # URL or file path
    
    player1_id = Column(Integer, ForeignKey("players.id"))
    player2_id = Column(Integer, ForeignKey("players.id"))
    
    player1 = relationship("Player", foreign_keys=[player1_id])
    player2 = relationship("Player", foreign_keys=[player2_id])
    
    score_p1 = Column(Integer, default=0)
    score_p2 = Column(Integer, default=0)

class MatchEvent(Base):
    __tablename__ = "match_events"
    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(Integer, ForeignKey("matches.id"))
    timestamp = Column(DateTime, default=datetime.utcnow)
    event_type = Column(String) # point, fault, rally_start, rally_end
    detail = Column(String) # Coordinates or JSON string
