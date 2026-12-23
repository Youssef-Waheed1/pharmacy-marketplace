from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.orm import Session, aliased

from app.api.deps import require_admin
from app.core.errors import AppError
from app.db.session import get_db
from app.models.user import User
from app.models.verification import Verification
from app.schemas.listing import ListingManage, ListingRejectRequest
from app.schemas.listing_file import DocumentPublic, FileReviewRequest, PhotoPublic
from app.schemas.admin import (
    AdminDealListResponse,
    AdminDealView,
    AdminUserListResponse,
    AdminUserView,
)
from app.schemas.audit import AuditLogListResponse, AuditLogPublic
from app.schemas.inquiry import InquiryDecisionResponse
from pydantic import BaseModel
from app.schemas.verification import VerificationAdminPublic, VerificationReviewRequest
from app.services import inquiry as inquiry_service
from app.services import listing as listing_service
from app.services import listing_files as files_service
from app.services.audit import log_event
from app.services.verification import (
    restore_verification,
    review_verification,
    revoke_verification,
)
from app.storage.private import get_storage

router = APIRouter(prefix="/admin", tags=["admin"])


# ---- Verifications ----


@router.get("/verifications", response_model=list[VerificationAdminPublic])
def admin_list_verifications(
    status: str | None = Query(default=None),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[VerificationAdminPublic]:
    query = select(Verification, User).join(User, Verification.user_id == User.id)
    if status:
        query = query.where(Verification.status == status)
    rows = db.execute(query.order_by(Verification.created_at, Verification.id)).all()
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
    verification = review_verification(db, admin, verification_id, payload.decision, payload.note)
    return _verification_admin_public(db, verification)


@router.post("/verifications/{verification_id}/revoke", response_model=VerificationAdminPublic)
def admin_revoke_verification(
    verification_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> VerificationAdminPublic:
    verification = revoke_verification(db, admin, verification_id)
    return _verification_admin_public(db, verification)


@router.post("/verifications/{verification_id}/restore", response_model=VerificationAdminPublic)
def admin_restore_verification(
    verification_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> VerificationAdminPublic:
    verification = restore_verification(db, admin, verification_id)
    return _verification_admin_public(db, verification)


def _verification_admin_public(
    db: Session, verification: Verification
) -> VerificationAdminPublic:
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


# ---- Listings ----


@router.get("/listings", response_model=list[ListingManage])
def admin_list_listings(
    status: str | None = Query(default=None),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[dict]:
    return [
        listing_service.serialize_manage(item)
        for item in listing_service.list_listings_for_admin(db, status)
    ]


@router.post("/listings/{listing_id}/verify", response_model=ListingManage)
def admin_verify_listing(
    listing_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    listing = listing_service.verify_listing(db, admin, listing_id)
    return listing_service.serialize_manage(listing)


@router.post("/listings/{listing_id}/reject", response_model=ListingManage)
def admin_reject_listing(
    listing_id: int,
    payload: ListingRejectRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    listing = listing_service.reject_listing(db, admin, listing_id, payload.note)
    return listing_service.serialize_manage(listing)


@router.post("/listings/{listing_id}/suspend", response_model=ListingManage)
def admin_suspend_listing(
    listing_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    listing = listing_service.suspend_listing(db, admin, listing_id)
    return listing_service.serialize_manage(listing)


@router.post("/listings/{listing_id}/restore", response_model=ListingManage)
def admin_restore_listing(
    listing_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    listing = listing_service.restore_listing(db, admin, listing_id)
    return listing_service.serialize_manage(listing)


@router.post("/listings/{listing_id}/end", response_model=ListingManage)
def admin_end_suspended_listing(
    listing_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    listing = listing_service.end_suspended_listing(db, admin, listing_id)
    return listing_service.serialize_manage(listing)


# ---- Listing documents and photos ----


@router.get("/listings/{listing_id}/documents", response_model=list[DocumentPublic])
def admin_list_documents(
    listing_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[DocumentPublic]:
    listing = listing_service.get_listing(db, listing_id)
    documents = files_service.list_own_documents(db, listing, admin)
    return [DocumentPublic.model_validate(item) for item in documents]


@router.get("/listings/{listing_id}/photos", response_model=list[PhotoPublic])
def admin_list_photos(
    listing_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[PhotoPublic]:
    listing = listing_service.get_listing(db, listing_id)
    photos = files_service.list_own_photos(db, listing, admin)
    return [PhotoPublic.model_validate(item) for item in photos]


@router.post("/documents/{document_id}/review", response_model=DocumentPublic)
def admin_review_document(
    document_id: int,
    payload: FileReviewRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> DocumentPublic:
    document = files_service.review_document(
        db, admin, document_id, payload.decision, payload.note
    )
    return DocumentPublic.model_validate(document)


@router.post("/photos/{photo_id}/review", response_model=PhotoPublic)
def admin_review_photo(
    photo_id: int,
    payload: FileReviewRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> PhotoPublic:
    photo = files_service.review_photo(db, admin, photo_id, payload.decision, payload.note)
    return PhotoPublic.model_validate(photo)


# ---- Inquiries and users ----


class UserBlockResponse(BaseModel):
    id: int
    is_blocked: bool


@router.post("/inquiries/{inquiry_id}/block", response_model=InquiryDecisionResponse)
def admin_block_inquiry(
    inquiry_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> InquiryDecisionResponse:
    inquiry = inquiry_service.block_inquiry(db, admin, inquiry_id)
    return InquiryDecisionResponse(id=inquiry.id, status=inquiry.status, deal_id=None)


@router.get("/users", response_model=AdminUserListResponse)
def admin_list_users(
    search: str | None = Query(default=None, max_length=100),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminUserListResponse:
    from sqlalchemy import func, or_

    conditions = []
    if search:
        pattern = f"%{search.strip()}%"
        conditions.append(or_(User.email.ilike(pattern), User.display_name.ilike(pattern)))
    total = db.execute(
        select(func.count()).select_from(User).where(*conditions)
    ).scalar_one()
    rows = (
        db.execute(
            select(User)
            .where(*conditions)
            .order_by(User.id)
            .offset((page - 1) * size)
            .limit(size)
        )
        .scalars()
        .all()
    )
    return AdminUserListResponse(
        items=[AdminUserView.model_validate(row) for row in rows],
        total=int(total),
        page=page,
        size=size,
    )


@router.post("/users/{user_id}/block", response_model=UserBlockResponse)
def admin_block_user(
    user_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> UserBlockResponse:
    user = inquiry_service.block_user(db, admin, user_id)
    return UserBlockResponse(id=user.id, is_blocked=user.is_blocked)


@router.post("/users/{user_id}/unblock", response_model=UserBlockResponse)
def admin_unblock_user(
    user_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> UserBlockResponse:
    user = inquiry_service.unblock_user(db, admin, user_id)
    return UserBlockResponse(id=user.id, is_blocked=user.is_blocked)


# ---- Audit log ----


@router.get("/deals", response_model=AdminDealListResponse)
def admin_list_deals(
    state: str | None = Query(default=None, max_length=20),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminDealListResponse:
    from sqlalchemy import func

    from app.models.inquiry import Deal, Inquiry
    from app.models.listing import Listing

    seller = aliased(User)
    buyer = aliased(User)
    base = (
        select(Deal, Listing, seller.email, buyer.email)
        .join(Listing, Deal.listing_id == Listing.id)
        .join(Inquiry, Deal.inquiry_id == Inquiry.id)
        .join(seller, Listing.seller_id == seller.id)
        .join(buyer, Inquiry.buyer_id == buyer.id)
    )
    count_query = select(func.count()).select_from(Deal)
    if state:
        base = base.where(Deal.state == state)
        count_query = count_query.where(Deal.state == state)
    total = db.execute(count_query).scalar_one()
    rows = db.execute(
        base.order_by(Deal.id.desc()).offset((page - 1) * size).limit(size)
    ).all()
    return AdminDealListResponse(
        items=[
            AdminDealView(
                id=deal.id,
                listing_id=listing.id,
                listing_area=listing.area,
                inquiry_id=deal.inquiry_id,
                seller_email=seller_email,
                buyer_email=buyer_email,
                state=deal.state,
                cancel_reason=deal.cancel_reason,
                created_at=deal.created_at,
                updated_at=deal.updated_at,
            )
            for deal, listing, seller_email, buyer_email in rows
        ],
        total=int(total),
        page=page,
        size=size,
    )


@router.get("/audit-logs", response_model=AuditLogListResponse)
def admin_list_audit_logs(
    action: str | None = Query(default=None, max_length=64),
    entity_type: str | None = Query(default=None, max_length=40),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AuditLogListResponse:
    from sqlalchemy import func

    from app.models.audit import AuditLog
    from app.models.user import User

    conditions = []
    if action:
        conditions.append(AuditLog.action == action)
    if entity_type:
        conditions.append(AuditLog.entity_type == entity_type)
    total = db.execute(
        select(func.count()).select_from(AuditLog).where(*conditions)
    ).scalar_one()
    rows = (
        db.execute(
            select(AuditLog, User)
            .outerjoin(User, AuditLog.actor_id == User.id)
            .where(*conditions)
            .order_by(AuditLog.id.desc())
            .offset((page - 1) * size)
            .limit(size)
        )
        .all()
    )
    items = []
    for log, actor in rows:
        public = AuditLogPublic.model_validate(log)
        public.actor_name = actor.display_name if actor is not None else None
        items.append(public)
    return AuditLogListResponse(
        items=items,
        total=int(total),
        page=page,
        size=size,
    )
