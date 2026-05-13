from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.core.database import get_db
from app.core.security import get_current_admin
from app.models.user import User
from app.models.feedback import Feedback
from app.models.interview import Interview
from app.models.llm_provider import LLMProvider
from app.schemas.admin import (
    LLMProviderCreate, LLMProviderUpdate, LLMProviderResponse,
    AdminUserResponse, AdminFeedbackResponse,
)

router = APIRouter(prefix="/admin", tags=["admin"])


# ─── LLM 供应商管理 ────────────────────────────────────────────────

@router.get("/llm-providers", response_model=list[LLMProviderResponse])
async def list_llm_providers(
    db: AsyncSession = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    result = await db.execute(select(LLMProvider).order_by(LLMProvider.scene, LLMProvider.priority))
    return list(result.scalars().all())


@router.post("/llm-providers", response_model=LLMProviderResponse)
async def create_llm_provider(
    req: LLMProviderCreate,
    db: AsyncSession = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    provider = LLMProvider(
        name=req.name,
        provider=req.provider,
        model_id=req.model_id,
        api_key_encrypted=req.api_key,  # v0.1 简单存储，v0.5 加密
        base_url=req.base_url,
        scene=req.scene,
        priority=req.priority,
    )
    db.add(provider)
    await db.commit()
    await db.refresh(provider)
    return provider


@router.put("/llm-providers/{provider_id}", response_model=LLMProviderResponse)
async def update_llm_provider(
    provider_id: int,
    req: LLMProviderUpdate,
    db: AsyncSession = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    result = await db.execute(select(LLMProvider).where(LLMProvider.id == provider_id))
    provider = result.scalar_one_or_none()
    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")

    if req.name is not None:
        provider.name = req.name
    if req.model_id is not None:
        provider.model_id = req.model_id
    if req.api_key is not None:
        provider.api_key_encrypted = req.api_key
    if req.base_url is not None:
        provider.base_url = req.base_url
    if req.priority is not None:
        provider.priority = req.priority
    if req.is_active is not None:
        provider.is_active = req.is_active

    await db.commit()
    await db.refresh(provider)
    return provider


@router.delete("/llm-providers/{provider_id}")
async def delete_llm_provider(
    provider_id: int,
    db: AsyncSession = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    result = await db.execute(select(LLMProvider).where(LLMProvider.id == provider_id))
    provider = result.scalar_one_or_none()
    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")
    await db.delete(provider)
    await db.commit()
    return {"message": "Deleted"}


# ─── 用户管理 ──────────────────────────────────────────────────────

@router.get("/users", response_model=list[AdminUserResponse])
async def list_users(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    result = await db.execute(
        select(User).order_by(User.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    )
    return list(result.scalars().all())


@router.post("/users/{user_id}/ban")
async def ban_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_banned = True
    await db.commit()
    return {"message": "User banned"}


@router.post("/users/{user_id}/unban")
async def unban_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_banned = False
    await db.commit()
    return {"message": "User unbanned"}


# ─── 反馈管理 ──────────────────────────────────────────────────────

@router.get("/feedbacks", response_model=list[AdminFeedbackResponse])
async def list_feedbacks(
    min_rating: int | None = Query(None),
    max_rating: int | None = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    query = select(Feedback).order_by(Feedback.created_at.desc())
    if min_rating is not None:
        query = query.where(Feedback.star_rating >= min_rating)
    if max_rating is not None:
        query = query.where(Feedback.star_rating <= max_rating)
    query = query.offset((page - 1) * page_size).limit(page_size)
    result = await db.execute(query)
    return list(result.scalars().all())


# ─── 数据看板 ──────────────────────────────────────────────────────

@router.get("/dashboard")
async def dashboard(
    db: AsyncSession = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    user_count = (await db.execute(select(func.count(User.id)))).scalar()
    interview_count = (await db.execute(select(func.count(Interview.id)))).scalar()
    feedback_count = (await db.execute(select(func.count(Feedback.id)))).scalar()
    avg_rating = (await db.execute(select(func.avg(Feedback.star_rating)))).scalar()

    return {
        "total_users": user_count,
        "total_interviews": interview_count,
        "total_feedbacks": feedback_count,
        "average_rating": round(float(avg_rating or 0), 2),
    }
