import asyncio
import json
from app.tasks.celery_app import celery_app


@celery_app.task(name="generate_report", bind=True, max_retries=3)
def generate_report(self, interview_id: int):
    """两步法生成面试报告"""
    asyncio.run(_async_generate_report(interview_id))


async def _async_generate_report(interview_id: int):
    from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
    from sqlalchemy import select
    from app.core.config import get_settings
    from app.models.interview import Interview
    from app.models.report import Report, ReportStatus
    from app.models.resume import Resume
    from app.llm import gateway
    from app.llm.prompts import (
        EVALUATION_SYSTEM, EVALUATION_USER,
        REPORT_SYSTEM, REPORT_USER,
    )
    import asyncio

    settings = get_settings()
    engine = create_async_engine(settings.database_url)
    SessionLocal = async_sessionmaker(engine, expire_on_commit=False)

    async with SessionLocal() as db:
        # 获取面试和答案
        interview_result = await db.execute(select(Interview).where(Interview.id == interview_id))
        interview = interview_result.scalar_one_or_none()
        if not interview:
            return

        report_result = await db.execute(select(Report).where(Report.interview_id == interview_id))
        report = report_result.scalar_one_or_none()
        if not report:
            return

        report.status = ReportStatus.generating
        await db.commit()

        from app.models.interview import Answer
        answers_result = await db.execute(
            select(Answer).where(Answer.interview_id == interview_id).order_by(Answer.question_index)
        )
        answers = list(answers_result.scalars().all())

        if not answers:
            report.status = ReportStatus.failed
            await db.commit()
            await engine.dispose()
            return

        # Step 1：逐题并行评分
        async def score_one(answer: Answer) -> dict:
            messages = [
                {"role": "system", "content": EVALUATION_SYSTEM},
                {"role": "user", "content": EVALUATION_USER.format(
                    question=answer.question_text,
                    transcript=answer.transcript_text or "(no answer provided)",
                )},
            ]
            raw = await gateway.chat("evaluation", messages, db)
            try:
                score_data = json.loads(raw)
            except json.JSONDecodeError:
                score_data = {"score": 5, "missing_points": [], "strengths": [], "suggested_outline": raw}
            score_data["question_index"] = answer.question_index
            score_data["question"] = answer.question_text
            return score_data

        per_question_scores = await asyncio.gather(*[score_one(a) for a in answers])

        # Step 2：综合报告
        duration_min = 0
        if interview.start_time and interview.end_time:
            duration_min = int((interview.end_time - interview.start_time).total_seconds() / 60)

        messages = [
            {"role": "system", "content": REPORT_SYSTEM},
            {"role": "user", "content": REPORT_USER.format(
                position="Target Position",
                interview_type=interview.interview_type,
                duration_minutes=duration_min,
                question_count=len(answers),
                per_question_json=json.dumps(list(per_question_scores), ensure_ascii=False, indent=2),
            )},
        ]
        raw = await gateway.chat("report", messages, db)
        try:
            comprehensive = json.loads(raw)
        except json.JSONDecodeError:
            comprehensive = {"dimension_scores": {}, "highlights": [], "improvements": [], "next_practice_focus": raw}

        report.per_question_scores = list(per_question_scores)
        report.dimension_scores = comprehensive.get("dimension_scores", {})
        report.highlights = comprehensive.get("highlights", [])
        report.improvements = comprehensive.get("improvements", [])
        report.next_practice_focus = comprehensive.get("next_practice_focus", "")
        report.status = ReportStatus.completed
        await db.commit()

    await engine.dispose()
