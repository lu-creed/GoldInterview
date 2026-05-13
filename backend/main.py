import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.core.config import get_settings
from app.api.auth import router as auth_router
from app.api.interview import router as interview_router
from app.api.report import router as report_router
from app.api.admin import router as admin_router
from app.speech.stt import router as stt_router

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    os.makedirs(settings.local_upload_dir, exist_ok=True)
    yield


app = FastAPI(title="GoldInterview API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url, "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(interview_router)
app.include_router(report_router)
app.include_router(admin_router)
app.include_router(stt_router)

# 本地文件存储静态访问（dev only）
if settings.storage_type == "local":
    os.makedirs(settings.local_upload_dir, exist_ok=True)
    app.mount("/uploads", StaticFiles(directory=settings.local_upload_dir), name="uploads")


@app.get("/health")
async def health():
    return {"status": "ok", "env": settings.app_env}
