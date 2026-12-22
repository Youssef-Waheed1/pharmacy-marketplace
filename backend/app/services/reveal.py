from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.inquiry import (
    AGREEMENT_ACCEPTED,
    DEAL_CANCELLED,
    INQUIRY_APPROVED,
    OPEN_DEAL_STATES,
    CommissionAgreement,
    Deal,
    Inquiry,
)
from app.models.listing import STATUS_SUSPENDED, STATUS_VERIFIED, Listing
from app.models.user import User
from app.models.verification import KIND_BUYER
from app.services.audit import log_event
from app.services.verification import is_verified

REVEAL_DENIED_MESSAGE = "Contact details cannot be released for this request"


def _deny_reason(db: Session, buyer: User, inquiry: Inquiry) -> str | None:
    if inquiry.status != INQUIRY_APPROVED:
        return "inquiry_not_approved"
    if buyer.is_blocked:
        return "buyer_blocked"
    if not is_verified(db, buyer.id, KIND_BUYER):
        return "buyer_not_verified"
    agreement = (
        db.query(CommissionAgreement)
        .filter(CommissionAgreement.inquiry_id == inquiry.id)
        .one_or_none()
    )
    if agreement is None or agreement.status != AGREEMENT_ACCEPTED:
        return "agreement_not_accepted"
    listing = db.get(Listing, inquiry.listing_id)
    if listing is None:
        return "listing_missing"
    if listing.status == STATUS_SUSPENDED:
        return "listing_suspended"
    if listing.status != STATUS_VERIFIED:
        return "listing_not_verified"
    deal = db.query(Deal).filter(Deal.inquiry_id == inquiry.id).one_or_none()
    if deal is None or deal.state == DEAL_CANCELLED or deal.state not in OPEN_DEAL_STATES:
        return "deal_cancelled"
    return None


def reveal_contact(db: Session, actor: User, inquiry_id: int) -> dict:
    inquiry = db.get(Inquiry, inquiry_id)
    if inquiry is None or inquiry.buyer_id != actor.id:
        # Hide whether another buyer's inquiry exists.
        raise AppError("NOT_FOUND", "Inquiry not found", 404)

    reason = _deny_reason(db, actor, inquiry)
    if reason is not None:
        log_event(
            db,
            actor_id=actor.id,
            action="reveal.failed",
            entity_type="inquiry",
            entity_id=inquiry.id,
            details={"reason": reason},
        )
        db.commit()
        raise AppError("REVEAL_NOT_ALLOWED", REVEAL_DENIED_MESSAGE, 403)

    listing = db.get(Listing, inquiry.listing_id)
    seller = db.get(User, listing.seller_id)
    private = listing.private
    if inquiry.revealed_at is None:
        inquiry.revealed_at = datetime.now(timezone.utc)
    log_event(
        db,
        actor_id=actor.id,
        action="reveal.succeeded",
        entity_type="inquiry",
        entity_id=inquiry.id,
        details={"listing_id": listing.id},
    )
    db.commit()
    return {
        "pharmacy_name": private.pharmacy_name,
        "exact_address": private.exact_address,
        "phone": private.phone,
        "whatsapp": private.whatsapp,
        "seller_name": seller.display_name,
    }
