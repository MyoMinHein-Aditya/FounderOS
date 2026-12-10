from fastapi import HTTPException
from sqlalchemy.orm import Session

from agents.founder_agent import founder_agent
from ai.context import get_context
from ai.memory import get_history, save_message
from repositories.startup import StartupRepository
from services.startup_service import StartupService

# Number of previous chat messages sent back to the model.
HISTORY_LIMIT = 20


class AIService:
    def __init__(self, db: Session):
        self.db = db

    def process_chat(self, message: str, current_user: dict) -> str:
        user_id = current_user["user_id"]
        context = get_context(self.db, current_user)
        history = get_history(self.db, user_id, limit=HISTORY_LIMIT)

        self.db.commit()  # no connection held while the model answers; the session reopens on use
        response = founder_agent.chat(message, context, history)

        save_message(self.db, user_id, "user", message)
        save_message(self.db, user_id, "assistant", response)
        return response

    def get_history(self, user_id: int) -> list:
        return get_history(self.db, user_id, limit=200)

    def _startup_data(self, startup_id: int, user_id: int) -> dict:
        data = StartupService(StartupRepository(self.db), self.db).compile_data(startup_id, user_id)
        if not data:
            raise HTTPException(status_code=404, detail="Startup not found")
        self.db.commit()  # callers go straight to the model
        return data

    def _ask(self, prompt: str) -> str:
        return founder_agent.chat(prompt, "No additional context.", [])

    def generate_swot(self, startup_id: int, user_id: int) -> str:
        data = self._startup_data(startup_id, user_id)
        return self._ask(f"Analyze this startup and generate an interactive SWOT positioning report. Output it in a clean, human-readable text block format (do NOT use raw markdown formatting, just clean bullet points and plain text sections):\n{data}")

    def financial_analysis(self, startup_id: int, user_id: int, metrics_data: str) -> str:
        data = self._startup_data(startup_id, user_id)
        return self._ask(f"Run a financial metric analysis computing burn rate, runway, MRR growth trajectory, and CAC/LTV recommendations based on these metrics: {metrics_data}. Output the result in a clean, human-readable text block format (do NOT use raw markdown formatting, just plain text bullets and text spacing):\n{data}")

    def extract_minutes(self, notes_text: str) -> str:
        return self._ask(f"Extract actionable tasks, key decisions, and milestone deadlines from these raw meeting notes. Output the results in a clean, human-readable text list format (do NOT use raw markdown formatting, just clean bullet points):\n{notes_text}")

    def write_document(self, doc_type: str, startup_id: int, user_id: int) -> str:
        data = self._startup_data(startup_id, user_id)
        return self._ask(f"Write a detailed draft document (Type: {doc_type}) for this startup. Output it in clean, human-readable plain text sections (do NOT use raw markdown tags, keep spacing clean):\n{data}")
