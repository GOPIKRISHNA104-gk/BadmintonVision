from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from app.core.config import settings

engine = create_async_engine(settings.DATABASE_URL, echo=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, class_=AsyncSession)

Base = declarative_base()

async def get_db():
    async with SessionLocal() as session:
        yield session

async def init_db():
    """Create all tables on startup (SQLite auto-creates the file)."""
    async with engine.begin() as conn:
        # Import all models so they are registered with Base
        from app.models import user, match  # noqa: F401
        await conn.run_sync(Base.metadata.create_all)
