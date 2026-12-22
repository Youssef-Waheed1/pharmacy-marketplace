from fastapi.testclient import TestClient
from sqlalchemy import select

from app.db.session import get_session_factory
from app.models.audit import AuditLog
from app.services.files import strip_photo_metadata
from app.storage.private import get_storage
from tests.helpers import (
    FAKE_PDF,
    auth,
    create_listing,
    create_verified_listing,
    make_jpeg_with_metadata,
    make_png_with_text,
    register_admin,
    register_and_login,
    register_verified,
    upload_document,
    upload_photo,
)


def _audit_actions() -> list[str]:
    with get_session_factory()() as db:
        return list(db.execute(select(AuditLog.action)).scalars().all())


def test_owner_uploads_document_privately(client: TestClient) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    listing = create_listing(client, seller_token)

    response = upload_document(client, seller_token, listing["id"])

    assert response.status_code == 201
    body = response.json()
    assert body["status"] == "pending"
    assert body["doc_type"] == "license"
    assert "storage_path" not in body
    assert "document.uploaded" in _audit_actions()

    from app.models.listing_file import Document

    with get_session_factory()() as db:
        document = db.execute(
            select(Document).where(Document.listing_id == listing["id"])
        ).scalar_one()
        assert "my-secret-license" not in document.storage_path
        assert document.storage_path.endswith(".pdf")


def test_document_upload_validation_and_permissions(client: TestClient) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    _, other_token = register_and_login(client)
    listing = create_listing(client, seller_token)

    bad_type = upload_document(
        client,
        seller_token,
        listing["id"],
        data=b"not a pdf",
        filename="x.txt",
        content_type="text/plain",
    )
    bad_doc_type = upload_document(client, seller_token, listing["id"], doc_type="secret")
    too_large = upload_document(
        client, seller_token, listing["id"], data=b"%PDF-" + b"0" * (5 * 1024 * 1024)
    )
    other = upload_document(client, other_token, listing["id"])
    anonymous = client.post(
        f"/listings/{listing['id']}/documents",
        data={"doc_type": "license"},
        files={"file": ("x.pdf", FAKE_PDF, "application/pdf")},
    )

    assert bad_type.status_code == 400
    assert bad_type.json()["error"]["code"] == "INVALID_FILE_TYPE"
    assert bad_doc_type.status_code == 422
    assert bad_doc_type.json()["error"]["code"] == "INVALID_DOC_TYPE"
    assert too_large.status_code == 413
    assert other.status_code == 403
    assert anonymous.status_code == 401


def test_document_download_owner_and_admin_only_and_admin_is_logged(
    client: TestClient,
) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    _, other_token = register_and_login(client)
    listing = create_listing(client, seller_token)
    document = upload_document(client, seller_token, listing["id"]).json()

    owner = client.get(f"/documents/{document['id']}/file", headers=auth(seller_token))
    other = client.get(f"/documents/{document['id']}/file", headers=auth(other_token))
    anonymous = client.get(f"/documents/{document['id']}/file")
    admin = client.get(f"/documents/{document['id']}/file", headers=auth(admin_token))
    admin_list = client.get(
        f"/admin/listings/{listing['id']}/documents", headers=auth(admin_token)
    )

    assert owner.status_code == 200
    assert owner.content == FAKE_PDF
    assert other.status_code == 404
    assert anonymous.status_code == 401
    assert admin.status_code == 200
    assert admin.content == FAKE_PDF
    assert [item["id"] for item in admin_list.json()] == [document["id"]]
    assert "admin.document_viewed" in _audit_actions()
    assert "admin.listing_documents_viewed" in _audit_actions()


def test_admin_reviews_document_and_non_admin_cannot(client: TestClient) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    listing = create_listing(client, seller_token)
    document = upload_document(client, seller_token, listing["id"]).json()

    forbidden = client.post(
        f"/admin/documents/{document['id']}/review",
        headers=auth(seller_token),
        json={"decision": "approve"},
    )
    rejected = client.post(
        f"/admin/documents/{document['id']}/review",
        headers=auth(admin_token),
        json={"decision": "reject", "note": "Sales report is missing a month"},
    )
    again = client.post(
        f"/admin/documents/{document['id']}/review",
        headers=auth(admin_token),
        json={"decision": "approve"},
    )

    assert forbidden.status_code == 403
    assert rejected.status_code == 200
    assert rejected.json()["status"] == "rejected"
    assert rejected.json()["note"] == "Sales report is missing a month"
    assert again.status_code == 409
    assert "document.rejected" in _audit_actions()


def test_upload_to_verified_listing_is_a_material_edit(client: TestClient) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    listing = create_verified_listing(client, seller_token, admin_token)

    response = upload_document(client, seller_token, listing["id"])

    assert response.status_code == 201
    mine = client.get("/listings/mine", headers=auth(seller_token)).json()
    assert mine[0]["status"] == "pending"
    assert "listing.material_edit" in _audit_actions()
    assert client.get(f"/listings/{listing['id']}").status_code == 404


def test_upload_blocked_on_suspended_and_withdrawn_listing(client: TestClient) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    listing = create_verified_listing(client, seller_token, admin_token)
    client.post(f"/admin/listings/{listing['id']}/suspend", headers=auth(admin_token))
    suspended = upload_document(client, seller_token, listing["id"])
    client.post(f"/admin/listings/{listing['id']}/restore", headers=auth(admin_token))
    listing_2 = create_verified_listing(client, seller_token, admin_token)
    client.post(f"/listings/{listing_2['id']}/withdraw", headers=auth(seller_token))
    withdrawn = upload_document(client, seller_token, listing_2["id"])

    assert suspended.status_code == 409
    assert suspended.json()["error"]["code"] == "LISTING_FROZEN"
    assert withdrawn.status_code == 409


def test_photo_metadata_is_stripped_for_jpeg_and_png(client: TestClient) -> None:
    jpeg = make_jpeg_with_metadata()
    png = make_png_with_text()
    stripped_jpeg = strip_photo_metadata(jpeg, "image/jpeg")
    stripped_png = strip_photo_metadata(png, "image/png")

    assert b"GPS" not in stripped_jpeg
    assert b"secret-camera" not in stripped_jpeg
    assert stripped_jpeg.startswith(b"\xff\xd8\xff")
    assert stripped_jpeg.endswith(b"\xff\xd9")
    assert b"GPS" not in stripped_png
    assert stripped_png.startswith(b"\x89PNG\r\n\x1a\n")


def test_uploaded_photo_is_stored_without_metadata(client: TestClient) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    listing = create_listing(client, seller_token)
    original = make_jpeg_with_metadata()

    response = upload_photo(client, seller_token, listing["id"], data=original)
    png_response = upload_photo(
        client,
        seller_token,
        listing["id"],
        data=make_png_with_text(),
        filename="front.png",
        content_type="image/png",
    )

    assert response.status_code == 201
    assert png_response.status_code == 201
    assert "photo.uploaded" in _audit_actions()
    from app.models.listing_file import ListingPhoto

    with get_session_factory()() as db:
        photos = db.execute(
            select(ListingPhoto).where(ListingPhoto.listing_id == listing["id"])
        ).scalars().all()
        stored_jpeg = get_storage().read(photos[0].storage_path)
        stored_png = get_storage().read(photos[1].storage_path)
    assert b"GPS" not in stored_jpeg
    assert b"GPS" not in stored_png
    assert "front.jpg" not in photos[0].storage_path


def test_photo_upload_rejects_bad_files(client: TestClient) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    listing = create_listing(client, seller_token)

    not_image = upload_photo(
        client, seller_token, listing["id"], data=FAKE_PDF, filename="x.pdf", content_type="application/pdf"
    )
    broken_jpeg = upload_photo(
        client, seller_token, listing["id"], data=b"\xff\xd8\xff\xe1\x00", filename="bad.jpg"
    )

    assert not_image.status_code == 400
    assert not_image.json()["error"]["code"] == "INVALID_FILE_TYPE"
    assert broken_jpeg.status_code == 400
    assert broken_jpeg.json()["error"]["code"] == "INVALID_FILE"


def test_photo_review_and_public_visibility(client: TestClient) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    listing = create_verified_listing(client, seller_token, admin_token)
    # Re-verify after the upload turns the listing back to pending.
    photo = upload_photo(client, seller_token, listing["id"]).json()
    client.post(f"/listings/{listing['id']}/submit", headers=auth(seller_token))
    client.post(f"/admin/listings/{listing['id']}/verify", headers=auth(admin_token))

    pending_public = client.get(f"/listings/{listing['id']}/photos")
    pending_file = client.get(f"/photos/{photo['id']}/file")
    forbidden = client.post(
        f"/admin/photos/{photo['id']}/review",
        headers=auth(seller_token),
        json={"decision": "approve"},
    )
    approved = client.post(
        f"/admin/photos/{photo['id']}/review",
        headers=auth(admin_token),
        json={"decision": "approve"},
    )
    public_list = client.get(f"/listings/{listing['id']}/photos")
    public_file = client.get(f"/photos/{photo['id']}/file")
    owner_list = client.get(
        f"/listings/{listing['id']}/photos", headers=auth(seller_token)
    )

    assert pending_public.status_code == 200
    assert pending_public.json() == []
    assert pending_file.status_code == 404
    assert forbidden.status_code == 403
    assert approved.status_code == 200
    assert approved.json()["status"] == "approved"
    assert [item["id"] for item in public_list.json()] == [photo["id"]]
    assert public_file.status_code == 200
    assert b"GPS" not in public_file.content
    assert "photo.approved" in _audit_actions()
    assert len(owner_list.json()) == 1


def test_approved_photo_hidden_when_listing_is_suspended_or_pending(
    client: TestClient,
) -> None:
    _, admin_token = register_admin(client)
    _, seller_token = register_verified(client, admin_token)
    listing = create_verified_listing(client, seller_token, admin_token)
    photo = upload_photo(client, seller_token, listing["id"]).json()
    client.post(
        f"/admin/photos/{photo['id']}/review",
        headers=auth(admin_token),
        json={"decision": "approve"},
    )
    client.post(f"/listings/{listing['id']}/submit", headers=auth(seller_token))
    client.post(f"/admin/listings/{listing['id']}/verify", headers=auth(admin_token))
    client.post(f"/admin/listings/{listing['id']}/suspend", headers=auth(admin_token))

    public_list = client.get(f"/listings/{listing['id']}/photos")
    public_file = client.get(f"/photos/{photo['id']}/file")
    owner_file = client.get(f"/photos/{photo['id']}/file", headers=auth(seller_token))
    admin_file = client.get(f"/photos/{photo['id']}/file", headers=auth(admin_token))

    assert public_list.status_code == 404
    assert public_file.status_code == 404
    assert owner_file.status_code == 200
    assert admin_file.status_code == 200
    assert "admin.photo_viewed" in _audit_actions()
