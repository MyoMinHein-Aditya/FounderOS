# FounderOS 🚀

FounderOS is an all-in-one startup operating workspace designed for founders to manage venture portfolios, track strategic goals, execute tactical milestone tasks, and consult with specialized AI agents including a strategic AI Co-Founder.

---

## 📐 System Architecture

```mermaid
graph TD
    subgraph Client [Frontend - React / Vite]
        UI[React Components]
        State[TanStack Query]
        Val[Zod Validation]
        UI <--> State
        UI <--> Val
    end

    subgraph API Gateway [Backend - FastAPI]
        Router[FastAPI Routers]
        Security[Auth & RBAC Middleware]
        Limiter[Rate Limiter]
        Router <--> Security
        Router <--> Limiter
    end

    subgraph Business Logic
        Services[Service Layer]
        Agents[AI Agents]
        Services <--> Agents
    end

    subgraph Data Access
        Repos[Repository Layer]
        ORM[SQLAlchemy ORM]
        DB[(PostgreSQL)]
        Repos <--> ORM
        ORM <--> DB
    end

    State <--> |HTTP/REST| Router
    State <--> |WebSockets| Router
    Router <--> Services
    Services <--> Repos
```

---

## 🛠️ Technology Stack

### Backend
- **Core**: Python 3.11+, [FastAPI](https://fastapi.tiangolo.com/)
- **Architecture**: Service/Repository Pattern
- **ORM & Database**: [SQLAlchemy](https://www.sqlalchemy.org/), PostgreSQL
- **Validation**: Pydantic v2 (Strict Typing), Pydantic Settings
- **Testing**: PyTest
- **Security**: JWT (python-jose), bcrypt, in-memory rate limiting

### Frontend
- **Core**: React 19, React Router 7, [Vite](https://vitejs.dev/) 8
- **State & Caching**: TanStack Query (React Query)
- **Validation**: Zod
- **Testing**: Vitest, Playwright (E2E)
- **Styling**: Tailwind CSS 4 with semantic design tokens

---

## 💡 Design Decisions & Trade-offs

1. **Service-Repository Pattern**: The backend separates HTTP routing (Controllers), business logic (Services), and database interactions (Repositories). This makes the application highly testable and loosely coupled.
2. **TanStack Query**: Chosen over standard `useEffect` for data fetching to provide robust caching, loading states, and automatic background refetching without complex Redux boilerplate.
3. **Zod Validation**: Used on the frontend to ensure that data conforms to expected shapes *before* being sent to the backend, catching errors early and reducing API load.
4. **PyTest & Playwright**: Ensures stability across the full stack. E2E tests guarantee critical user flows (Login, Goal Creation) function as expected.

---

## 📂 Repository Structure

```bash
FounderOS/
├── backend/                  # FastAPI Application
│   ├── agents/               # Specialized AI Agents
│   ├── controllers/          # API Routers (HTTP layer)
│   ├── services/             # Business Logic Layer
│   ├── repositories/         # Database Access Layer
│   ├── database/             # SQLAlchemy setup
│   ├── models/               # DB schemas (SQLAlchemy)
│   ├── schemas/              # Pydantic schemas (Validation)
│   ├── middleware/           # CORS, Rate Limiting, tracing
│   ├── tests/                # Pytest unit & integration tests
│   ├── config.py             # Environment configurations
│   ├── requirements.txt      # Python dependencies
│   └── app.py                # Server entrypoint
├── frontend/                 # React Frontend App
│   ├── src/
│   │   ├── api/              # Axios instance configuration
│   │   ├── components/       # UI & Feature components
│   │   ├── pages/            # Core views
│   │   ├── App.jsx           # App routes and auth guards
│   │   └── main.jsx          # TanStack Query Provider
│   ├── tests/                # Playwright E2E & Vitest unit tests
│   ├── package.json          # Node dependencies
│   └── vite.config.js        # Vite config
└── .github/workflows/        # CI/CD Pipeline
```

---

## 🚀 Setup & Installation

### Prerequisites
- Python 3.11 or 3.12 (the pinned backend versions target these)
- Node.js 22.12+ (or 20.19+)
- PostgreSQL for deployments; SQLite works for local development

### Backend
```bash
cd backend
python -m venv .venv
# Windows: .\.venv\Scripts\activate    macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env        # then fill in the values
python scripts/migrate.py   # create or update the database schema
uvicorn app:app --reload
```

Run `python scripts/migrate.py` before each deployment, against the target database,
before the new code starts serving traffic. Back up a production database first.

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | SQLite or PostgreSQL connection URL |
| `JWT_SECRET_KEY` | Required. Token signing key; use a long random value |
| `GROQ_API_KEY` | AI features |
| `ENVIRONMENT` | Use `production` when deployed (`dev` enables local request tracing) |
| `FRONTEND_ORIGINS` | Comma-separated browser origins allowed by CORS |

### Frontend
```bash
cd frontend
npm ci
cp .env.example .env.local
npm run dev                 # http://localhost:5173
```

| Variable | Purpose |
|----------|---------|
| `VITE_API_URL` | Backend base URL |
| `VITE_WS_URL` | WebSocket URL (`wss://` in production) |

`VITE_*` values are compiled into the public bundle, so never put secrets in them.

In development, `Ctrl+Shift+B` opens the architecture overlay. It is not part of production builds.

## 👥 Roles

Each account has one role, chosen at registration.

- **Founder**: manages their own startups, goals, tasks, notes, documents, calendar, CRM and team.
- **Investor**: discovers startup listings and market information.

## ✅ Tests

```bash
cd backend && pytest
cd frontend && npm run lint && npm test -- --run && npm run build
cd frontend && npx playwright test   # E2E; first run: npx playwright install
```

CI runs the backend tests and the frontend lint, unit tests and build. Playwright runs locally only.

## 🐳 Docker

```bash
cd backend
docker compose up --build   # reads DATABASE_URL, JWT_SECRET_KEY and others from .env
```

---

## Live Demo Guide
Click the link down below:-
1. https://founder-os-frontend-kappa.vercel.app
2. Sign Up
3. Manage
