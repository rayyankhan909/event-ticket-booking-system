import argparse
import os
import sys

from sqlalchemy import select

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.user import User, UserRole


def seed_admin(*, full_name: str, email: str, password: str) -> None:
    """Create or promote an administrator account in PostgreSQL."""
    normalized_email = email.strip().lower()
    with SessionLocal() as db:
        existing = db.scalar(select(User).where(User.email == normalized_email))
        if existing is not None:
            existing.role = UserRole.ADMIN.value
            existing.full_name = full_name.strip()
            existing.password_hash = hash_password(password)
            db.commit()
            print(f"Updated existing user '{normalized_email}' to ADMIN.")
            return

        admin = User(
            full_name=full_name.strip(),
            email=normalized_email,
            password_hash=hash_password(password),
            role=UserRole.ADMIN.value,
        )
        db.add(admin)
        db.commit()
        print(f"Created ADMIN user '{normalized_email}'.")


def main() -> int:
    parser = argparse.ArgumentParser(description="Create or promote an OnShow ADMIN user.")
    parser.add_argument("--name", default=os.getenv("ADMIN_FULL_NAME", "OnShow Admin"))
    parser.add_argument("--email", default=os.getenv("ADMIN_EMAIL"))
    parser.add_argument("--password", default=os.getenv("ADMIN_PASSWORD"))
    args = parser.parse_args()

    if not args.email or not args.password:
        print(
            "Error: Provide --email and --password (or set ADMIN_EMAIL and ADMIN_PASSWORD).",
            file=sys.stderr,
        )
        return 1

    seed_admin(full_name=args.name, email=args.email, password=args.password)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
