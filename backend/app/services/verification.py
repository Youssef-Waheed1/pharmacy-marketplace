from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.user import User
from app.models.verification import (
    KIND_BUYER,
    KIND_SELLER,
    KINDS,
    STATUS_PENDING,
    STATUS_REJECTED,
    STATUS_REVOKED,
    STATUS_VERIFIED,
    Verification,
)
from app.services.audit import log_event
from app.services.files import DOCUMENT_TYPES, validate_file
from app.storage.private import get_storage


def _check_kind(kind: str) -> str:
    if kind not in KINDS:
        raise AppError("INVALID_KIND", "Kind must be buyer or seller", 422)
    return kind


def get_verification(db: Session, user_id: int, kind: str) -> Verification | None:
    return db.execute(
        select(Verification).where(
            Verification.user_id == user_id, Verification.kind == kind
        )
    ).scalar_one_or_none()


def is_verified(db: Session, user_id: int, kind: str) -> bool:
    verification = get_verification(db, user_id, kind)
    return verification is not None and verification.status == STATUS_VERIFIED


def upload_verification(
    db: Session, user: User, kind: str, data: bytes
) -> Verification:
    _check_kind(kind)
    content_type, extension = validate_file(data, DOCUMENT_TYPES)
    verification = get_verification(db, user.id, kind)
    if verification is not None and verification.status in (STATUS_PENDING, STATUS_VERIFIED):
        if verification.status == STATUS_PENDING:
            raise AppError("VERIFICATION_PENDING", "Your proof is already under review", 409)
        raise AppError("VERIFICATION_VERIFIED", "You are already verified", 409)

    storage_path = get_storage().save(f"verifications/{user.id}", data, extension)
    if verification is None:
        verification = Verification(user_id=user.id, kind=kind)
        db.add(verification)
    verification.status = STATUS_PENDING
    verification.storage_path = storage_path
    verification.content_type = content_type
    verification.size_bytes = len(data)
    verification.note = None
    verification.reviewed_by = None
    verification.reviewed_at = None
    db.flush()
    log_event(
        db,
        actor_id=user.id,
        action="verification.uploaded",
        entity_type="verification",
        entity_id=verification.id,
        details={"kind": kind},
    )
    db.commit()
    db.refresh(verification)
    return verification


def list_verifications(db: Session, status: str | None = None) -> list[Verification]:
    query = select(Verification).order_by(Verification.created_at, Verification.id)
    if status is not None:
        query = query.where(Verification.status == status)
    return list(db.execute(query).scalars().all())


def _get(db: Session, verification_id: int) -> Verification:
    verification = db.get(Verification, verification_id)
    if verification is None:
        raise AppError("NOT_FOUND", "Verification not found", 404)
    return verification


def review_verification(
    db: Session, admin: User, verification_id: int, decision: str, note: str | None
) -> Verification:
    verification = _get(db, verification_id)
    if verification.status != STATUS_PENDING:
        raise AppError("INVALID_STATE", "Only a pending verification can be reviewed", 409)

    verification.status = STATUS_VERIFIED if decision == "verify" else STATUS_REJECTED
    verification.note = note
    verification.reviewed_by = admin.id
    verification.reviewed_at = datetime.now(timezone.utc)
    log_event(
        db,
        actor_id=admin.id,
        action="verification.verified" if decision == "verify" else "verification.rejected",
        entity_type="verification",
        entity_id=verification.id,
        details={"user_id": verification.user_id, "kind": verification.kind},
    )
    db.commit()
    db.refresh(verification)
    return verification


def revoke_verification(db: Session, admin: User, verification_id: int) -> Verification:
    verification = _get(db, verification_id)
    if verification.status != STATUS_VERIFIED:
        raise AppError("INVALID_STATE", "Only a verified record can be revoked", 409)

    verification.status = STATUS_REVOKED
    verification.reviewed_by = admin.id
    verification.reviewed_at = datetime.now(timezone.utc)
    log_event(
        db,
        actor_id=admin.id,
        action="verification.revoked",
        entity_type="verification",
        entity_id=verification.id,
        details={"user_id": verification.user_id, "kind": verification.kind},
    )
    db.flush()
    handle_verification_revoked(db, verification, admin_id=admin.id)
    db.commit()
    db.refresh(verification)
    return verification


def restore_verification(db: Session, admin: User, verification_id: int) -> Verification:
    verification = _get(db, verification_id)
    if verification.status != STATUS_REVOKED:
        raise AppError("INVALID_STATE", "Only a revoked record can be restored", 409)

    verification.status = STATUS_VERIFIED
    verification.reviewed_by = admin.id
    verification.reviewed_at = datetime.now(timezone.utc)
    log_event(
        db,
        actor_id=admin.id,
        action="verification.restored",
        entity_type="verification",
        entity_id=verification.id,
        details={"user_id": verification.user_id, "kind": verification.kind},
    )
    db.flush()
    handle_verification_restored(db, verification, admin_id=admin.id)
    db.commit()
    db.refresh(verification)
    return verification


def handle_verification_revoked(
    db: Session, verification: Verification, *, admin_id: int | None
) -> None:
    """Side effects of a revoked verification. Extended as later models are added."""
    if verification.kind == KIND_SELLER:
        # Local import avoids a circular import between the two services.
        from app.services import listing as listing_service

        listing_service.suspend_listings_for_revoked_seller(
            db, verification.user_id, admin_id=admin_id
        )
    elif verification.kind == KIND_BUYER:
        from app.services import inquiry as inquiry_service

        inquiry_service.handle_buyer_verification_revoked(
            db, verification.user_id, admin_id=admin_id
        )


def handle_verification_restored(
    db: Session, verification: Verification, *, admin_id: int | None
) -> None:
    """Side effects of a restored verification. Extended as later models are added."""
    if verification.kind == KIND_SELLER:
        from app.services import listing as listing_service

        listing_service.restore_listings_for_restored_seller(
            db, verification.user_id, admin_id=admin_id
        )
