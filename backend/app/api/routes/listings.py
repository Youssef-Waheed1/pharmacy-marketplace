from typing import Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_optional_user
from app.core.errors import AppError
from app.db.session import get_db
from app.models.listing import STATUS_VERIFIED, Listing
from app.models.user import User
from app.schemas.listing import (
    ListingCreate,
    ListingListResponse,
    ListingManage,
    ListingPrivatePublic,
    ListingPublic,
    ListingUpdate,
)
from app.services import listing as listing_service

router = APIRouter(prefix="/listings", tags=["listings"])


@router.get("/mine", response_model=list[ListingManage])
def my_listings(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[dict]:
    return [
        listing_service.serialize_manage(item)
        for item in listing_service.list_seller_listings(db, user)
    ]


@router.post("", response_model=ListingManage, status_code=201)
def create_listing(
    payload: ListingCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    listing = listing_service.create_listing(db, user, payload)
    return listing_service.serialize_manage(listing)


@router.get("", response_model=ListingListResponse)
def list_listings(
    area: str | None = Query(default=None, max_length=120),
    min_price: int | None = Query(default=None, ge=0),
    max_price: int | None = Query(default=None, ge=0),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=50),
    db: Session = Depends(get_db),
) -> ListingListResponse:
    if area is not None:
        from app.services.contact_check import assert_no_contact_details

        assert_no_contact_details(area, "query.area")
    items, total = listing_service.list_public_listings(
        db,
        area=area,
        min_price=min_price,
        max_price=max_price,
        page=page,
        size=size,
    )
    return ListingListResponse(
        items=[ListingPublic.model_validate(item, from_attributes=True) for item in items],
        total=total,
        page=page,
        size=size,
    )


@router.get("/{listing_id}")
def get_listing(
    listing_id: int,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> Any:
    listing = _get_or_404(db, listing_id)
    if listing.status == STATUS_VERIFIED:
        return ListingPublic.model_validate(listing)
    is_owner = user is not None and listing.seller_id == user.id
    is_admin = user is not None and user.is_admin
    if not is_owner and not is_admin:
        # Do not reveal that a non-public listing exists.
        raise AppError("NOT_FOUND", "Listing not found", 404)
    return ListingManage.model_validate(listing_service.serialize_manage(listing))


@router.patch("/{listing_id}", response_model=ListingManage)
def update_listing(
    listing_id: int,
    payload: ListingUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    listing = _get_or_404(db, listing_id)
    updated = listing_service.update_listing(db, listing, user, payload)
    return listing_service.serialize_manage(updated)


@router.post("/{listing_id}/submit", response_model=ListingManage)
def submit_listing(
    listing_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    listing = _get_or_404(db, listing_id)
    updated = listing_service.submit_listing(db, listing, user)
    return listing_service.serialize_manage(updated)


@router.post("/{listing_id}/withdraw", response_model=ListingManage)
def withdraw_listing(
    listing_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    listing = _get_or_404(db, listing_id)
    updated = listing_service.withdraw_listing(db, listing, user)
    return listing_service.serialize_manage(updated)


@router.get("/{listing_id}/private", response_model=ListingPrivatePublic)
def get_listing_private(
    listing_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ListingPrivatePublic:
    listing = _get_or_404(db, listing_id)
    private = listing_service.get_private_for_actor(db, listing, user)
    return ListingPrivatePublic.model_validate(private)


def _get_or_404(db: Session, listing_id: int) -> Listing:
    return listing_service.get_listing(db, listing_id)
