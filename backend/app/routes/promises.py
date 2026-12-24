
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.promise import Promise
from app.schemas.promise import (
    PromiseCreate,
    PromiseUpdate,
    PromiseRead,
)

router = APIRouter(prefix="/api/promises", tags=["Promises"])


@router.post("/", response_model=PromiseRead, status_code=status.HTTP_201_CREATED)
def create_promise(data: PromiseCreate, db: Session = Depends(get_db)):
    promise = Promise(**data.model_dump())

    db.add(promise)
    db.commit()
    db.refresh(promise)

    return promise


@router.get("/", response_model=list[PromiseRead])
def get_promises(db: Session = Depends(get_db)):
    return db.query(Promise).order_by(Promise.created_at.desc()).all()


@router.get("/{promise_id}", response_model=PromiseRead)
def get_promise(promise_id: str, db: Session = Depends(get_db)):
    promise = db.query(Promise).filter(Promise.id == promise_id).first()

    if not promise:
        raise HTTPException(status_code=404, detail="Promise not found")

    return promise


@router.patch("/{promise_id}", response_model=PromiseRead)
def update_promise(
    promise_id: str,
    data: PromiseUpdate,
    db: Session = Depends(get_db),
):
    promise = db.query(Promise).filter(Promise.id == promise_id).first()

    if not promise:
        raise HTTPException(status_code=404, detail="Promise not found")

    updates = data.model_dump(exclude_unset=True)

    if updates.get("status") == "completed":
        promise.completed_at = datetime.now(timezone.utc)
    elif updates.get("status") in ("open", "cancelled"):
        promise.completed_at = None

    for field, value in updates.items():
        setattr(promise, field, value)

    db.commit()
    db.refresh(promise)

    return promise


@router.delete("/{promise_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_promise(promise_id: str, db: Session = Depends(get_db)):
    promise = db.query(Promise).filter(Promise.id == promise_id).first()

    if not promise:
        raise HTTPException(status_code=404, detail="Promise not found")

    db.delete(promise)
    db.commit()
