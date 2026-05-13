import json
import os
import aiofiles
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_db
from app.core.config import get_settings
from app.core.security import get_current_user
from app.models.user import User
from app.models.resume import Resume
from app.models.interview import Interview, Answer, InterviewStatus
from app.models.report import Report, ReportStatus
from app.schemas.interview import (
    ResumeResponse, CreateInterviewRequest, InterviewResponse,
    NextQuestionResponse, SubmitAnswerRequest, AnswerResponse,
)
from app.llm import gateway
from app.llm.prompts import QUESTION_SYSTEM, QUESTION_USER

router = APIRouter(prefix="/api", tags=["interview"])
settings = get_settings()

ALLOWED_RESUME_TYPES = {"application/pdf", "application/msword",
                         "application/vnd.openxmlformats-officedocument.wordprocessingml.document"}


@router.post("/resumes", response_model=ResumeResponse)
async def upload_resume(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if file.content_type not in ALLOWED_RESUME_TYPES:
        raise HTTPException(status_code=400, detail="Only PDF and Word files are supported")

    # 存储文件
    upload_dir = settings.local_upload_dir
    os.makedirs(upload_dir, exist_ok=True)
    filename = f"{user.id}_{int(datetime.now().timestamp())}_{file.filename}"
    file_path = os.path.join(upload_dir, filename)

    async with aiofiles.open(file_path, "wb") as f:
        content = await file.read()
        await f.write(content)

    file_url = f"/uploads/{filename}"
    parsed_content = _parse_resume(file_path, file.content_type)

    resume = Resume(user_id=user.id, filename=file.filename, file_url=file_url, parsed_content=parsed_content)
    db.add(resume)
    await db.commit()
    await db.refresh(resume)
    return resume


def _parse_resume(file_path: str, content_type: str) -> dict:
    """简单解析简历文本内容，v0.1 直接提取原文"""
    try:
        if "pdf" in content_type:
            import pdfplumber
            with pdfplumber.open(file_path) as pdf:
                text = "\n".join(page.extract_text() or "" for page in pdf.pages)
        else:
            from docx import Document
            doc = Document(file_path)
            text = "\n".join(p.text for p in doc.paragraphs)
        return {"raw_text": text[:5000]}  # 截取前 5000 字符
    except Exception:
        return {"raw_text": ""}


@router.get("/resumes", response_model=list[ResumeResponse])
async def list_resumes(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(select(Resume).where(Resume.user_id == user.id).order_by(Resume.created_at.desc()))
    return list(result.scalars().all())


@router.post("/interviews", response_model=InterviewResponse)
async def create_interview(
    req: CreateInterviewRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    interview = Interview(
        user_id=user.id,
        resume_id=req.resume_id,
        jd_content=req.jd_content,
        interview_type=req.interview_type,
        status=InterviewStatus.preparing,
    )
    db.add(interview)
    await db.commit()
    await db.refresh(interview)
    return interview


@router.get("/interviews/{interview_id}", response_model=InterviewResponse)
async def get_interview(
    interview_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    interview = await _get_interview_or_404(db, interview_id, user.id)
    return interview


@router.post("/interviews/{interview_id}/start", response_model=InterviewResponse)
async def start_interview(
    interview_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    interview = await _get_interview_or_404(db, interview_id, user.id)
    if interview.status != InterviewStatus.preparing:
        raise HTTPException(status_code=400, detail="Interview already started")

    interview.status = InterviewStatus.in_progress
    interview.start_time = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(interview)
    return interview


@router.post("/interviews/{interview_id}/next-question", response_model=NextQuestionResponse)
async def next_question(
    interview_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    interview = await _get_interview_or_404(db, interview_id, user.id)
    if interview.status != InterviewStatus.in_progress:
        raise HTTPException(status_code=400, detail="Interview is not in progress")

    # 检查全场时长
    elapsed = _elapsed_seconds(interview)
    if elapsed >= settings.interview_max_seconds:
        interview.status = InterviewStatus.timeout
        interview.end_time = datetime.now(timezone.utc)
        await db.commit()
        raise HTTPException(status_code=400, detail="Interview time limit reached")

    # 获取简历摘要
    resume_summary = ""
    if interview.resume_id:
        result = await db.execute(select(Resume).where(Resume.id == interview.resume_id))
        resume = result.scalar_one_or_none()
        if resume and resume.parsed_content:
            resume_summary = resume.parsed_content.get("raw_text", "")[:1000]

    # 已问题目
    covered_topics = [q.get("question", "")[:50] for q in (interview.questions or [])]

    # 获取上一题评分
    last_score = 7
    answers_result = await db.execute(
        select(Answer).where(Answer.interview_id == interview_id).order_by(Answer.question_index.desc())
    )
    last_answer = answers_result.scalars().first()

    messages = [
        {"role": "system", "content": QUESTION_SYSTEM},
        {"role": "user", "content": QUESTION_USER.format(
            jd=interview.jd_content[:1000],
            resume_summary=resume_summary or "No resume provided",
            round_number=interview.current_question_index + 1,
            covered_topics=", ".join(covered_topics) or "None",
            last_score=last_score,
        )},
    ]

    raw = await gateway.chat("question", messages, db)
    try:
        q_data = json.loads(raw)
    except json.JSONDecodeError:
        q_data = {"question": raw, "type": "behavioral", "difficulty": "medium", "follow_up_trigger": 0.5}

    # 追加到 questions 列表
    questions = list(interview.questions or [])
    questions.append(q_data)
    interview.questions = questions
    await db.commit()

    return NextQuestionResponse(
        question=q_data["question"],
        question_index=interview.current_question_index,
        interview_type=q_data.get("type", "behavioral"),
        difficulty=q_data.get("difficulty", "medium"),
        think_buffer_seconds=settings.think_buffer_seconds,
        question_max_seconds=settings.question_max_seconds,
        interview_elapsed_seconds=elapsed,
        interview_max_seconds=settings.interview_max_seconds,
    )


@router.post("/interviews/{interview_id}/answers", response_model=AnswerResponse)
async def submit_answer(
    interview_id: int,
    req: SubmitAnswerRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    interview = await _get_interview_or_404(db, interview_id, user.id)
    if interview.status != InterviewStatus.in_progress:
        raise HTTPException(status_code=400, detail="Interview is not in progress")

    answer = Answer(
        interview_id=interview_id,
        question_index=req.question_index,
        question_text=req.question_text,
        transcript_text=req.transcript_text,
        audio_url=req.audio_url,
        duration_sec=req.duration_sec,
    )
    db.add(answer)

    # 推进题目计数
    interview.current_question_index = req.question_index + 1
    await db.commit()
    await db.refresh(answer)
    return answer


@router.post("/interviews/{interview_id}/complete")
async def complete_interview(
    interview_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    interview = await _get_interview_or_404(db, interview_id, user.id)
    if interview.status not in (InterviewStatus.in_progress, InterviewStatus.timeout):
        raise HTTPException(status_code=400, detail="Interview cannot be completed in current status")

    interview.status = InterviewStatus.completed
    interview.end_time = datetime.now(timezone.utc)

    # 创建待生成报告占位
    report = Report(interview_id=interview_id, status=ReportStatus.pending)
    db.add(report)
    await db.commit()
    await db.refresh(report)

    # 触发 Celery 异步报告生成
    from app.tasks.report import generate_report
    generate_report.delay(interview_id)

    return {"message": "Interview completed, report generation started", "report_id": report.id}


async def _get_interview_or_404(db: AsyncSession, interview_id: int, user_id: int) -> Interview:
    result = await db.execute(
        select(Interview).where(Interview.id == interview_id, Interview.user_id == user_id)
    )
    interview = result.scalar_one_or_none()
    if not interview:
        raise HTTPException(status_code=404, detail="Interview not found")
    return interview


def _elapsed_seconds(interview: Interview) -> int:
    if not interview.start_time:
        return 0
    now = datetime.now(timezone.utc)
    start = interview.start_time.replace(tzinfo=timezone.utc) if interview.start_time.tzinfo is None else interview.start_time
    return int((now - start).total_seconds())
