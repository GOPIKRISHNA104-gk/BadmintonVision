from typing import List, Annotated
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_db
from app.models.match import Player
from app.schemas.match import PlayerCreate, PlayerResponse

router = APIRouter()

@router.post("/", response_model=PlayerResponse)
async def create_player(player: PlayerCreate, db: Annotated[AsyncSession, Depends(get_db)]):
    new_player = Player(**player.model_dump())
    db.add(new_player)
    await db.commit()
    await db.refresh(new_player)
    return new_player

@router.get("/", response_model=List[PlayerResponse])
async def read_players(db: Annotated[AsyncSession, Depends(get_db)]):
    result = await db.execute(select(Player))
    return result.scalars().all()
