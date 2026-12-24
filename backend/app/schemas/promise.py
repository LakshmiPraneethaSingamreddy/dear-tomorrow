
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class PromiseCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    person: str | None = Field(default=None, max_length=150)
    notes: str | None = None
    due_date: date | None = None
    source_text: str | None = None


class PromiseUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    person: str | None = Field(default=None, max_length=150)
    notes: str | None = None
    due_date: date | None = None
    status: Literal["open", "completed", "cancelled"] | None = None
    source_text: str | None = None


class PromiseRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    person: str | None
    notes: str | None
    due_date: date | None
    status: str
    created_at: datetime
    completed_at: datetime | None
    source_text: str | None
