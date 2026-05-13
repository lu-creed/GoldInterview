from pydantic import BaseModel, field_validator
from datetime import datetime


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class WechatLoginRequest(BaseModel):
    code: str  # 微信授权 code


class PhoneLoginRequest(BaseModel):
    phone: str
    code: str  # 短信验证码


class SendSmsRequest(BaseModel):
    phone: str

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        if not v.isdigit() or len(v) != 11:
            raise ValueError("Invalid phone number")
        return v


class RefreshTokenRequest(BaseModel):
    refresh_token: str


class UserResponse(BaseModel):
    id: int
    nickname: str
    avatar_url: str | None
    is_admin: bool
    interview_credits: int
    created_at: datetime

    model_config = {"from_attributes": True}
