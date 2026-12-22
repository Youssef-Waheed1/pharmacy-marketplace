from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.inquiry import Deal
from app.models.user import User
from app.schemas.deal import DealPublic, DealTransitionRequest
from app.services import deal as deal_service

router = APIRouter(prefix="/deals", tags=["deals"])


@router.get("/{deal_id}", response_model=DealPublic)
def get_deal(
    deal_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Deal:
    deal = deal_service.get_deal(db, deal_id)
    return deal_service.get_deal_for_actor(db, deal, user)


@router.post("/{deal_id}/transition", response_model=DealPublic)
def transition_deal(
    deal_id: int,
    payload: DealTransitionRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Deal:
    return deal_service.advance_deal(db, deal_id, user, payload.to)


@router.post("/{deal_id}/cancel", response_model=DealPublic)
def cancel_deal(
    deal_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Deal:
    return deal_service.cancel_deal(db, deal_id, user)
