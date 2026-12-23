from fastapi import Depends
from fastapi.testclient import TestClient

from app.api.deps import require_admin
from app.main import create_app
from tests.helpers import (
    PASSWORD,
    auth,
    login,
    make_admin,
    register,
    register_and_login,
    unique_email,
)


def test_register_creates_user_without_exposing_password(client: TestClient) -> None:
    email = unique_email()
    response = client.post(
        "/auth/register",
        json={
            "email": email,
            "password": PASSWORD,
            "display_name": "Mona Pharmacist",
            "city": "Giza",
            "experience_years": 5,
            "account_type": "buyer",
        },
    )

    assert response.status_code == 201
    body = response.json()
    assert body["email"] == email
    assert body["role"] == "user"
    assert body["is_blocked"] is False
    assert "password" not in body
    assert "password_hash" not in body


def test_register_normalizes_email_and_rejects_duplicate(client: TestClient) -> None:
    email = unique_email()
    register(client, email=email)

    response = client.post(
        "/auth/register",
        json={
            "email": f"  {email.upper()}  ",
            "password": PASSWORD,
            "display_name": "Second",
            "city": "Cairo",
            "experience_years": 1,
            "account_type": "buyer",
        },
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EMAIL_TAKEN"


def test_register_validates_input(client: TestClient) -> None:
    response = client.post(
        "/auth/register",
        json={
            "email": "not-an-email",
            "password": "short",
            "display_name": "",
            "city": "Cairo",
            "experience_years": -1,
        },
    )

    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "VALIDATION_ERROR"
    fields = {item["field"] for item in error["details"]}
    assert {"body.email", "body.password", "body.display_name", "body.experience_years"} <= fields


def test_register_rejects_extra_fields(client: TestClient) -> None:
    response = client.post(
        "/auth/register",
        json={
            "email": unique_email(),
            "password": PASSWORD,
            "display_name": "Test",
            "city": "Cairo",
            "experience_years": 1,
            "role": "admin",
        },
    )

    assert response.status_code == 422


def test_login_returns_token_and_me_returns_user(client: TestClient) -> None:
    user, token = register_and_login(client)

    response = client.get("/auth/me", headers=auth(token))

    assert response.status_code == 200
    assert response.json()["email"] == user["email"]
    assert "password_hash" not in response.json()


def test_login_fails_with_same_error_for_wrong_password_and_unknown_email(
    client: TestClient,
) -> None:
    user = register(client)

    wrong_password = client.post(
        "/auth/login", json={"email": user["email"], "password": "wrong-password"}
    )
    unknown_email = client.post(
        "/auth/login", json={"email": unique_email("ghost"), "password": PASSWORD}
    )

    assert wrong_password.status_code == 401
    assert unknown_email.status_code == 401
    assert wrong_password.json() == unknown_email.json()
    assert wrong_password.json()["error"]["code"] == "INVALID_CREDENTIALS"


def test_me_requires_valid_token(client: TestClient) -> None:
    no_token = client.get("/auth/me")
    bad_token = client.get("/auth/me", headers=auth("not-a-token"))

    assert no_token.status_code == 401
    assert bad_token.status_code == 401
    assert no_token.json()["error"]["code"] == "UNAUTHORIZED"


def test_expired_token_is_rejected(client: TestClient) -> None:
    from datetime import datetime, timedelta, timezone

    import jwt

    from app.core.config import get_settings
    from app.core.security import ALGORITHM

    user = register(client)
    now = datetime.now(timezone.utc)
    expired = jwt.encode(
        {
            "sub": str(user["id"]),
            "iat": now - timedelta(hours=2),
            "exp": now - timedelta(minutes=1),
        },
        get_settings().jwt_secret,
        algorithm=ALGORITHM,
    )

    assert client.get("/auth/me", headers=auth(expired)).status_code == 401
    assert client.get("/verifications/me", headers=auth(expired)).status_code == 401
    admin_users = client.get("/admin/users", headers=auth(expired))
    assert admin_users.status_code == 401
    assert admin_users.json()["error"]["code"] == "UNAUTHORIZED"


def test_admin_only_route_rejects_user_and_allows_admin(client: TestClient) -> None:
    test_app = create_app()
    test_app.include_router(_admin_ping_router())
    with TestClient(test_app) as test_client:
        user, user_token = register_and_login(test_client)
        admin, admin_token = register_and_login(test_client)
        make_admin(admin["email"])

        forbidden = test_client.get("/_test/admin-ping", headers=auth(user_token))
        allowed = test_client.get("/_test/admin-ping", headers=auth(admin_token))
        anonymous = test_client.get("/_test/admin-ping")

    assert forbidden.status_code == 403
    assert forbidden.json()["error"]["code"] == "FORBIDDEN"
    assert allowed.status_code == 200
    assert anonymous.status_code == 401
    assert user["role"] == "user"


def _admin_ping_router():
    from fastapi import APIRouter

    router = APIRouter()

    @router.get("/_test/admin-ping")
    def ping(admin=Depends(require_admin)) -> dict[str, int]:
        return {"admin_id": admin.id}

    return router


def test_register_requires_valid_account_type(client: TestClient) -> None:
    base = {
        "email": unique_email(),
        "password": PASSWORD,
        "display_name": "Test",
        "city": "Cairo",
        "experience_years": 1,
    }
    missing = client.post("/auth/register", json=base)
    assert missing.status_code == 422

    invalid = client.post(
        "/auth/register", json={**base, "account_type": "admin"}
    )
    assert invalid.status_code == 422

    valid = client.post("/auth/register", json={**base, "account_type": "both"})
    assert valid.status_code == 201
    assert valid.json()["account_type"] == "both"


def test_me_returns_account_type_and_patch_updates_it(client: TestClient) -> None:
    user, token = register_and_login(client, account_type="buyer")
    assert user["account_type"] == "buyer"
    me = client.get("/auth/me", headers=auth(token))
    assert me.status_code == 200
    assert me.json()["account_type"] == "buyer"

    patch = client.patch(
        "/auth/me", headers=auth(token), json={"account_type": "seller"}
    )
    assert patch.status_code == 200
    assert patch.json()["account_type"] == "seller"

    bad = client.patch("/auth/me", headers=auth(token), json={"account_type": "x"})
    assert bad.status_code == 422

    extra = client.patch("/auth/me", headers=auth(token), json={"foo": "bar"})
    assert extra.status_code == 422

    unauth = client.patch("/auth/me", json={"account_type": "both"})
    assert unauth.status_code == 401
