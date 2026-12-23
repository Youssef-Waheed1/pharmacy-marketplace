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
    account_type: str = "both",
) -> dict:
    payload = {
        "email": email or unique_email(),
        "password": password,
        "display_name": display_name,
        "city": city,
        "experience_years": experience_years,
        "account_type": account_type,
    }
    if phone is not None:
        payload["phone"] = phone
    if account_type is None:
        del payload["account_type"]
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


def make_jpeg_with_metadata() -> bytes:
    app1_payload = b"Exif\x00\x00GPS 30.0444,31.2357\x00secret-camera"
    app1 = b"\xff\xe1" + (len(app1_payload) + 2).to_bytes(2, "big") + app1_payload
    sos_payload = b"\x01\x01\x00\x00"
    sos = b"\xff\xda" + (len(sos_payload) + 2).to_bytes(2, "big") + sos_payload
    scan = b"\x12\x34\x56\x78"
    return b"\xff\xd8" + app1 + sos + scan + b"\xff\xd9"


def make_png_with_text() -> bytes:
    def chunk(kind: bytes, data: bytes) -> bytes:
        return len(data).to_bytes(4, "big") + kind + data + b"\x00\x00\x00\x00"

    signature = b"\x89PNG\r\n\x1a\n"
    ihdr = chunk(b"IHDR", b"\x00" * 13)
    text = chunk(b"tEXt", b"Comment\x00GPS 30.0444,31.2357")
    iend = chunk(b"IEND", b"")
    return signature + ihdr + text + iend


def upload_document(
    client: TestClient,
    token: str,
    listing_id: int,
    data: bytes = FAKE_PDF,
    doc_type: str = "license",
    filename: str = "my-secret-license.pdf",
    content_type: str = "application/pdf",
):
    return client.post(
        f"/listings/{listing_id}/documents",
        headers=auth(token),
        data={"doc_type": doc_type},
        files={"file": (filename, data, content_type)},
    )


def upload_photo(
    client: TestClient,
    token: str,
    listing_id: int,
    data: bytes | None = None,
    filename: str = "front.jpg",
    content_type: str = "image/jpeg",
):
    return client.post(
        f"/listings/{listing_id}/photos",
        headers=auth(token),
        files={"file": (filename, data if data is not None else make_jpeg_with_metadata(), content_type)},
    )


INQUIRY_MESSAGE = "I am interested in this pharmacy and want to know more about the sale."


def setup_market(client: TestClient) -> dict:
    """Admin, verified seller with a verified listing, and a verified buyer."""
    _, admin_token = register_admin(client)
    seller, seller_token = register_verified(client, admin_token)
    listing = create_verified_listing(client, seller_token, admin_token)
    buyer, buyer_token = register_verified(client, admin_token, kind="buyer")
    return {
        "admin_token": admin_token,
        "seller": seller,
        "seller_token": seller_token,
        "listing": listing,
        "buyer": buyer,
        "buyer_token": buyer_token,
    }


def send_inquiry(
    client: TestClient,
    token: str,
    listing_id: int,
    message: str = INQUIRY_MESSAGE,
):
    return client.post(
        f"/listings/{listing_id}/inquiries",
        headers=auth(token),
        json={"message": message},
    )


def approve_inquiry(
    client: TestClient,
    seller_token: str,
    buyer_token: str,
    listing_id: int,
) -> dict:
    inquiry = send_inquiry(client, buyer_token, listing_id)
    assert inquiry.status_code == 201, inquiry.text
    inquiry_id = inquiry.json()["id"]
    agreement = client.post(
        f"/inquiries/{inquiry_id}/agreement/accept", headers=auth(buyer_token)
    )
    assert agreement.status_code == 200, agreement.text
    decision = client.post(
        f"/inquiries/{inquiry_id}/decision",
        headers=auth(seller_token),
        json={"decision": "approve"},
    )
    assert decision.status_code == 200, decision.text
    return {"inquiry_id": inquiry_id, "deal_id": decision.json()["deal_id"]}


def future_time(days: int = 3) -> str:
    from datetime import datetime, timedelta, timezone

    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


def request_viewing(
    client: TestClient,
    token: str,
    inquiry_id: int,
    days: int = 3,
    note: str | None = None,
):
    body: dict = {"requested_time": future_time(days)}
    if note is not None:
        body["note"] = note
    return client.post(
        f"/inquiries/{inquiry_id}/viewings", headers=auth(token), json=body
    )


def advance_deal(client: TestClient, seller_token: str, deal_id: int, to_state: str):
    return client.post(
        f"/deals/{deal_id}/transition",
        headers=auth(seller_token),
        json={"to": to_state},
    )


def advance_deal_ok(client: TestClient, seller_token: str, deal_id: int, to_state: str) -> dict:
    response = advance_deal(client, seller_token, deal_id, to_state)
    assert response.status_code == 200, response.text
    return response.json()


def send_inquiry_with_agreement(client: TestClient, buyer_token: str, listing_id: int) -> int:
    inquiry = send_inquiry(client, buyer_token, listing_id)
    assert inquiry.status_code == 201, inquiry.text
    inquiry_id = inquiry.json()["id"]
    agreement = client.post(
        f"/inquiries/{inquiry_id}/agreement/accept", headers=auth(buyer_token)
    )
    assert agreement.status_code == 200, agreement.text
    return inquiry_id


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
