"""Phase 2: inspect an analyzed API response and produce health insights."""
from __future__ import annotations

from typing import Iterable

from app.models.analyze import (
    AIReview,
    AnalyzeResponse,
    EndpointInfo,
    HealthIssue,
    HeadersInsight,
    PerformanceInsight,
    QualityInsight,
    ResponseInsight,
    SecurityInsight,
    Severity,
)
from app.services.ai_review import generate_ai_review
from app.services.quality import analyze_quality
from app.services.security import analyze_security


# Headers we expect on a healthy, well-behaved public API.
RECOMMENDED_HEADERS: tuple[str, ...] = (
    "cache-control",
    "etag",
    "content-type",
    "x-content-type-options",
    "x-frame-options",
    "strict-transport-security",
)


def _header_keys(headers: dict[str, str]) -> set[str]:
    """Lower-cased header names for case-insensitive lookup."""
    return {key.lower() for key in headers.keys()}


def _compute_performance(response: AnalyzeResponse) -> PerformanceInsight:
    """Score speed and payload size into a single 0-100 metric."""
    time_ms = max(response.response_time_ms, 0.0)
    size = max(response.response_size, 0)

    # Speed: 0ms -> 100, 1500ms+ -> 0, linear in between.
    speed_score = max(0.0, 100.0 - (time_ms / 1500.0) * 100.0)

    # Size: 0B -> 100, 1MB+ -> 0, linear in between.
    size_score = max(0.0, 100.0 - (size / (1024 * 1024)) * 100.0)

    score = round((speed_score * 0.6) + (size_score * 0.4), 1)
    return PerformanceInsight(
        response_time_ms=round(time_ms, 2),
        response_size=size,
        performance_score=int(round(score)),
    )


def _compute_headers_insight(response: AnalyzeResponse) -> HeadersInsight:
    """Identify recommended headers that are missing from the response."""
    present = _header_keys(response.headers)
    missing = [
        name
        for name in RECOMMENDED_HEADERS
        if name not in present
    ]
    # Preserve the canonical casing used in RECOMMENDED_HEADERS.
    return HeadersInsight(missing_headers=missing)


def _compute_response_insight(response: AnalyzeResponse) -> ResponseInsight:
    """Summarize the body — JSON? Empty? How big in KB?"""
    is_json = "json" in response.content_type.lower()
    body = response.body
    is_empty = body in (None, "", b"") or response.response_size == 0
    size_kb = round(response.response_size / 1024.0, 2)
    return ResponseInsight(
        is_json=is_json,
        is_empty=is_empty,
        response_size_kb=size_kb,
    )


def _compute_endpoint_info(response: AnalyzeResponse) -> EndpointInfo:
    """Capture high-level endpoint facts: status code and any redirect."""
    redirected = 300 <= response.status_code < 400
    return EndpointInfo(
        redirected=redirected,
        status_code=response.status_code,
    )


def _issues_from_findings(
    perf: PerformanceInsight,
    headers_insight: HeadersInsight,
    response_insight: ResponseInsight,
    endpoint: EndpointInfo,
) -> list[HealthIssue]:
    """Translate the raw insights into user-facing issues with severity."""
    issues: list[HealthIssue] = []

    # --- Performance issues ---
    if perf.response_time_ms > 1500:
        issues.append(
            HealthIssue(
                severity=Severity.HIGH,
                title="Slow response time",
                description=(
                    f"Endpoint took {perf.response_time_ms:.0f} ms to respond. "
                    "Consider caching, a CDN, or trimming upstream work."
                ),
            )
        )
    elif perf.response_time_ms > 700:
        issues.append(
            HealthIssue(
                severity=Severity.MEDIUM,
                title="Response time is above average",
                description=(
                    f"Endpoint took {perf.response_time_ms:.0f} ms. "
                    "Profile server-side work or add caching to improve."
                ),
            )
        )

    if perf.response_size > 1 * 1024 * 1024:
        issues.append(
            HealthIssue(
                severity=Severity.MEDIUM,
                title="Large response payload",
                description=(
                    f"Response is {perf.response_size / (1024 * 1024):.1f} MB. "
                    "Consider pagination, field filtering, or compression."
                ),
            )
        )

    # --- Header issues ---
    for missing in headers_insight.missing_headers:
        title, description = _describe_missing_header(missing)
        severity = _severity_for_missing_header(missing)
        issues.append(
            HealthIssue(
                severity=severity,
                title=title,
                description=description,
            )
        )

    # --- Response shape issues ---
    if not response_insight.is_json and response_insight.response_size_kb > 0:
        issues.append(
            HealthIssue(
                severity=Severity.LOW,
                title="Non-JSON response",
                description=(
                    f"Content-Type is '{response_insight and endpoint.status_code and 'unknown' or 'unknown'}'. "
                    "Most public APIs return JSON — verify this is intentional."
                ),
            )
        )

    if response_insight.is_empty and endpoint.status_code >= 200 and endpoint.status_code < 300:
        issues.append(
            HealthIssue(
                severity=Severity.MEDIUM,
                title="Empty response body",
                description=(
                    "Request succeeded but the body is empty. "
                    "Confirm the endpoint is expected to return data."
                ),
            )
        )

    # --- Endpoint / status issues ---
    if endpoint.status_code == 0:
        issues.append(
            HealthIssue(
                severity=Severity.HIGH,
                title="Endpoint unreachable",
                description="The analyzer could not reach the endpoint at all.",
            )
        )
    elif endpoint.status_code >= 500:
        issues.append(
            HealthIssue(
                severity=Severity.HIGH,
                title="Server error response",
                description=f"Endpoint returned HTTP {endpoint.status_code}.",
            )
        )
    elif endpoint.status_code >= 400:
        issues.append(
            HealthIssue(
                severity=Severity.MEDIUM,
                title="Client error response",
                description=f"Endpoint returned HTTP {endpoint.status_code}.",
            )
        )

    return issues


def _describe_missing_header(name: str) -> tuple[str, str]:
    """Map a missing recommended header to (title, description)."""
    descriptions: dict[str, tuple[str, str]] = {
        "cache-control": (
            "Missing Cache-Control header",
            "Caching header not present — clients cannot efficiently cache responses.",
        ),
        "etag": (
            "Missing ETag header",
            "ETag is not set — conditional requests and revalidation cannot work.",
        ),
        "content-type": (
            "Missing Content-Type header",
            "Response has no Content-Type, forcing clients to guess the body format.",
        ),
        "x-content-type-options": (
            "Missing X-Content-Type-Options header",
            "Security header that prevents MIME-sniffing attacks is absent.",
        ),
        "x-frame-options": (
            "Missing X-Frame-Options header",
            "Clickjacking protection header is not set.",
        ),
        "strict-transport-security": (
            "Missing Strict-Transport-Security header",
            "HSTS is not enabled — downgrade attacks on HTTPS are possible.",
        ),
    }
    return descriptions.get(
        name,
        (f"Missing {name} header", f"The recommended '{name}' header is not present."),
    )


def _severity_for_missing_header(name: str) -> Severity:
    """Security headers get higher severity than pure-performance ones."""
    security_headers = {
        "x-content-type-options",
        "x-frame-options",
        "strict-transport-security",
    }
    if name in security_headers:
        return Severity.MEDIUM
    return Severity.LOW


def _score_from_insights(
    perf: PerformanceInsight,
    issues: Iterable[HealthIssue],
) -> int:
    """Combine the performance score with an issue-based penalty into one health score."""
    penalty = 0
    for issue in issues:
        if issue.severity == Severity.HIGH:
            penalty += 25
        elif issue.severity == Severity.MEDIUM:
            penalty += 12
        else:
            penalty += 5
    raw = perf.performance_score - penalty
    return int(round(max(0, min(100, raw))))


def inspect_response(
    response: AnalyzeResponse,
    *,
    url: str = "",
    include_ai: bool = True,
) -> AnalyzeResponse:
    """Return ``response`` enriched with the Phase 2 inspector fields.

    The original fields are kept untouched so the existing UI keeps working.
    When ``include_ai`` is False the per-response Ollama call is skipped; this
    is used by the OpenAPI scanner which runs the inspector once per endpoint
    and issues a single API-wide AI review at the end.
    """
    performance = _compute_performance(response)
    headers_insight = _compute_headers_insight(response)
    response_insight = _compute_response_insight(response)
    endpoint_info = _compute_endpoint_info(response)
    issues = _issues_from_findings(performance, headers_insight, response_insight, endpoint_info)
    health_score = _score_from_insights(performance, issues)
    security: SecurityInsight | None = None
    quality: QualityInsight | None = None
    ai_review: AIReview | None = None
    if url:
        security = analyze_security(url=url, headers=response.headers, body=response.body)
    quality = analyze_quality(body=response.body, status_code=response.status_code)
    if include_ai:
        # AI review runs after all deterministic analyzers. It is best-effort
        # and must never break the main analysis path.
        try:
            ai_review = generate_ai_review(
                response.model_copy(
                    update={
                        "performance": performance,
                        "headers_insight": headers_insight,
                        "response_insight": response_insight,
                        "endpoint_info": endpoint_info,
                        "health_score": health_score,
                        "issues": issues,
                        "security": security,
                        "quality": quality,
                    }
                )
            )
        except Exception:  # noqa: BLE001 - defensive guard around the AI path
            ai_review = None

    # Build a new instance so we never mutate the caller's object.
    return response.model_copy(
        update={
            "performance": performance,
            "headers_insight": headers_insight,
            "response_insight": response_insight,
            "endpoint_info": endpoint_info,
            "health_score": health_score,
            "issues": issues,
            "security": security,
            "quality": quality,
            "ai_review": ai_review,
        }
    )
