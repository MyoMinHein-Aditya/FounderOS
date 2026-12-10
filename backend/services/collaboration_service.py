from fastapi import HTTPException
from sqlalchemy.orm import Session

from models.comment import Comment
from models.startup import Startup
from models.task import Task
from models.team import Team
from models.team_member import TeamMember
from models.users import User
from services.notification_service import NotificationService


class CollaborationService:
    def __init__(self, db: Session):
        self.db = db

    def _get_team_member(self, team_id: int, user_id: int) -> TeamMember:
        member = self.db.query(TeamMember).filter(
            TeamMember.team_id == team_id,
            TeamMember.user_id == user_id,
        ).first()
        if not member:
            raise HTTPException(status_code=403, detail="You are not a member of this team")
        return member

    def _get_accessible_task(self, task_id: int, user_id: int) -> Task:
        task = self.db.query(Task).filter(Task.id == task_id).first()
        if not task:
            raise HTTPException(status_code=404, detail="Task not found")
        startup = self.db.query(Startup).filter(
            Startup.id == task.startup_id,
            Startup.owner_id == user_id,
        ).first()
        if not startup:
            raise HTTPException(status_code=403, detail="You cannot access this task")
        return task

    def create_team(self, user_id: int, name: str) -> Team:
        existing_member = self.db.query(TeamMember).filter(
            TeamMember.user_id == user_id
        ).first()
        if existing_member:
            raise HTTPException(status_code=400, detail="You are already in a team")

        team = Team(name=name.strip(), owner_id=user_id)
        self.db.add(team)
        self.db.flush()
        self.db.add(TeamMember(team_id=team.id, user_id=user_id, role="Admin"))
        self.db.commit()
        self.db.refresh(team)
        return team

    def get_my_team(self, user_id: int) -> dict | None:
        member = self.db.query(TeamMember).filter(
            TeamMember.user_id == user_id
        ).first()
        if not member:
            return None
        team = self.db.query(Team).filter(Team.id == member.team_id).first()
        if not team:
            return None
        return {"id": team.id, "name": team.name, "role": member.role}

    def get_members(self, team_id: int, user_id: int) -> list:
        self._get_team_member(team_id, user_id)
        members = self.db.query(TeamMember).filter(
            TeamMember.team_id == team_id
        ).all()
        result = []
        for member in members:
            user = self.db.query(User).filter(User.id == member.user_id).first()
            if user:
                result.append({
                    "id": member.id,
                    "name": user.name,
                    "email": user.email,
                    "role": member.role,
                })
        return result

    def add_member(self, team_id: int, requester_id: int, email: str) -> bool:
        requester = self._get_team_member(team_id, requester_id)
        if requester.role != "Admin":
            raise HTTPException(status_code=403, detail="Only team admins can add members")

        team = self.db.query(Team).filter(Team.id == team_id).first()
        if not team:
            raise HTTPException(status_code=404, detail="Team not found")
        user = self.db.query(User).filter(User.email == email.strip().lower()).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        existing = self.db.query(TeamMember).filter(
            TeamMember.user_id == user.id
        ).first()
        if existing:
            raise HTTPException(status_code=400, detail="User is already a member of a team")

        self.db.add(TeamMember(team_id=team_id, user_id=user.id, role="Member"))
        self.db.commit()
        NotificationService(self.db).push(user.id, "You have been added to a team.", "/team")
        return True

    def add_comment(self, task_id: int, user_id: int, username: str, content: str) -> Comment:
        self._get_accessible_task(task_id, user_id)
        comment = Comment(
            task_id=task_id,
            user_id=user_id,
            username=username,
            content=content.strip(),
        )
        self.db.add(comment)
        self.db.commit()
        self.db.refresh(comment)
        return comment

    def get_comments(self, task_id: int, user_id: int) -> list:
        self._get_accessible_task(task_id, user_id)
        return self.db.query(Comment).filter(
            Comment.task_id == task_id
        ).order_by(Comment.id.asc()).all()
