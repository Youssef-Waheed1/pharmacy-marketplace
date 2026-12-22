from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.inquiry import (
    AGREEMENT_ACCEPTED,
    AGREEMENT_PENDING,
    AGREED_OR_LATER_STATES,
    DEAL_CANCELLED,
    DEAL_INTEREST,
    INQUIRY_APPROVED,
    INQUIRY_BLOCKED,
    INQUIRY_PENDING,
    INQUIRY_REJECTED,
    INQUIRY_WITHDRAWN,
    OPEN_DEAL_STATES,
    CommissionAgreement,
    Deal,
    Inquiry,
)
from app.models.listing import (
    STATUS_PENDING,
    STATUS_SUSPENDED,
    STATUS_VERIFIED,
    Listing,
)
from app.models.user import User
from app.models.verification import KIND_BUYER
from app.services.audit import log_event
from app.services.contact_check import assert_no_contact_details
from app.services.verification import is_verified

BLOCKED_USER_MESSAGE = "Your account is blocked"


def get_inquiry(db: Session, inquiry_id: int) -> Inquiry:
    inquiry = db.get(Inquiry, inquiry_id)
    if inquiry is None:
        raise AppError("NOT_FOUND", "Inquiry not found", 404)
    return inquiry


def get_agreement(db: Session, inquiry_id: int) -> CommissionAgreement:
    agreement = db.execute(
        select(CommissionAgreement).where(CommissionAgreement.inquiry_id == inquiry_id)
    ).scalar_one_or_none()
    if agreement is None:
        raise AppError("NOT_FOUND", "Agreement not found", 404)
    return agreement


def get_deal_for_inquiry(db: Session, inquiry_id: int) -> Deal | None:
    return db.execute(
        select(Deal).where(Deal.inquiry_id == inquiry_id)
    ).scalar_one_or_none()


def create_inquiry(db: Session, buyer: User, listing: Listing, message: str) -> Inquiry:
    if listing.status != STATUS_VERIFIED:
        # Do not reveal that a non-public listing exists.
        raise AppError("NOT_FOUND", "Listing not found", 404)
    if listing.seller_id == buyer.id:
        raise AppError("FORBIDDEN", "You cannot send an inquiry to your own listing", 403)
    if buyer.is_blocked:
        raise AppError("BUYER_BLOCKED", BLOCKED_USER_MESSAGE, 403)
    if not is_verified(db, buyer.id, KIND_BUYER):
        raise AppError(
            "BUYER_NOT_VERIFIED", "Your buyer verification must be verified first", 403
        )
    assert_no_contact_details(message, "body.message")

    existing = db.execute(
        select(Inquiry.id).where(
            Inquiry.listing_id == listing.id,
            Inquiry.buyer_id == buyer.id,
            Inquiry.status.in_((INQUIRY_PENDING, INQUIRY_APPROVED, INQUIRY_BLOCKED)),
        )
    ).first()
    if existing is not None:
        raise AppError(
            "DUPLICATE_INQUIRY", "You already have an active inquiry for this listing", 409
        )

    inquiry = Inquiry(listing_id=listing.id, buyer_id=buyer.id, message=message)
    db.add(inquiry)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise AppError(
            "DUPLICATE_INQUIRY", "You already have an active inquiry for this listing", 409
        )
    db.add(CommissionAgreement(inquiry_id=inquiry.id, status=AGREEMENT_PENDING))
    log_event(
        db,
        actor_id=buyer.id,
        action="inquiry.created",
        entity_type="inquiry",
        entity_id=inquiry.id,
        details={"listing_id": listing.id},
    )
    db.commit()
    db.refresh(inquiry)
    return inquiry


def list_buyer_inquiries(db: Session, buyer: User) -> list[tuple[Inquiry, Listing, CommissionAgreement]]:
    rows = db.execute(
        select(Inquiry, Listing, CommissionAgreement)
        .join(Listing, Inquiry.listing_id == Listing.id)
        .join(CommissionAgreement, CommissionAgreement.inquiry_id == Inquiry.id)
        .where(Inquiry.buyer_id == buyer.id)
        .order_by(Inquiry.created_at.desc(), Inquiry.id.desc())
    ).all()
    return [(inquiry, listing, agreement) for inquiry, listing, agreement in rows]


def list_listing_inquiries(
    db: Session, actor: User, listing: Listing
) -> list[tuple[Inquiry, User, CommissionAgreement]]:
    if actor.is_admin and listing.seller_id != actor.id:
        log_event(
            db,
            actor_id=actor.id,
            action="admin.listing_inquiries_viewed",
            entity_type="listing",
            entity_id=listing.id,
        )
        db.commit()
    elif listing.seller_id != actor.id:
        raise AppError("NOT_FOUND", "Listing not found", 404)
    rows = db.execute(
        select(Inquiry, User, CommissionAgreement)
        .join(User, Inquiry.buyer_id == User.id)
        .join(CommissionAgreement, CommissionAgreement.inquiry_id == Inquiry.id)
        .where(Inquiry.listing_id == listing.id)
        .order_by(Inquiry.created_at, Inquiry.id)
    ).all()
    return [(inquiry, buyer, agreement) for inquiry, buyer, agreement in rows]


def accept_agreement(
    db: Session, inquiry_id: int, actor: User
) -> CommissionAgreement:
    inquiry = db.get(Inquiry, inquiry_id)
    if inquiry is None or inquiry.buyer_id != actor.id:
        raise AppError("NOT_FOUND", "Inquiry not found", 404)
    if inquiry.status != INQUIRY_PENDING:
        raise AppError(
            "INVALID_STATE", "The agreement can be accepted only while the inquiry is pending", 409
        )
    agreement = get_agreement(db, inquiry.id)
    if agreement.status == AGREEMENT_ACCEPTED:
        raise AppError("ALREADY_ACCEPTED", "The agreement is already accepted", 409)
    agreement.status = AGREEMENT_ACCEPTED
    agreement.accepted_at = datetime.now(timezone.utc)
    log_event(
        db,
        actor_id=actor.id,
        action="inquiry.agreement_accepted",
        entity_type="inquiry",
        entity_id=inquiry.id,
        details={"version": agreement.version},
    )
    db.commit()
    db.refresh(agreement)
    return agreement


def decide_inquiry(
    db: Session, inquiry_id: int, actor: User, decision: str
) -> tuple[Inquiry, Deal | None]:
    inquiry = get_inquiry(db, inquiry_id)
    listing = db.get(Listing, inquiry.listing_id)
    if listing.seller_id != actor.id:
        raise AppError("FORBIDDEN", "Not allowed", 403)
    if inquiry.status != INQUIRY_PENDING:
        raise AppError("INVALID_STATE", "Only a pending inquiry can be decided", 409)

    if decision == "reject":
        inquiry.status = INQUIRY_REJECTED
        log_event(
            db,
            actor_id=actor.id,
            action="inquiry.rejected",
            entity_type="inquiry",
            entity_id=inquiry.id,
        )
        db.commit()
        db.refresh(inquiry)
        return inquiry, None

    agreement = get_agreement(db, inquiry.id)
    if agreement.status != AGREEMENT_ACCEPTED:
        raise AppError(
            "AGREEMENT_NOT_ACCEPTED",
            "The buyer must accept the commission agreement first",
            409,
        )
    if listing.status != STATUS_VERIFIED:
        raise AppError("LISTING_NOT_AVAILABLE", "This listing is not available now", 409)
    buyer = db.get(User, inquiry.buyer_id)
    if buyer.is_blocked:
        raise AppError("BUYER_BLOCKED", BLOCKED_USER_MESSAGE, 409)
    if not is_verified(db, buyer.id, KIND_BUYER):
        raise AppError("BUYER_NOT_VERIFIED", "The buyer verification is not valid", 409)
    blocking_deal = db.execute(
        select(Deal.id).where(
            Deal.listing_id == listing.id,
            Deal.state.in_((AGREED_OR_LATER_STATES[0], AGREED_OR_LATER_STATES[1])),
        )
    ).first()
    if blocking_deal is not None:
        raise AppError(
            "DEAL_CONFLICT", "Another deal on this listing is already agreed", 409
        )

    inquiry.status = INQUIRY_APPROVED
    deal = Deal(listing_id=listing.id, inquiry_id=inquiry.id, state=DEAL_INTEREST)
    db.add(deal)
    db.flush()
    log_event(
        db,
        actor_id=actor.id,
        action="inquiry.approved",
        entity_type="inquiry",
        entity_id=inquiry.id,
        details={"listing_id": listing.id, "deal_id": deal.id},
    )
    log_event(
        db,
        actor_id=actor.id,
        action="deal.created",
        entity_type="deal",
        entity_id=deal.id,
        details={"listing_id": listing.id, "inquiry_id": inquiry.id},
    )
    db.commit()
    db.refresh(inquiry)
    db.refresh(deal)
    return inquiry, deal


def withdraw_inquiry(db: Session, inquiry_id: int, actor: User) -> Inquiry:
    inquiry = db.get(Inquiry, inquiry_id)
    if inquiry is None or inquiry.buyer_id != actor.id:
        raise AppError("NOT_FOUND", "Inquiry not found", 404)
    if inquiry.status != INQUIRY_PENDING:
        raise AppError("INVALID_STATE", "Only a pending inquiry can be withdrawn", 409)
    inquiry.status = INQUIRY_WITHDRAWN
    log_event(
        db,
        actor_id=actor.id,
        action="inquiry.withdrawn",
        entity_type="inquiry",
        entity_id=inquiry.id,
    )
    db.commit()
    db.refresh(inquiry)
    return inquiry


def block_inquiry(db: Session, admin: User, inquiry_id: int) -> Inquiry:
    inquiry = get_inquiry(db, inquiry_id)
    if inquiry.status not in (INQUIRY_PENDING, INQUIRY_APPROVED):
        raise AppError("INVALID_STATE", "This inquiry cannot be blocked now", 409)
    inquiry.status = INQUIRY_BLOCKED
    deal = get_deal_for_inquiry(db, inquiry.id)
    if deal is not None and deal.state in OPEN_DEAL_STATES:
        deal.state = DEAL_CANCELLED
        deal.cancel_reason = "inquiry_blocked"
        log_event(
            db,
            actor_id=admin.id,
            action="deal.cancelled",
            entity_type="deal",
            entity_id=deal.id,
            details={"reason": "inquiry_blocked"},
        )
    log_event(
        db,
        actor_id=admin.id,
        action="inquiry.blocked",
        entity_type="inquiry",
        entity_id=inquiry.id,
    )
    db.commit()
    db.refresh(inquiry)
    return inquiry


def _cancel_deals_and_reject_pending(
    db: Session, buyer_id: int, *, actor_id: int | None, reason: str
) -> None:
    pending = db.execute(
        select(Inquiry).where(
            Inquiry.buyer_id == buyer_id, Inquiry.status == INQUIRY_PENDING
        )
    ).scalars().all()
    for inquiry in pending:
        inquiry.status = INQUIRY_REJECTED
        log_event(
            db,
            actor_id=actor_id,
            action="inquiry.rejected",
            entity_type="inquiry",
            entity_id=inquiry.id,
            details={"reason": reason},
        )
    deals = db.execute(
        select(Deal)
        .join(Inquiry, Deal.inquiry_id == Inquiry.id)
        .where(Inquiry.buyer_id == buyer_id, Deal.state.in_(OPEN_DEAL_STATES))
    ).scalars().all()
    for deal in deals:
        deal.state = DEAL_CANCELLED
        deal.cancel_reason = reason
        inquiry = db.get(Inquiry, deal.inquiry_id)
        if inquiry is not None and inquiry.status == INQUIRY_APPROVED:
            inquiry.status = INQUIRY_WITHDRAWN
        log_event(
            db,
            actor_id=actor_id,
            action="deal.cancelled",
            entity_type="deal",
            entity_id=deal.id,
            details={"reason": reason},
        )


def handle_buyer_verification_revoked(
    db: Session, buyer_id: int, *, admin_id: int | None
) -> None:
    _cancel_deals_and_reject_pending(
        db, buyer_id, actor_id=admin_id, reason="buyer_verification_revoked"
    )


def block_user(db: Session, admin: User, user_id: int) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise AppError("NOT_FOUND", "User not found", 404)
    if user.is_blocked:
        raise AppError("INVALID_STATE", "User is already blocked", 409)
    user.is_blocked = True
    _cancel_deals_and_reject_pending(db, user.id, actor_id=admin.id, reason="buyer_blocked")
    log_event(
        db,
        actor_id=admin.id,
        action="user.blocked",
        entity_type="user",
        entity_id=user.id,
    )
    db.commit()
    db.refresh(user)
    return user


def unblock_user(db: Session, admin: User, user_id: int) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise AppError("NOT_FOUND", "User not found", 404)
    if not user.is_blocked:
        raise AppError("INVALID_STATE", "User is not blocked", 409)
    user.is_blocked = False
    log_event(
        db,
        actor_id=admin.id,
        action="user.unblocked",
        entity_type="user",
        entity_id=user.id,
    )
    db.commit()
    db.refresh(user)
    return user
