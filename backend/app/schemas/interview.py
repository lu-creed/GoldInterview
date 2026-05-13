from pydantic import BaseModel
from datetime import datetime
from typing import Any


class ResumeResponse(BaseModel):
    id: int
    filename: str
    file_url: str
    parsed_content: dict | None
    created_at: datetime

    model_config = {"from_attributes": True}


class CreateInterviewRequest(BaseModel):
    resume_id: int | None = None
    jd_content: str
    interview_type: str = "behavioral"


class InterviewResponse(BaseModel):
    id: int
    status: str
    interview_type: str
    jd_content: str
    current_question_index: int
    start_time: datetime | None
    created_at: datetime

    model_config = {"from_attributes": True}


class NextQuestionResponse(BaseModel):
    question: str
    question_index: int
    interview_type: str
    difficulty: str
    think_buffer_seconds: int
    question_max_seconds: int
    interview_elapsed_seconds: int
    interview_max_seconds: int


class SubmitAnswerRequest(BaseModel):
    question_index: int
    question_text: str
    transcript_text: str
    duration_sec: int
    audio_url: str | None = None


class AnswerResponse(BaseModel):
    id: int
    question_index: int
    transcript_text: str
    duration_sec: int

    model_config = {"from_attributes": True}
