import re
from typing import Annotated

from pydantic import Field, StringConstraints

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Label = Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)]
ShortText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)]
Text = Annotated[str, StringConstraints(max_length=5000)]
LongText = Annotated[str, StringConstraints(max_length=100_000)]
Id = Annotated[int, Field(gt=0)]
Money = Annotated[float, Field(ge=0, le=1e13, allow_inf_nan=False)]
PositiveMoney = Annotated[float, Field(gt=0, le=1e13, allow_inf_nan=False)]

EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def web_url(value):
    """Only http(s) links may be stored; bare domains get https://."""
    if not value:
        return None
    value = value.strip()
    if re.match(r"^https?://", value, re.IGNORECASE):
        return value
    if re.match(r"^[a-zA-Z][a-zA-Z0-9+.\-]*:", value) or value.startswith("/"):
        raise ValueError("Only http and https URLs are allowed")
    return f"https://{value}"
