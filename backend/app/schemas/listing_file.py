from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class DocumentPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    listing_id: int
    doc_type: str
    content_type: str
    size_bytes: int
    status: str
    note: str | None
    uploaded_at: datetime
    reviewed_at: datetime | None


class PhotoPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    listing_id: int
    content_type: str
    size_bytes: int
    status: str
    note: str | None
    uploaded_at: datetime
    reviewed_at: datetime | None


class FileReviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    decision: Literal["approve", "reject"]
    note: str | None = Field(default=None, max_length=500)
