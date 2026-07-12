"""Pydantic models for the analyze endpoint."""
from pydantic import BaseModel, Field, HttpUrl


class AnalyzeRequest(BaseModel):
    """Incoming request body for the analyze endpoint."""

    url: HttpUrl = Field(..., description="The API URL to analyze.")


class ErrorDetail(BaseModel):
    """Error detail payload."""

    message: str
    type: str | None = None


class AnalyzeResponse(BaseModel):
    """Response payload returned by the analyze endpoint."""

    status_code: int
    response_time_ms: float
    headers: dict[str, str]
    body: object
    content_type: str
    response_size: int
    error: ErrorDetail | None = None
