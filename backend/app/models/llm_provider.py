from datetime import datetime
from sqlalchemy import Integer, String, Boolean, DateTime, func, Text, Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column
import enum
from app.core.database import Base


class LLMScene(str, enum.Enum):
    question = "question"
    evaluation = "evaluation"
    report = "report"


class LLMProvider(Base):
    __tablename__ = "llm_providers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(64))  # e.g. "DeepSeek-V4"
    provider: Mapped[str] = mapped_column(String(32))  # "deepseek" | "tongyi" | "glm"
    model_id: Mapped[str] = mapped_column(String(128))  # e.g. "deepseek-chat"
    api_key_encrypted: Mapped[str] = mapped_column(Text, default="")
    base_url: Mapped[str] = mapped_column(String(256), default="")
    scene: Mapped[str] = mapped_column(SAEnum(LLMScene), default=LLMScene.question)
    priority: Mapped[int] = mapped_column(Integer, default=1)  # 1 = highest
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
