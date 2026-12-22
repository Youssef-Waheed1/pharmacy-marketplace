"""Seed fake demo data into the development database.

Usage (from backend/): python -m app.scripts.seed_demo
All data is fake. Passwords are for local demo only.
"""

from sqlalchemy import select

from app.core.security import hash_password
from app.db.session import get_session_factory
from app.models.inquiry import (
    AGREEMENT_ACCEPTED,
    AGREEMENT_PENDING,
    DEAL_INTEREST,
    INQUIRY_APPROVED,
    INQUIRY_PENDING,
    CommissionAgreement,
    Deal,
    Inquiry,
)
from app.models.listing import (
    STATUS_PENDING,
    STATUS_VERIFIED,
    Listing,
    ListingPrivate,
)
from app.models.listing_file import (
    DOC_TYPE_LICENSE,
    DOC_TYPE_SALES_REPORT,
    FILE_STATUS_APPROVED,
    FILE_STATUS_PENDING,
    Document,
    ListingPhoto,
)
from app.models.user import ROLE_ADMIN, User
from app.models.verification import STATUS_VERIFIED, Verification, Verification as V
from app.storage.private import get_storage

DEMO_PASSWORD = "DemoPass123!"

FAKE_PDF = b"%PDF-1.4\n1 0 obj\nfake demo document\nendobj\n%%EOF\n"
FAKE_JPEG = (
    b"\xff\xd8"
    b"\xff\xda\x00\x04\x01\x01\x00\x00"
    b"\x12\x34\x56\x78"
    b"\xff\xd9"
)


def _user(
    db,
    email: str,
    display_name: str,
    city: str,
    experience_years: int,
    phone: str,
    role: str = "user",
) -> User:
    user = User(
        email=email,
        password_hash=hash_password(DEMO_PASSWORD),
        display_name=display_name,
        city=city,
        experience_years=experience_years,
        phone=phone,
        role=role,
    )
    db.add(user)
    db.flush()
    return user


def _verified(db, user: User, kind: str, admin: User) -> None:
    db.add(
        Verification(
            user_id=user.id,
            kind=kind,
            status=STATUS_VERIFIED,
            storage_path=None,
            reviewed_by=admin.id,
            reviewed_at=None,
        )
    )


def _pending_demo(db, storage) -> None:
    """Add one user with a pending seller verification so Admin review has data."""
    if db.execute(select(User.id).where(User.email == "newuser@demo.example")).first():
        return
    new_user = _user(db, "newuser@demo.example", "سارة الجديدة", "Cairo", 2, "01000000004")
    db.flush()
    path = storage.save(f"verifications/{new_user.id}", FAKE_PDF, ".pdf")
    db.add(
        Verification(
            user_id=new_user.id,
            kind="seller",
            status="pending",
            storage_path=path,
            content_type="application/pdf",
            size_bytes=len(FAKE_PDF),
        )
    )
    db.commit()


def seed() -> None:
    session_factory = get_session_factory()
    with session_factory() as db:
        storage = get_storage()
        if db.execute(select(User.id).where(User.email == "admin@demo.example")).first():
            _pending_demo(db, storage)
            print("Demo data already exists. Nothing to do.")
            return

        admin = _user(db, "admin@demo.example", "إدارة الموقع", "Cairo", 0, "01000000000", ROLE_ADMIN)
        seller = _user(db, "seller@demo.example", "أحمد البائع", "Cairo", 8, "01000000001")
        buyer = _user(db, "buyer@demo.example", "منى المشترية", "Giza", 5, "01000000002")
        buyer2 = _user(db, "buyer2@demo.example", "كريم المشتري", "Alexandria", 3, "01000000003")

        _verified(db, seller, "seller", admin)
        _verified(db, buyer, "buyer", admin)
        _verified(db, buyer2, "buyer", admin)
        db.flush()

        # Verified listing with approved documents and photo.
        verified_listing = Listing(
            seller_id=seller.id,
            area="مدينة نصر، القاهرة",
            price=2_500_000,
            size_sqm=120,
            summary="صيدلية مجتمعية في شارع رئيسي، مبيعات مستقرة وعقد إيجار طويل. التقارير المالية متاحة للإدارة.",
            status=STATUS_VERIFIED,
            private=ListingPrivate(
                pharmacy_name="صيدلية النور",
                exact_address="شارع مثال 12، مدينة نصر، القاهرة",
                phone="01001234567",
                whatsapp="01009876543",
            ),
        )
        db.add(verified_listing)
        db.flush()

        for doc_type in (DOC_TYPE_LICENSE, DOC_TYPE_SALES_REPORT):
            path = storage.save(f"listings/{verified_listing.id}/documents", FAKE_PDF, ".pdf")
            db.add(
                Document(
                    listing_id=verified_listing.id,
                    doc_type=doc_type,
                    storage_path=path,
                    content_type="application/pdf",
                    size_bytes=len(FAKE_PDF),
                    status=FILE_STATUS_APPROVED,
                    reviewed_by=admin.id,
                )
            )
        photo_path = storage.save(f"listings/{verified_listing.id}/photos", FAKE_JPEG, ".jpg")
        db.add(
            ListingPhoto(
                listing_id=verified_listing.id,
                storage_path=photo_path,
                content_type="image/jpeg",
                size_bytes=len(FAKE_JPEG),
                status=FILE_STATUS_APPROVED,
                reviewed_by=admin.id,
            )
        )

        # Pending listing for Admin review.
        pending_listing = Listing(
            seller_id=seller.id,
            area="الدقي، الجيزة",
            price=1_800_000,
            size_sqm=90,
            summary="صيدلية في منطقة سكنية هادئة، مبيعات شهرية جيدة وترخيص ساري.",
            status=STATUS_PENDING,
            private=ListingPrivate(
                pharmacy_name="صيدلية الشفاء",
                exact_address="شارع الجامعة 5، الدقي، الجيزة",
                phone="01112223334",
                whatsapp=None,
            ),
        )
        db.add(pending_listing)
        db.flush()
        for doc_type in (DOC_TYPE_LICENSE,):
            path = storage.save(f"listings/{pending_listing.id}/documents", FAKE_PDF, ".pdf")
            db.add(
                Document(
                    listing_id=pending_listing.id,
                    doc_type=doc_type,
                    storage_path=path,
                    content_type="application/pdf",
                    size_bytes=len(FAKE_PDF),
                    status=FILE_STATUS_PENDING,
                )
            )
        photo_path2 = storage.save(f"listings/{pending_listing.id}/photos", FAKE_JPEG, ".jpg")
        db.add(
            ListingPhoto(
                listing_id=pending_listing.id,
                storage_path=photo_path2,
                content_type="image/jpeg",
                size_bytes=len(FAKE_JPEG),
                status=FILE_STATUS_PENDING,
            )
        )

        # Pending inquiry from buyer 1 (seller can approve or reject).
        pending_inquiry = Inquiry(
            listing_id=verified_listing.id,
            buyer_id=buyer.id,
            message="أنا صيدلي مرخص وأبحث عن صيدلية في مدينة نصر. هل المبيعات المذكورة شهرية؟",
            status=INQUIRY_PENDING,
        )
        db.add(pending_inquiry)
        db.flush()
        db.add(CommissionAgreement(inquiry_id=pending_inquiry.id, status=AGREEMENT_PENDING))

        # Approved inquiry from buyer 2 with an open deal at interest.
        approved_inquiry = Inquiry(
            listing_id=verified_listing.id,
            buyer_id=buyer2.id,
            message="لدي خبرة 3 سنوات وأرغب في زيارة الصيدلية هذا الأسبوع.",
            status=INQUIRY_APPROVED,
        )
        db.add(approved_inquiry)
        db.flush()
        db.add(
            CommissionAgreement(
                inquiry_id=approved_inquiry.id,
                status=AGREEMENT_ACCEPTED,
            )
        )
        db.add(
            Deal(
                listing_id=verified_listing.id,
                inquiry_id=approved_inquiry.id,
                state=DEAL_INTEREST,
            )
        )

        _pending_demo(db, storage)
        db.commit()

    print("Demo data created (fake data only).")
    print("Admin : admin@demo.example /", DEMO_PASSWORD)
    print("Seller: seller@demo.example /", DEMO_PASSWORD)
    print("Buyer : buyer@demo.example /", DEMO_PASSWORD)
    print("Buyer2: buyer2@demo.example /", DEMO_PASSWORD)


if __name__ == "__main__":
    seed()
