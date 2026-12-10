from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env."""

    DATABASE_URL: str = "sqlite:///./test.db"
    ENVIRONMENT: str = "dev"
    JWT_SECRET_KEY: str = Field(min_length=32)
    ALGORITHM: str = "HS256"
    GROQ_API_KEY: str = ""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @field_validator("ENVIRONMENT")
    @classmethod
    def normalize_environment(cls, value: str) -> str:
        return value.strip().lower()


@lru_cache()
def get_settings() -> Settings:
    return Settings()
