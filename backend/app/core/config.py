from pydantic_settings import BaseSettings, SettingsConfigDict
from functools import lru_cache


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # App
    app_env: str = "development"
    frontend_url: str = "http://localhost:3000"
    backend_url: str = "http://localhost:8000"

    # Mock switches
    use_mock_llm: bool = True
    use_mock_stt: bool = True
    use_mock_auth: bool = True

    # Database
    database_url: str = "postgresql+asyncpg://postgres:postgres@postgres:5432/goldinterview"
    redis_url: str = "redis://redis:6379/0"

    # JWT
    jwt_secret: str = "change-me-in-production"
    jwt_expire_minutes: int = 30
    refresh_token_expire_days: int = 30

    # DeepSeek
    deepseek_api_key: str = ""
    deepseek_base_url: str = "https://api.deepseek.com"

    # 通义千问
    tongyi_api_key: str = ""
    tongyi_base_url: str = "https://dashscope.aliyuncs.com/compatible-mode/v1"

    # 讯飞
    xunfei_appid: str = ""
    xunfei_api_key: str = ""
    xunfei_api_secret: str = ""

    # 微信
    wechat_appid: str = ""
    wechat_app_secret: str = ""

    # 阿里云 SMS
    aliyun_access_key_id: str = ""
    aliyun_access_key_secret: str = ""
    aliyun_sms_sign_name: str = ""
    aliyun_sms_template_code: str = ""

    # 文件存储
    storage_type: str = "local"
    local_upload_dir: str = "/app/uploads"
    oss_access_key_id: str = ""
    oss_access_key_secret: str = ""
    oss_bucket: str = ""
    oss_region: str = ""

    # 面试管控默认值
    question_max_seconds: int = 180  # 单题 3 分钟
    interview_max_seconds: int = 3600  # 全场 60 分钟
    think_buffer_seconds: int = 15  # 思考缓冲时间


@lru_cache
def get_settings() -> Settings:
    return Settings()
