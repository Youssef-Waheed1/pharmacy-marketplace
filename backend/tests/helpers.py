import uuid

from fastapi.testclient import TestClient
from sqlalchemy import select

from app.db.session import get_session_factory
from app.models.user import ROLE_ADMIN, User

PASSWORD = "password123"


def unique_email(prefix: str = "user") -> str:
    return f"{prefix}-{uuid.uuid4().hex[:10]}@example.com"


def register(
    client: TestClient,
    email: str | None = None,
    password: str = PASSWORD,
    display_name: str = "Test Pharmacist",
    city: str = "Cairo",
    experience_years: int = 3,
    phone: str | None = None,
) -> dict:
    payload = {
        "email": email or unique_email(),
        "password": password,
        "display_name": display_name,
        "city": city,
        "experience_years": experience_years,
    }
    if phone is not None:
        payload["phone"] = phone
    response = client.post("/auth/register", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def login(client: TestClient, email: str, password: str = PASSWORD) -> str:
    response = client.post("/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def register_and_login(client: TestClient, **kwargs) -> tuple[dict, str]:
    user = register(client, **kwargs)
    return user, login(client, user["email"], kwargs.get("password", PASSWORD))


def make_admin(email: str) -> None:
    with get_session_factory()() as db:
        user = db.execute(select(User).where(User.email == email)).scalar_one()
        user.role = ROLE_ADMIN
        db.commit()


def register_admin(client: TestClient) -> tuple[dict, str]:
    user, token = register_and_login(client, email=prefix_email())
    make_admin(user["email"])
    return user, token


def prefix_email(prefix: str = "admin") -> str:
    return f"{prefix}-{uuid.uuid4().hex[:10]}@example.com"


FAKE_PDF = b"%PDF-1.4\n1 0 obj\nfake proof\nendobj\n%%EOF\n"


def upload_verification(
    client: TestClient,
    token: str,
    kind: str = "seller",
    data: bytes = FAKE_PDF,
    filename: str = "proof.pdf",
    content_type: str = "application/pdf",
):
    return client.post(
        f"/verifications/{kind}/upload",
        headers=auth(token),
        files={"file": (filename, data, content_type)},
    )


def register_verified(
    client: TestClient,
    admin_token: str,
    kind: str = "seller",
    **register_kwargs,
) -> tuple[dict, str]:
    user, token = register_and_login(client, **register_kwargs)
    response = upload_verification(client, token, kind=kind)
    assert response.status_code == 201, response.text
    verify_user(client, admin_token, user["id"], kind)
    return user, token


def listing_payload(**overrides) -> dict:
    payload = {
        "listing_type": "sale",
        "area": "Nasr City, Cairo",
        "price": 2500000,
        "size_sqm": 120,
        "summary": "Community pharmacy in a busy street with steady sales and a long lease.",
        "private": {
            "pharmacy_name": "Alpha Pharmacy",
            "exact_address": "12 Secret Street, Nasr City",
            "phone": "01001234567",
            "whatsapp": "01009876543",
        },
    }
    payload.update(overrides)
    return payload


def create_listing(client: TestClient, token: str, **overrides) -> dict:
    response = client.post(
        "/listings", headers=auth(token), json=listing_payload(**overrides)
    )
    assert response.status_code == 201, response.text
    return response.json()


def submit_listing(client: TestClient, token: str, listing_id: int) -> dict:
    response = client.post(f"/listings/{listing_id}/submit", headers=auth(token))
    assert response.status_code == 200, response.text
    return response.json()


def create_verified_listing(
    client: TestClient, seller_token: str, admin_token: str, **overrides
) -> dict:
    listing = create_listing(client, seller_token, **overrides)
    submit_listing(client, seller_token, listing["id"])
    response = client.post(
        f"/admin/listings/{listing['id']}/verify", headers=auth(admin_token)
    )
    assert response.status_code == 200, response.text
    return response.json()


def verify_user(
    client: TestClient,
    admin_token: str,
    user_id: int,
    kind: str = "seller",
) -> dict:
    """Upload a proof for the user if needed (using a fresh DB lookup is done by caller), then admin-verify it."""
    pending = client.get(
        "/admin/verifications?status=pending", headers=auth(admin_token)
    ).json()
    match = next(
        (v for v in pending if v["user_id"] == user_id and v["kind"] == kind),
        None,
    )
    assert match is not None, f"No pending {kind} verification for user {user_id}"
    response = client.post(
        f"/admin/verifications/{match['id']}/review",
        headers=auth(admin_token),
        json={"decision": "verify"},
    )
    assert response.status_code == 200, response.text
    return response.json()
