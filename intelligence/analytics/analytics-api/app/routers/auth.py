from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db import get_analytics_db
from app.dependencies import AUTH_HEADERS, get_current_user
from app.models import DashboardUser
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse, UserResponse
from app.security import create_access_token, hash_password, verify_password

router = APIRouter()


@router.get(
    "/registration-status",
    summary="Report whether the first dashboard account can still be created",
)
def registration_status(
    db: Session = Depends(get_analytics_db),
) -> dict[str, bool]:
    return {
        "open": db.scalar(select(func.count()).select_from(DashboardUser)) == 0
    }


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a dashboard account",
)
def register(
    payload: RegisterRequest,
    db: Session = Depends(get_analytics_db),
) -> DashboardUser:
    # The dashboard has a single administrative account. Locking for the
    # count prevents two concurrent requests from both bootstrapping an admin.
    if db.get_bind().dialect.name == "postgresql":
        db.execute(text("SELECT pg_advisory_xact_lock(482754317)"))
    if db.scalar(select(func.count()).select_from(DashboardUser)) > 0:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Dashboard registration is closed",
        )

    user = DashboardUser(
        username=payload.username,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username already exists",
        ) from exc
    db.refresh(user)
    return user


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Log in and obtain a JWT",
)
def login(
    payload: LoginRequest,
    db: Session = Depends(get_analytics_db),
) -> TokenResponse:
    user = db.scalar(
        select(DashboardUser).where(DashboardUser.username == payload.username)
    )
    if (
        user is None
        or not user.is_active
        or not verify_password(payload.password, user.password_hash)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
            headers=AUTH_HEADERS,
        )

    user.last_login_at = datetime.now(timezone.utc)
    db.commit()

    token, expires_in = create_access_token(user.id, user.username)
    return TokenResponse(
        access_token=token,
        expires_in=expires_in,
        user=UserResponse.model_validate(user),
    )


@router.get(
    "/me",
    response_model=UserResponse,
    summary="Return the authenticated dashboard account",
)
def me(current_user: DashboardUser = Depends(get_current_user)) -> DashboardUser:
    return current_user
