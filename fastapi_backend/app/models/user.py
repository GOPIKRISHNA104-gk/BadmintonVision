from sqlalchemy import Column, Integer, String, Boolean, Enum
from app.core.database import Base
import enum

class UserRole(str, enum.Enum):
    ADMIN = "admin"
    COACH = "coach"
    PLAYER = "player"
    OFFICIAL = "official"

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String)
    role = Column(String, default=UserRole.PLAYER)
    is_active = Column(Boolean, default=True)
