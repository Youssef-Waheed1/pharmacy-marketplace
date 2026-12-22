from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.inquiry import INQUIRY_APPROVED, Inquiry
from app.models.listing import Listing
from app.models.user import User
from app.models.verification import KIND_BUYER
from app.schemas.inquiry import (
    AgreementPublic,
    ContactOut,
    InquiryBuyerView,
    InquiryCreate,
    InquiryDecisionRequest,
    InquiryDecisionResponse,
    SellerInquiryView,
    AdminInquiryView,
)
from app.services import inquiry as inquiry_service
from app.services import listing as listing_service
from app.services import reveal as reveal_service
from app.services.verification import is_verified

router = APIRouter(tags=["inquiries"])


def _buyer_view(
    db: Session, inquiry: Inquiry, listing: Listing, agreement_status: str
) -> InquiryBuyerView:
    deal = inquiry_service.get_deal_for_inquiry(db, inquiry.id)
    return InquiryBuyerView(
        id=inquiry.id,
        listing_id=listing.id,
        listing_area=listing.area,
        listing_price=listing.price,
        message=inquiry.message,
        status=inquiry.status,
        revealed_at=inquiry.revealed_at,
        created_at=inquiry.created_at,
        agreement_status=agreement_status,
        deal_id=deal.id if deal else None,
    )


@router.post("/listings/{listing_id}/inquiries", response_model=InquiryBuyerView, status_code=201)
def create_inquiry(
    listing_id: int,
    payload: InquiryCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InquiryBuyerView:
    listing = listing_service.get_listing(db, listing_id)
    inquiry = inquiry_service.create_inquiry(db, user, listing, payload.message)
    agreement = inquiry_service.get_agreement(db, inquiry.id)
    return _buyer_view(db, inquiry, listing, agreement.status)


@router.get("/inquiries/mine", response_model=list[InquiryBuyerView])
def my_inquiries(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[InquiryBuyerView]:
    return [
        _buyer_view(db, inquiry, listing, agreement.status)
        for inquiry, listing, agreement in inquiry_service.list_buyer_inquiries(db, user)
    ]


@router.get("/listings/{listing_id}/inquiries")
def listing_inquiries(
    listing_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Any:
    listing = listing_service.get_listing(db, listing_id)
    rows = inquiry_service.list_listing_inquiries(db, user, listing)
    is_other_admin = user.is_admin and listing.seller_id != user.id
    views: list[Any] = []
    for inquiry, buyer, agreement in rows:
        base = {
            "id": inquiry.id,
            "listing_id": listing.id,
            "buyer_city": buyer.city,
            "buyer_experience_years": buyer.experience_years,
            "buyer_verified": is_verified(db, buyer.id, KIND_BUYER),
            "message": inquiry.message,
            "status": inquiry.status,
            "revealed_at": inquiry.revealed_at,
            "created_at": inquiry.created_at,
            "agreement_status": agreement.status,
        }
        deal = inquiry_service.get_deal_for_inquiry(db, inquiry.id)
        with_deal = {**base, "deal_id": deal.id if deal else None}
        if is_other_admin:
            views.append(
                {
                    **with_deal,
                    "buyer_id": buyer.id,
                    "buyer_email": buyer.email,
                    "buyer_name": buyer.display_name,
                    "buyer_phone": buyer.phone,
                }
            )
        elif inquiry.status == INQUIRY_APPROVED:
            # The seller sees the buyer's name and contact only after approving the inquiry.
            views.append(
                {
                    **with_deal,
                    "buyer_name": buyer.display_name,
                    "buyer_email": buyer.email,
                    "buyer_phone": buyer.phone,
                }
            )
        else:
            views.append(base)
    return views


@router.post("/inquiries/{inquiry_id}/agreement/accept", response_model=AgreementPublic)
def accept_agreement(
    inquiry_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AgreementPublic:
    agreement = inquiry_service.accept_agreement(db, inquiry_id, user)
    return AgreementPublic.model_validate(agreement)


@router.post("/inquiries/{inquiry_id}/decision", response_model=InquiryDecisionResponse)
def decide_inquiry(
    inquiry_id: int,
    payload: InquiryDecisionRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InquiryDecisionResponse:
    inquiry, deal = inquiry_service.decide_inquiry(
        db, inquiry_id, user, payload.decision
    )
    return InquiryDecisionResponse(
        id=inquiry.id, status=inquiry.status, deal_id=deal.id if deal else None
    )


@router.post("/inquiries/{inquiry_id}/withdraw", response_model=InquiryBuyerView)
def withdraw_inquiry(
    inquiry_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InquiryBuyerView:
    inquiry = inquiry_service.withdraw_inquiry(db, inquiry_id, user)
    listing = listing_service.get_listing(db, inquiry.listing_id)
    agreement = inquiry_service.get_agreement(db, inquiry.id)
    return _buyer_view(db, inquiry, listing, agreement.status)


@router.post("/inquiries/{inquiry_id}/contact", response_model=ContactOut)
def reveal_contact(
    inquiry_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ContactOut:
    return ContactOut(**reveal_service.reveal_contact(db, user, inquiry_id))
