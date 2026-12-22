from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Index, Integer, String, Text, func, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base

INQUIRY_PENDING = "pending"
INQUIRY_APPROVED = "approved"
INQUIRY_REJECTED = "rejected"
INQUIRY_WITHDRAWN = "withdrawn"
INQUIRY_BLOCKED = "blocked"

ACTIVE_INQUIRY_STATUSES = (INQUIRY_PENDING, INQUIRY_APPROVED, INQUIRY_BLOCKED)

AGREEMENT_PENDING = "pending"
AGREEMENT_ACCEPTED = "accepted"
AGREEMENT_VERSION = "v1"

DEAL_INTEREST = "interest"
DEAL_VIEWING = "viewing"
DEAL_NEGOTIATION = "negotiation"
DEAL_AGREED = "agreed"
DEAL_LICENSE_TRANSFER = "license_transfer"
DEAL_CLOSED = "closed"
DEAL_CANCELLED = "cancelled"

OPEN_DEAL_STATES = (
    DEAL_INTEREST,
    DEAL_VIEWING,
    DEAL_NEGOTIATION,
    DEAL_AGREED,
    DEAL_LICENSE_TRANSFER,
)
AGREED_OR_LATER_STATES = (DEAL_AGREED, DEAL_LICENSE_TRANSFER, DEAL_CLOSED)


class Inquiry(Base):
    __tablename__ = "inquiries"
    __table_args__ = (
        Index(
            "uq_inquiries_one_active_per_buyer_and_listing",
            "listing_id",
            "buyer_id",
            unique=True,
            postgresql_where=text(
                "status IN ('pending', 'approved', 'blocked')"
            ),
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    listing_id: Mapped[int] = mapped_column(
        ForeignKey("listings.id", ondelete="CASCADE"), nullable=False, index=True
    )
    buyer_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"), nullable=False, index=True
    )
    message: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default=INQUIRY_PENDING, index=True
    )
    revealed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )


class CommissionAgreement(Base):
    __tablename__ = "commission_agreements"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    inquiry_id: Mapped[int] = mapped_column(
        ForeignKey("inquiries.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default=AGREEMENT_PENDING
    )
    version: Mapped[str] = mapped_column(
        String(10), nullable=False, default=AGREEMENT_VERSION
    )
    accepted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class Deal(Base):
    __tablename__ = "deals"
    __table_args__ = (
        Index(
            "uq_deals_one_agreed_per_listing",
            "listing_id",
            unique=True,
            postgresql_where=text(
                "state IN ('agreed', 'license_transfer', 'closed')"
            ),
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    listing_id: Mapped[int] = mapped_column(
        ForeignKey("listings.id", ondelete="CASCADE"), nullable=False, index=True
    )
    inquiry_id: Mapped[int] = mapped_column(
        ForeignKey("inquiries.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    state: Mapped[str] = mapped_column(
        String(20), nullable=False, default=DEAL_INTEREST
    )
    cancel_reason: Mapped[str | None] = mapped_column(String(40), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )
