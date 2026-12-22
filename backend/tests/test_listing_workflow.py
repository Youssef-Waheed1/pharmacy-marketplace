from fastapi.testclient import TestClient

from tests.helpers import (
    auth,
    create_listing,
    create_verified_listing,
    register_admin,
    register_and_login,
    register_verified,
    submit_listing,
)


def test_admin_move_is_blocked_from_wrong_listing_state(client: TestClient) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    draft = create_listing(client, seller_token)
    listing_id = draft["id"]

    verify = client.post(f"/admin/listings/{listing_id}/verify", headers=auth(admin_token))
    reject = client.post(
        f"/admin/listings/{listing_id}/reject",
        headers=auth(admin_token),
        json={"note": "Not reviewed yet"},
    )
    suspend = client.post(f"/admin/listings/{listing_id}/suspend", headers=auth(admin_token))
    restore = client.post(f"/admin/listings/{listing_id}/restore", headers=auth(admin_token))
    end = client.post(f"/admin/listings/{listing_id}/end", headers=auth(admin_token))

    for response in (verify, reject, suspend, restore, end):
        assert response.status_code == 409
        assert response.json()["error"]["code"] == "INVALID_STATE"


def test_admin_verified_listing_cannot_be_verified_or_rejected_again(
    client: TestClient,
) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    listing = create_verified_listing(client, seller_token, admin_token)

    verify = client.post(
        f"/admin/listings/{listing['id']}/verify", headers=auth(admin_token)
    )
    reject = client.post(
        f"/admin/listings/{listing['id']}/reject",
        headers=auth(admin_token),
        json={},
    )

    assert verify.status_code == 409
    assert reject.status_code == 409


def test_admin_cannot_restore_listing_suspended_by_seller_revocation(
    client: TestClient,
) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    listing = create_verified_listing(client, seller_token, admin_token)
    verification = client.get(
        "/admin/verifications?status=verified", headers=auth(admin_token)
    ).json()[0]
    client.post(
        f"/admin/verifications/{verification['id']}/revoke", headers=auth(admin_token)
    )

    restore = client.post(
        f"/admin/listings/{listing['id']}/restore", headers=auth(admin_token)
    )

    assert restore.status_code == 409
    assert restore.json()["error"]["code"] == "INVALID_STATE"


def test_non_owner_cannot_submit_or_withdraw(client: TestClient) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    _, other_token = register_and_login(client)
    listing = create_listing(client, seller_token)

    other_submit = client.post(
        f"/listings/{listing['id']}/submit", headers=auth(other_token)
    )
    other_withdraw = client.post(
        f"/listings/{listing['id']}/withdraw", headers=auth(other_token)
    )

    assert other_submit.status_code == 403
    assert other_withdraw.status_code == 403


def test_withdrawn_listing_cannot_be_resubmitted_or_withdrawn_again(
    client: TestClient,
) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    listing = create_verified_listing(client, seller_token, admin_token)
    client.post(f"/listings/{listing['id']}/withdraw", headers=auth(seller_token))

    submit = client.post(f"/listings/{listing['id']}/submit", headers=auth(seller_token))
    withdraw = client.post(
        f"/listings/{listing['id']}/withdraw", headers=auth(seller_token)
    )

    assert submit.status_code == 409
    assert withdraw.status_code == 409
