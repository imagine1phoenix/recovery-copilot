from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # LLM Configuration
    ANTHROPIC_API_KEY: Optional[str] = "sk-ant-mock-key"
    CLAUDE_MODEL: str = "claude-sonnet-4-20250514"

    # Razorpay Sandbox
    RAZORPAY_KEY_ID: Optional[str] = "rzp_test_placeholder"
    RAZORPAY_KEY_SECRET: Optional[str] = "placeholder_secret"
    RAZORPAY_WEBHOOK_SECRET: Optional[str] = "placeholder_webhook_secret"

    # App Rules and Limits
    SIMULATION_MODE: bool = True
    OUTCOME_SIMULATOR_SEED: int = 42
    MAX_RETRIES: int = 3
    COOLDOWN_HOURS: int = 6

    # CORS
    FRONTEND_URL: str = "http://localhost:5173"


settings = Settings()
