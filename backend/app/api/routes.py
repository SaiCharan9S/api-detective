"""HTTP routes for the API Detective service."""
import json

from fastapi import APIRouter, HTTPException, status

from app.core.config import settings
from app.models.analyze import AnalyzeRequest, AnalyzeResponse, AIReview
from app.models.openapi import (
    EndpointAnalysis,
    OpenApiScanRequest,
    SpecScanResponse,
    SpecSummary,
)
from app.services.ai_review import generate_ai_review, generate_api_review
from app.services.analyzer import analyze_url
from app.services.openapi_analyzer import analyze_endpoints
from app.services.openapi_parser import SpecError, detect_version, parse_spec
from app.services.openapi_summary import summarize

router = APIRouter()


@router.post("/analyze", response_model=AnalyzeResponse)
async def analyze(payload: AnalyzeRequest) -> AnalyzeResponse:
    """Analyze the provided API URL and return response metadata."""
    try:
        return await analyze_url(str(payload.url))
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except Exception as exc:  # pragma: no cover - defensive guard
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unexpected error: {exc}",
        ) from exc


@router.post("/scan-spec", response_model=SpecScanResponse)
async def scan_spec(payload: OpenApiScanRequest) -> SpecScanResponse:
    """Parse an OpenAPI / Swagger spec and analyze every endpoint statically."""
    raw = (payload.spec or "").strip()
    if not raw:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Spec body is empty.",
        )

    try:
        spec_dict = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid JSON: {exc.msg} (line {exc.lineno}, col {exc.colno}).",
        ) from exc

    try:
        parsed = parse_spec(spec_dict)
    except SpecError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    version = detect_version(spec_dict)

    # Apply safety cap.
    truncated = False
    endpoints_to_analyze = parsed.endpoints
    if len(parsed.endpoints) > settings.openapi_max_endpoints:
        endpoints_to_analyze = parsed.endpoints[: settings.openapi_max_endpoints]
        truncated = True

    analyses: list[EndpointAnalysis] = analyze_endpoints(endpoints_to_analyze)
    summary: SpecSummary = summarize(analyses)
    summary = summary.model_copy(update={"truncated": truncated})

    ai_review: AIReview | None = None
    try:
        ai_review = generate_api_review(
            spec_version=version,
            title=parsed.title,
            summary=summary,
            analyses=analyses,
        )
    except Exception:  # noqa: BLE001 - defensive: AI must never break the route
        ai_review = None

    return SpecScanResponse(
        version=version,
        title=parsed.title,
        api_version=parsed.api_version,
        summary=summary,
        endpoints=analyses,
        ai_review=ai_review,
    )
