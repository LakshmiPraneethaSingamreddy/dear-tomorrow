
import os

from dotenv import load_dotenv
from openai import OpenAI

from app.schemas.capture import (
    CaptureInterpretRequest,
    CaptureInterpretation,
)

load_dotenv()


SYSTEM_PROMPT = """
You are the memory interpretation assistant for dear tomorrow.

Organize the user's sentence into exactly one of two types:

1. promise: something the user intends or has committed to do later.
2. activity: something the user has already completed.

Rules:
- Preserve the user's intended meaning.
- Write a concise, clear title.
- Extract a person's name only when explicitly mentioned.
- Use the supplied current date and timezone to interpret relative dates.
- Return dates in YYYY-MM-DD format.
- Do not invent missing dates, people, details, or recurrence.
- If no date is mentioned, return null.
- Do not assume an activity happened today unless the user says so.
- Only extract recurrence when the user explicitly indicates repetition.
- If recurrence is not mentioned, all recurrence fields must be null.
- Keep additional useful context in notes.
- If the intent is genuinely unclear, set needs_clarification to true
  and provide a short clarification_question.
- Never create, update, or save a memory. Only interpret the text.
"""


def interpret_capture(
    request: CaptureInterpretRequest,
) -> CaptureInterpretation:

    api_key = os.getenv("OPENAI_API_KEY")
    model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")

    if not api_key:
        raise RuntimeError("OPENAI_API_KEY is not configured.")

    client = OpenAI(api_key=api_key)

    response = client.responses.parse(
        model=model,
        input=[
            {
                "role": "system",
                "content": SYSTEM_PROMPT,
            },
            {
                "role": "user",
                "content": (
                    f"Current date: {request.today}\n"
                    f"Timezone: {request.timezone}\n"
                    f"User's memory: {request.raw_text}"
                ),
            },
        ],
        text_format=CaptureInterpretation,
    )

    result = response.output_parsed

    if result is None:
        raise RuntimeError("The AI did not return a usable interpretation.")

    return result
