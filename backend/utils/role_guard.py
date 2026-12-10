from fastapi import Depends, HTTPException

from utils.auth import get_current_user


def require_role(required_role: str):
    """Dependency that requires the authenticated user to have the given role.

    Usage:
        @router.get('/some')
        def endpoint(user=Depends(require_role('founder'))): ...
    """
    def role_dependency(current_user: dict = Depends(get_current_user)):
        if current_user["role"] != required_role:
            raise HTTPException(status_code=403, detail=f"Only {required_role}s can access this resource")
        return current_user

    return role_dependency


require_founder = require_role("founder")
require_investor = require_role("investor")
