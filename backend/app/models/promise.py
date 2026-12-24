
import uuid
from datetime import datetime, timezone

from sqlalchemy import Column, String, Text, Date, DateTime
from app.database import Base


class Promise(Base):
    __tablename__ = "promises"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    title = Column(String(255), nullable=False)
    person = Column(String(150), nullable=True)
    notes = Column(Text, nullable=True)

    due_date = Column(Date, nullable=True)
    source_text = Column(Text, nullable=True)

    status = Column(String(20), nullable=False, default="open")

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )

    completed_at = Column(DateTime(timezone=True), nullable=True)
