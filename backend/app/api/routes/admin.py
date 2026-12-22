from fastapi import APIRouter, Depends, File, Query, UploadFile
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.core.errors import AppError
from app.db.session import get_db
from app.models.user import User
from app.models.verification import Verification
from app.schemas.verification import (
    VerificationAdminPublic,
    VerificationReviewRequest,
)
from app.services.audit import log_event
from app.services.files import MAX_FILE_BYTES
from app.services.verification import (
    list_verifications,
    restore_verification,
    review_verification,
    revoke_verification,
)
from app.storage.private import get_storage

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/verifications", response_model=list[VerificationAdminPublic])
def admin_list_verifications(
    status: str | None = Query(default=None),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[VerificationAdminPublic]:
    rows = db.execute(
        select(Verification, User)
        .join(User, Verification.user_id == User.id)
        .where(Verification.status == status if status else True)
        .order_by(Verification.created_at, Verification.id)
    ).all()
    return [
        VerificationAdminPublic(
            id=verification.id,
            user_id=verification.user_id,
            kind=verification.kind,
            status=verification.status,
            note=verification.note,
            reviewed_at=verification.reviewed_at,
            created_at=verification.created_at,
            updated_at=verification.updated_at,
            email=user.email,
            display_name=user.display_name,
            content_type=verification.content_type,
            size_bytes=verification.size_bytes,
        )
        for verification, user in rows
    ]


@router.get("/verifications/{verification_id}/file")
def admin_download_verification_file(
    verification_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> Response:
    verification = db.get(Verification, verification_id)
    if verification is None or not verification.storage_path:
        raise AppError("NOT_FOUND", "Verification file not found", 404)
    data = get_storage().read(verification.storage_path)
    log_event(
        db,
        actor_id=admin.id,
        action="admin.verification_file_viewed",
        entity_type="verification",
        entity_id=verification.id,
        details={"kind": verification.kind},
    )
    db.commit()
    return Response(
        content=data,
        media_type=verification.content_type or "application/octet-stream",
        headers={"Content-Disposition": "attachment"},
    )


@router.post("/verifications/{verification_id}/review", response_model=VerificationAdminPublic)
def admin_review_verification(
    verification_id: int,
    payload: VerificationReviewRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> VerificationAdminPublic:
    verification = review_verification(
        db, admin, verification_id, payload.decision, payload.note
    )
    return _admin_public(db, verification)


@router.post("/verifications/{verification_id}/revoke", response_model=VerificationAdminPublic)
def admin_revoke_verification(
    verification_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> VerificationAdminPublic:
    verification = revoke_verification(db, admin, verification_id)
    return _admin_public(db, verification)


@router.post("/verifications/{verification_id}/restore", response_model=VerificationAdminPublic)
def admin_restore_verification(
    verification_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> VerificationAdminPublic:
    verification = restore_verification(db, admin, verification_id)
    return _admin_public(db, verification)


def _admin_public(db: Session, verification: Verification) -> VerificationAdminPublic:
    user = db.get(User, verification.user_id)
    return VerificationAdminPublic(
        id=verification.id,
        user_id=verification.user_id,
        kind=verification.kind,
        status=verification.status,
        note=verification.note,
        reviewed_at=verification.reviewed_at,
        created_at=verification.created_at,
        updated_at=verification.updated_at,
        email=user.email,
        display_name=user.display_name,
        content_type=verification.content_type,
        size_bytes=verification.size_bytes,
    )
