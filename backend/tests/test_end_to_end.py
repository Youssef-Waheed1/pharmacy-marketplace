from fastapi.testclient import TestClient
from sqlalchemy import select

from app.db.session import get_session_factory
from app.models.audit import AuditLog
from tests.helpers import (
    FAKE_PDF,
    advance_deal_ok,
    auth,
    create_listing,
    future_time,
    listing_payload,
    make_jpeg_with_metadata,
    register,
    register_and_login,
    register_admin,
    request_viewing,
    send_inquiry,
    submit_listing,
    upload_document,
    upload_photo,
    upload_verification,
)

PRIVATE_STRINGS = ("Alpha Pharmacy", "12 Secret Street", "01001234567", "01009876543")


def test_full_flow_from_registration_to_closed_deal(client: TestClient) -> None:
    admin, admin_token = register_admin(client)
    seller, seller_token = register_and_login(client, display_name="Seller One")
    buyer, buyer_token = register_and_login(client, display_name="Buyer One")

    # Seller and buyer verification.
    upload_verification(client, seller_token, kind="seller")
    upload_verification(client, buyer_token, kind="buyer")
    pending = client.get(
        "/admin/verifications?status=pending", headers=auth(admin_token)
    ).json()
    for item in pending:
        client.post(
            f"/admin/verifications/{item['id']}/review",
            headers=auth(admin_token),
            json={"decision": "verify"},
        )

    # Listing with document and photo, then Admin review.
    listing = create_listing(client, seller_token)
    document = upload_document(client, seller_token, listing["id"]).json()
    photo = upload_photo(
        client, seller_token, listing["id"], data=make_jpeg_with_metadata()
    ).json()
    submit_listing(client, seller_token, listing["id"])
    client.post(
        f"/admin/documents/{document['id']}/review",
        headers=auth(admin_token),
        json={"decision": "approve"},
    )
    client.post(
        f"/admin/photos/{photo['id']}/review",
        headers=auth(admin_token),
        json={"decision": "approve"},
    )
    verified = client.post(
        f"/admin/listings/{listing['id']}/verify", headers=auth(admin_token)
    )
    assert verified.json()["status"] == "verified"

    # Public view leaks nothing.
    public = client.get("/listings")
    assert "Alpha Pharmacy" not in public.text
    assert "01001234567" not in public.text
    assert client.get(f"/photos/{photo['id']}/file").status_code == 200

    # Buyer inquiry, agreement, seller approval.
    inquiry = send_inquiry(client, buyer_token, listing["id"]).json()
    seller_sees = client.get(
        f"/listings/{listing['id']}/inquiries", headers=auth(seller_token)
    )
    assert "Buyer One" not in seller_sees.text
    assert buyer["email"] not in seller_sees.text
    assert client.post(
        f"/inquiries/{inquiry['id']}/contact", headers=auth(buyer_token)
    ).status_code == 403
    client.post(
        f"/inquiries/{inquiry['id']}/agreement/accept", headers=auth(buyer_token)
    )
    approved = client.post(
        f"/inquiries/{inquiry['id']}/decision",
        headers=auth(seller_token),
        json={"decision": "approve"},
    ).json()
    deal_id = approved["deal_id"]

    # Reveal works now, then logs stay clean.
    contact = client.post(
        f"/inquiries/{inquiry['id']}/contact", headers=auth(buyer_token)
    )
    assert contact.status_code == 200
    assert contact.json()["phone"] == "01001234567"

    # Viewing and deal to closed.
    viewing = request_viewing(client, buyer_token, inquiry["id"]).json()
    client.post(
        f"/viewings/{viewing['id']}/schedule",
        headers=auth(seller_token),
        json={"scheduled_time": future_time(2)},
    )
    advance_deal_ok(client, seller_token, deal_id, "negotiation")
    advance_deal_ok(client, seller_token, deal_id, "agreed")
    advance_deal_ok(client, seller_token, deal_id, "license_transfer")
    closed = advance_deal_ok(client, seller_token, deal_id, "closed")

    assert closed["state"] == "closed"
    assert client.get(f"/listings/{listing['id']}").status_code == 404
    seller_listings = client.get("/listings/mine", headers=auth(seller_token)).json()
    assert seller_listings[0]["status"] == "sold"

    # Audit log: Admin only, full history, no contact values.
    forbidden = client.get("/admin/audit-logs", headers=auth(buyer_token))
    logs = client.get("/admin/audit-logs?size=100", headers=auth(admin_token))
    assert forbidden.status_code == 403
    assert logs.status_code == 200
    actions = {item["action"] for item in logs.json()["items"]}
    assert {
        "listing.created",
        "listing.verified",
        "inquiry.created",
        "inquiry.agreement_accepted",
        "inquiry.approved",
        "deal.created",
        "reveal.succeeded",
        "viewing.requested",
        "viewing.scheduled",
        "deal.transitioned",
        "listing.sold",
    } <= actions
    for secret in PRIVATE_STRINGS:
        assert secret not in logs.text
    assert seller["email"] not in logs.text

    with get_session_factory()() as db:
        rows = db.execute(select(AuditLog)).scalars().all()
        for row in rows:
            for secret in PRIVATE_STRINGS:
                assert secret not in str(row.details)
    assert client.get("/auth/me", headers=auth(admin_token)).json()["role"] == "admin"


def test_public_endpoints_never_leak_secrets_or_private_fields(client: TestClient) -> None:
    market = setup_full_market(client)
    listing_id = market["listing"]["id"]
    inquiry_id = market["inquiry_id"]

    responses = [
        client.get("/listings"),
        client.get(f"/listings/{listing_id}"),
        client.get(f"/listings/{listing_id}/photos"),
        client.get(f"/photos/{market['photo_id']}/file"),
        client.get("/health"),
        client.get(f"/listings/{listing_id}/inquiries", headers=auth(market["seller_token"])),
        client.get(f"/inquiries/{inquiry_id}/viewings", headers=auth(market["buyer_token"])),
    ]
    for response in responses:
        assert response.status_code == 200
        if "application/json" in response.headers.get("content-type", ""):
            for key in ("pharmacy_name", "exact_address", "phone", "whatsapp"):
                assert f'"{key}"' not in response.text
    public_listing = client.get(f"/listings/{listing_id}").json()
    assert "private" not in public_listing
    assert "seller_id" not in public_listing
    assert "inquiry" not in str(public_listing).lower()


def setup_full_market(client: TestClient) -> dict:
    from tests.helpers import approve_inquiry, create_verified_listing

    market = {
        "admin_token": register_admin(client)[1],
    }
    seller, seller_token = register_and_login(client, display_name="Seller Two")
    from tests.helpers import verify_user

    upload_verification(client, seller_token, kind="seller")
    verify_user(client, market["admin_token"], seller["id"], "seller")
    listing = create_verified_listing(client, seller_token, market["admin_token"])
    photo = upload_photo(client, seller_token, listing["id"]).json()
    client.post(f"/listings/{listing['id']}/submit", headers=auth(seller_token))
    client.post(
        f"/admin/listings/{listing['id']}/verify", headers=auth(market["admin_token"])
    )
    client.post(
        f"/admin/photos/{photo['id']}/review",
        headers=auth(market["admin_token"]),
        json={"decision": "approve"},
    )
    buyer, buyer_token = register_and_login(client, display_name="Buyer Two")
    upload_verification(client, buyer_token, kind="buyer")
    verify_user(client, market["admin_token"], buyer["id"], "buyer")
    approved = approve_inquiry(
        client, seller_token, buyer_token, listing["id"]
    )
    market.update(
        {
            "seller_token": seller_token,
            "buyer_token": buyer_token,
            "listing": listing,
            "photo_id": photo["id"],
            "inquiry_id": approved["inquiry_id"],
        }
    )
    return market
