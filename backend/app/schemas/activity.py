
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field


class ActivityCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    notes: str | None = None
    occurred_on: date
    source_text: str | None = None

    recurrence_interval: int | None = Field(default=None, gt=0)
    recurrence_unit: str | None = None
    recurrence_label: str | None = Field(default=None, max_length=100)


class ActivityUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    notes: str | None = None
    occurred_on: date | None = None
    source_text: str | None = None

    recurrence_interval: int | None = Field(default=None, gt=0)
    recurrence_unit: str | None = None
    recurrence_label: str | None = Field(default=None, max_length=100)


class ActivityRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    notes: str | None
    occurred_on: date
    recurrence_interval: int | None
    recurrence_unit: str | None
    recurrence_label: str | None
    created_at: datetime
    source_text: str | None
