import httpx
import random
import string
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_db
from app.core.config import get_settings
from app.core.security import create_access_token, create_refresh_token, decode_token
from app.models.user import User
from app.schemas.auth import (
    WechatLoginRequest, PhoneLoginRequest, SendSmsRequest,
    RefreshTokenRequest, TokenResponse, UserResponse,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])
settings = get_settings()


async def _get_or_create_user_by_openid(db: AsyncSession, openid: str, nickname: str = "微信用户", avatar_url: str = "") -> User:
    result = await db.execute(select(User).where(User.wechat_openid == openid))
    user = result.scalar_one_or_none()
    if not user:
        user = User(wechat_openid=openid, nickname=nickname, avatar_url=avatar_url or None)
        db.add(user)
        await db.commit()
        await db.refresh(user)
    return user


async def _get_or_create_user_by_phone(db: AsyncSession, phone: str) -> User:
    result = await db.execute(select(User).where(User.phone == phone))
    user = result.scalar_one_or_none()
    if not user:
        user = User(phone=phone, nickname=f"用户{phone[-4:]}")
        db.add(user)
        await db.commit()
        await db.refresh(user)
    return user


@router.post("/wechat-login", response_model=TokenResponse)
async def wechat_login(req: WechatLoginRequest, db: AsyncSession = Depends(get_db)):
    if settings.use_mock_auth:
        user = await _get_or_create_user_by_openid(db, openid="mock_openid_dev", nickname="开发测试用户")
        return TokenResponse(
            access_token=create_access_token(user.id),
            refresh_token=create_refresh_token(user.id),
        )

    # 真实微信 OAuth：用 code 换 access_token + openid
    async with httpx.AsyncClient() as client:
        resp = await client.get(
            "https://api.weixin.qq.com/sns/oauth2/access_token",
            params={
                "appid": settings.wechat_appid,
                "secret": settings.wechat_app_secret,
                "code": req.code,
                "grant_type": "authorization_code",
            },
        )
    data = resp.json()
    if "errcode" in data:
        raise HTTPException(status_code=400, detail=f"WeChat OAuth error: {data.get('errmsg')}")

    openid = data["openid"]
    nickname = data.get("nickname", "微信用户")
    avatar_url = data.get("headimgurl", "")
    user = await _get_or_create_user_by_openid(db, openid, nickname, avatar_url)
    return TokenResponse(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
    )


@router.post("/send-sms")
async def send_sms(req: SendSmsRequest):
    if settings.use_mock_auth:
        return {"message": "Mock SMS sent. Use code: 123456"}
    # 真实阿里云 SMS 实现（v0.1 暂 mock）
    return {"message": "SMS sent"}


@router.post("/phone-login", response_model=TokenResponse)
async def phone_login(req: PhoneLoginRequest, db: AsyncSession = Depends(get_db)):
    if settings.use_mock_auth:
        if req.code != "123456":
            raise HTTPException(status_code=400, detail="Invalid verification code. Use 123456 in mock mode.")
        user = await _get_or_create_user_by_phone(db, req.phone)
        return TokenResponse(
            access_token=create_access_token(user.id),
            refresh_token=create_refresh_token(user.id),
        )
    # 真实验证：查 Redis 验证码（v0.5 实现）
    raise HTTPException(status_code=501, detail="Real SMS auth not implemented yet")


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(req: RefreshTokenRequest, db: AsyncSession = Depends(get_db)):
    payload = decode_token(req.refresh_token)
    if payload.get("type") != "refresh":
        raise HTTPException(status_code=400, detail="Not a refresh token")
    user_id = int(payload["sub"])
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user or user.is_banned:
        raise HTTPException(status_code=401, detail="User not found or banned")
    return TokenResponse(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
    )
