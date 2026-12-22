from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AdminUserView(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    display_name: str
    city: str
    experience_years: int
    phone: str | None
    role: str
    is_blocked: bool
    created_at: datetime


class AdminUserListResponse(BaseModel):
    items: list[AdminUserView]
    total: int
    page: int
    size: int


class AdminDealView(BaseModel):
    id: int
    listing_id: int
    listing_area: str
    inquiry_id: int
    seller_email: str
    buyer_email: str
    state: str
    cancel_reason: str | None
    created_at: datetime
    updated_at: datetime


class AdminDealListResponse(BaseModel):
    items: list[AdminDealView]
    total: int
    page: int
    size: int
