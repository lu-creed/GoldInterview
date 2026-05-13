from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.report import Report
from app.models.feedback import Feedback
from app.models.interview import Interview
from app.schemas.report import ReportResponse, FeedbackRequest, FeedbackResponse

router = APIRouter(prefix="/api", tags=["report"])


@router.get("/reports/{interview_id}", response_model=ReportResponse)
async def get_report(
    interview_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    # 验证面试归属
    interview_result = await db.execute(
        select(Interview).where(Interview.id == interview_id, Interview.user_id == user.id)
    )
    if not interview_result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Interview not found")

    result = await db.execute(select(Report).where(Report.interview_id == interview_id))
    report = result.scalar_one_or_none()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return report


@router.post("/feedbacks", response_model=FeedbackResponse)
async def submit_feedback(
    req: FeedbackRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if req.star_rating < 1 or req.star_rating > 5:
        raise HTTPException(status_code=400, detail="star_rating must be between 1 and 5")

    # 验证面试归属
    interview_result = await db.execute(
        select(Interview).where(Interview.id == req.interview_id, Interview.user_id == user.id)
    )
    if not interview_result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Interview not found")

    # 防止重复提交
    existing = await db.execute(
        select(Feedback).where(Feedback.interview_id == req.interview_id, Feedback.user_id == user.id)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Feedback already submitted for this interview")

    feedback = Feedback(
        interview_id=req.interview_id,
        user_id=user.id,
        star_rating=req.star_rating,
        issues=req.issues,
        text_comment=req.text_comment,
    )
    db.add(feedback)
    await db.commit()
    await db.refresh(feedback)
    return feedback
