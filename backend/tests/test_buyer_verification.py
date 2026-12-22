from fastapi.testclient import TestClient

from tests.helpers import auth, register_and_login, register_admin, upload_verification


def test_buyer_verification_can_upload_and_be_verified(client: TestClient) -> None:
    user, token = register_and_login(client)
    _, admin_token = register_admin(client)

    upload = upload_verification(client, token, kind="buyer")
    pending = client.get(
        "/admin/verifications?status=pending", headers=auth(admin_token)
    ).json()
    review = client.post(
        f"/admin/verifications/{pending[0]['id']}/review",
        headers=auth(admin_token),
        json={"decision": "verify"},
    )

    assert upload.status_code == 201
    assert upload.json()["kind"] == "buyer"
    assert review.status_code == 200
    assert review.json()["status"] == "verified"
    mine = client.get("/verifications/me", headers=auth(token)).json()
    assert [(v["kind"], v["status"]) for v in mine] == [("buyer", "verified")]


def test_revoked_buyer_can_resubmit_proof(client: TestClient) -> None:
    _, token = register_and_login(client)
    _, admin_token = register_admin(client)
    upload_verification(client, token, kind="buyer")
    pending = client.get(
        "/admin/verifications?status=pending", headers=auth(admin_token)
    ).json()[0]
    client.post(
        f"/admin/verifications/{pending['id']}/review",
        headers=auth(admin_token),
        json={"decision": "verify"},
    )
    client.post(
        f"/admin/verifications/{pending['id']}/revoke", headers=auth(admin_token)
    )

    resubmit = upload_verification(client, token, kind="buyer")

    assert resubmit.status_code == 201
    assert resubmit.json()["status"] == "pending"


def test_one_account_can_hold_buyer_and_seller_verifications(client: TestClient) -> None:
    _, token = register_and_login(client)
    _, admin_token = register_admin(client)

    seller = upload_verification(client, token, kind="seller")
    buyer = upload_verification(client, token, kind="buyer")

    assert seller.status_code == 201
    assert buyer.status_code == 201
    mine = client.get("/verifications/me", headers=auth(token)).json()
    assert {item["kind"] for item in mine} == {"buyer", "seller"}
