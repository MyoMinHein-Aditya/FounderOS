from config import get_settings


MODEL_NAME = "openai/gpt-oss-120b"


def ask_ai(messages):
    """Call Groq only when an AI request is made, not during module import."""
    from groq import Groq

    settings = get_settings()
    if not settings.GROQ_API_KEY:
        raise RuntimeError("GROQ_API_KEY is not configured.")

    client = Groq(api_key=settings.GROQ_API_KEY)
    response = client.chat.completions.create(
        model=MODEL_NAME,
        messages=messages,
    )
    return response.choices[0].message.content
