from datetime import timedelta

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User, UserRole


def test_password_hashing_uses_argon2_and_verifies() -> None:
    hashed = hash_password("SecurePass123!")

    assert hashed != "SecurePass123!"
    assert hashed.startswith("$argon2")
    assert verify_password("SecurePass123!", hashed) is True
    assert verify_password("WrongPass!", hashed) is False


def test_register_user_succeeds_and_hashes_password(client: TestClient, db_session: Session) -> None:
    response = client.post(
        "/api/auth/register",
        json={
            "full_name": "Alice Smith",
            "email": "Alice@Example.com",
            "password": "Password123",
        },
    )

    assert response.status_code == 201
    data = response.json()
    assert data["full_name"] == "Alice Smith"
    assert data["email"] == "alice@example.com"
    assert data["role"] == "USER"
    assert "password" not in data
    assert "password_hash" not in data

    user = db_session.scalar(select(User).where(User.email == "alice@example.com"))
    assert user is not None
    assert user.password_hash != "Password123"
    assert user.password_hash.startswith("$argon2")


def test_register_ignores_client_supplied_admin_role(client: TestClient) -> None:
    response = client.post(
        "/api/auth/register",
        json={
            "full_name": "Bob Jones",
            "email": "bob@example.com",
            "password": "Password123",
            "role": "ADMIN",
        },
    )

    assert response.status_code == 201
    assert response.json()["role"] == "USER"


def test_register_duplicate_email_returns_409(client: TestClient) -> None:
    payload = {
        "full_name": "Alice Smith",
        "email": "alice@example.com",
        "password": "Password123",
    }
    first = client.post("/api/auth/register", json=payload)
    assert first.status_code == 201

    second = client.post(
        "/api/auth/register",
        json={
            "full_name": "Alice Duplicate",
            "email": "ALICE@example.com",
            "password": "Password456",
        },
    )
    assert second.status_code == 409
    assert "already" in second.json()["detail"].lower()


def test_login_success_returns_jwt_and_user(client: TestClient) -> None:
    client.post(
        "/api/auth/register",
        json={
            "full_name": "Alice Smith",
            "email": "alice@example.com",
            "password": "Password123",
        },
    )

    response = client.post(
        "/api/auth/login",
        json={"email": "ALICE@example.com", "password": "Password123"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"]
    assert body["is_first_login"] is True
    assert body["user"]["email"] == "alice@example.com"
    assert body["user"]["full_name"] == "Alice Smith"
    assert body["user"]["role"] == "USER"
    assert "password_hash" not in body["user"]

    second_login = client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "Password123"},
    )
    assert second_login.status_code == 200
    assert second_login.json()["is_first_login"] is False
    assert second_login.json()["user"]["last_login_at"] is not None


def test_login_wrong_password_or_unknown_email_returns_401(client: TestClient) -> None:
    client.post(
        "/api/auth/register",
        json={
            "full_name": "Alice Smith",
            "email": "alice@example.com",
            "password": "Password123",
        },
    )

    wrong_pw = client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "WrongPassword"},
    )
    unknown_email = client.post(
        "/api/auth/login",
        json={"email": "nobody@example.com", "password": "Password123"},
    )

    assert wrong_pw.status_code == 401
    assert unknown_email.status_code == 401


def test_auth_me_requires_valid_jwt(client: TestClient, db_session: Session) -> None:
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer invalid.token.here"}).status_code == 401

    user = User(
        full_name="Token User",
        email="token@example.com",
        password_hash=hash_password("Password123"),
        role=UserRole.USER.value,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)

    expired_token = create_access_token(
        subject=str(user.id),
        role=user.role,
        expires_delta=timedelta(minutes=-5),
    )
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired_token}"}).status_code == 401

    valid_token = create_access_token(subject=str(user.id), role=user.role)
    me_response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {valid_token}"})
    assert me_response.status_code == 200
    assert me_response.json()["email"] == "token@example.com"
