from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.models.viewing import Viewing
from app.schemas.viewing import ViewingCreate, ViewingPublic, ViewingScheduleRequest
from app.services import viewing as viewing_service

router = APIRouter(tags=["viewings"])


@router.post("/inquiries/{inquiry_id}/viewings", response_model=ViewingPublic, status_code=201)
def request_viewing(
    inquiry_id: int,
    payload: ViewingCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Viewing:
    return viewing_service.request_viewing(
        db, inquiry_id, user, payload.requested_time, payload.note
    )


@router.get("/inquiries/{inquiry_id}/viewings", response_model=list[ViewingPublic])
def list_viewings(
    inquiry_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Viewing]:
    return viewing_service.list_viewings(db, inquiry_id, user)


@router.post("/viewings/{viewing_id}/schedule", response_model=ViewingPublic)
def schedule_viewing(
    viewing_id: int,
    payload: ViewingScheduleRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Viewing:
    return viewing_service.schedule_viewing(db, viewing_id, user, payload.scheduled_time)


@router.post("/viewings/{viewing_id}/complete", response_model=ViewingPublic)
def complete_viewing(
    viewing_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Viewing:
    return viewing_service.complete_viewing(db, viewing_id, user)


@router.post("/viewings/{viewing_id}/cancel", response_model=ViewingPublic)
def cancel_viewing(
    viewing_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Viewing:
    return viewing_service.cancel_viewing(db, viewing_id, user)
