# GoldInterview v0.1 启动指南

## 快速启动（开发模式）

```bash
cd "Project GoldInterview"

# 1. 复制环境变量（已存在则跳过）
cp .env.example .env

# 2. 启动所有服务（首次需要拉取镜像，约 3-5 分钟）
docker compose -f docker-compose.dev.yml up --build

# 3. 运行数据库迁移（新开终端）
docker compose -f docker-compose.dev.yml exec backend alembic upgrade head
```

服务启动后：

| 地址 | 说明 |
|---|---|
| http://localhost:3000 | 用户端前端 |
| http://localhost:3000/admin | 管理后台 |
| http://localhost:8000/docs | FastAPI 接口文档 |

## Mock 模式说明

默认 `.env` 中以下开关全为 `true`，无需真实账号即可跑通完整流程：

- `USE_MOCK_LLM=true` — AI 问题和报告使用预设数据
- `USE_MOCK_STT=true` — 语音转录使用预设文本
- `USE_MOCK_AUTH=true` — 登录页点"一键开发者登录"即可

## 接入真实服务（关闭 Mock）

1. 编辑 `.env`，填入对应 Key：
   ```
   USE_MOCK_LLM=false
   DEEPSEEK_API_KEY=sk-xxx

   USE_MOCK_STT=false
   XUNFEI_APPID=xxx
   XUNFEI_API_KEY=xxx
   XUNFEI_API_SECRET=xxx

   USE_MOCK_AUTH=false
   WECHAT_APPID=xxx
   WECHAT_APP_SECRET=xxx
   ```

2. 在管理后台 `/admin/llm` 新增 LLM 供应商配置（DeepSeek-V4）

3. 重启服务：`docker compose -f docker-compose.dev.yml restart backend worker`

## 完整用户流程

```
/login（开发者登录）
    → /prepare（上传简历 + 粘贴 JD + 选类型）
    → /interview/{id}（AI 提问 → 录音 → 字幕 → 计时）
    → /report/{id}（综合评分 + 逐题点评 + 提交反馈）
```

## 项目结构

```
Project GoldInterview/
├── backend/              # FastAPI + PostgreSQL + Redis + Celery
│   ├── app/
│   │   ├── api/          # 接口路由（auth, interview, report, admin）
│   │   ├── core/         # 配置、数据库、JWT
│   │   ├── llm/          # LLM Gateway（DeepSeek + Mock）
│   │   ├── models/       # SQLAlchemy 数据模型
│   │   ├── schemas/      # Pydantic 请求/响应模型
│   │   ├── speech/       # STT WebSocket（讯飞 + Mock）
│   │   └── tasks/        # Celery 异步任务（报告生成）
│   ├── alembic/          # 数据库迁移脚本
│   └── main.py
├── frontend/             # Next.js 14 (App Router + Tailwind + shadcn/ui)
│   ├── app/
│   │   ├── (auth)/login/ # 登录页
│   │   ├── (main)/       # 准备页、面试页、报告页
│   │   └── admin/        # 管理后台（看板、LLM、用户、反馈）
│   └── lib/
│       ├── api.ts        # API 客户端（自动 JWT 刷新）
│       └── store.ts      # Zustand 状态管理
├── docker-compose.yml
├── docker-compose.dev.yml
└── .env.example
```
