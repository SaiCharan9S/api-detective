"""Application configuration."""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration loaded from environment variables."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    request_timeout: float = 30.0
    follow_redirects: bool = True
    max_response_size: int = 10 * 1024 * 1024  # 10 MB

    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    # --- AI review (Ollama) ---
    # Default model name. Users with the requested model installed can set
    # ``OLLAMA_MODEL=MiniMax M3`` in their .env file. The application makes
    # no assumption that any specific model is present — it surfaces the
    # error gracefully if the model cannot be reached.
    ollama_model: str = "MiniMax M3"
    ollama_host: str = "http://localhost:11434"
    ai_timeout_seconds: float = 60.0
    ai_max_tokens: int = 1500

    # --- OpenAPI scanner ---
    # Safety cap on the number of endpoints parsed from a single spec so a
    # malicious 100k-endpoint document cannot pin a worker for minutes.
    openapi_max_endpoints: int = 500


settings = Settings()
