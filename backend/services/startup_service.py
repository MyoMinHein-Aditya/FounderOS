import math

from sqlalchemy import case, func, or_
from sqlalchemy.orm import Session

from models.goal import Goal
from models.startup import Startup
from models.task import Task
from models.users import User
from models.watchlist import Watchlist
from repositories.startup import StartupRepository
from schemas.startup import StartupCreate, StartupUpdate
from services.audit_log_service import record_audit
from utils.ownership import get_owned_startup

PROFILE_FIELDS = (
    "logo_url", "website", "location", "founding_date", "business_model", "team_size",
    "target_market", "customers", "funding_sought", "estimated_valuation", "pitch",
)
# Columns that must never be set to NULL by a PATCH.
NON_NULL_FIELDS = ("name", "is_published", "revenue")


def contains(column, value: str):
    return func.lower(column).contains(value.lower(), autoescape=True)


class StartupService:
    def __init__(self, repo: StartupRepository, db: Session):
        self.repo = repo
        self.db = db

    # --- founder -----------------------------------------------------------

    def create(self, data: StartupCreate, owner_id: int) -> Startup:
        startup = Startup(
            name=data.name,
            description=data.description,
            stage=data.stage,
            industry=data.industry,
            owner_id=owner_id,
        )
        self.db.add(startup)
        self.db.flush()
        record_audit(self.db, owner_id, "CREATE_STARTUP", "Startup", startup.id, name=startup.name)
        self.db.commit()
        self.db.refresh(startup)
        return startup

    def update(self, startup_id: int, owner_id: int, data: StartupUpdate) -> dict:
        startup = get_owned_startup(self.db, startup_id, owner_id)
        changed = []
        for field, value in data.model_dump(exclude_unset=True).items():
            if value is None and field in NON_NULL_FIELDS:
                continue
            if getattr(startup, field) != value:
                setattr(startup, field, value)
                changed.append(field)
        if "is_published" in changed:
            action = "PUBLISH_STARTUP" if startup.is_published else "UNPUBLISH_STARTUP"
            record_audit(self.db, owner_id, action, "Startup", startup.id)
        other = sorted(f for f in changed if f != "is_published")
        if other:
            record_audit(self.db, owner_id, "UPDATE_STARTUP", "Startup", startup.id, fields=other)
        self.db.commit()
        self.db.refresh(startup)
        return self._format_many([startup])[0]

    def get_all_by_owner(self, owner_id: int, search: str = None, page: int = 1, limit: int = 100) -> list:
        query = self.db.query(Startup).filter(Startup.owner_id == owner_id)
        if search:
            query = query.filter(or_(contains(Startup.name, search), contains(Startup.industry, search)))
        startups = query.order_by(Startup.id.asc()).offset((page - 1) * limit).limit(limit).all()
        return self._format_many(startups)

    def get_by_id(self, startup_id: int, owner_id: int) -> Startup:
        startup = self.repo.get_by_id(startup_id)
        if startup and startup.owner_id == owner_id:
            return startup
        return None

    def compile_data(self, startup_id: int, owner_id: int) -> dict:
        startup = self.get_by_id(startup_id, owner_id)
        if not startup:
            return None
        goals = self.db.query(Goal).filter(Goal.startup_id == startup.id).all()
        tasks = self.db.query(Task).filter(Task.startup_id == startup.id).all()
        return {
            "name": startup.name,
            "description": startup.description,
            "stage": startup.stage,
            "industry": startup.industry,
            "goals": [g.title for g in goals],
            "tasks": [{"title": t.title, "status": t.status} for t in tasks],
        }

    def _progress(self, model, ids: list) -> dict:
        if not ids:
            return {}
        rows = (
            self.db.query(model.startup_id, func.count(model.id),
                          func.sum(case((model.status == "Completed", 1), else_=0)))
            .filter(model.startup_id.in_(ids))
            .group_by(model.startup_id)
            .all()
        )
        return {startup_id: (total, int(done or 0)) for startup_id, total, done in rows}

    def _format_many(self, startups: list) -> list:
        ids = [s.id for s in startups]
        goals = self._progress(Goal, ids)
        tasks = self._progress(Task, ids)
        result = []
        for s in startups:
            total_goals, completed_goals = goals.get(s.id, (0, 0))
            total_tasks, completed_tasks = tasks.get(s.id, (0, 0))
            result.append({
                "id": s.id,
                "name": s.name,
                "description": s.description or "",
                "stage": s.stage or "",
                "industry": s.industry or "",
                "owner_id": s.owner_id,
                "revenue": s.revenue or 0.0,
                "is_published": bool(s.is_published),
                **{field: getattr(s, field) for field in PROFILE_FIELDS},
                "total_goals": total_goals,
                "completed_goals": completed_goals,
                "total_tasks": total_tasks,
                "completed_tasks": completed_tasks,
                "goal_pct": self._calc_pct(completed_goals, total_goals),
                "task_pct": self._calc_pct(completed_tasks, total_tasks),
            })
        return result

    def _calc_pct(self, completed: int, total: int) -> int:
        return int((completed / total) * 100) if total > 0 else 0

    # --- investor (published startups only) --------------------------------

    def _published(self):
        return (
            self.db.query(Startup, User.name)
            .outerjoin(User, User.id == Startup.owner_id)
            .filter(Startup.is_published.is_(True))
        )

    def _public_items(self, rows: list, investor_id: int) -> list:
        ids = [startup.id for startup, _ in rows]
        watched = set()
        if ids:
            watched = {
                row[0] for row in self.db.query(Watchlist.startup_id)
                .filter(Watchlist.investor_id == investor_id, Watchlist.startup_id.in_(ids))
            }
        return [{
            "id": s.id,
            "name": s.name,
            "description": s.description or "",
            "stage": s.stage or "",
            "industry": s.industry or "",
            "revenue": s.revenue or 0.0,
            "location": s.location,
            "logo_url": s.logo_url,
            "website": s.website,
            "funding_sought": s.funding_sought,
            "founder_name": founder_name or "N/A",
            "is_watchlisted": s.id in watched,
        } for s, founder_name in rows]

    def get_public_startups(self, investor_id: int, search: str = None, industry: str = None,
                            stage: str = None, sort_by: str = "newest", page: int = 1, limit: int = 10) -> dict:
        query = self._published()
        if search:
            query = query.filter(or_(contains(Startup.name, search), contains(Startup.description, search),
                                     contains(Startup.industry, search)))
        if industry:
            query = query.filter(func.lower(func.trim(Startup.industry)) == industry.strip().lower())
        if stage:
            query = query.filter(func.lower(func.trim(Startup.stage)) == stage.strip().lower())
        total = query.count()
        order = {
            "name": (func.lower(Startup.name).asc(), Startup.id.asc()),
            "revenue": (func.coalesce(Startup.revenue, 0).desc(), Startup.id.desc()),
        }.get(sort_by, (Startup.id.desc(),))
        rows = query.order_by(*order).offset((page - 1) * limit).limit(limit).all()
        return {
            "items": self._public_items(rows, investor_id),
            "total": total,
            "page": page,
            "limit": limit,
            "total_pages": math.ceil(total / limit),
        }

    def get_public_detail(self, investor_id: int, startup_id: int) -> dict:
        row = self._published().filter(Startup.id == startup_id).first()
        if not row:
            return None
        startup = row[0]
        item = self._public_items([row], investor_id)[0]
        for field in ("founding_date", "business_model", "team_size", "target_market",
                      "customers", "estimated_valuation", "pitch"):
            item[field] = getattr(startup, field)
        return item

    def get_watchlisted(self, investor_id: int) -> list:
        rows = (
            self._published()
            .join(Watchlist, Watchlist.startup_id == Startup.id)
            .filter(Watchlist.investor_id == investor_id)
            .order_by(Watchlist.id.desc())
            .all()
        )
        return self._public_items(rows, investor_id)

    def get_filters(self) -> dict:
        def distinct(column):
            rows = self.db.query(column).filter(Startup.is_published.is_(True)).distinct().all()
            return sorted({r[0].strip() for r in rows if r[0] and r[0].strip()}, key=str.lower)

        return {"industries": distinct(Startup.industry), "stages": distinct(Startup.stage)}

    def get_market(self) -> dict:
        def grouped(column):
            name = func.coalesce(func.nullif(column, ""), "Unspecified").label("name")
            rows = (
                self.db.query(name, func.count(Startup.id))
                .filter(Startup.is_published.is_(True))
                .group_by(name)
                .order_by(func.count(Startup.id).desc(), name)
                .all()
            )
            return [{"name": n, "count": c} for n, c in rows]

        total, funding = (
            self.db.query(func.count(Startup.id), func.sum(Startup.funding_sought))
            .filter(Startup.is_published.is_(True))
            .one()
        )
        return {
            "total_startups": total,
            "by_industry": grouped(Startup.industry),
            "by_stage": grouped(Startup.stage),
            "total_funding_sought": float(funding or 0),
        }
