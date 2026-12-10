import json

from fastapi import HTTPException

from ai.llm import ask_ai

class TaskAgent:
    """
    TaskAgent breaks down complex strategic goals into concrete, actionable, and
    measurable tactical tasks/milestones.
    """
    def generate(self, goal):
        messages = [
            {
                "role": "system",
                "content": (
                    "You are FounderOS Task Planner. Your job is to break down a startup goal "
                    "into 3 to 5 clear, sequential, and highly actionable milestone tasks. "
                    "You must reply ONLY with a valid JSON object matching the format:\n"
                    '{"tasks": ["task 1 description", "task 2 description", ...]}\n'
                    "Do not output markdown codeblocks, backticks, or any other explanations."
                )
            },
            {
                "role": "user",
                "content": f"Startup Goal to break down: {goal}"
            }
        ]
        response = ask_ai(messages)
        try:
            cleaned = (response or "").strip()
            cleaned = cleaned.removeprefix("```json").removeprefix("```").removesuffix("```").strip()
            tasks = json.loads(cleaned)["tasks"]
            titles = [t.strip()[:200] for t in tasks if isinstance(t, str) and t.strip()]
        except (ValueError, KeyError, TypeError):
            titles = []
        if not titles:
            raise HTTPException(status_code=502, detail="The AI response could not be turned into tasks. Please try again.")
        return {"tasks": titles[:10]}


task_agent = TaskAgent()