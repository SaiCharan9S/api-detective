"""Pydantic models for the OpenAPI / Swagger spec scanner."""
from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field

from app.models.analyze import HealthIssue, SecurityInsight, QualityInsight


class SpecParameter(BaseModel):
    """Single OpenAPI parameter entry — name, location, type, etc."""

    name: str
    in_: str = Field(alias="in")
    required: bool = False
    schema_type: str | None = None
    description: str | None = None

    model_config = {"populate_by_name": True}


class ParsedEndpoint(BaseModel):
    """A single operation extracted from the spec."""

    method: str
    path: str
    operation_id: str | None = None
    summary: str | None = None
    description: str | None = None
    tags: list[str] = Field(default_factory=list)
    parameters: list[SpecParameter] = Field(default_factory=list)
    responses: dict[str, str] = Field(default_factory=dict)  # status code → description
    declared_status: int | None = None  # 200/201/204 from the spec
    security_required: bool = False
    request_body_description: str | None = None


class ParsedSpec(BaseModel):
    """The full spec, normalized to a common shape."""

    version: str
    title: str
    api_version: str | None = None
    base_url: str | None = None
    endpoints: list[ParsedEndpoint]


class SpecSummary(BaseModel):
    """Aggregate counts and averages for the dashboard header."""

    total_endpoints: int
    healthy: int
    warnings: int
    critical: int
    average_health: float
    tag_breakdown: dict[str, int] = Field(default_factory=dict)
    truncated: bool = False


class EndpointAnalysis(BaseModel):
    """A parsed endpoint enriched with analyzer scores and findings.

    This is the per-endpoint object returned by the dashboard and also
    fed into the AI review prompt.
    """

    method: str
    path: str
    operation_id: str | None = None
    summary: str | None = None
    description: str | None = None
    tags: list[str] = Field(default_factory=list)
    parameters: list[SpecParameter] = Field(default_factory=list)
    responses: dict[str, str] = Field(default_factory=dict)
    health_score: int
    security_score: int
    quality_score: int
    status: str  # "healthy" | "warning" | "critical"
    issues: list[HealthIssue] = Field(default_factory=list)
    # Optional sub-objects so the dashboard can reuse the existing
    # SecuritySection / QualitySection components.
    security: SecurityInsight | None = None
    quality: QualityInsight | None = None


class OpenApiScanRequest(BaseModel):
    """Incoming request body for the /scan-spec endpoint."""

    spec: str = Field(..., description="Raw OpenAPI/Swagger JSON text.")


class SpecScanResponse(BaseModel):
    """Response payload for the /scan-spec endpoint."""

    version: str
    title: str
    api_version: str | None = None
    summary: SpecSummary
    endpoints: list[EndpointAnalysis]
    # The API-wide AI review. None when Ollama is unavailable / model missing.
    ai_review: Any | None = None


# --- Phase 8: API Test Generator --------------------------------------------


class TestCase(BaseModel):
    """A single abstract test case in the plan."""

    name: str
    category: str  # "positive" | "negative" | "boundary" | "security" | "performance" | "authentication"
    description: str
    expected_status: int | None = None
    # Optional render-time hint: small dict with method/url/headers/params/body
    # for the case. Only the renderers consume this; the UI uses the abstract
    # fields above.
    request_hint: dict[str, Any] = Field(default_factory=dict)


class TestPlan(BaseModel):
    """The 7-case test plan for one endpoint."""

    endpoint_method: str
    endpoint_path: str
    operation_id: str | None = None
    cases: list[TestCase]


class GeneratedFile(BaseModel):
    """A single rendered test artifact."""

    format: str  # "pytest" | "postman" | "jest" | "restassured"
    filename: str
    language: str  # "python" | "json" | "javascript" | "java"
    content: str


class TestGenerationResponse(BaseModel):
    """Response payload for the /generate-tests endpoint."""

    plan: TestPlan
    files: list[GeneratedFile]


class TestGenerationRequest(BaseModel):
    """Incoming request body for the /generate-tests endpoint.

    The endpoint payload is sent as a JSON object that matches the shape of
    ``ParsedEndpoint`` (the dashboard already has it in this form).
    """

    endpoint: dict[str, Any] = Field(
        ..., description="The parsed endpoint as a JSON object."
    )
