import logging
from functools import lru_cache

from fastapi import HTTPException
from groq import Groq

from config import get_settings

logger = logging.getLogger(__name__)

MODEL_NAME = "openai/gpt-oss-120b"


@lru_cache()
def get_client() -> Groq:
    api_key = get_settings().GROQ_API_KEY
    if not api_key:
        raise HTTPException(status_code=503, detail="AI features are not configured on this server")
    return Groq(api_key=api_key, timeout=30, max_retries=1)


def ask_ai(messages):
    client = get_client()
    try:
        response = client.chat.completions.create(model=MODEL_NAME, messages=messages)
    except Exception:
        logger.exception("AI provider request failed")
        raise HTTPException(status_code=502, detail="AI provider request failed")
    return response.choices[0].message.content
