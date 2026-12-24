
from datetime import date
from typing import Literal

from pydantic import BaseModel, Field


class CaptureInterpretRequest(BaseModel):
    raw_text: str = Field(min_length=2, max_length=2000)
    today: date
    timezone: str = "UTC"


class CaptureInterpretation(BaseModel):
    kind: Literal["promise", "activity"]
    title: str
    person: str | None
    date: date | None
    notes: str | None
    recurrence_interval: int | None
    recurrence_unit: Literal["day", "week", "month", "year"] | None
    recurrence_label: str | None
    needs_clarification: bool
    clarification_question: str | None
