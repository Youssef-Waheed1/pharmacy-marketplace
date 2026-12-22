from fastapi.testclient import TestClient

from tests.helpers import (
    auth,
    register_and_login,
    register_verified,
    send_inquiry_with_agreement,
    setup_market,
)


def test_inquiry_views_include_deal_id_only_when_deal_exists(client: TestClient) -> None:
    market = setup_market(client)
    listing_id = market["listing"]["id"]
    inquiry = client.post(
        f"/listings/{listing_id}/inquiries",
        headers=auth(market["buyer_token"]),
        json={"message": "I want to know more about this pharmacy for sale."},
    ).json()
    assert inquiry["deal_id"] is None

    client.post(
        f"/inquiries/{inquiry['id']}/agreement/accept",
        headers=auth(market["buyer_token"]),
    )
    decision = client.post(
        f"/inquiries/{inquiry['id']}/decision",
        headers=auth(market["seller_token"]),
        json={"decision": "approve"},
    ).json()
    mine = client.get("/inquiries/mine", headers=auth(market["buyer_token"])).json()
    seller_view = client.get(
        f"/listings/{listing_id}/inquiries", headers=auth(market["seller_token"])
    ).json()
    admin_view = client.get(
        f"/listings/{listing_id}/inquiries", headers=auth(market["admin_token"])
    ).json()

    assert mine[0]["deal_id"] == decision["deal_id"]
    assert seller_view[0]["deal_id"] == decision["deal_id"]
    assert admin_view[0]["deal_id"] == decision["deal_id"]


def test_admin_lists_users_and_only_admin_can(client: TestClient) -> None:
    market = setup_market(client)

    anonymous = client.get("/admin/users")
    as_buyer = client.get("/admin/users", headers=auth(market["buyer_token"]))
    as_seller = client.get("/admin/users", headers=auth(market["seller_token"]))
    as_admin = client.get("/admin/users", headers=auth(market["admin_token"]))
    searched = client.get(
        f"/admin/users?search={market['buyer']['email'][:10]}",
        headers=auth(market["admin_token"]),
    )

    assert anonymous.status_code == 401
    assert as_buyer.status_code == 403
    assert as_seller.status_code == 403
    assert as_admin.status_code == 200
    assert as_admin.json()["total"] == 3
    assert searched.status_code == 200
    assert any(item["email"] == market["buyer"]["email"] for item in searched.json()["items"])
    assert "password" not in as_admin.text


def test_admin_lists_deals_and_only_admin_can(client: TestClient) -> None:
    market = setup_market(client)
    inquiry_id = send_inquiry_with_agreement(
        client, market["buyer_token"], market["listing"]["id"]
    )
    client.post(
        f"/inquiries/{inquiry_id}/decision",
        headers=auth(market["seller_token"]),
        json={"decision": "approve"},
    )

    anonymous = client.get("/admin/deals")
    as_buyer = client.get("/admin/deals", headers=auth(market["buyer_token"]))
    as_admin = client.get("/admin/deals", headers=auth(market["admin_token"]))
    filtered = client.get(
        "/admin/deals?state=interest", headers=auth(market["admin_token"])
    )
    empty = client.get(
        "/admin/deals?state=closed", headers=auth(market["admin_token"])
    )

    assert anonymous.status_code == 401
    assert as_buyer.status_code == 403
    assert as_admin.status_code == 200
    assert as_admin.json()["total"] == 1
    item = as_admin.json()["items"][0]
    assert item["state"] == "interest"
    assert item["buyer_email"] == market["buyer"]["email"]
    assert item["seller_email"] == market["seller"]["email"]
    assert item["listing_area"] == market["listing"]["area"]
    assert len(filtered.json()["items"]) == 1
    assert empty.json()["items"] == []


def test_admin_endpoints_reject_blocked_non_admin(client: TestClient) -> None:
    market = setup_market(client)
    _, other_token = register_and_login(client)
    _, buyer2_token = register_verified(client, market["admin_token"], kind="buyer")

    for path in ("/admin/users", "/admin/deals", "/admin/audit-logs", "/admin/listings"):
        assert client.get(path, headers=auth(other_token)).status_code == 403
        assert client.get(path, headers=auth(buyer2_token)).status_code == 403
