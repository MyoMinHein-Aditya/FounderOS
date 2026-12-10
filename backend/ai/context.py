from models.startup import Startup
from models.goal import Goal
from models.task import Task

# Newest goals and tasks sent to the model.
CONTEXT_LIMIT = 50


def get_context(db, current_user):
    startups = db.query(Startup).filter(Startup.owner_id == current_user["user_id"]).all()
    ids = [s.id for s in startups]
    goals = db.query(Goal).filter(Goal.startup_id.in_(ids)).order_by(Goal.id.desc()).limit(CONTEXT_LIMIT).all()
    tasks = db.query(Task).filter(Task.startup_id.in_(ids)).order_by(Task.id.desc()).limit(CONTEXT_LIMIT).all()
    return [
        {
            "startup": s.name,
            "stage": s.stage,
            "industry": s.industry,
            "goals": [g.title for g in goals if g.startup_id == s.id],
            "tasks": [t.title for t in tasks if t.startup_id == s.id],
        }
        for s in startups
    ]
