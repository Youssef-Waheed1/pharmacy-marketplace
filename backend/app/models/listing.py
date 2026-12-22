from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

LISTING_TYPE_SALE = "sale"
LISTING_TYPES = (LISTING_TYPE_SALE,)

STATUS_DRAFT = "draft"
STATUS_PENDING = "pending"
STATUS_VERIFIED = "verified"
STATUS_REJECTED = "rejected"
STATUS_SUSPENDED = "suspended"
STATUS_SOLD = "sold"
STATUS_WITHDRAWN = "withdrawn"

SUSPENDED_BY_ADMIN = "admin"
SUSPENDED_BY_SELLER_REVOKED = "seller_revoked"


class Listing(Base):
    __tablename__ = "listings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    seller_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"), nullable=False, index=True
    )
    listing_type: Mapped[str] = mapped_column(
        String(20), nullable=False, default=LISTING_TYPE_SALE
    )
    # Public fields only. Never put the pharmacy name or exact address here.
    area: Mapped[str] = mapped_column(String(120), nullable=False)
    price: Mapped[int] = mapped_column(Integer, nullable=False)
    size_sqm: Mapped[int] = mapped_column(Integer, nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default=STATUS_DRAFT, index=True
    )
    suspended_reason: Mapped[str | None] = mapped_column(String(30), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )

    private: Mapped["ListingPrivate"] = relationship(
        back_populates="listing", uselist=False, cascade="all, delete-orphan"
    )


class ListingPrivate(Base):
    """Hidden together with contact details. Read only by its owner and Admin."""

    __tablename__ = "listing_private"

    listing_id: Mapped[int] = mapped_column(
        ForeignKey("listings.id", ondelete="CASCADE"), primary_key=True
    )
    pharmacy_name: Mapped[str] = mapped_column(String(150), nullable=False)
    exact_address: Mapped[str] = mapped_column(String(300), nullable=False)
    phone: Mapped[str] = mapped_column(String(30), nullable=False)
    whatsapp: Mapped[str | None] = mapped_column(String(30), nullable=True)

    listing: Mapped[Listing] = relationship(back_populates="private")
