from models.ai_message import AIMessage


def save_message(db, user_id, role, content):
    db.add(AIMessage(user_id=user_id, role=role, content=content))
    db.commit()


def get_history(db, user_id, limit=None):
    query = db.query(AIMessage).filter(AIMessage.user_id == user_id)
    query = query.order_by(AIMessage.created_at.desc(), AIMessage.id.desc())
    if limit:
        query = query.limit(limit)
    return [{"role": m.role, "content": m.content} for m in reversed(query.all())]
