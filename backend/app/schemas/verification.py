from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class VerificationPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    kind: str
    status: str
    note: str | None
    reviewed_at: datetime | None
    created_at: datetime
    updated_at: datetime


class VerificationAdminPublic(VerificationPublic):
    user_id: int
    email: str
    display_name: str
    content_type: str | None
    size_bytes: int | None


class VerificationReviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    decision: Literal["verify", "reject"]
    note: str | None = Field(default=None, max_length=500)
