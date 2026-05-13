import asyncio
import json
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.core.config import get_settings

router = APIRouter(tags=["speech"])
settings = get_settings()

MOCK_TRANSCRIPTS = [
    "I think I have relevant experience from my previous role where I led a team of five engineers.",
    "The project was challenging but I managed to deliver it on time by prioritizing tasks effectively.",
    "In that situation I had to make a quick decision and I chose to communicate clearly with all stakeholders.",
    "My greatest achievement was reducing the system latency by thirty percent through optimization.",
    "I handle pressure by breaking down tasks into smaller pieces and focusing on one thing at a time.",
]


@router.websocket("/ws/interview/{interview_id}/stt")
async def stt_websocket(websocket: WebSocket, interview_id: int):
    await websocket.accept()
    transcript_index = 0

    try:
        while True:
            data = await websocket.receive_bytes()

            if settings.use_mock_stt:
                # Mock：模拟转录延迟后返回预设文本
                await asyncio.sleep(0.5)
                words = MOCK_TRANSCRIPTS[transcript_index % len(MOCK_TRANSCRIPTS)].split()
                for i, word in enumerate(words):
                    partial = " ".join(words[: i + 1])
                    await websocket.send_json({"type": "partial", "text": partial})
                    await asyncio.sleep(0.08)
                final_text = MOCK_TRANSCRIPTS[transcript_index % len(MOCK_TRANSCRIPTS)]
                await websocket.send_json({"type": "final", "text": final_text})
                transcript_index += 1
            else:
                # 真实讯飞 STT 接入（v0.5 完整实现）
                await websocket.send_json({"type": "error", "message": "Real STT not configured"})

    except WebSocketDisconnect:
        pass
