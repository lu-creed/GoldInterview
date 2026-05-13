from datetime import datetime
from sqlalchemy import Integer, String, ForeignKey, DateTime, func, Text, Enum as SAEnum
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column
import enum
from app.core.database import Base


class InterviewType(str, enum.Enum):
    behavioral = "behavioral"
    technical = "technical"
    case = "case"
    comprehensive = "comprehensive"


class InterviewStatus(str, enum.Enum):
    preparing = "preparing"
    in_progress = "in_progress"
    completed = "completed"
    timeout = "timeout"
    abandoned = "abandoned"


class Interview(Base):
    __tablename__ = "interviews"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"))
    resume_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("resumes.id", ondelete="SET NULL"), nullable=True)
    jd_content: Mapped[str] = mapped_column(Text)
    interview_type: Mapped[str] = mapped_column(SAEnum(InterviewType), default=InterviewType.behavioral)
    status: Mapped[str] = mapped_column(SAEnum(InterviewStatus), default=InterviewStatus.preparing)
    questions: Mapped[list] = mapped_column(JSONB, default=list)  # [{question, type, difficulty}]
    current_question_index: Mapped[int] = mapped_column(Integer, default=0)
    start_time: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    end_time: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Answer(Base):
    __tablename__ = "answers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    interview_id: Mapped[int] = mapped_column(Integer, ForeignKey("interviews.id", ondelete="CASCADE"))
    question_index: Mapped[int] = mapped_column(Integer)
    question_text: Mapped[str] = mapped_column(Text)
    transcript_text: Mapped[str] = mapped_column(Text, default="")
    audio_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    duration_sec: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
