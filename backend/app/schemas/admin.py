from pydantic import BaseModel
from datetime import datetime


class LLMProviderCreate(BaseModel):
    name: str
    provider: str
    model_id: str
    api_key: str = ""
    base_url: str = ""
    scene: str = "question"
    priority: int = 1


class LLMProviderUpdate(BaseModel):
    name: str | None = None
    model_id: str | None = None
    api_key: str | None = None
    base_url: str | None = None
    priority: int | None = None
    is_active: bool | None = None


class LLMProviderResponse(BaseModel):
    id: int
    name: str
    provider: str
    model_id: str
    base_url: str
    scene: str
    priority: int
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class AdminUserResponse(BaseModel):
    id: int
    phone: str | None
    nickname: str
    is_admin: bool
    is_banned: bool
    interview_credits: int
    created_at: datetime

    model_config = {"from_attributes": True}


class AdminFeedbackResponse(BaseModel):
    id: int
    interview_id: int
    user_id: int
    star_rating: int
    issues: list
    text_comment: str
    created_at: datetime

    model_config = {"from_attributes": True}
