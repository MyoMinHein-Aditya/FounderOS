from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from models.comment import Comment
from models.startup import Startup
from models.task import Task
from models.team import Team
from models.team_member import TeamMember
from models.users import User
from services.audit_log_service import record_audit
from services.notification_service import NotificationService


class CollaborationService:
    def __init__(self, db: Session):
        self.db = db

    def _membership(self, user_id: int, team_id: int = None):
        query = self.db.query(TeamMember).filter(TeamMember.user_id == user_id)
        if team_id is not None:
            query = query.filter(TeamMember.team_id == team_id)
        return query.first()

    def create_team(self, user_id: int, name: str) -> Team:
        if self._membership(user_id):
            raise HTTPException(status_code=400, detail="You are already in a team.")
        team = Team(name=name, owner_id=user_id)
        self.db.add(team)
        self.db.flush()
        self.db.add(TeamMember(team_id=team.id, user_id=user_id, role="Admin"))
        record_audit(self.db, user_id, "CREATE_TEAM", "Team", team.id, name=name)
        self.db.commit()
        self.db.refresh(team)
        return team

    def get_my_team(self, user_id: int) -> dict:
        member = self._membership(user_id)
        if not member:
            return None
        team = self.db.query(Team).filter(Team.id == member.team_id).first()
        if not team:
            return None
        return {"id": team.id, "name": team.name, "role": member.role}

    def get_members(self, team_id: int, user_id: int) -> list:
        if not self._membership(user_id, team_id):
            raise HTTPException(status_code=404, detail="Team not found")
        rows = (
            self.db.query(TeamMember, User)
            .join(User, User.id == TeamMember.user_id)
            .filter(TeamMember.team_id == team_id)
            .order_by(TeamMember.id.asc())
            .all()
        )
        return [{"id": m.id, "name": u.name, "email": u.email, "role": m.role} for m, u in rows]

    def add_member(self, team_id: int, actor_id: int, email: str, role: str) -> bool:
        actor = self._membership(actor_id, team_id)
        if not actor:
            raise HTTPException(status_code=404, detail="Team not found")
        if actor.role != "Admin":
            raise HTTPException(status_code=403, detail="Only team admins can add members")
        user = self.db.query(User).filter(func.lower(User.email) == email.lower()).first()
        if not user or (user.role or "founder") != "founder":
            raise HTTPException(status_code=404, detail="No founder account found for that email")
        if self._membership(user.id):
            raise HTTPException(status_code=400, detail="User is already member of a team.")

        self.db.add(TeamMember(team_id=team_id, user_id=user.id, role=role))
        record_audit(self.db, actor_id, "ADD_TEAM_MEMBER", "Team", team_id, member_id=user.id, role=role)
        self.db.commit()
        NotificationService(self.db).push(user.id, "You have been added to a team.", "/team")
        return True

    def leave_team(self, team_id: int, user_id: int):
        member = self._membership(user_id, team_id)
        if not member:
            raise HTTPException(status_code=404, detail="Team not found")
        team = self.db.get(Team, team_id)
        if team and team.owner_id == user_id:
            raise HTTPException(status_code=400, detail="The team owner cannot leave the team")
        self.db.delete(member)
        record_audit(self.db, user_id, "LEAVE_TEAM", "Team", team_id)
        self.db.commit()

    def task_audience(self, task_id: int) -> set:
        """Users allowed to see a task's discussion: the startup owner and the owner's teammates."""
        row = (
            self.db.query(Startup.owner_id)
            .join(Task, Task.startup_id == Startup.id)
            .filter(Task.id == task_id)
            .first()
        )
        if not row:
            return set()
        # Only teams the startup owner created: joining someone else's team grants them nothing.
        teammates = (
            self.db.query(TeamMember.user_id)
            .join(Team, Team.id == TeamMember.team_id)
            .filter(Team.owner_id == row[0])
        )
        return {row[0], *(r[0] for r in teammates)}

    def _require_task_access(self, task_id: int, user_id: int):
        if user_id not in self.task_audience(task_id):
            raise HTTPException(status_code=404, detail="Task not found")

    def add_comment(self, task_id: int, user_id: int, content: str) -> Comment:
        self._require_task_access(task_id, user_id)
        user = self.db.get(User, user_id)
        comment = Comment(task_id=task_id, user_id=user_id, username=user.name, content=content)
        self.db.add(comment)
        record_audit(self.db, user_id, "ADD_COMMENT", "Task", task_id)
        self.db.commit()
        self.db.refresh(comment)
        return comment

    def get_comments(self, task_id: int, user_id: int) -> list:
        self._require_task_access(task_id, user_id)
        return self.db.query(Comment).filter(Comment.task_id == task_id).order_by(Comment.id.asc()).all()
