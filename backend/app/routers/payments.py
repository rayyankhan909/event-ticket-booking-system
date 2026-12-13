from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.payment import DemoPayment
from app.models.user import User
from app.schemas.payment import (
    DemoPaymentConfirmRequest,
    DemoPaymentInitiateRequest,
    DemoPaymentResponse,
)
from app.services.payment_service import (
    confirm_demo_payment,
    get_demo_payment_for_user,
    initiate_demo_payment,
)

router = APIRouter(prefix="/api/payments/demo", tags=["Demo Payments"])


@router.post(
    "/initiate",
    response_model=DemoPaymentResponse,
    status_code=status.HTTP_201_CREATED,
)
def initiate_demo_payment_endpoint(
    payload: DemoPaymentInitiateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DemoPayment:
    return initiate_demo_payment(
        db,
        user_id=current_user.id,
        event_id=payload.event_id,
        ticket_count=payload.tickets,
        seat_ids=payload.seat_ids,
    )


@router.get(
    "/{transaction_id}",
    response_model=DemoPaymentResponse,
    status_code=status.HTTP_200_OK,
)
def get_demo_payment_endpoint(
    transaction_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DemoPayment:
    return get_demo_payment_for_user(
        db,
        transaction_id=transaction_id,
        user_id=current_user.id,
    )


@router.post(
    "/{transaction_id}/confirm",
    response_model=DemoPaymentResponse,
    status_code=status.HTTP_200_OK,
)
def confirm_demo_payment_endpoint(
    transaction_id: str,
    payload: DemoPaymentConfirmRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DemoPayment:
    return confirm_demo_payment(
        db,
        transaction_id=transaction_id,
        user_id=current_user.id,
        payment_method=payload.payment_method,
        idempotency_key=payload.idempotency_key,
        simulate_failure=payload.simulate_failure,
    )
