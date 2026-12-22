import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.db.session import get_session_factory
from app.models.audit import AuditLog
from app.models.inquiry import CommissionAgreement, Deal, Inquiry
from tests.helpers import (
    INQUIRY_MESSAGE,
    approve_inquiry,
    auth,
    send_inquiry,
    setup_market,
)


def _audit_actions() -> list[str]:
    with get_session_factory()() as db:
        return list(db.execute(select(AuditLog.action)).scalars().all())


def test_unverified_buyer_cannot_send_inquiry(client: TestClient) -> None:
    market = setup_market(client)
    _, unverified_token = register_and_login_local(client)

    response = send_inquiry(client, unverified_token, market["listing"]["id"])

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "BUYER_NOT_VERIFIED"


def register_and_login_local(client: TestClient) -> tuple[dict, str]:
    from tests.helpers import register_and_login

    return register_and_login(client)


def test_verified_buyer_creates_inquiry_with_pending_agreement(
    client: TestClient,
) -> None:
    market = setup_market(client)

    response = send_inquiry(client, market["buyer_token"], market["listing"]["id"])

    assert response.status_code == 201
    body = response.json()
    assert body["status"] == "pending"
    assert body["agreement_status"] == "pending"
    assert body["revealed_at"] is None
    assert "inquiry.created" in _audit_actions()


@pytest.mark.parametrize(
    "message",
    [
        "Please call me on 01001234567 about this pharmacy.",
        "Please call me on ٠١٠٠ ١٢٣ ٤٥٦٧ about this pharmacy.",
        "My email is buyer@example.com for the sales report.",
        "Message me on WhatsApp before we continue.",
        "See https://example.com/listing for more details.",
        "Call me on 0100-123-4567 please.",
    ],
)
def test_inquiry_message_with_contact_details_is_rejected(
    client: TestClient, message: str
) -> None:
    market = setup_market(client)

    response = send_inquiry(client, market["buyer_token"], market["listing"]["id"], message)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "CONTACT_PATTERN"
    assert "CONTACT_PATTERN" == response.json()["error"]["code"]
    with get_session_factory()() as db:
        assert db.execute(select(Inquiry.id)).first() is None


def test_one_active_inquiry_per_buyer_and_listing(client: TestClient) -> None:
    market = setup_market(client)
    first = send_inquiry(client, market["buyer_token"], market["listing"]["id"])
    second = send_inquiry(client, market["buyer_token"], market["listing"]["id"])
    withdrawn = client.post(
        f"/inquiries/{first.json()['id']}/withdraw", headers=auth(market["buyer_token"])
    )
    again = send_inquiry(client, market["buyer_token"], market["listing"]["id"])

    assert first.status_code == 201
    assert second.status_code == 409
    assert second.json()["error"]["code"] == "DUPLICATE_INQUIRY"
    assert withdrawn.status_code == 200
    assert withdrawn.json()["status"] == "withdrawn"
    assert again.status_code == 201


def test_seller_cannot_send_inquiry_to_own_listing(client: TestClient) -> None:
    market = setup_market(client)
    from tests.helpers import upload_verification, verify_user

    upload_verification(client, market["seller_token"], kind="buyer")
    verify_user(client, market["admin_token"], market["seller"]["id"], "buyer")

    response = send_inquiry(
        client, market["seller_token"], market["listing"]["id"]
    )

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"


def test_inquiry_on_non_public_listing_returns_404(client: TestClient) -> None:
    market = setup_market(client)
    client.post(
        f"/admin/listings/{market['listing']['id']}/suspend",
        headers=auth(market["admin_token"]),
    )

    response = send_inquiry(client, market["buyer_token"], market["listing"]["id"])

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "NOT_FOUND"


def test_buyer_accepts_agreement_once(client: TestClient) -> None:
    market = setup_market(client)
    inquiry = send_inquiry(
        client, market["buyer_token"], market["listing"]["id"]
    ).json()

    first = client.post(
        f"/inquiries/{inquiry['id']}/agreement/accept",
        headers=auth(market["buyer_token"]),
    )
    second = client.post(
        f"/inquiries/{inquiry['id']}/agreement/accept",
        headers=auth(market["buyer_token"]),
    )

    assert first.status_code == 200
    assert first.json()["status"] == "accepted"
    assert first.json()["accepted_at"] is not None
    assert second.status_code == 409
    assert second.json()["error"]["code"] == "ALREADY_ACCEPTED"


def test_seller_cannot_approve_before_agreement_is_accepted(
    client: TestClient,
) -> None:
    market = setup_market(client)
    inquiry = send_inquiry(
        client, market["buyer_token"], market["listing"]["id"]
    ).json()

    response = client.post(
        f"/inquiries/{inquiry['id']}/decision",
        headers=auth(market["seller_token"]),
        json={"decision": "approve"},
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "AGREEMENT_NOT_ACCEPTED"


def test_seller_approves_inquiry_and_deal_starts_at_interest(
    client: TestClient,
) -> None:
    market = setup_market(client)
    buyer2, buyer2_token = register_and_login_local(client)
    from tests.helpers import upload_verification, verify_user

    upload_verification(client, buyer2_token, kind="buyer")
    verify_user(client, market["admin_token"], buyer2["id"], "buyer")
    inquiry = send_inquiry(
        client, buyer2_token, market["listing"]["id"]
    ).json()
    client.post(
        f"/inquiries/{inquiry['id']}/agreement/accept", headers=auth(buyer2_token)
    )

    approved = client.post(
        f"/inquiries/{inquiry['id']}/decision",
        headers=auth(market["seller_token"]),
        json={"decision": "approve"},
    )

    assert approved.status_code == 200
    assert approved.json()["status"] == "approved"
    assert approved.json()["deal_id"] is not None
    with get_session_factory()() as db:
        deal = db.execute(select(Deal)).scalar_one()
        assert deal.state == "interest"
        agreement = db.execute(select(CommissionAgreement)).scalar_one()
        assert agreement.status == "accepted"
    assert "inquiry.approved" in _audit_actions()
    assert "deal.created" in _audit_actions()


def test_seller_rejects_inquiry(client: TestClient) -> None:
    market = setup_market(client)
    inquiry = send_inquiry(
        client, market["buyer_token"], market["listing"]["id"]
    ).json()

    rejected = client.post(
        f"/inquiries/{inquiry['id']}/decision",
        headers=auth(market["seller_token"]),
        json={"decision": "reject"},
    )

    assert rejected.status_code == 200
    assert rejected.json() == {"id": inquiry["id"], "status": "rejected", "deal_id": None}


def test_only_the_listing_seller_can_decide(client: TestClient) -> None:
    market = setup_market(client)
    inquiry = send_inquiry(
        client, market["buyer_token"], market["listing"]["id"]
    ).json()

    by_buyer = client.post(
        f"/inquiries/{inquiry['id']}/decision",
        headers=auth(market["buyer_token"]),
        json={"decision": "approve"},
    )
    by_admin = client.post(
        f"/inquiries/{inquiry['id']}/decision",
        headers=auth(market["admin_token"]),
        json={"decision": "approve"},
    )

    assert by_buyer.status_code == 403
    assert by_admin.status_code == 403


def test_seller_sees_only_non_identifying_buyer_info(client: TestClient) -> None:
    market = setup_market(client)
    buyer = market["buyer"]
    send_inquiry(client, market["buyer_token"], market["listing"]["id"])
    other_buyer, other_token = register_and_login_local(client)

    seller_view = client.get(
        f"/listings/{market['listing']['id']}/inquiries",
        headers=auth(market["seller_token"]),
    )
    other_view = client.get(
        f"/listings/{market['listing']['id']}/inquiries", headers=auth(other_token)
    )
    admin_view = client.get(
        f"/listings/{market['listing']['id']}/inquiries",
        headers=auth(market["admin_token"]),
    )
    buyer_view = client.get(
        f"/listings/{market['listing']['id']}/inquiries",
        headers=auth(market["buyer_token"]),
    )

    assert seller_view.status_code == 200
    items = seller_view.json()
    assert len(items) == 1
    assert items[0]["buyer_city"] == buyer["city"]
    assert items[0]["buyer_experience_years"] == buyer["experience_years"]
    assert items[0]["buyer_verified"] is True
    assert items[0]["message"] == INQUIRY_MESSAGE
    assert buyer["email"] not in seller_view.text
    assert buyer["display_name"] not in seller_view.text
    for hidden_key in ("buyer_email", "buyer_name", "buyer_phone", "buyer_id"):
        assert hidden_key not in items[0]
    assert other_view.status_code == 404
    assert buyer_view.status_code == 404
    assert buyer_view.json()["error"]["code"] == "NOT_FOUND"
    assert admin_view.status_code == 200
    assert admin_view.json()[0]["buyer_email"] == buyer["email"]


def test_seller_sees_buyer_name_and_contact_only_after_approval(
    client: TestClient,
) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )

    view = client.get(
        f"/listings/{market['listing']['id']}/inquiries",
        headers=auth(market["seller_token"]),
    )

    assert view.status_code == 200
    item = view.json()[0]
    assert item["id"] == approved["inquiry_id"]
    assert item["status"] == "approved"
    assert item["buyer_name"] == market["buyer"]["display_name"]
    assert item["buyer_email"] == market["buyer"]["email"]
    assert item["buyer_phone"] == market["buyer"]["phone"]


def test_listing_public_response_has_no_inquiry_count_and_buyer_sees_only_own(
    client: TestClient,
) -> None:
    market = setup_market(client)
    inquiry = send_inquiry(
        client, market["buyer_token"], market["listing"]["id"]
    ).json()

    public_detail = client.get(f"/listings/{market['listing']['id']}")
    my_inquiries = client.get("/inquiries/mine", headers=auth(market["buyer_token"]))

    assert "inquir" not in public_detail.text.lower()
    assert "inquir" not in client.get("/listings").text.lower()
    assert my_inquiries.status_code == 200
    assert [item["id"] for item in my_inquiries.json()] == [inquiry["id"]]
    assert my_inquiries.json()[0]["listing_area"] == market["listing"]["area"]


def test_admin_blocks_inquiry_and_buyer_cannot_resend(client: TestClient) -> None:
    market = setup_market(client)
    inquiry = send_inquiry(
        client, market["buyer_token"], market["listing"]["id"]
    ).json()

    forbidden = client.post(
        f"/admin/inquiries/{inquiry['id']}/block",
        headers=auth(market["seller_token"]),
    )
    blocked = client.post(
        f"/admin/inquiries/{inquiry['id']}/block",
        headers=auth(market["admin_token"]),
    )
    resend = send_inquiry(client, market["buyer_token"], market["listing"]["id"])

    assert forbidden.status_code == 403
    assert blocked.status_code == 200
    assert blocked.json()["status"] == "blocked"
    assert resend.status_code == 409
    assert resend.json()["error"]["code"] == "DUPLICATE_INQUIRY"
    assert "inquiry.blocked" in _audit_actions()


def test_admin_block_user_rejects_pending_inquiry_and_unblock_allows_new(
    client: TestClient,
) -> None:
    market = setup_market(client)
    inquiry = send_inquiry(
        client, market["buyer_token"], market["listing"]["id"]
    ).json()

    blocked = client.post(
        f"/admin/users/{market['buyer']['id']}/block",
        headers=auth(market["admin_token"]),
    )
    while_blocked = send_inquiry(client, market["buyer_token"], market["listing"]["id"])
    unblocked = client.post(
        f"/admin/users/{market['buyer']['id']}/unblock",
        headers=auth(market["admin_token"]),
    )
    after_unblock = send_inquiry(client, market["buyer_token"], market["listing"]["id"])

    assert blocked.status_code == 200
    assert blocked.json()["is_blocked"] is True
    assert while_blocked.status_code in (403, 409)
    assert unblocked.status_code == 200
    assert after_unblock.status_code == 201
    with get_session_factory()() as db:
        old = db.get(Inquiry, inquiry["id"])
        assert old.status == "rejected"


def test_revoking_buyer_verification_rejects_pending_inquiry(client: TestClient) -> None:
    market = setup_market(client)
    inquiry = send_inquiry(
        client, market["buyer_token"], market["listing"]["id"]
    ).json()
    verification = next(
        item
        for item in client.get(
            "/admin/verifications?status=verified", headers=auth(market["admin_token"])
        ).json()
        if item["user_id"] == market["buyer"]["id"]
    )

    client.post(
        f"/admin/verifications/{verification['id']}/revoke",
        headers=auth(market["admin_token"]),
    )

    with get_session_factory()() as db:
        assert db.get(Inquiry, inquiry["id"]).status == "rejected"
    new_inquiry = send_inquiry(client, market["buyer_token"], market["listing"]["id"])
    assert new_inquiry.status_code == 403
    assert new_inquiry.json()["error"]["code"] == "BUYER_NOT_VERIFIED"
