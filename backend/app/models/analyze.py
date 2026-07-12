"""Pydantic models for the analyze endpoint."""
from __future__ import annotations

from enum import Enum
from typing import Any

from pydantic import BaseModel, Field, HttpUrl


class AnalyzeRequest(BaseModel):
    """Incoming request body for the analyze endpoint."""

    url: HttpUrl = Field(..., description="The API URL to analyze.")


class ErrorDetail(BaseModel):
    """Error detail payload."""

    message: str
    type: str | None = None


class Severity(str, Enum):
    """Issue severity buckets surfaced to the UI."""

    LOW = "Low"
    MEDIUM = "Medium"
    HIGH = "High"


class PerformanceInsight(BaseModel):
    """Speed + size summary for the analyzed request."""

    response_time_ms: float
    response_size: int
    performance_score: int = Field(..., ge=0, le=100)


class HeadersInsight(BaseModel):
    """Subset of HTTP-header analysis currently exposed to the UI."""

    missing_headers: list[str] = Field(default_factory=list)


class ResponseInsight(BaseModel):
    """Shape-of-body summary."""

    is_json: bool
    is_empty: bool
    response_size_kb: float


class EndpointInfo(BaseModel):
    """High-level endpoint facts."""

    redirected: bool
    status_code: int


class HealthIssue(BaseModel):
    """Single inspector finding."""

    severity: Severity
    title: str
    description: str


class CorsInsight(BaseModel):
    """CORS-related header presence.

    Only the *key names* are reported, never their values, so the inspector
    can safely be used against third-party endpoints.
    """

    allow_origin: str | None = None
    allow_methods: str | None = None
    allow_headers: str | None = None
    allow_credentials: str | None = None
    expose_headers: str | None = None
    max_age: str | None = None


class SecurityInsight(BaseModel):
    """Security posture summary for the analyzed endpoint.

    Only the *names* of sensitive / leaky keys are returned, never the
    underlying values, to keep the inspector safe to use against any
    third-party API.
    """

    score: int = Field(..., ge=0, le=100)
    https: bool
    missing_headers: list[str] = Field(default_factory=list)
    cors: CorsInsight = Field(default_factory=CorsInsight)
    technology_leaks: list[str] = Field(default_factory=list)
    sensitive_fields: list[str] = Field(default_factory=list)
    authentication: bool = False
    issues: list[HealthIssue] = Field(default_factory=list)


class PaginationInsight(BaseModel):
    """Pagination indicators detected in the response body.

    Only the *names* of detected fields are returned.
    """

    has_pagination: bool = False
    detected_fields: list[str] = Field(default_factory=list)
    style: str | None = None  # e.g. "offset/limit", "page-based", "cursor"


class NamingInsight(BaseModel):
    """Field-naming convention consistency."""

    style: str | None = None  # "snake_case", "camelCase", "kebab-case" or null
    consistent: bool = True
    total_fields: int = 0


class ValidationInsight(BaseModel):
    """Validation hints: error lists, field-error maps, etc."""

    has_validation: bool = False
    detected_fields: list[str] = Field(default_factory=list)


class DuplicateFieldInsight(BaseModel):
    """Detection of duplicate / suspicious / null-only fields in the payload."""

    empty_objects: int = 0
    empty_arrays: int = 0
    null_fields: int = 0
    duplicate_keys: list[str] = Field(default_factory=list)


class StatusCodeInsight(BaseModel):
    """Status-code analysis."""

    status_code: int
    category: str  # "success" | "redirect" | "client_error" | "server_error" | "info" | "unreachable"
    appropriate: bool = True
    note: str | None = None


class ErrorStructureInsight(BaseModel):
    """Whether the error body uses a consistent schema.

    Only the *names* of fields present are reported; values are not stored.
    """

    is_error: bool
    present_fields: list[str] = Field(default_factory=list)
    expected_fields: list[str] = Field(default_factory=list)
    consistent: bool = True


class QualityInsight(BaseModel):
    """API design quality summary for the analyzed endpoint."""

    score: int = Field(..., ge=0, le=100)
    pagination: PaginationInsight = Field(default_factory=PaginationInsight)
    naming: NamingInsight = Field(default_factory=NamingInsight)
    validation: ValidationInsight = Field(default_factory=ValidationInsight)
    duplicates: DuplicateFieldInsight = Field(default_factory=DuplicateFieldInsight)
    status_code: StatusCodeInsight | None = None
    error_structure: ErrorStructureInsight | None = None
    issues: list[HealthIssue] = Field(default_factory=list)


class AIReview(BaseModel):
    """AI-generated review of the analyzed endpoint.

    All fields are lists of *strings* the model produced from the inspector
    findings. When the AI service is unavailable the entire ``ai_review`` is
    ``None`` and the frontend renders a fallback panel.
    """

    summary: str = ""
    strengths: list[str] = Field(default_factory=list)
    weaknesses: list[str] = Field(default_factory=list)
    recommendations: list[str] = Field(default_factory=list)
    priority_fixes: list[str] = Field(default_factory=list)


class AnalyzeResponse(BaseModel):
    """Response payload returned by the analyze endpoint.

    Phase 1 fields are unchanged. Phase 2 adds inspector sections that the
    frontend renders as separate cards. All Phase 2 fields default to safe
    empties so older clients still receive a valid response.
    """

    # Allow populating the model from the spec's `endpoint` JSON key while
    # keeping a descriptive Python attribute name (`endpoint_info`).
    model_config = {"populate_by_name": True}

    # --- Phase 1: raw capture ---
    status_code: int
    response_time_ms: float
    headers: dict[str, str]
    body: Any
    content_type: str
    response_size: int
    error: ErrorDetail | None = None

    # --- Phase 2: inspector output ---
    performance: PerformanceInsight | None = None
    headers_insight: HeadersInsight | None = None
    response_insight: ResponseInsight | None = None
    endpoint_info: EndpointInfo | None = Field(default=None, alias="endpoint")
    health_score: int | None = None
    issues: list[HealthIssue] = Field(default_factory=list)
    security: SecurityInsight | None = None
    quality: QualityInsight | None = None
    ai_review: AIReview | None = None
