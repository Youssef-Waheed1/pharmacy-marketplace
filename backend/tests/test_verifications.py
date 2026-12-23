from fastapi.testclient import TestClient
from sqlalchemy import select

from app.db.session import get_session_factory
from app.models.audit import AuditLog
from app.models.verification import Verification
from tests.helpers import (
    FAKE_PDF,
    auth,
    listing_payload,
    register_and_login,
    register_admin,
    register_verified,
    upload_verification,
    verify_user,
)


def _audit_actions() -> list[str]:
    with get_session_factory()() as db:
        return list(db.execute(select(AuditLog.action)).scalars().all())


def test_seller_upload_creates_pending_verification_without_exposing_path(
    client: TestClient,
) -> None:
    user, token = register_and_login(client)

    response = upload_verification(client, token, kind="seller")

    assert response.status_code == 201
    body = response.json()
    assert body["kind"] == "seller"
    assert body["status"] == "pending"
    assert "storage_path" not in body
    assert "verification.uploaded" in _audit_actions()

    with get_session_factory()() as db:
        row = db.execute(
            select(Verification).where(Verification.user_id == user["id"])
        ).scalar_one()
        assert row.storage_path
        assert row.reviewed_by is None
        assert "proof.pdf" not in row.storage_path


def test_upload_rejects_bad_type_empty_and_large_files(client: TestClient) -> None:
    _, token = register_and_login(client)

    bad_type = upload_verification(
        client, token, data=b"just text", filename="proof.txt", content_type="text/plain"
    )
    empty = upload_verification(client, token, data=b"", filename="proof.pdf")
    too_large = upload_verification(
        client, token, data=b"%PDF-" + b"0" * (5 * 1024 * 1024), filename="big.pdf"
    )

    assert bad_type.status_code == 400
    assert bad_type.json()["error"]["code"] == "INVALID_FILE_TYPE"
    assert empty.status_code == 400
    assert empty.json()["error"]["code"] == "INVALID_FILE"
    assert too_large.status_code == 413
    assert too_large.json()["error"]["code"] == "FILE_TOO_LARGE"


def test_upload_rejects_invalid_kind_and_second_upload_while_active(
    client: TestClient,
) -> None:
    _, token = register_and_login(client)

    invalid_kind = upload_verification(client, token, kind="admin")
    first = upload_verification(client, token, kind="buyer")
    second = upload_verification(client, token, kind="buyer")

    assert invalid_kind.status_code == 422
    assert first.status_code == 201
    assert second.status_code == 409
    assert second.json()["error"]["code"] == "VERIFICATION_PENDING"


def test_upload_requires_login(client: TestClient) -> None:
    response = client.post(
        "/verifications/seller/upload",
        files={"file": ("proof.pdf", FAKE_PDF, "application/pdf")},
    )
    assert response.status_code == 401


def test_owner_downloads_own_proof_and_other_user_cannot(client: TestClient) -> None:
    _, owner_token = register_and_login(client)
    _, other_token = register_and_login(client)
    verification = upload_verification(client, owner_token).json()

    own = client.get(
        f"/verifications/{verification['id']}/file", headers=auth(owner_token)
    )
    other = client.get(
        f"/verifications/{verification['id']}/file", headers=auth(other_token)
    )

    assert own.status_code == 200
    assert own.content == FAKE_PDF
    assert other.status_code == 404
    assert "verification.file_downloaded" in _audit_actions()


def test_admin_lists_and_downloads_proof_with_audit_log(client: TestClient) -> None:
    user, token = register_and_login(client)
    admin, admin_token = register_admin(client)
    verification = upload_verification(client, token).json()

    forbidden = client.get("/admin/verifications", headers=auth(token))
    listing = client.get(
        "/admin/verifications?status=pending", headers=auth(admin_token)
    )
    download = client.get(
        f"/admin/verifications/{verification['id']}/file", headers=auth(admin_token)
    )

    assert forbidden.status_code == 403
    assert listing.status_code == 200
    assert [item["id"] for item in listing.json()] == [verification["id"]]
    assert listing.json()[0]["user_id"] == user["id"]
    assert download.status_code == 200
    assert download.content == FAKE_PDF
    assert "admin.verification_file_viewed" in _audit_actions()

    with get_session_factory()() as db:
        entry = db.execute(
            select(AuditLog).where(AuditLog.action == "admin.verification_file_viewed")
        ).scalar_one()
        assert entry.actor_id == admin["id"]


def test_admin_review_verify_reject_and_resubmit(client: TestClient) -> None:
    user, token = register_and_login(client)
    _, admin_token = register_admin(client)
    verification = upload_verification(client, token).json()

    rejected = client.post(
        f"/admin/verifications/{verification['id']}/review",
        headers=auth(admin_token),
        json={"decision": "reject", "note": "Photo is not clear"},
    )
    assert rejected.status_code == 200
    assert rejected.json()["status"] == "rejected"
    assert rejected.json()["note"] == "Photo is not clear"

    resubmitted = upload_verification(client, token)
    assert resubmitted.status_code == 201
    assert resubmitted.json()["status"] == "pending"

    verified = verify_user(client, admin_token, user["id"])
    assert verified["status"] == "verified"
    assert verified["reviewed_at"] is not None

    again = client.post(
        f"/admin/verifications/{verification['id']}/review",
        headers=auth(admin_token),
        json={"decision": "verify"},
    )
    assert again.status_code == 409
    assert again.json()["error"]["code"] == "INVALID_STATE"

    mine = client.get("/verifications/me", headers=auth(token)).json()
    assert mine[0]["status"] == "verified"
    assert "verification.verified" in _audit_actions()


def test_non_admin_cannot_review_or_list(client: TestClient) -> None:
    _, token = register_and_login(client)
    verification = upload_verification(client, token).json()

    review = client.post(
        f"/admin/verifications/{verification['id']}/review",
        headers=auth(token),
        json={"decision": "verify"},
    )
    revoke = client.post(
        f"/admin/verifications/{verification['id']}/revoke", headers=auth(token)
    )

    assert review.status_code == 403
    assert revoke.status_code == 403


def test_revoke_and_restore_verification(client: TestClient) -> None:
    user, token = register_and_login(client)
    _, admin_token = register_admin(client)
    upload_verification(client, token)
    verified = verify_user(client, admin_token, user["id"])

    revoked = client.post(
        f"/admin/verifications/{verified['id']}/revoke", headers=auth(admin_token)
    )
    restore = client.post(
        f"/admin/verifications/{verified['id']}/restore", headers=auth(admin_token)
    )

    assert revoked.status_code == 200
    assert revoked.json()["status"] == "revoked"
    assert restore.status_code == 200
    assert restore.json()["status"] == "verified"
    assert "verification.revoked" in _audit_actions()
    assert "verification.restored" in _audit_actions()


def test_revoked_seller_cannot_create_listing_with_same_token(client: TestClient) -> None:
    _, admin_token = register_admin(client)
    _, token = register_verified(client, admin_token)
    verified = client.get(
        "/admin/verifications?status=verified", headers=auth(admin_token)
    ).json()[0]

    client.post(
        f"/admin/verifications/{verified['id']}/revoke", headers=auth(admin_token)
    )
    response = client.post("/listings", headers=auth(token), json=listing_payload())

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "SELLER_NOT_VERIFIED"
    mine = client.get("/verifications/me", headers=auth(token)).json()
    assert mine[0]["status"] == "revoked"


def test_revoke_requires_verified_status(client: TestClient) -> None:
    _, token = register_and_login(client)
    _, admin_token = register_admin(client)
    pending = upload_verification(client, token).json()

    response = client.post(
        f"/admin/verifications/{pending['id']}/revoke", headers=auth(admin_token)
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "INVALID_STATE"
