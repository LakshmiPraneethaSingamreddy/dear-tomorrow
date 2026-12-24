
import logging

from fastapi import APIRouter, HTTPException

from app.schemas.capture import (
    CaptureInterpretRequest,
    CaptureInterpretation,
)
from app.services.ai_capture import interpret_capture

router = APIRouter(prefix="/api/capture", tags=["Capture"])

logger = logging.getLogger(__name__)


@router.post("/interpret", response_model=CaptureInterpretation)
def interpret_memory(request: CaptureInterpretRequest):
    try:
        return interpret_capture(request)

    except RuntimeError as error:
        logger.error("Capture configuration or interpretation error: %s", error)
        raise HTTPException(
            status_code=503,
            detail="AI capture is not configured or is temporarily unavailable.",
        )

    except Exception:
        logger.exception("AI capture request failed")
        raise HTTPException(
            status_code=502,
            detail="Could not interpret this memory. Please try again.",
        )
