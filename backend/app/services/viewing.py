from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.inquiry import (
    DEAL_INTEREST,
    DEAL_VIEWING,
    INQUIRY_APPROVED,
    OPEN_DEAL_STATES,
    Deal,
    Inquiry,
)
from app.models.listing import STATUS_VERIFIED, Listing
from app.models.user import User
from app.models.viewing import (
    OPEN_VIEWING_STATUSES,
    VIEWING_CANCELLED,
    VIEWING_COMPLETED,
    VIEWING_REQUESTED,
    VIEWING_SCHEDULED,
    Viewing,
)
from app.services.audit import log_event
from app.services.contact_check import assert_no_contact_details

FROZEN_MESSAGE = "This listing cannot change now"


def _get_viewing(db: Session, viewing_id: int) -> Viewing:
    viewing = db.get(Viewing, viewing_id)
    if viewing is None:
        raise AppError("NOT_FOUND", "Viewing not found", 404)
    return viewing


def _context(db: Session, viewing: Viewing) -> tuple[Inquiry, Listing, Deal | None]:
    inquiry = db.get(Inquiry, viewing.inquiry_id)
    listing = db.get(Listing, inquiry.listing_id)
    deal = db.execute(select(Deal).where(Deal.inquiry_id == inquiry.id)).scalar_one_or_none()
    return inquiry, listing, deal


def _require_deal_open(listing: Listing, deal: Deal | None) -> Deal:
    if listing.status != STATUS_VERIFIED:
        raise AppError("LISTING_FROZEN", FROZEN_MESSAGE, 409)
    if deal is None or deal.state not in OPEN_DEAL_STATES:
        raise AppError("DEAL_CLOSED", "This deal is not active", 409)
    return deal


def request_viewing(
    db: Session, inquiry_id: int, actor: User, requested_time: datetime, note: str | None
) -> Viewing:
    inquiry = db.get(Inquiry, inquiry_id)
    if inquiry is None or inquiry.buyer_id != actor.id:
        raise AppError("NOT_FOUND", "Inquiry not found", 404)
    if inquiry.status != INQUIRY_APPROVED:
        raise AppError("INVALID_STATE", "The inquiry must be approved first", 409)
    listing = db.get(Listing, inquiry.listing_id)
    deal = db.execute(select(Deal).where(Deal.inquiry_id == inquiry.id)).scalar_one_or_none()
    _require_deal_open(listing, deal)
    if note:
        assert_no_contact_details(note, "body.note")

    viewing = Viewing(
        inquiry_id=inquiry.id,
        requested_time=requested_time,
        note=note,
        status=VIEWING_REQUESTED,
    )
    db.add(viewing)
    db.flush()
    log_event(
        db,
        actor_id=actor.id,
        action="viewing.requested",
        entity_type="viewing",
        entity_id=viewing.id,
        details={"inquiry_id": inquiry.id},
    )
    db.commit()
    db.refresh(viewing)
    return viewing


def list_viewings(db: Session, inquiry_id: int, actor: User) -> list[Viewing]:
    inquiry = db.get(Inquiry, inquiry_id)
    if inquiry is None:
        raise AppError("NOT_FOUND", "Inquiry not found", 404)
    listing = db.get(Listing, inquiry.listing_id)
    allowed = actor.is_admin or inquiry.buyer_id == actor.id or listing.seller_id == actor.id
    if not allowed:
        raise AppError("NOT_FOUND", "Inquiry not found", 404)
    return list(
        db.execute(
            select(Viewing).where(Viewing.inquiry_id == inquiry.id).order_by(Viewing.id)
        )
        .scalars()
        .all()
    )


def schedule_viewing(
    db: Session, viewing_id: int, actor: User, scheduled_time: datetime
) -> Viewing:
    viewing = _get_viewing(db, viewing_id)
    inquiry, listing, deal = _context(db, viewing)
    if listing.seller_id != actor.id:
        raise AppError("FORBIDDEN", "Not allowed", 403)
    deal = _require_deal_open(listing, deal)
    if viewing.status != VIEWING_REQUESTED:
        raise AppError("INVALID_STATE", "Only a requested viewing can be scheduled", 409)

    viewing.status = VIEWING_SCHEDULED
    viewing.scheduled_time = scheduled_time
    if deal.state == DEAL_INTEREST:
        deal.state = DEAL_VIEWING
        log_event(
            db,
            actor_id=actor.id,
            action="deal.transitioned",
            entity_type="deal",
            entity_id=deal.id,
            details={"from": DEAL_INTEREST, "to": DEAL_VIEWING},
        )
    log_event(
        db,
        actor_id=actor.id,
        action="viewing.scheduled",
        entity_type="viewing",
        entity_id=viewing.id,
    )
    db.commit()
    db.refresh(viewing)
    return viewing


def complete_viewing(db: Session, viewing_id: int, actor: User) -> Viewing:
    viewing = _get_viewing(db, viewing_id)
    inquiry, listing, deal = _context(db, viewing)
    if listing.seller_id != actor.id:
        raise AppError("FORBIDDEN", "Not allowed", 403)
    _require_deal_open(listing, deal)
    if viewing.status != VIEWING_SCHEDULED:
        raise AppError("INVALID_STATE", "Only a scheduled viewing can be completed", 409)
    viewing.status = VIEWING_COMPLETED
    log_event(
        db,
        actor_id=actor.id,
        action="viewing.completed",
        entity_type="viewing",
        entity_id=viewing.id,
    )
    db.commit()
    db.refresh(viewing)
    return viewing


def cancel_viewing(db: Session, viewing_id: int, actor: User) -> Viewing:
    viewing = _get_viewing(db, viewing_id)
    inquiry, listing, deal = _context(db, viewing)
    if actor.id not in (listing.seller_id, inquiry.buyer_id):
        raise AppError("NOT_FOUND", "Viewing not found", 404)
    _require_deal_open(listing, deal)
    if viewing.status not in OPEN_VIEWING_STATUSES:
        raise AppError("INVALID_STATE", "This viewing cannot be cancelled", 409)
    viewing.status = VIEWING_CANCELLED
    log_event(
        db,
        actor_id=actor.id,
        action="viewing.cancelled",
        entity_type="viewing",
        entity_id=viewing.id,
    )
    db.commit()
    db.refresh(viewing)
    return viewing
