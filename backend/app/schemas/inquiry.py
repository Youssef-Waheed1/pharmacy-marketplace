from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class InquiryCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: str = Field(min_length=5, max_length=500)

    @field_validator("message")
    @classmethod
    def strip_message(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 5:
            raise ValueError("Message is too short")
        return value


class InquiryBuyerView(BaseModel):
    id: int
    listing_id: int
    listing_area: str
    listing_price: int
    message: str
    status: str
    revealed_at: datetime | None
    created_at: datetime
    agreement_status: str
    deal_id: int | None


class SellerInquiryView(BaseModel):
    """What the seller sees: no buyer name, email or phone."""

    id: int
    listing_id: int
    buyer_city: str
    buyer_experience_years: int
    buyer_verified: bool
    message: str
    status: str
    revealed_at: datetime | None
    created_at: datetime
    agreement_status: str


class AdminInquiryView(SellerInquiryView):
    buyer_id: int
    buyer_email: str
    buyer_name: str
    buyer_phone: str | None


class AgreementPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    status: str
    version: str
    accepted_at: datetime | None


class InquiryDecisionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    decision: Literal["approve", "reject"]


class InquiryDecisionResponse(BaseModel):
    id: int
    status: str
    deal_id: int | None


class ContactOut(BaseModel):
    pharmacy_name: str
    exact_address: str
    phone: str
    whatsapp: str | None
    seller_name: str
