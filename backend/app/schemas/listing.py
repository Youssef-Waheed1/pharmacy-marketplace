import re
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

PHONE_INPUT_PATTERN = re.compile(r"^[0-9+\-\s()]{5,30}$")


def _clean_phone(value: str | None) -> str | None:
    if value is None:
        return None
    value = value.strip()
    if not PHONE_INPUT_PATTERN.match(value):
        raise ValueError("Phone must be 5 to 30 characters: digits, spaces, +, -, ( )")
    return value


class ListingPrivateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    pharmacy_name: str = Field(min_length=1, max_length=150)
    exact_address: str = Field(min_length=5, max_length=300)
    phone: str = Field(min_length=5, max_length=30)
    whatsapp: str | None = Field(default=None, max_length=30)

    @field_validator("pharmacy_name", "exact_address")
    @classmethod
    def strip_required(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Must not be empty")
        return value

    @field_validator("phone", "whatsapp")
    @classmethod
    def check_phone(cls, value: str | None) -> str | None:
        return _clean_phone(value)


class ListingPrivateUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    pharmacy_name: str | None = Field(default=None, min_length=1, max_length=150)
    exact_address: str | None = Field(default=None, min_length=5, max_length=300)
    phone: str | None = Field(default=None, min_length=5, max_length=30)
    whatsapp: str | None = Field(default=None, max_length=30)

    @field_validator("phone", "whatsapp")
    @classmethod
    def check_phone(cls, value: str | None) -> str | None:
        return _clean_phone(value)


class ListingCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    listing_type: Literal["sale"] = "sale"
    area: str = Field(min_length=2, max_length=120)
    price: int = Field(gt=0, le=1_000_000_000)
    size_sqm: int = Field(gt=0, le=100_000)
    summary: str = Field(min_length=10, max_length=2000)
    private: ListingPrivateIn

    @field_validator("area", "summary")
    @classmethod
    def strip_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Must not be empty")
        return value


class ListingUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    area: str | None = Field(default=None, min_length=2, max_length=120)
    price: int | None = Field(default=None, gt=0, le=1_000_000_000)
    size_sqm: int | None = Field(default=None, gt=0, le=100_000)
    summary: str | None = Field(default=None, min_length=10, max_length=2000)
    private: ListingPrivateUpdate | None = None

    @field_validator("area", "summary")
    @classmethod
    def strip_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("Must not be empty")
        return value


class ListingPrivatePublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    pharmacy_name: str
    exact_address: str
    phone: str
    whatsapp: str | None


class ListingPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    listing_type: str
    area: str
    price: int
    size_sqm: int
    summary: str
    status: str
    created_at: datetime
    updated_at: datetime


class ListingManage(ListingPublic):
    seller_id: int
    suspended_reason: str | None
    private: ListingPrivatePublic


class ListingListResponse(BaseModel):
    items: list[ListingPublic]
    total: int
    page: int
    size: int


class ListingRejectRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    note: str | None = Field(default=None, max_length=500)
