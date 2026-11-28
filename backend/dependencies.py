"""Shared dependencies for FastAPI routes."""

from fastapi import HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from typing import Optional, Dict
from recommender import SpectraRecommender
from auth import decode_access_token
import logging

logger = logging.getLogger(__name__)

# Global recommender instance (loaded once at startup)
_recommender: Optional[SpectraRecommender] = None

_bearer = HTTPBearer(auto_error=False)


def set_recommender(recommender: SpectraRecommender):
    """Set the global recommender instance (called at startup)."""
    global _recommender
    _recommender = recommender


def get_recommender() -> SpectraRecommender:
    """Get the recommender instance (dependency injection)."""
    if _recommender is None:
        raise HTTPException(status_code=503, detail="Recommendation engine not available")
    return _recommender


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer),
    recommender: SpectraRecommender = Depends(get_recommender),
) -> Dict:
    """Resolve the authenticated user from the Bearer token, or 401."""
    unauthorized = HTTPException(
        status_code=401,
        detail="Not authenticated",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if credentials is None:
        raise unauthorized

    payload = decode_access_token(credentials.credentials)
    user_id = payload.get("sub") if payload else None
    if not user_id:
        raise unauthorized

    user = recommender.db.user.get_user_by_id(user_id)
    if not user:
        raise unauthorized
    return user


def verify_user_access(user_id: str, current_user: Dict = Depends(get_current_user)) -> Dict:
    """Ensure the {user_id} path parameter belongs to the authenticated user."""
    if current_user["id"] != user_id:
        raise HTTPException(status_code=403, detail="Not allowed to access this user")
    return current_user
