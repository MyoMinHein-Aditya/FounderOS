import threading
import time

from fastapi import Request
from fastapi.responses import JSONResponse

AUTH_PATHS = {"/auth/login", "/auth/register"}


class RateLimiter:
    """In-memory sliding window limiter (per process)."""

    def __init__(self, limit: int = 60, window: int = 60):
        self.limit = limit
        self.window = window
        self.requests = {}
        self._lock = threading.Lock()
        self._last_prune = time.time()

    def is_allowed(self, key: str) -> bool:
        now = time.time()
        with self._lock:
            if now - self._last_prune >= self.window:
                self._prune(now)
            hits = [t for t in self.requests.get(key, []) if now - t < self.window]
            allowed = len(hits) < self.limit
            if allowed:
                hits.append(now)
            self.requests[key] = hits
            return allowed

    def _prune(self, now: float):
        stale = [k for k, v in self.requests.items() if not v or now - v[-1] >= self.window]
        for key in stale:
            del self.requests[key]
        self._last_prune = now

    def reset(self):
        with self._lock:
            self.requests.clear()


limiter = RateLimiter(limit=300, window=60)
auth_limiter = RateLimiter(limit=10, window=60)


async def rate_limit_middleware(request: Request, call_next):
    if request.method != "OPTIONS":
        client_ip = request.client.host if request.client else "127.0.0.1"
        path = request.url.path.rstrip("/")
        chosen = auth_limiter if path in AUTH_PATHS else limiter
        if not chosen.is_allowed(client_ip):
            return JSONResponse(status_code=429, content={"detail": "Too Many Requests"},
                                headers={"Retry-After": str(chosen.window)})
    return await call_next(request)
