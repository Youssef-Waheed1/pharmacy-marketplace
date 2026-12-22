from fastapi.testclient import TestClient
from sqlalchemy import select

from app.db.session import get_session_factory
from app.models.audit import AuditLog
from app.models.inquiry import Deal, Inquiry
from tests.helpers import (
    advance_deal,
    advance_deal_ok,
    approve_inquiry,
    auth,
    register_and_login,
    register_verified,
    request_viewing,
    send_inquiry,
    send_inquiry_with_agreement,
    setup_market,
)


def _audit_actions() -> list[str]:
    with get_session_factory()() as db:
        return list(db.execute(select(AuditLog.action)).scalars().all())


def _get_deal(deal_id: int) -> Deal:
    with get_session_factory()() as db:
        return db.get(Deal, deal_id)


def _get_inquiry(inquiry_id: int) -> Inquiry:
    with get_session_factory()() as db:
        return db.get(Inquiry, inquiry_id)


def _walk_to(client: TestClient, seller_token: str, deal_id: int, target: str) -> None:
    order = ["viewing", "negotiation", "agreed", "license_transfer", "closed"]
    for state in order[: order.index(target) + 1]:
        advance_deal_ok(client, seller_token, deal_id, state)


def test_deal_moves_forward_and_closes_after_license_transfer(client: TestClient) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )

    _walk_to(client, market["seller_token"], approved["deal_id"], "closed")

    deal = client.get(f"/deals/{approved['deal_id']}", headers=auth(market["seller_token"]))
    listing_mine = client.get("/listings/mine", headers=auth(market["seller_token"]))
    assert deal.json()["state"] == "closed"
    assert listing_mine.json()[0]["status"] == "sold"
    assert client.get(f"/listings/{market['listing']['id']}").status_code == 404
    assert "listing.sold" in _audit_actions()
    assert "deal.transitioned" in _audit_actions()
    assert advance_deal(
        client, market["seller_token"], approved["deal_id"], "viewing"
    ).status_code == 409
    assert client.post(
        f"/deals/{approved['deal_id']}/cancel", headers=auth(market["seller_token"])
    ).status_code == 409


def test_skipping_a_deal_state_fails(client: TestClient) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )

    response = advance_deal(
        client, market["seller_token"], approved["deal_id"], "negotiation"
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "INVALID_TRANSITION"


def test_only_seller_can_advance_and_deal_visibility(client: TestClient) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    _, other_token = register_and_login(client)

    by_buyer = advance_deal(
        client, market["buyer_token"], approved["deal_id"], "viewing"
    )
    by_admin = advance_deal(
        client, market["admin_token"], approved["deal_id"], "viewing"
    )
    by_other = advance_deal(client, other_token, approved["deal_id"], "viewing")
    get_buyer = client.get(f"/deals/{approved['deal_id']}", headers=auth(market["buyer_token"]))
    get_admin = client.get(f"/deals/{approved['deal_id']}", headers=auth(market["admin_token"]))
    get_other = client.get(f"/deals/{approved['deal_id']}", headers=auth(other_token))
    anonymous = client.get(f"/deals/{approved['deal_id']}")

    assert by_buyer.status_code == 403
    assert by_admin.status_code == 403
    assert by_other.status_code == 403
    assert get_buyer.status_code == 200
    assert get_admin.status_code == 200
    assert get_other.status_code == 404
    assert anonymous.status_code == 401


def test_only_one_deal_per_listing_can_be_agreed_in_the_database(
    client: TestClient,
) -> None:
    from sqlalchemy.exc import IntegrityError

    market = setup_market(client)
    first = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    _, buyer2_token = register_verified(client, market["admin_token"], kind="buyer")
    second = approve_inquiry(
        client, market["seller_token"], buyer2_token, market["listing"]["id"]
    )

    with get_session_factory()() as db:
        db.get(Deal, first["deal_id"]).state = "agreed"
        db.commit()
        db.get(Deal, second["deal_id"]).state = "agreed"
        try:
            db.commit()
            raised = False
        except IntegrityError:
            db.rollback()
            raised = True
    assert raised is True


def test_agreeing_one_deal_cancels_other_open_deals_and_frees_their_buyers(
    client: TestClient,
) -> None:
    market = setup_market(client)
    first = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    _, buyer2_token = register_verified(client, market["admin_token"], kind="buyer")
    second = approve_inquiry(
        client, market["seller_token"], buyer2_token, market["listing"]["id"]
    )
    _walk_to(client, market["seller_token"], second["deal_id"], "viewing")
    _walk_to(client, market["seller_token"], first["deal_id"], "agreed")

    second_deal = _get_deal(second["deal_id"])
    second_inquiry = _get_inquiry(second["inquiry_id"])
    reveal = client.post(
        f"/inquiries/{second['inquiry_id']}/contact", headers=auth(buyer2_token)
    )
    new_inquiry = send_inquiry(client, buyer2_token, market["listing"]["id"])

    assert second_deal.state == "cancelled"
    assert second_deal.cancel_reason == "other_deal_agreed"
    assert second_inquiry.status == "withdrawn"
    assert reveal.status_code == 403
    assert new_inquiry.status_code == 201
    assert "deal.cancelled" in _audit_actions()


def test_pending_inquiry_blocked_while_deal_agreed_and_allowed_after_cancel(
    client: TestClient,
) -> None:
    market = setup_market(client)
    first = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    _, buyer2_token = register_verified(client, market["admin_token"], kind="buyer")
    pending_inquiry = send_inquiry_with_agreement(
        client, buyer2_token, market["listing"]["id"]
    )
    _walk_to(client, market["seller_token"], first["deal_id"], "agreed")

    blocked = client.post(
        f"/inquiries/{pending_inquiry}/decision",
        headers=auth(market["seller_token"]),
        json={"decision": "approve"},
    )
    cancelled = client.post(
        f"/deals/{first['deal_id']}/cancel", headers=auth(market["seller_token"])
    )
    allowed = client.post(
        f"/inquiries/{pending_inquiry}/decision",
        headers=auth(market["seller_token"]),
        json={"decision": "approve"},
    )

    assert blocked.status_code == 409
    assert blocked.json()["error"]["code"] == "DEAL_CONFLICT"
    assert cancelled.status_code == 200
    assert cancelled.json()["cancel_reason"] == "cancelled_by_seller"
    assert _get_inquiry(first["inquiry_id"]).status == "withdrawn"
    assert allowed.status_code == 200
    assert allowed.json()["status"] == "approved"


def test_closing_deal_sells_listing_and_rejects_pending_inquiries(
    client: TestClient,
) -> None:
    market = setup_market(client)
    first = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    _, buyer2_token = register_verified(client, market["admin_token"], kind="buyer")
    pending_inquiry = send_inquiry_with_agreement(
        client, buyer2_token, market["listing"]["id"]
    )
    _walk_to(client, market["seller_token"], first["deal_id"], "closed")

    listing = client.get(
        f"/listings/{market['listing']['id']}", headers=auth(market["seller_token"])
    )
    assert listing.json()["status"] == "sold"
    assert _get_inquiry(pending_inquiry).status == "rejected"


def test_suspended_listing_freezes_deal_and_restore_unfreezes(client: TestClient) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    client.post(
        f"/admin/listings/{market['listing']['id']}/suspend",
        headers=auth(market["admin_token"]),
    )

    move = advance_deal(client, market["seller_token"], approved["deal_id"], "viewing")
    cancel = client.post(
        f"/deals/{approved['deal_id']}/cancel", headers=auth(market["buyer_token"])
    )

    assert move.status_code == 409
    assert move.json()["error"]["code"] == "LISTING_FROZEN"
    assert cancel.status_code == 409
    assert cancel.json()["error"]["code"] == "LISTING_FROZEN"

    client.post(
        f"/admin/listings/{market['listing']['id']}/restore",
        headers=auth(market["admin_token"]),
    )
    resumed = advance_deal(client, market["seller_token"], approved["deal_id"], "viewing")
    assert resumed.status_code == 200


def test_material_edit_freezes_deal_until_reverified(client: TestClient) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    client.patch(
        f"/listings/{market['listing']['id']}",
        headers=auth(market["seller_token"]),
        json={"price": 2600000},
    )

    move = advance_deal(client, market["seller_token"], approved["deal_id"], "viewing")
    assert move.status_code == 409
    assert move.json()["error"]["code"] == "LISTING_FROZEN"
    assert "deal.frozen" in _audit_actions()

    client.post(
        f"/admin/listings/{market['listing']['id']}/verify",
        headers=auth(market["admin_token"]),
    )
    resumed = advance_deal(client, market["seller_token"], approved["deal_id"], "viewing")
    assert resumed.status_code == 200


def test_buyer_and_seller_can_cancel_deal_and_others_cannot(client: TestClient) -> None:
    market = setup_market(client)
    first = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    _, buyer2_token = register_verified(client, market["admin_token"], kind="buyer")
    second = approve_inquiry(
        client, market["seller_token"], buyer2_token, market["listing"]["id"]
    )
    _, other_token = register_and_login(client)

    by_other = client.post(
        f"/deals/{first['deal_id']}/cancel", headers=auth(other_token)
    )
    by_buyer = client.post(
        f"/deals/{first['deal_id']}/cancel", headers=auth(market["buyer_token"])
    )
    by_seller = client.post(
        f"/deals/{second['deal_id']}/cancel", headers=auth(market["seller_token"])
    )
    cancel_again = client.post(
        f"/deals/{first['deal_id']}/cancel", headers=auth(market["buyer_token"])
    )

    assert by_other.status_code == 404
    assert by_buyer.status_code == 200
    assert by_buyer.json()["cancel_reason"] == "cancelled_by_buyer"
    assert by_seller.status_code == 200
    assert by_seller.json()["cancel_reason"] == "cancelled_by_seller"
    assert cancel_again.status_code == 409


def test_withdraw_listing_blocked_by_open_deal(client: TestClient) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )

    blocked = client.post(
        f"/listings/{market['listing']['id']}/withdraw",
        headers=auth(market["seller_token"]),
    )
    client.post(f"/deals/{approved['deal_id']}/cancel", headers=auth(market["buyer_token"]))
    allowed = client.post(
        f"/listings/{market['listing']['id']}/withdraw",
        headers=auth(market["seller_token"]),
    )

    assert blocked.status_code == 409
    assert blocked.json()["error"]["code"] == "OPEN_DEAL"
    assert allowed.status_code == 200
    assert allowed.json()["status"] == "withdrawn"


def test_admin_end_suspended_listing_cancels_open_deals_and_rejects_pending(
    client: TestClient,
) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    _, buyer2_token = register_verified(client, market["admin_token"], kind="buyer")
    pending_inquiry = send_inquiry_with_agreement(
        client, buyer2_token, market["listing"]["id"]
    )
    client.post(
        f"/admin/listings/{market['listing']['id']}/suspend",
        headers=auth(market["admin_token"]),
    )

    ended = client.post(
        f"/admin/listings/{market['listing']['id']}/end",
        headers=auth(market["admin_token"]),
    )

    assert ended.status_code == 200
    assert ended.json()["status"] == "rejected"
    deal = _get_deal(approved["deal_id"])
    assert deal.state == "cancelled"
    assert deal.cancel_reason == "listing_rejected"
    assert _get_inquiry(approved["inquiry_id"]).status == "withdrawn"
    assert _get_inquiry(pending_inquiry).status == "rejected"


def test_admin_block_user_cancels_open_deal(client: TestClient) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )

    blocked = client.post(
        f"/admin/users/{market['buyer']['id']}/block",
        headers=auth(market["admin_token"]),
    )

    assert blocked.status_code == 200
    deal = _get_deal(approved["deal_id"])
    assert deal.state == "cancelled"
    assert deal.cancel_reason == "buyer_blocked"
    assert _get_inquiry(approved["inquiry_id"]).status == "withdrawn"
    reveal = client.post(
        f"/inquiries/{approved['inquiry_id']}/contact", headers=auth(market["buyer_token"])
    )
    assert reveal.status_code == 403


def test_viewing_request_does_not_change_agreed_deal_state(client: TestClient) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    request_viewing(client, market["buyer_token"], approved["inquiry_id"])
    _walk_to(client, market["seller_token"], approved["deal_id"], "agreed")
    viewing = client.get(
        f"/inquiries/{approved['inquiry_id']}/viewings",
        headers=auth(market["seller_token"]),
    ).json()[0]

    schedule = client.post(
        f"/viewings/{viewing['id']}/schedule",
        headers=auth(market["seller_token"]),
        json={"scheduled_time": "2030-05-01T10:00:00+00:00"},
    )

    assert schedule.status_code == 200
    assert _get_deal(approved["deal_id"]).state == "agreed"
