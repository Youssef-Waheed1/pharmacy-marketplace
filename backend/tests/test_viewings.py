from fastapi.testclient import TestClient
from sqlalchemy import select

from app.db.session import get_session_factory
from app.models.audit import AuditLog
from app.models.inquiry import Deal
from tests.helpers import (
    advance_deal,
    approve_inquiry,
    auth,
    future_time,
    register_and_login,
    request_viewing,
    send_inquiry,
    setup_market,
)


def _audit_actions() -> list[str]:
    with get_session_factory()() as db:
        return list(db.execute(select(AuditLog.action)).scalars().all())


def test_request_schedule_complete_viewing_and_deal_moves_to_viewing(
    client: TestClient,
) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )

    requested = request_viewing(
        client, market["buyer_token"], approved["inquiry_id"], note="After 5 PM please"
    )
    scheduled = client.post(
        f"/viewings/{requested.json()['id']}/schedule",
        headers=auth(market["seller_token"]),
        json={"scheduled_time": future_time(4)},
    )
    completed = client.post(
        f"/viewings/{requested.json()['id']}/complete",
        headers=auth(market["seller_token"]),
    )
    deal = client.get(f"/deals/{approved['deal_id']}", headers=auth(market["buyer_token"]))

    assert requested.status_code == 201
    assert requested.json()["status"] == "requested"
    assert requested.json()["note"] == "After 5 PM please"
    assert scheduled.status_code == 200
    assert scheduled.json()["status"] == "scheduled"
    assert scheduled.json()["scheduled_time"] is not None
    assert completed.status_code == 200
    assert completed.json()["status"] == "completed"
    assert deal.json()["state"] == "viewing"
    assert "viewing.requested" in _audit_actions()
    assert "viewing.scheduled" in _audit_actions()
    assert "viewing.completed" in _audit_actions()


def test_viewing_request_requires_approved_inquiry(client: TestClient) -> None:
    market = setup_market(client)
    inquiry = send_inquiry(
        client, market["buyer_token"], market["listing"]["id"]
    ).json()

    response = request_viewing(client, market["buyer_token"], inquiry["id"])

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "INVALID_STATE"


def test_viewing_note_with_contact_details_is_rejected(client: TestClient) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )

    response = request_viewing(
        client,
        market["buyer_token"],
        approved["inquiry_id"],
        note="Call me on 0100 123 4567 before the visit",
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "CONTACT_PATTERN"


def test_viewing_time_must_be_in_the_future_and_have_timezone(
    client: TestClient,
) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )

    past = client.post(
        f"/inquiries/{approved['inquiry_id']}/viewings",
        headers=auth(market["buyer_token"]),
        json={"requested_time": "2020-01-01T10:00:00+00:00"},
    )
    naive = client.post(
        f"/inquiries/{approved['inquiry_id']}/viewings",
        headers=auth(market["buyer_token"]),
        json={"requested_time": "2030-01-01T10:00:00"},
    )

    assert past.status_code == 422
    assert naive.status_code == 422


def test_only_inquiry_buyer_requests_and_seller_schedules(client: TestClient) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    _, other_token = register_and_login(client)
    viewing = request_viewing(
        client, market["buyer_token"], approved["inquiry_id"]
    ).json()

    other_request = request_viewing(client, other_token, approved["inquiry_id"])
    seller_request = request_viewing(
        client, market["seller_token"], approved["inquiry_id"]
    )
    buyer_schedules = client.post(
        f"/viewings/{viewing['id']}/schedule",
        headers=auth(market["buyer_token"]),
        json={"scheduled_time": future_time(4)},
    )
    other_schedules = client.post(
        f"/viewings/{viewing['id']}/schedule",
        headers=auth(other_token),
        json={"scheduled_time": future_time(4)},
    )

    assert other_request.status_code == 404
    assert seller_request.status_code == 404
    assert buyer_schedules.status_code == 403
    assert other_schedules.status_code == 403


def test_viewing_cancellation_rules(client: TestClient) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    first = request_viewing(client, market["buyer_token"], approved["inquiry_id"]).json()
    second = request_viewing(client, market["buyer_token"], approved["inquiry_id"]).json()

    buyer_cancel = client.post(
        f"/viewings/{first['id']}/cancel", headers=auth(market["buyer_token"])
    )
    schedule_cancelled = client.post(
        f"/viewings/{first['id']}/schedule",
        headers=auth(market["seller_token"]),
        json={"scheduled_time": future_time(4)},
    )
    client.post(
        f"/viewings/{second['id']}/schedule",
        headers=auth(market["seller_token"]),
        json={"scheduled_time": future_time(4)},
    )
    seller_cancel = client.post(
        f"/viewings/{second['id']}/cancel", headers=auth(market["seller_token"])
    )
    cancel_again = client.post(
        f"/viewings/{second['id']}/cancel", headers=auth(market["seller_token"])
    )

    assert buyer_cancel.status_code == 200
    assert buyer_cancel.json()["status"] == "cancelled"
    assert schedule_cancelled.status_code == 409
    assert seller_cancel.status_code == 200
    assert cancel_again.status_code == 409
    assert "viewing.cancelled" in _audit_actions()


def test_viewing_frozen_while_listing_suspended_or_pending(client: TestClient) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    viewing = request_viewing(
        client, market["buyer_token"], approved["inquiry_id"]
    ).json()
    client.post(
        f"/admin/listings/{market['listing']['id']}/suspend",
        headers=auth(market["admin_token"]),
    )

    new_request = request_viewing(client, market["buyer_token"], approved["inquiry_id"])
    schedule = client.post(
        f"/viewings/{viewing['id']}/schedule",
        headers=auth(market["seller_token"]),
        json={"scheduled_time": future_time(4)},
    )
    cancel = client.post(
        f"/viewings/{viewing['id']}/cancel", headers=auth(market["buyer_token"])
    )
    deal_move = advance_deal(
        client, market["seller_token"], approved["deal_id"], "viewing"
    )

    for response in (new_request, schedule, cancel, deal_move):
        assert response.status_code == 409
        assert response.json()["error"]["code"] == "LISTING_FROZEN"


def test_list_viewings_visibility(client: TestClient) -> None:
    market = setup_market(client)
    approved = approve_inquiry(
        client, market["seller_token"], market["buyer_token"], market["listing"]["id"]
    )
    request_viewing(client, market["buyer_token"], approved["inquiry_id"])
    _, other_token = register_and_login(client)

    buyer_list = client.get(
        f"/inquiries/{approved['inquiry_id']}/viewings",
        headers=auth(market["buyer_token"]),
    )
    seller_list = client.get(
        f"/inquiries/{approved['inquiry_id']}/viewings",
        headers=auth(market["seller_token"]),
    )
    admin_list = client.get(
        f"/inquiries/{approved['inquiry_id']}/viewings",
        headers=auth(market["admin_token"]),
    )
    other_list = client.get(
        f"/inquiries/{approved['inquiry_id']}/viewings", headers=auth(other_token)
    )

    assert buyer_list.status_code == 200
    assert len(buyer_list.json()) == 1
    assert seller_list.status_code == 200
    assert admin_list.status_code == 200
    assert other_list.status_code == 404
