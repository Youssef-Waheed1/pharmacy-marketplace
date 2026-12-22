from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.listing import (
    STATUS_DRAFT,
    STATUS_PENDING,
    STATUS_REJECTED,
    STATUS_VERIFIED,
    Listing,
)
from app.models.listing_file import (
    DOC_TYPES,
    FILE_STATUS_APPROVED,
    FILE_STATUS_PENDING,
    FILE_STATUS_REJECTED,
    Document,
    ListingPhoto,
)
from app.models.user import User
from app.services.audit import log_event
from app.services.files import (
    DOCUMENT_TYPES,
    PHOTO_TYPES,
    strip_photo_metadata,
    validate_file,
)
from app.services.listing import mark_listing_edited
from app.storage.private import get_storage

UPLOADABLE_STATUSES = (STATUS_DRAFT, STATUS_REJECTED, STATUS_PENDING, STATUS_VERIFIED)


def _require_owner(listing: Listing, actor: User) -> None:
    if listing.seller_id != actor.id:
        raise AppError("FORBIDDEN", "Not allowed", 403)


def _require_uploadable(listing: Listing) -> None:
    if listing.status not in UPLOADABLE_STATUSES:
        raise AppError("LISTING_FROZEN", "This listing cannot change now", 409)


def upload_document(
    db: Session, listing: Listing, actor: User, doc_type: str, data: bytes
) -> Document:
    _require_owner(listing, actor)
    _require_uploadable(listing)
    if doc_type not in DOC_TYPES:
        raise AppError("INVALID_DOC_TYPE", "Document type is not valid", 422)
    content_type, extension = validate_file(data, DOCUMENT_TYPES)
    storage_path = get_storage().save(
        f"listings/{listing.id}/documents", data, extension
    )
    document = Document(
        listing_id=listing.id,
        doc_type=doc_type,
        storage_path=storage_path,
        content_type=content_type,
        size_bytes=len(data),
        status=FILE_STATUS_PENDING,
    )
    db.add(document)
    db.flush()
    log_event(
        db,
        actor_id=actor.id,
        action="document.uploaded",
        entity_type="document",
        entity_id=document.id,
        details={"listing_id": listing.id, "doc_type": doc_type},
    )
    mark_listing_edited(db, listing, actor.id)
    db.commit()
    db.refresh(document)
    return document


def upload_photo(db: Session, listing: Listing, actor: User, data: bytes) -> ListingPhoto:
    _require_owner(listing, actor)
    _require_uploadable(listing)
    content_type, extension = validate_file(data, PHOTO_TYPES)
    clean_data = strip_photo_metadata(data, content_type)
    storage_path = get_storage().save(f"listings/{listing.id}/photos", clean_data, extension)
    photo = ListingPhoto(
        listing_id=listing.id,
        storage_path=storage_path,
        content_type=content_type,
        size_bytes=len(clean_data),
        status=FILE_STATUS_PENDING,
    )
    db.add(photo)
    db.flush()
    log_event(
        db,
        actor_id=actor.id,
        action="photo.uploaded",
        entity_type="photo",
        entity_id=photo.id,
        details={"listing_id": listing.id},
    )
    mark_listing_edited(db, listing, actor.id)
    db.commit()
    db.refresh(photo)
    return photo


def list_own_documents(db: Session, listing: Listing, actor: User) -> list[Document]:
    if listing.seller_id != actor.id and not actor.is_admin:
        raise AppError("NOT_FOUND", "Listing not found", 404)
    if actor.is_admin and listing.seller_id != actor.id:
        log_event(
            db,
            actor_id=actor.id,
            action="admin.listing_documents_viewed",
            entity_type="listing",
            entity_id=listing.id,
        )
        db.commit()
    return list(
        db.execute(
            select(Document)
            .where(Document.listing_id == listing.id)
            .order_by(Document.id)
        )
        .scalars()
        .all()
    )


def list_own_photos(db: Session, listing: Listing, actor: User) -> list[ListingPhoto]:
    if listing.seller_id != actor.id and not actor.is_admin:
        raise AppError("NOT_FOUND", "Listing not found", 404)
    return list(
        db.execute(
            select(ListingPhoto)
            .where(ListingPhoto.listing_id == listing.id)
            .order_by(ListingPhoto.id)
        )
        .scalars()
        .all()
    )


def list_public_photos(db: Session, listing_id: int) -> list[ListingPhoto]:
    listing = db.get(Listing, listing_id)
    if listing is None or listing.status != STATUS_VERIFIED:
        raise AppError("NOT_FOUND", "Listing not found", 404)
    return list(
        db.execute(
            select(ListingPhoto)
            .where(
                ListingPhoto.listing_id == listing.id,
                ListingPhoto.status == FILE_STATUS_APPROVED,
            )
            .order_by(ListingPhoto.id)
        )
        .scalars()
        .all()
    )


def download_document(db: Session, document_id: int, actor: User) -> tuple[bytes, str]:
    document = db.get(Document, document_id)
    if document is None:
        raise AppError("NOT_FOUND", "Document not found", 404)
    listing = db.get(Listing, document.listing_id)
    is_owner = listing.seller_id == actor.id
    if not is_owner and not actor.is_admin:
        raise AppError("NOT_FOUND", "Document not found", 404)
    if actor.is_admin and not is_owner:
        log_event(
            db,
            actor_id=actor.id,
            action="admin.document_viewed",
            entity_type="document",
            entity_id=document.id,
            details={"listing_id": listing.id},
        )
        db.commit()
    data = get_storage().read(document.storage_path)
    return data, document.content_type


def download_photo(
    db: Session, photo_id: int, actor: User | None
) -> tuple[bytes, str]:
    photo = db.get(ListingPhoto, photo_id)
    if photo is None:
        raise AppError("NOT_FOUND", "Photo not found", 404)
    listing = db.get(Listing, photo.listing_id)
    is_owner = actor is not None and listing.seller_id == actor.id
    is_admin = actor is not None and actor.is_admin
    if not is_owner and not is_admin:
        if not (photo.status == FILE_STATUS_APPROVED and listing.status == STATUS_VERIFIED):
            raise AppError("NOT_FOUND", "Photo not found", 404)
    if is_admin and not is_owner:
        log_event(
            db,
            actor_id=actor.id,
            action="admin.photo_viewed",
            entity_type="photo",
            entity_id=photo.id,
            details={"listing_id": listing.id},
        )
        db.commit()
    data = get_storage().read(photo.storage_path)
    return data, photo.content_type


def _get_document(db: Session, document_id: int) -> Document:
    document = db.get(Document, document_id)
    if document is None:
        raise AppError("NOT_FOUND", "Document not found", 404)
    return document


def _get_photo(db: Session, photo_id: int) -> ListingPhoto:
    photo = db.get(ListingPhoto, photo_id)
    if photo is None:
        raise AppError("NOT_FOUND", "Photo not found", 404)
    return photo


def review_document(
    db: Session, admin: User, document_id: int, decision: str, note: str | None
) -> Document:
    document = _get_document(db, document_id)
    if document.status != FILE_STATUS_PENDING:
        raise AppError("INVALID_STATE", "Only a pending document can be reviewed", 409)
    document.status = FILE_STATUS_APPROVED if decision == "approve" else FILE_STATUS_REJECTED
    document.note = note
    document.reviewed_by = admin.id
    document.reviewed_at = datetime.now(timezone.utc)
    log_event(
        db,
        actor_id=admin.id,
        action=f"document.{document.status}",
        entity_type="document",
        entity_id=document.id,
        details={"listing_id": document.listing_id},
    )
    db.commit()
    db.refresh(document)
    return document


def review_photo(
    db: Session, admin: User, photo_id: int, decision: str, note: str | None
) -> ListingPhoto:
    photo = _get_photo(db, photo_id)
    if photo.status != FILE_STATUS_PENDING:
        raise AppError("INVALID_STATE", "Only a pending photo can be reviewed", 409)
    photo.status = FILE_STATUS_APPROVED if decision == "approve" else FILE_STATUS_REJECTED
    photo.note = note
    photo.reviewed_by = admin.id
    photo.reviewed_at = datetime.now(timezone.utc)
    log_event(
        db,
        actor_id=admin.id,
        action=f"photo.{photo.status}",
        entity_type="photo",
        entity_id=photo.id,
        details={"listing_id": photo.listing_id},
    )
    db.commit()
    db.refresh(photo)
    return photo
