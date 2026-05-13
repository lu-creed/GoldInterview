import json
import asyncio
from typing import Any
from openai import AsyncOpenAI
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.config import get_settings
from app.models.llm_provider import LLMProvider

settings = get_settings()

# Mock 问题库（用于 USE_MOCK_LLM=true 时）
MOCK_QUESTIONS = [
    {
        "question": "Tell me about yourself and why you're interested in this role.",
        "type": "behavioral",
        "difficulty": "easy",
        "follow_up_trigger": 0.6,
    },
    {
        "question": "Describe a challenging project you worked on. What was your role and what did you achieve?",
        "type": "behavioral",
        "difficulty": "medium",
        "follow_up_trigger": 0.5,
    },
    {
        "question": "Give me an example of a time you had to work under pressure. How did you handle it?",
        "type": "behavioral",
        "difficulty": "medium",
        "follow_up_trigger": 0.5,
    },
    {
        "question": "What is your greatest professional achievement so far?",
        "type": "behavioral",
        "difficulty": "easy",
        "follow_up_trigger": 0.7,
    },
    {
        "question": "How do you prioritize tasks when you have multiple deadlines?",
        "type": "situational",
        "difficulty": "medium",
        "follow_up_trigger": 0.5,
    },
]

MOCK_QUESTION_SCORE = {
    "score": 7,
    "missing_points": ["Could include more specific metrics", "STAR structure not fully complete"],
    "strengths": ["Good opening context", "Clear action described"],
    "suggested_outline": "Start with the Situation briefly, focus more on your specific Actions and quantify the Result.",
}

MOCK_COMPREHENSIVE_REPORT = {
    "dimension_scores": {
        "fluency": 7.0,
        "relevance": 6.5,
        "structure": 6.0,
        "confidence": 7.5,
    },
    "highlights": [
        "Demonstrated clear communication style throughout the interview",
        "Provided relevant examples from your work experience",
        "Maintained good composure when answering difficult questions",
    ],
    "improvements": [
        {"point": "Use the STAR structure more consistently", "priority": "high"},
        {"point": "Quantify your achievements with specific numbers", "priority": "high"},
        {"point": "Expand on the Result part of your answers", "priority": "medium"},
    ],
    "next_practice_focus": "Focus on structuring answers using STAR method and including measurable outcomes in your responses.",
}


async def _get_active_provider(db: AsyncSession, scene: str) -> LLMProvider | None:
    result = await db.execute(
        select(LLMProvider)
        .where(LLMProvider.scene == scene, LLMProvider.is_active == True)
        .order_by(LLMProvider.priority)
    )
    return result.scalars().first()


async def _call_openai_compatible(provider: LLMProvider, messages: list[dict]) -> str:
    client = AsyncOpenAI(
        api_key=provider.api_key_encrypted,
        base_url=provider.base_url or None,
    )
    response = await client.chat.completions.create(
        model=provider.model_id,
        messages=messages,
        temperature=0.7,
    )
    return response.choices[0].message.content or ""


async def chat(scene: str, messages: list[dict], db: AsyncSession) -> str:
    """统一 LLM 调用入口，支持 Mock 和真实多供应商调用"""
    if settings.use_mock_llm:
        return _mock_response(scene, messages)

    providers_result = await db.execute(
        select(LLMProvider)
        .where(LLMProvider.scene == scene, LLMProvider.is_active == True)
        .order_by(LLMProvider.priority)
    )
    providers = list(providers_result.scalars().all())

    if not providers:
        # 没有配置供应商时降级到 mock
        return _mock_response(scene, messages)

    last_error = None
    for provider in providers:
        try:
            return await _call_openai_compatible(provider, messages)
        except Exception as e:
            last_error = e
            continue

    raise RuntimeError(f"All LLM providers failed. Last error: {last_error}")


def _mock_response(scene: str, messages: list[dict]) -> str:
    if scene == "question":
        # 根据已问题数返回不同 mock 题
        user_content = messages[-1].get("content", "") if messages else ""
        idx = 0
        if "round" in user_content.lower():
            for i, char in enumerate(user_content):
                if char.isdigit():
                    idx = min(int(char), len(MOCK_QUESTIONS) - 1)
                    break
        q = MOCK_QUESTIONS[idx % len(MOCK_QUESTIONS)]
        return json.dumps(q, ensure_ascii=False)

    elif scene == "evaluation":
        return json.dumps(MOCK_QUESTION_SCORE, ensure_ascii=False)

    elif scene == "report":
        return json.dumps(MOCK_COMPREHENSIVE_REPORT, ensure_ascii=False)

    return json.dumps({"message": "mock response"}, ensure_ascii=False)
