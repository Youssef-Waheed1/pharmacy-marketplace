from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User
from app.schemas.auth import LoginRequest, ProfileUpdateRequest, RegisterRequest, TokenResponse


def register_user(db: Session, payload: RegisterRequest) -> User:
    existing = db.execute(
        select(User.id).where(User.email == payload.email)
    ).first()
    if existing is not None:
        raise AppError("EMAIL_TAKEN", "This email is already registered", 409)

    user = User(
        email=payload.email,
        password_hash=hash_password(payload.password),
        display_name=payload.display_name,
        city=payload.city,
        experience_years=payload.experience_years,
        phone=payload.phone,
        account_type=payload.account_type,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def login_user(db: Session, payload: LoginRequest) -> TokenResponse:
    user = db.execute(
        select(User).where(User.email == payload.email)
    ).scalar_one_or_none()
    # Same error for unknown email and wrong password: do not reveal which emails exist.
    if user is None or not verify_password(payload.password, user.password_hash):
        raise AppError("INVALID_CREDENTIALS", "Invalid email or password", 401)

    token, expires_in = create_access_token(user.id)
    return TokenResponse(access_token=token, expires_in=expires_in)


def update_account_type(
    db: Session, user: User, account_type: str
) -> User:
    if account_type not in ("buyer", "seller", "both"):
        raise AppError("INVALID_ACCOUNT_TYPE", "Invalid account type", 422)
    user.account_type = account_type
    db.commit()
    db.refresh(user)
    return user
