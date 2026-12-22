from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.inquiry import (
    AGREED_OR_LATER_STATES,
    DEAL_AGREED,
    DEAL_CANCELLED,
    DEAL_CLOSED,
    DEAL_INTEREST,
    DEAL_LICENSE_TRANSFER,
    DEAL_NEGOTIATION,
    DEAL_VIEWING,
    INQUIRY_APPROVED,
    INQUIRY_PENDING,
    INQUIRY_REJECTED,
    INQUIRY_WITHDRAWN,
    OPEN_DEAL_STATES,
    Deal,
    Inquiry,
)
from app.models.listing import STATUS_SOLD, STATUS_VERIFIED, Listing
from app.models.user import User
from app.services.audit import log_event

NEXT_STATE = {
    DEAL_INTEREST: DEAL_VIEWING,
    DEAL_VIEWING: DEAL_NEGOTIATION,
    DEAL_NEGOTIATION: DEAL_AGREED,
    DEAL_AGREED: DEAL_LICENSE_TRANSFER,
    DEAL_LICENSE_TRANSFER: DEAL_CLOSED,
}

FROZEN_MESSAGE = "This listing cannot change now"


def get_deal(db: Session, deal_id: int) -> Deal:
    deal = db.get(Deal, deal_id)
    if deal is None:
        raise AppError("NOT_FOUND", "Deal not found", 404)
    return deal


def get_deal_for_actor(db: Session, deal: Deal, actor: User) -> Deal:
    listing = db.get(Listing, deal.listing_id)
    inquiry = db.get(Inquiry, deal.inquiry_id)
    allowed = (
        actor.is_admin or listing.seller_id == actor.id or inquiry.buyer_id == actor.id
    )
    if not allowed:
        raise AppError("NOT_FOUND", "Deal not found", 404)
    return deal


def _require_active_listing(listing: Listing) -> None:
    if listing.status != STATUS_VERIFIED:
        raise AppError("LISTING_FROZEN", FROZEN_MESSAGE, 409)


def advance_deal(db: Session, deal_id: int, actor: User, to_state: str) -> Deal:
    deal = get_deal(db, deal_id)
    listing = db.get(Listing, deal.listing_id)
    inquiry = db.get(Inquiry, deal.inquiry_id)
    if listing.seller_id != actor.id:
        raise AppError("FORBIDDEN", "Not allowed", 403)
    _require_active_listing(listing)
    if deal.state not in OPEN_DEAL_STATES:
        raise AppError("INVALID_STATE", "This deal is not open", 409)

    expected = NEXT_STATE.get(deal.state)
    if to_state != expected:
        raise AppError(
            "INVALID_TRANSITION",
            f"This deal can only move to {expected}",
            409,
        )

    if to_state == DEAL_AGREED:
        conflict = db.execute(
            select(Deal.id).where(
                Deal.listing_id == listing.id,
                Deal.id != deal.id,
                Deal.state.in_(
                    (AGREED_OR_LATER_STATES[0], AGREED_OR_LATER_STATES[1], AGREED_OR_LATER_STATES[2])
                ),
            )
        ).first()
        if conflict is not None:
            raise AppError(
                "DEAL_CONFLICT", "Another deal on this listing is already agreed", 409
            )

    previous_state = deal.state
    deal.state = to_state
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise AppError(
            "DEAL_CONFLICT", "Another deal on this listing is already agreed", 409
        )

    if to_state == DEAL_AGREED:
        _cancel_other_open_deals(db, listing, keep_deal_id=deal.id, actor_id=actor.id)
    if to_state == DEAL_CLOSED:
        _close_deal_side_effects(db, listing, actor_id=actor.id)

    log_event(
        db,
        actor_id=actor.id,
        action="deal.transitioned",
        entity_type="deal",
        entity_id=deal.id,
        details={"from": previous_state, "to": to_state},
    )
    db.commit()
    db.refresh(deal)
    return deal


def _cancel_other_open_deals(
    db: Session, listing: Listing, *, keep_deal_id: int, actor_id: int
) -> None:
    others = (
        db.execute(
            select(Deal).where(
                Deal.listing_id == listing.id,
                Deal.id != keep_deal_id,
                Deal.state.in_(OPEN_DEAL_STATES),
            )
        )
        .scalars()
        .all()
    )
    for other in others:
        other.state = DEAL_CANCELLED
        other.cancel_reason = "other_deal_agreed"
        other_inquiry = db.get(Inquiry, other.inquiry_id)
        if other_inquiry is not None and other_inquiry.status == INQUIRY_APPROVED:
            other_inquiry.status = INQUIRY_WITHDRAWN
            log_event(
                db,
                actor_id=actor_id,
                action="inquiry.withdrawn",
                entity_type="inquiry",
                entity_id=other_inquiry.id,
                details={"reason": "other_deal_agreed"},
            )
        log_event(
            db,
            actor_id=actor_id,
            action="deal.cancelled",
            entity_type="deal",
            entity_id=other.id,
            details={"reason": "other_deal_agreed"},
        )


def _close_deal_side_effects(db: Session, listing: Listing, *, actor_id: int) -> None:
    listing.status = STATUS_SOLD
    listing.suspended_reason = None
    log_event(
        db,
        actor_id=actor_id,
        action="listing.sold",
        entity_type="listing",
        entity_id=listing.id,
    )
    pending_inquiries = (
        db.execute(
            select(Inquiry).where(
                Inquiry.listing_id == listing.id, Inquiry.status == INQUIRY_PENDING
            )
        )
        .scalars()
        .all()
    )
    for inquiry in pending_inquiries:
        inquiry.status = INQUIRY_REJECTED
        log_event(
            db,
            actor_id=actor_id,
            action="inquiry.rejected",
            entity_type="inquiry",
            entity_id=inquiry.id,
            details={"reason": "listing_sold"},
        )


def cancel_deal(db: Session, deal_id: int, actor: User) -> Deal:
    deal = get_deal(db, deal_id)
    listing = db.get(Listing, deal.listing_id)
    inquiry = db.get(Inquiry, deal.inquiry_id)
    if actor.id == listing.seller_id:
        reason = "cancelled_by_seller"
    elif actor.id == inquiry.buyer_id:
        reason = "cancelled_by_buyer"
    else:
        # Do not reveal that another user's deal exists.
        raise AppError("NOT_FOUND", "Deal not found", 404)

    _require_active_listing(listing)
    if deal.state not in OPEN_DEAL_STATES:
        raise AppError("INVALID_STATE", "This deal is not open", 409)

    deal.state = DEAL_CANCELLED
    deal.cancel_reason = reason
    if inquiry.status == INQUIRY_APPROVED:
        inquiry.status = INQUIRY_WITHDRAWN
        log_event(
            db,
            actor_id=actor.id,
            action="inquiry.withdrawn",
            entity_type="inquiry",
            entity_id=inquiry.id,
            details={"reason": reason},
        )
    log_event(
        db,
        actor_id=actor.id,
        action="deal.cancelled",
        entity_type="deal",
        entity_id=deal.id,
        details={"reason": reason},
    )
    db.commit()
    db.refresh(deal)
    return deal
