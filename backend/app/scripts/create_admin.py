"""Create an admin user.

Usage (from backend/): python -m app.scripts.create_admin EMAIL PASSWORD "Display Name"
"""
import argparse
import sys

from sqlalchemy import select

from app.core.security import hash_password
from app.db.session import get_session_factory
from app.models.user import ROLE_ADMIN, User


def create_admin(email: str, password: str, display_name: str) -> None:
    email = email.strip().lower()
    if len(password) < 8 or len(password) > 72:
        raise SystemExit("Password must be 8 to 72 characters")

    session_factory = get_session_factory()
    with session_factory() as db:
        if db.execute(select(User.id).where(User.email == email)).first():
            raise SystemExit(f"User {email} already exists")
        db.add(
            User(
                email=email,
                password_hash=hash_password(password),
                display_name=display_name.strip() or "Admin",
                city="Cairo",
                experience_years=0,
                role=ROLE_ADMIN,
            )
        )
        db.commit()
    print(f"Admin created: {email}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Create an admin user")
    parser.add_argument("email")
    parser.add_argument("password")
    parser.add_argument("display_name", nargs="?", default="Admin")
    args = parser.parse_args()
    create_admin(args.email, args.password, args.display_name)


if __name__ == "__main__":
    sys.exit(main())
