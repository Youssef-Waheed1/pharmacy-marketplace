from datetime import datetime, timezone

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _require_future(value: datetime) -> datetime:
    if value.tzinfo is None:
        raise ValueError("Timezone is required")
    if value <= datetime.now(timezone.utc):
        raise ValueError("Time must be in the future")
    return value


class ViewingCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    requested_time: datetime
    note: str | None = Field(default=None, max_length=300)

    @field_validator("requested_time")
    @classmethod
    def check_time(cls, value: datetime) -> datetime:
        return _require_future(value)

    @field_validator("note")
    @classmethod
    def strip_note(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        return value or None


class ViewingScheduleRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    scheduled_time: datetime

    @field_validator("scheduled_time")
    @classmethod
    def check_time(cls, value: datetime) -> datetime:
        return _require_future(value)


class ViewingPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    inquiry_id: int
    requested_time: datetime
    scheduled_time: datetime | None
    note: str | None
    status: str
    created_at: datetime
    updated_at: datetime
