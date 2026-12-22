from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


class DealTransitionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    to: Literal[
        "viewing", "negotiation", "agreed", "license_transfer", "closed"
    ]


class DealPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    listing_id: int
    inquiry_id: int
    state: str
    cancel_reason: str | None
    created_at: datetime
    updated_at: datetime
