from fastapi.testclient import TestClient
from sqlalchemy import select

from app.db.session import get_session_factory
from app.models.audit import AuditLog
from tests.helpers import (
    auth,
    create_listing,
    create_verified_listing,
    listing_payload,
    register_admin,
    register_and_login,
    register_verified,
    submit_listing,
)

PRIVATE_STRINGS = ("Alpha Pharmacy", "12 Secret Street", "01001234567", "01009876543")
PRIVATE_KEYS = ("pharmacy_name", "exact_address", "phone", "whatsapp", "private", "seller_id")


def _audit_actions() -> list[str]:
    with get_session_factory()() as db:
        return list(db.execute(select(AuditLog.action)).scalars().all())


def _assert_no_private_leak(text: str) -> None:
    assert "pharmacy_name" not in text
    assert "exact_address" not in text
    assert "whatsapp" not in text
    for secret in PRIVATE_STRINGS:
        assert secret not in text


def test_unverified_seller_cannot_create_listing(client: TestClient) -> None:
    _, token = register_and_login(client)

    response = client.post("/listings", headers=auth(token), json=listing_payload())

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "SELLER_NOT_VERIFIED"


def test_seller_rejected_verification_cannot_create_listing(client: TestClient) -> None:
    _, token = register_and_login(client)
    from tests.helpers import upload_verification

    upload_verification(client, token)
    _, admin_token = register_admin(client)
    pending = client.get(
        "/admin/verifications?status=pending", headers=auth(admin_token)
    ).json()[0]
    client.post(
        f"/admin/verifications/{pending['id']}/review",
        headers=auth(admin_token),
        json={"decision": "reject", "note": "Not clear"},
    )

    response = client.post("/listings", headers=auth(token), json=listing_payload())

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "SELLER_NOT_VERIFIED"


def test_verified_seller_creates_draft_listing_with_private_data(
    client: TestClient,
) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)

    response = client.post(
        "/listings", headers=auth(seller_token), json=listing_payload()
    )

    assert response.status_code == 201
    body = response.json()
    assert body["status"] == "draft"
    assert body["listing_type"] == "sale"
    assert body["private"]["pharmacy_name"] == "Alpha Pharmacy"
    assert "listing.created" in _audit_actions()

    mine = client.get("/listings/mine", headers=auth(seller_token)).json()
    assert [item["id"] for item in mine] == [body["id"]]


def test_create_rejects_unsupported_listing_type_and_bad_values(
    client: TestClient,
) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)

    rent = client.post(
        "/listings",
        headers=auth(seller_token),
        json=listing_payload(listing_type="rent"),
    )
    cheap = client.post(
        "/listings", headers=auth(seller_token), json=listing_payload(price=0)
    )
    no_private = listing_payload()
    del no_private["private"]
    missing_private = client.post("/listings", headers=auth(seller_token), json=no_private)

    assert rent.status_code == 422
    assert cheap.status_code == 422
    assert missing_private.status_code == 422


def test_public_list_and_detail_never_include_private_data(client: TestClient) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    listing = create_verified_listing(client, seller_token, admin_token)

    listing_list = client.get("/listings")
    detail = client.get(f"/listings/{listing['id']}")
    as_other = client.get(
        f"/listings/{listing['id']}",
        headers=auth(register_and_login(client)[1]),
    )

    assert listing_list.status_code == 200
    assert listing_list.json()["total"] == 1
    assert listing_list.json()["items"][0]["id"] == listing["id"]
    _assert_no_private_leak(listing_list.text)
    assert detail.status_code == 200
    assert detail.json()["id"] == listing["id"]
    _assert_no_private_leak(detail.text)
    for key in PRIVATE_KEYS:
        assert key not in listing_list.json()["items"][0]
        assert key not in detail.json()
    assert as_other.status_code == 200
    _assert_no_private_leak(as_other.text)


def test_non_public_listing_is_hidden_from_other_users(client: TestClient) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    _, other_token = register_and_login(client)
    draft = create_listing(client, seller_token)

    anonymous = client.get(f"/listings/{draft['id']}")
    other = client.get(f"/listings/{draft['id']}", headers=auth(other_token))
    owner = client.get(f"/listings/{draft['id']}", headers=auth(seller_token))
    admin = client.get(f"/listings/{draft['id']}", headers=auth(admin_token))

    assert anonymous.status_code == 404
    assert other.status_code == 404
    assert owner.status_code == 200
    assert owner.json()["status"] == "draft"
    assert owner.json()["private"]["phone"] == "01001234567"
    assert admin.status_code == 200
    assert client.get("/listings").json()["total"] == 0


def test_seller_can_edit_draft_and_other_user_cannot(client: TestClient) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    _, other_token = register_and_login(client)
    listing = create_listing(client, seller_token)

    other = client.patch(
        f"/listings/{listing['id']}",
        headers=auth(other_token),
        json={"price": 100},
    )
    updated = client.patch(
        f"/listings/{listing['id']}",
        headers=auth(seller_token),
        json={"price": 3000000, "private": {"pharmacy_name": "Beta Pharmacy"}},
    )

    assert other.status_code == 403
    assert updated.status_code == 200
    assert updated.json()["price"] == 3000000
    assert updated.json()["private"]["pharmacy_name"] == "Beta Pharmacy"
    assert updated.json()["status"] == "draft"


def test_editing_verified_listing_returns_it_to_pending(client: TestClient) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    listing = create_verified_listing(client, seller_token, admin_token)

    edited = client.patch(
        f"/listings/{listing['id']}",
        headers=auth(seller_token),
        json={"price": 2600000},
    )

    assert edited.status_code == 200
    assert edited.json()["status"] == "pending"
    assert "listing.material_edit" in _audit_actions()
    assert client.get(f"/listings/{listing['id']}").status_code == 404
    assert client.get("/listings").json()["total"] == 0


def test_pending_listing_cannot_be_edited(client: TestClient) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    listing = create_listing(client, seller_token)
    submit_listing(client, seller_token, listing["id"])

    response = client.patch(
        f"/listings/{listing['id']}",
        headers=auth(seller_token),
        json={"price": 2600000},
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "INVALID_STATE"


def test_free_text_with_contact_is_rejected_on_create_and_edit(
    client: TestClient,
) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)

    bad_summary = client.post(
        "/listings",
        headers=auth(seller_token),
        json=listing_payload(summary="Great pharmacy, call 0100 123 4567 for details"),
    )
    bad_area = client.post(
        "/listings",
        headers=auth(seller_token),
        json=listing_payload(area="Behind Alpha Pharmacy, ٠١٠٠١٢٣٤٥٦٧"),
    )
    listing = create_listing(client, seller_token)
    bad_edit = client.patch(
        f"/listings/{listing['id']}",
        headers=auth(seller_token),
        json={"summary": "Contact me on WhatsApp for the sales report today."},
    )

    assert bad_summary.status_code == 422
    assert bad_summary.json()["error"]["code"] == "CONTACT_PATTERN"
    assert bad_area.status_code == 422
    assert bad_area.json()["error"]["code"] == "CONTACT_PATTERN"
    assert bad_edit.status_code == 422
    assert bad_edit.json()["error"]["code"] == "CONTACT_PATTERN"


def test_submit_and_resubmit_after_rejection(client: TestClient) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    listing = create_listing(client, seller_token)

    pending = submit_listing(client, seller_token, listing["id"])
    again = client.post(
        f"/listings/{listing['id']}/submit", headers=auth(seller_token)
    )
    rejected = client.post(
        f"/admin/listings/{listing['id']}/reject",
        headers=auth(admin_token),
        json={"note": "Summary is not clear"},
    )
    resubmitted = submit_listing(client, seller_token, listing["id"])

    assert pending["status"] == "pending"
    assert again.status_code == 409
    assert rejected.status_code == 200
    assert rejected.json()["status"] == "rejected"
    assert resubmitted["status"] == "pending"


def test_admin_listing_actions_require_admin(client: TestClient) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    listing = create_listing(client, seller_token)
    submit_listing(client, seller_token, listing["id"])

    verify = client.post(
        f"/admin/listings/{listing['id']}/verify", headers=auth(seller_token)
    )
    suspend = client.post(
        f"/admin/listings/{listing['id']}/suspend", headers=auth(seller_token)
    )
    admin_list = client.get("/admin/listings?status=pending", headers=auth(seller_token))

    assert verify.status_code == 403
    assert suspend.status_code == 403
    assert admin_list.status_code == 403


def test_admin_suspend_restore_and_end_listing(client: TestClient) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    listing = create_verified_listing(client, seller_token, admin_token)

    suspended = client.post(
        f"/admin/listings/{listing['id']}/suspend", headers=auth(admin_token)
    )
    hidden = client.get(f"/listings/{listing['id']}")
    restored = client.post(
        f"/admin/listings/{listing['id']}/restore", headers=auth(admin_token)
    )
    suspended_again = client.post(
        f"/admin/listings/{listing['id']}/suspend", headers=auth(admin_token)
    )
    ended = client.post(
        f"/admin/listings/{listing['id']}/end", headers=auth(admin_token)
    )

    assert suspended.status_code == 200
    assert suspended.json()["status"] == "suspended"
    assert hidden.status_code == 404
    assert restored.json()["status"] == "verified"
    assert suspended_again.json()["status"] == "suspended"
    assert ended.status_code == 200
    assert ended.json()["status"] == "rejected"


def test_verify_listing_fails_if_seller_verification_was_revoked(
    client: TestClient,
) -> None:
    _, admin_token = register_admin(client)
    seller, seller_token = register_verified(client, admin_token)
    listing = create_listing(client, seller_token)
    submit_listing(client, seller_token, listing["id"])
    verification = client.get(
        "/admin/verifications?status=verified", headers=auth(admin_token)
    ).json()[0]

    client.post(
        f"/admin/verifications/{verification['id']}/revoke", headers=auth(admin_token)
    )
    response = client.post(
        f"/admin/listings/{listing['id']}/verify", headers=auth(admin_token)
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "SELLER_NOT_VERIFIED"
    mine = client.get("/verifications/me", headers=auth(seller_token)).json()
    assert mine[0]["status"] == "revoked"


def test_revoking_seller_verification_suspends_listings_and_restore_returns_them(
    client: TestClient,
) -> None:
    _, admin_token = register_admin(client)
    seller, seller_token = register_verified(client, admin_token)
    listing = create_verified_listing(client, seller_token, admin_token)
    verification = client.get(
        "/admin/verifications?status=verified", headers=auth(admin_token)
    ).json()[0]

    revoked = client.post(
        f"/admin/verifications/{verification['id']}/revoke", headers=auth(admin_token)
    )
    hidden = client.get(f"/listings/{listing['id']}")
    restored = client.post(
        f"/admin/verifications/{verification['id']}/restore", headers=auth(admin_token)
    )
    visible = client.get(f"/listings/{listing['id']}")

    assert revoked.json()["status"] == "revoked"
    assert hidden.status_code == 404
    assert restored.json()["status"] == "verified"
    assert visible.status_code == 200
    mine = client.get("/listings/mine", headers=auth(seller_token)).json()
    assert mine[0]["status"] == "verified"


def test_withdraw_verified_listing_only(client: TestClient) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    draft = create_listing(client, seller_token)
    verified = create_verified_listing(client, seller_token, admin_token)

    draft_withdraw = client.post(
        f"/listings/{draft['id']}/withdraw", headers=auth(seller_token)
    )
    verified_withdraw = client.post(
        f"/listings/{verified['id']}/withdraw", headers=auth(seller_token)
    )

    assert draft_withdraw.status_code == 409
    assert verified_withdraw.status_code == 200
    assert verified_withdraw.json()["status"] == "withdrawn"
    assert client.get(f"/listings/{verified['id']}").status_code == 404


def test_private_endpoint_owner_only_and_admin_view_is_logged(
    client: TestClient,
) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    _, other_token = register_and_login(client)
    listing = create_listing(client, seller_token)

    own = client.get(f"/listings/{listing['id']}/private", headers=auth(seller_token))
    other = client.get(f"/listings/{listing['id']}/private", headers=auth(other_token))
    admin = client.get(f"/listings/{listing['id']}/private", headers=auth(admin_token))
    anonymous = client.get(f"/listings/{listing['id']}/private")

    assert own.status_code == 200
    assert own.json()["pharmacy_name"] == "Alpha Pharmacy"
    assert other.status_code == 404
    assert anonymous.status_code == 401
    assert admin.status_code == 200
    assert admin.json()["exact_address"] == "12 Secret Street, Nasr City"
    assert "admin.listing_private_viewed" in _audit_actions()


def test_public_list_filters_and_pagination(client: TestClient) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    cheap = create_verified_listing(
        client, seller_token, admin_token, price=1000000, area="Giza"
    )
    middle = create_verified_listing(
        client, seller_token, admin_token, price=2000000, area="Cairo"
    )
    expensive = create_verified_listing(
        client, seller_token, admin_token, price=3000000, area="Cairo"
    )

    by_area = client.get("/listings?area=Cairo").json()
    by_price = client.get("/listings?min_price=1500000&max_price=2500000").json()
    page_one = client.get("/listings?page=1&size=1").json()
    page_two = client.get("/listings?page=2&size=1").json()

    assert {item["id"] for item in by_area["items"]} == {middle["id"], expensive["id"]}
    assert by_price["total"] == 1
    assert by_price["items"][0]["id"] == middle["id"]
    assert page_one["total"] == 3
    assert len(page_one["items"]) == 1
    assert len(page_two["items"]) == 1
    assert page_one["items"][0]["id"] != page_two["items"][0]["id"]
    assert cheap["id"] not in {item["id"] for item in by_area["items"]}
