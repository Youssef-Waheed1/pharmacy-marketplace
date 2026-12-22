from fastapi.testclient import TestClient
from sqlalchemy import select

from app.db.session import get_session_factory
from app.models.audit import AuditLog
from app.models.inquiry import CommissionAgreement, Deal, Inquiry
from app.models.user import User
from app.models.verification import Verification
from tests.helpers import (
    approve_inquiry,
    auth,
    register_and_login,
    register_verified,
    send_inquiry,
    setup_market,
)

SECRET_VALUES = ("Alpha Pharmacy", "12 Secret Street", "01001234567", "01009876543")


def _reveal(client: TestClient, token: str, inquiry_id: int):
    return client.post(f"/inquiries/{inquiry_id}/contact", headers=auth(token))


def _audit_entries(action: str) -> list[AuditLog]:
    with get_session_factory()() as db:
        return list(
            db.execute(select(AuditLog).where(AuditLog.action == action)).scalars().all()
        )


def _assert_no_secret(text: str) -> None:
    for value in SECRET_VALUES:
        assert value not in text


def test_reveal_returns_contact_sets_revealed_at_and_logs_without_values(
    client: TestClient,
) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )

    first = _reveal(client, market["buyer_token"], approved["inquiry_id"])
    second = _reveal(client, market["buyer_token"], approved["inquiry_id"])

    assert first.status_code == 200
    assert first.json()["pharmacy_name"] == "Alpha Pharmacy"
    assert first.json()["exact_address"] == "12 Secret Street, Nasr City"
    assert first.json()["phone"] == "01001234567"
    assert first.json()["seller_name"] == market["seller"]["display_name"]
    assert second.status_code == 200
    with get_session_factory()() as db:
        inquiry = db.get(Inquiry, approved["inquiry_id"])
        assert inquiry.revealed_at is not None
    successes = _audit_entries("reveal.succeeded")
    assert len(successes) == 2
    for entry in successes:
        assert entry.actor_id == market["buyer"]["id"]
        _assert_no_secret(str(entry.details))


def test_reveal_denied_for_pending_inquiry(client: TestClient) -> None:
    market = setup_market(client)
    inquiry = send_inquiry(
        client, market["buyer_token"], market["listing"]["id"]
    ).json()

    response = _reveal(client, market["buyer_token"], inquiry["id"])

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "REVEAL_NOT_ALLOWED"
    _assert_no_secret(response.text)
    failures = _audit_entries("reveal.failed")
    assert failures[-1].details["reason"] == "inquiry_not_approved"
    with get_session_factory()() as db:
        assert db.get(Inquiry, inquiry["id"]).revealed_at is None


def test_reveal_denied_when_agreement_not_accepted(client: TestClient) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    with get_session_factory()() as db:
        agreement = db.execute(
            select(CommissionAgreement).where(
                CommissionAgreement.inquiry_id == approved["inquiry_id"]
            )
        ).scalar_one()
        agreement.status = "pending"
        db.commit()

    response = _reveal(client, market["buyer_token"], approved["inquiry_id"])

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "REVEAL_NOT_ALLOWED"
    _assert_no_secret(response.text)
    assert _audit_entries("reveal.failed")[-1].details["reason"] == "agreement_not_accepted"


def test_reveal_denied_when_buyer_not_verified(client: TestClient) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    with get_session_factory()() as db:
        verification = db.execute(
            select(Verification).where(
                Verification.user_id == market["buyer"]["id"],
                Verification.kind == "buyer",
            )
        ).scalar_one()
        verification.status = "revoked"
        db.commit()

    response = _reveal(client, market["buyer_token"], approved["inquiry_id"])

    assert response.status_code == 403
    _assert_no_secret(response.text)
    assert _audit_entries("reveal.failed")[-1].details["reason"] == "buyer_not_verified"


def test_reveal_denied_when_buyer_is_blocked(client: TestClient) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    with get_session_factory()() as db:
        buyer = db.get(User, market["buyer"]["id"])
        buyer.is_blocked = True
        db.commit()

    response = _reveal(client, market["buyer_token"], approved["inquiry_id"])

    assert response.status_code == 403
    _assert_no_secret(response.text)
    assert _audit_entries("reveal.failed")[-1].details["reason"] == "buyer_blocked"


def test_reveal_denied_when_admin_blocks_inquiry(client: TestClient) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    client.post(
        f"/admin/inquiries/{approved['inquiry_id']}/block",
        headers=auth(market["admin_token"]),
    )

    response = _reveal(client, market["buyer_token"], approved["inquiry_id"])

    assert response.status_code == 403
    _assert_no_secret(response.text)
    with get_session_factory()() as db:
        deal = db.execute(
            select(Deal).where(Deal.inquiry_id == approved["inquiry_id"])
        ).scalar_one()
        assert deal.state == "cancelled"


def test_reveal_denied_when_listing_is_suspended(client: TestClient) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    client.post(
        f"/admin/listings/{market['listing']['id']}/suspend",
        headers=auth(market["admin_token"]),
    )

    response = _reveal(client, market["buyer_token"], approved["inquiry_id"])

    assert response.status_code == 403
    _assert_no_secret(response.text)
    assert _audit_entries("reveal.failed")[-1].details["reason"] == "listing_suspended"


def test_reveal_denied_after_material_edit_turns_listing_pending(
    client: TestClient,
) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    client.patch(
        f"/listings/{market['listing']['id']}",
        headers=auth(market["seller_token"]),
        json={"price": 2600000},
    )

    response = _reveal(client, market["buyer_token"], approved["inquiry_id"])

    assert response.status_code == 403
    _assert_no_secret(response.text)
    assert _audit_entries("reveal.failed")[-1].details["reason"] == "listing_not_verified"
    assert _audit_entries("deal.frozen")


def test_reveal_denied_when_deal_is_cancelled(client: TestClient) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    with get_session_factory()() as db:
        deal = db.execute(
            select(Deal).where(Deal.inquiry_id == approved["inquiry_id"])
        ).scalar_one()
        deal.state = "cancelled"
        db.commit()

    response = _reveal(client, market["buyer_token"], approved["inquiry_id"])

    assert response.status_code == 403
    _assert_no_secret(response.text)
    assert _audit_entries("reveal.failed")[-1].details["reason"] == "deal_cancelled"


def test_reveal_after_buyer_verification_revocation_is_denied(
    client: TestClient,
) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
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

    response = _reveal(client, market["buyer_token"], approved["inquiry_id"])

    assert response.status_code == 403
    _assert_no_secret(response.text)
    with get_session_factory()() as db:
        deal = db.execute(
            select(Deal).where(Deal.inquiry_id == approved["inquiry_id"])
        ).scalar_one()
        assert deal.state == "cancelled"
        assert deal.cancel_reason == "buyer_verification_revoked"


def test_reveal_for_another_buyers_inquiry_is_hidden(client: TestClient) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    _, other_token = register_and_login(client)
    other_buyer, other_buyer_token = register_verified(
        client, market["admin_token"], kind="buyer"
    )

    by_other = _reveal(client, other_token, approved["inquiry_id"])
    by_other_buyer = _reveal(client, other_buyer_token, approved["inquiry_id"])
    anonymous = client.post(f"/inquiries/{approved['inquiry_id']}/contact")

    assert by_other.status_code == 404
    assert by_other_buyer.status_code == 404
    assert anonymous.status_code == 401
    _assert_no_secret(by_other.text)
    _assert_no_secret(by_other_buyer.text)
    assert other_buyer["role"] == "user"
