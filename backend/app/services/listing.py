from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.listing import (
    STATUS_DRAFT,
    STATUS_PENDING,
    STATUS_REJECTED,
    STATUS_SOLD,
    STATUS_SUSPENDED,
    STATUS_VERIFIED,
    STATUS_WITHDRAWN,
    SUSPENDED_BY_ADMIN,
    SUSPENDED_BY_SELLER_REVOKED,
    Listing,
    ListingPrivate,
)
from app.models.user import User
from app.models.verification import KIND_SELLER
from app.schemas.listing import (
    ListingCreate,
    ListingPrivateUpdate,
    ListingUpdate,
)
from app.services.audit import log_event
from app.services.contact_check import assert_no_contact_details
from app.services.verification import is_verified

EDITABLE_STATUSES = (STATUS_DRAFT, STATUS_REJECTED, STATUS_VERIFIED)


def get_listing(db: Session, listing_id: int) -> Listing:
    listing = db.get(Listing, listing_id)
    if listing is None:
        raise AppError("NOT_FOUND", "Listing not found", 404)
    return listing


def _require_owner(listing: Listing, actor: User) -> None:
    if listing.seller_id != actor.id:
        raise AppError("FORBIDDEN", "Not allowed", 403)


def require_verified_seller(db: Session, user: User) -> None:
    if not is_verified(db, user.id, KIND_SELLER):
        raise AppError(
            "SELLER_NOT_VERIFIED", "Your seller verification must be verified first", 403
        )


def serialize_manage(listing: Listing) -> dict:
    private = listing.private
    return {
        "id": listing.id,
        "listing_type": listing.listing_type,
        "area": listing.area,
        "price": listing.price,
        "size_sqm": listing.size_sqm,
        "summary": listing.summary,
        "status": listing.status,
        "created_at": listing.created_at,
        "updated_at": listing.updated_at,
        "seller_id": listing.seller_id,
        "suspended_reason": listing.suspended_reason,
        "private": {
            "pharmacy_name": private.pharmacy_name,
            "exact_address": private.exact_address,
            "phone": private.phone,
            "whatsapp": private.whatsapp,
        },
    }


def create_listing(db: Session, seller: User, payload: ListingCreate) -> Listing:
    require_verified_seller(db, seller)
    assert_no_contact_details(payload.area, "body.area")
    assert_no_contact_details(payload.summary, "body.summary")

    listing = Listing(
        seller_id=seller.id,
        listing_type=payload.listing_type,
        area=payload.area,
        price=payload.price,
        size_sqm=payload.size_sqm,
        summary=payload.summary,
        status=STATUS_DRAFT,
        private=ListingPrivate(
            pharmacy_name=payload.private.pharmacy_name,
            exact_address=payload.private.exact_address,
            phone=payload.private.phone,
            whatsapp=payload.private.whatsapp,
        ),
    )
    db.add(listing)
    db.flush()
    log_event(
        db,
        actor_id=seller.id,
        action="listing.created",
        entity_type="listing",
        entity_id=listing.id,
    )
    db.commit()
    db.refresh(listing)
    return listing


def update_listing(
    db: Session, listing: Listing, actor: User, payload: ListingUpdate
) -> Listing:
    _require_owner(listing, actor)
    if listing.status not in EDITABLE_STATUSES:
        raise AppError("INVALID_STATE", "This listing cannot be edited now", 409)

    data = payload.model_dump(exclude_unset=True)
    if "area" in data and data["area"] is not None:
        assert_no_contact_details(data["area"], "body.area")
    if "summary" in data and data["summary"] is not None:
        assert_no_contact_details(data["summary"], "body.summary")

    for field in ("area", "price", "size_sqm", "summary"):
        if field in data and data[field] is not None:
            setattr(listing, field, data[field])

    private_data: ListingPrivateUpdate | None = payload.private
    if private_data is not None:
        private_updates = private_data.model_dump(exclude_unset=True)
        for field in ("pharmacy_name", "exact_address", "phone"):
            if private_updates.get(field) is not None:
                setattr(listing.private, field, private_updates[field])
        if "whatsapp" in private_updates:
            listing.private.whatsapp = private_updates["whatsapp"]

    log_event(
        db,
        actor_id=actor.id,
        action="listing.updated",
        entity_type="listing",
        entity_id=listing.id,
    )
    mark_listing_edited(db, listing, actor.id)
    db.commit()
    db.refresh(listing)
    return listing


def mark_listing_edited(db: Session, listing: Listing, actor_id: int | None) -> None:
    """A verified listing returns to pending after any edit. Its open deals freeze."""
    if listing.status != STATUS_VERIFIED:
        return
    listing.status = STATUS_PENDING
    listing.suspended_reason = None
    db.flush()
    log_event(
        db,
        actor_id=actor_id,
        action="listing.material_edit",
        entity_type="listing",
        entity_id=listing.id,
    )
    freeze_listing_deals(db, listing, actor_id=actor_id, reason="material_edit")


def submit_listing(db: Session, listing: Listing, actor: User) -> Listing:
    _require_owner(listing, actor)
    require_verified_seller(db, actor)
    if listing.status not in (STATUS_DRAFT, STATUS_REJECTED):
        raise AppError("INVALID_STATE", "Only a draft or rejected listing can be submitted", 409)
    listing.status = STATUS_PENDING
    log_event(
        db,
        actor_id=actor.id,
        action="listing.submitted",
        entity_type="listing",
        entity_id=listing.id,
    )
    db.commit()
    db.refresh(listing)
    return listing


def withdraw_listing(db: Session, listing: Listing, actor: User) -> Listing:
    _require_owner(listing, actor)
    if listing.status != STATUS_VERIFIED:
        raise AppError("INVALID_STATE", "Only a verified listing can be withdrawn", 409)
    if has_open_deal(db, listing.id):
        raise AppError(
            "OPEN_DEAL", "This listing has an open deal and cannot be withdrawn", 409
        )
    listing.status = STATUS_WITHDRAWN
    log_event(
        db,
        actor_id=actor.id,
        action="listing.withdrawn",
        entity_type="listing",
        entity_id=listing.id,
    )
    db.commit()
    db.refresh(listing)
    return listing


def list_seller_listings(db: Session, seller: User) -> list[Listing]:
    return list(
        db.execute(
            select(Listing)
            .where(Listing.seller_id == seller.id)
            .order_by(Listing.created_at.desc(), Listing.id.desc())
        )
        .scalars()
        .all()
    )


def list_public_listings(
    db: Session,
    *,
    area: str | None = None,
    min_price: int | None = None,
    max_price: int | None = None,
    page: int = 1,
    size: int = 20,
) -> tuple[list[Listing], int]:
    conditions = [Listing.status == STATUS_VERIFIED]
    if area:
        conditions.append(Listing.area.ilike(f"%{area.strip()}%"))
    if min_price is not None:
        conditions.append(Listing.price >= min_price)
    if max_price is not None:
        conditions.append(Listing.price <= max_price)

    total = db.execute(
        select(func.count()).select_from(Listing).where(*conditions)
    ).scalar_one()
    rows = (
        db.execute(
            select(Listing)
            .where(*conditions)
            .order_by(Listing.created_at.desc(), Listing.id.desc())
            .offset((page - 1) * size)
            .limit(size)
        )
        .scalars()
        .all()
    )
    return list(rows), int(total)


def get_private_for_actor(db: Session, listing: Listing, actor: User) -> ListingPrivate:
    is_owner = listing.seller_id == actor.id
    if not is_owner and not actor.is_admin:
        # Hide existence of private data from everyone else.
        raise AppError("NOT_FOUND", "Listing not found", 404)
    if actor.is_admin and not is_owner:
        log_event(
            db,
            actor_id=actor.id,
            action="admin.listing_private_viewed",
            entity_type="listing",
            entity_id=listing.id,
        )
        db.commit()
    return listing.private


# ---- Admin actions ----


def list_listings_for_admin(db: Session, status: str | None) -> list[Listing]:
    query = select(Listing).order_by(Listing.created_at, Listing.id)
    if status:
        query = query.where(Listing.status == status)
    return list(db.execute(query).scalars().all())


def verify_listing(db: Session, admin: User, listing_id: int) -> Listing:
    listing = get_listing(db, listing_id)
    if listing.status != STATUS_PENDING:
        raise AppError("INVALID_STATE", "Only a pending listing can be verified", 409)
    if not is_verified(db, listing.seller_id, KIND_SELLER):
        raise AppError(
            "SELLER_NOT_VERIFIED", "The seller verification is not verified", 409
        )
    listing.status = STATUS_VERIFIED
    log_event(
        db,
        actor_id=admin.id,
        action="listing.verified",
        entity_type="listing",
        entity_id=listing.id,
    )
    db.commit()
    db.refresh(listing)
    return listing


def reject_listing(
    db: Session, admin: User, listing_id: int, note: str | None
) -> Listing:
    listing = get_listing(db, listing_id)
    if listing.status != STATUS_PENDING:
        raise AppError("INVALID_STATE", "Only a pending listing can be rejected", 409)
    listing.status = STATUS_REJECTED
    log_event(
        db,
        actor_id=admin.id,
        action="listing.rejected",
        entity_type="listing",
        entity_id=listing.id,
        details={"note": note} if note else {},
    )
    db.commit()
    db.refresh(listing)
    return listing


def suspend_listing(db: Session, admin: User, listing_id: int) -> Listing:
    listing = get_listing(db, listing_id)
    if listing.status != STATUS_VERIFIED:
        raise AppError("INVALID_STATE", "Only a verified listing can be suspended", 409)
    listing.status = STATUS_SUSPENDED
    listing.suspended_reason = SUSPENDED_BY_ADMIN
    log_event(
        db,
        actor_id=admin.id,
        action="listing.suspended",
        entity_type="listing",
        entity_id=listing.id,
        details={"reason": SUSPENDED_BY_ADMIN},
    )
    db.commit()
    db.refresh(listing)
    return listing


def restore_listing(db: Session, admin: User, listing_id: int) -> Listing:
    listing = get_listing(db, listing_id)
    if listing.status != STATUS_SUSPENDED:
        raise AppError("INVALID_STATE", "Only a suspended listing can be restored", 409)
    if listing.suspended_reason != SUSPENDED_BY_ADMIN:
        raise AppError(
            "INVALID_STATE",
            "This listing is suspended because the seller verification was revoked",
            409,
        )
    listing.status = STATUS_VERIFIED
    listing.suspended_reason = None
    log_event(
        db,
        actor_id=admin.id,
        action="listing.restored",
        entity_type="listing",
        entity_id=listing.id,
    )
    db.commit()
    db.refresh(listing)
    return listing


def end_suspended_listing(db: Session, admin: User, listing_id: int) -> Listing:
    listing = get_listing(db, listing_id)
    if listing.status != STATUS_SUSPENDED:
        raise AppError("INVALID_STATE", "Only a suspended listing can be ended", 409)
    listing.status = STATUS_REJECTED
    listing.suspended_reason = None
    log_event(
        db,
        actor_id=admin.id,
        action="listing.rejected",
        entity_type="listing",
        entity_id=listing.id,
        details={"from": "suspended"},
    )
    db.flush()
    handle_listing_ended(db, listing, admin_id=admin.id)
    db.commit()
    db.refresh(listing)
    return listing


# ---- Hooks extended when later models exist ----


def has_open_deal(db: Session, listing_id: int) -> bool:
    from app.models.inquiry import OPEN_DEAL_STATES, Deal

    return (
        db.execute(
            select(Deal.id).where(
                Deal.listing_id == listing_id, Deal.state.in_(OPEN_DEAL_STATES)
            )
        ).first()
        is not None
    )


def freeze_listing_deals(
    db: Session, listing: Listing, *, actor_id: int | None, reason: str
) -> None:
    """Open deals do not change state while the listing is pending or suspended."""
    from app.models.inquiry import OPEN_DEAL_STATES, Deal

    deals = (
        db.execute(
            select(Deal).where(
                Deal.listing_id == listing.id, Deal.state.in_(OPEN_DEAL_STATES)
            )
        )
        .scalars()
        .all()
    )
    for deal in deals:
        log_event(
            db,
            actor_id=actor_id,
            action="deal.frozen",
            entity_type="deal",
            entity_id=deal.id,
            details={"reason": reason},
        )


def handle_listing_ended(db: Session, listing: Listing, *, admin_id: int) -> None:
    """A suspended listing becomes rejected: open deals cancel, pending inquiries reject."""
    from app.models.inquiry import (
        DEAL_CANCELLED,
        INQUIRY_APPROVED,
        INQUIRY_PENDING,
        INQUIRY_REJECTED,
        INQUIRY_WITHDRAWN,
        OPEN_DEAL_STATES,
        Deal,
        Inquiry,
    )

    deals = (
        db.execute(
            select(Deal).where(
                Deal.listing_id == listing.id, Deal.state.in_(OPEN_DEAL_STATES)
            )
        )
        .scalars()
        .all()
    )
    for deal in deals:
        deal.state = DEAL_CANCELLED
        deal.cancel_reason = "listing_rejected"
        inquiry = db.get(Inquiry, deal.inquiry_id)
        if inquiry is not None and inquiry.status == INQUIRY_APPROVED:
            inquiry.status = INQUIRY_WITHDRAWN
        log_event(
            db,
            actor_id=admin_id,
            action="deal.cancelled",
            entity_type="deal",
            entity_id=deal.id,
            details={"reason": "listing_rejected"},
        )
    pending = (
        db.execute(
            select(Inquiry).where(
                Inquiry.listing_id == listing.id,
                Inquiry.status == INQUIRY_PENDING,
            )
        )
        .scalars()
        .all()
    )
    for inquiry in pending:
        inquiry.status = INQUIRY_REJECTED
        log_event(
            db,
            actor_id=admin_id,
            action="inquiry.rejected",
            entity_type="inquiry",
            entity_id=inquiry.id,
            details={"reason": "listing_rejected"},
        )


# ---- Seller verification side effects ----


def suspend_listings_for_revoked_seller(
    db: Session, seller_id: int, *, admin_id: int | None
) -> int:
    listings = (
        db.execute(
            select(Listing).where(
                Listing.seller_id == seller_id, Listing.status == STATUS_VERIFIED
            )
        )
        .scalars()
        .all()
    )
    for listing in listings:
        listing.status = STATUS_SUSPENDED
        listing.suspended_reason = SUSPENDED_BY_SELLER_REVOKED
        log_event(
            db,
            actor_id=admin_id,
            action="listing.suspended",
            entity_type="listing",
            entity_id=listing.id,
            details={"reason": SUSPENDED_BY_SELLER_REVOKED},
        )
    return len(listings)


def restore_listings_for_restored_seller(
    db: Session, seller_id: int, *, admin_id: int | None
) -> int:
    listings = (
        db.execute(
            select(Listing).where(
                Listing.seller_id == seller_id,
                Listing.status == STATUS_SUSPENDED,
                Listing.suspended_reason == SUSPENDED_BY_SELLER_REVOKED,
            )
        )
        .scalars()
        .all()
    )
    for listing in listings:
        listing.status = STATUS_VERIFIED
        listing.suspended_reason = None
        log_event(
            db,
            actor_id=admin_id,
            action="listing.restored",
            entity_type="listing",
            entity_id=listing.id,
            details={"reason": "seller_verification_restored"},
        )
    return len(listings)
