from pydantic import BaseModel
from datetime import datetime
from typing import Any


class ReportResponse(BaseModel):
    id: int
    interview_id: int
    status: str
    per_question_scores: list
    dimension_scores: dict
    highlights: list
    improvements: list
    next_practice_focus: str
    created_at: datetime

    model_config = {"from_attributes": True}


class FeedbackRequest(BaseModel):
    interview_id: int
    star_rating: int  # 1-5
    issues: list[str] = []
    text_comment: str = ""


class FeedbackResponse(BaseModel):
    id: int
    star_rating: int
    issues: list
    text_comment: str
    created_at: datetime

    model_config = {"from_attributes": True}
