from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.errors import AppError
from app.db.session import get_db
from app.models.user import User
from app.models.verification import KINDS, Verification
from app.schemas.verification import VerificationPublic
from app.services.audit import log_event
from app.services.files import MAX_FILE_BYTES
from app.services.verification import get_verification, upload_verification
from app.storage.private import get_storage

router = APIRouter(prefix="/verifications", tags=["verifications"])


async def _read_upload(file: UploadFile) -> bytes:
    data = await file.read(MAX_FILE_BYTES + 1)
    if len(data) > MAX_FILE_BYTES:
        raise AppError("FILE_TOO_LARGE", "File is larger than 5 MB", 413)
    return data


@router.post("/{kind}/upload", response_model=VerificationPublic, status_code=201)
async def upload(
    kind: str,
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Verification:
    data = await _read_upload(file)
    return upload_verification(db, user, kind, data)


@router.get("/me", response_model=list[VerificationPublic])
def my_verifications(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[Verification]:
    rows = [get_verification(db, user.id, kind) for kind in KINDS]
    return [row for row in rows if row is not None]


@router.get("/{verification_id}/file")
def download_my_file(
    verification_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    verification = db.get(Verification, verification_id)
    if (
        verification is None
        or verification.user_id != user.id
        or not verification.storage_path
    ):
        raise AppError("NOT_FOUND", "Not found", 404)
    data = get_storage().read(verification.storage_path)
    log_event(
        db,
        actor_id=user.id,
        action="verification.file_downloaded",
        entity_type="verification",
        entity_id=verification.id,
    )
    db.commit()
    return Response(
        content=data,
        media_type=verification.content_type or "application/octet-stream",
        headers={"Content-Disposition": "attachment"},
    )
