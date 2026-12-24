
import uuid
from datetime import datetime, timezone

from sqlalchemy import Column, String, Text, Date, DateTime, Integer
from app.database import Base


class Activity(Base):
    __tablename__ = "activities"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    title = Column(String(255), nullable=False)
    notes = Column(Text, nullable=True)
    source_text = Column(Text, nullable=True)

    occurred_on = Column(Date, nullable=False)

    recurrence_interval = Column(Integer, nullable=True)
    recurrence_unit = Column(String(20), nullable=True)
    recurrence_label = Column(String(100), nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )
