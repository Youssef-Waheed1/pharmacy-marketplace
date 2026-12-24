from fastapi import APIRouter, Depends, File, Form, UploadFile
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_optional_user
from app.core.errors import AppError
from app.db.session import get_db
from app.models.user import User
from app.schemas.listing_file import DocumentPublic, PhotoPublic
from app.services import listing as listing_service
from app.services import listing_files as files_service
from app.services.files import MAX_FILE_BYTES

router = APIRouter(tags=["listing files"])


async def _read_upload(file: UploadFile) -> bytes:
    data = await file.read(MAX_FILE_BYTES + 1)
    if len(data) > MAX_FILE_BYTES:
        raise AppError("FILE_TOO_LARGE", "File is larger than 4 MB", 413)
    return data


@router.post(
    "/listings/{listing_id}/documents", response_model=DocumentPublic, status_code=201
)
async def upload_document(
    listing_id: int,
    doc_type: str = Form(...),
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentPublic:
    listing = listing_service.get_listing(db, listing_id)
    data = await _read_upload(file)
    document = files_service.upload_document(db, listing, user, doc_type, data)
    return DocumentPublic.model_validate(document)


@router.get("/listings/{listing_id}/documents", response_model=list[DocumentPublic])
def list_documents(
    listing_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[DocumentPublic]:
    listing = listing_service.get_listing(db, listing_id)
    documents = files_service.list_own_documents(db, listing, user)
    return [DocumentPublic.model_validate(item) for item in documents]


@router.get("/documents/{document_id}/file")
def download_document(
    document_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    data, content_type = files_service.download_document(db, document_id, user)
    return Response(
        content=data,
        media_type=content_type,
        headers={"Content-Disposition": "attachment"},
    )


@router.post(
    "/listings/{listing_id}/photos", response_model=PhotoPublic, status_code=201
)
async def upload_photo(
    listing_id: int,
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PhotoPublic:
    listing = listing_service.get_listing(db, listing_id)
    data = await _read_upload(file)
    photo = files_service.upload_photo(db, listing, user, data)
    return PhotoPublic.model_validate(photo)


@router.get("/listings/{listing_id}/photos", response_model=list[PhotoPublic])
def list_photos(
    listing_id: int,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> list[PhotoPublic]:
    listing = listing_service.get_listing(db, listing_id)
    is_privileged = user is not None and (listing.seller_id == user.id or user.is_admin)
    if is_privileged:
        photos = files_service.list_own_photos(db, listing, user)
    else:
        photos = files_service.list_public_photos(db, listing_id)
    return [PhotoPublic.model_validate(item) for item in photos]


@router.get("/photos/{photo_id}/file")
def download_photo(
    photo_id: int,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> Response:
    data, content_type = files_service.download_photo(db, photo_id, user)
    return Response(content=data, media_type=content_type)
