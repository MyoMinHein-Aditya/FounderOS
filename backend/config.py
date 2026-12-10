from functools import lru_cache

from dotenv import load_dotenv
from pydantic_settings import BaseSettings, SettingsConfigDict

load_dotenv()


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    DATABASE_URL: str = "sqlite:///./test.db"
    ENVIRONMENT: str = "dev"
    JWT_SECRET_KEY: str = ""
    GROQ_API_KEY: str = ""
    # Comma separated list of browser origins allowed by CORS.
    FRONTEND_ORIGINS: str = "https://founder-os-frontend-kappa.vercel.app,http://localhost:5173"

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.FRONTEND_ORIGINS.split(",") if o.strip() and o.strip() != "*"]


@lru_cache()
def get_settings():
    return Settings()
