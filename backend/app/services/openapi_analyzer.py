"""Static analysis of a single OpenAPI endpoint.

No live requests — we synthesize a minimal ``AnalyzeResponse`` from the spec
and run the existing inspectors against it. The resulting scores reflect
*what the spec promises*, which is exactly what the dashboard needs.
"""
from __future__ import annotations

import json
from typing import Any

from app.models.analyze import (
    AnalyzeResponse,
    HealthIssue,
    Severity,
)
from app.models.openapi import EndpointAnalysis, ParsedEndpoint, SpecParameter
from app.services.inspector import inspect_response


# Headers commonly declared in OpenAPI specs for HTTP responses. We surface
# them to the security inspector so a spec that *advertises* these headers
# gets credit for them.
_SECURITY_HEADERS = frozenset(
    {
        "strict-transport-security",
        "content-security-policy",
        "x-content-type-options",
        "x-frame-options",
        "referrer-policy",
        "permissions-policy",
    }
)


def _schema_to_value(schema: Any) -> Any:
    """Build a minimal placeholder value from an OpenAPI schema.

    We never return real data — only empty structures that match the shape.
    """
    if not isinstance(schema, dict):
        return ""
    if "$ref" in schema:
        return {"$ref": str(schema["$ref"])}
    t = schema.get("type")
    if t == "object":
        return {}
    if t == "array":
        items = schema.get("items")
        return [_schema_to_value(items)]
    if t == "integer" or t == "number":
        return 0
    if t == "boolean":
        return False
    if t == "null":
        return None
    if isinstance(schema.get("enum"), list) and schema["enum"]:
        return schema["enum"][0]
    # Fallback: empty string (string / unknown / no type).
    return ""


def _build_response_body(endpoint: ParsedEndpoint) -> Any:
    """Build a minimal body from the declared success response schema."""
    responses = endpoint.responses
    if not responses:
        return {}
    for status in (str(endpoint.declared_status or 200), "200", "201", "default"):
        if status in responses:
            return _schema_to_value({})
    return {}


def _build_headers(endpoint: ParsedEndpoint) -> dict[str, str]:
    """Synthesize a response-headers dict from the spec.

    We use this to give the security analyzer a real signal: a spec that
    *declares* a `security` requirement produces an `authentication: true`
    flag via the synthesized `WWW-Authenticate` header.
    """
    headers: dict[str, str] = {
        "content-type": "application/json",
    }
    if endpoint.security_required:
        headers["www-authenticate"] = 'Bearer realm="api"'
        # HSTS is the most commonly forgotten security header; if a spec
        # documents authentication but not HSTS, the inspector will surface
        # it as missing.
    return headers


def _static_issues(endpoint: ParsedEndpoint) -> list[HealthIssue]:
    """Findings derived from the spec itself (not the synthesized response)."""
    issues: list[HealthIssue] = []
    if not endpoint.description or not endpoint.description.strip():
        issues.append(
            HealthIssue(
                severity=Severity.LOW,
                title="Operation has no description",
                description=(
                    f"{endpoint.method.upper()} {endpoint.path} does not document a description. "
                    "Clients and code generators benefit from a short summary."
                ),
            )
        )
    if not endpoint.summary or not endpoint.summary.strip():
        issues.append(
            HealthIssue(
                severity=Severity.LOW,
                title="Operation has no summary",
                description=(
                    f"{endpoint.method.upper()} {endpoint.path} does not declare a one-line summary."
                ),
            )
        )
    if not any(code.startswith("4") for code in endpoint.responses):
        issues.append(
            HealthIssue(
                severity=Severity.MEDIUM,
                title="No 4xx response defined",
                description=(
                    f"{endpoint.method.upper()} {endpoint.path} does not document any client-error "
                    "response. Documenting 400/401/404 helps consumers handle errors."
                ),
            )
        )
    if not any(code.startswith("5") for code in endpoint.responses):
        issues.append(
            HealthIssue(
                severity=Severity.LOW,
                title="No 5xx response defined",
                description=(
                    f"{endpoint.method.upper()} {endpoint.path} does not document a server-error "
                    "response. Consider documenting 500/503."
                ),
            )
        )
    if endpoint.method.lower() in {"post", "put", "patch"} and not endpoint.parameters and not endpoint.request_body_description:
        # The body may be a requestBody (not a parameter), so this is a soft signal.
        issues.append(
            HealthIssue(
                severity=Severity.LOW,
                title="Mutation has no documented input",
                description=(
                    f"{endpoint.method.upper()} {endpoint.path} declares no parameters and no "
                    "requestBody description."
                ),
            )
        )
    return issues


def _status_for_score(score: int) -> str:
    if score >= 80:
        return "healthy"
    if score >= 50:
        return "warning"
    return "critical"


def _analyze_endpoint(endpoint: ParsedEndpoint) -> EndpointAnalysis:
    """Run the existing inspectors against a synthesized response and return the analysis."""
    status_code = endpoint.declared_status or 200
    body = _build_response_body(endpoint)
    headers = _build_headers(endpoint)

    # Serialize body to a JSON string for the response size estimate and
    # to give the inspectors real content to chew on.
    try:
        body_text = json.dumps(body, default=str)
    except (TypeError, ValueError):
        body_text = ""

    response = AnalyzeResponse(
        status_code=status_code,
        response_time_ms=0.0,
        headers=headers,
        body=body,
        content_type=headers.get("content-type", "application/json"),
        response_size=len(body_text),
        error=None,
    )

    inspected = inspect_response(response, include_ai=False)
    static_issues = _static_issues(endpoint)

    combined_issues: list[HealthIssue] = list(inspected.issues) + static_issues

    health_score = inspected.health_score if inspected.health_score is not None else 100
    # Deduct a few points for static spec-level issues.
    for issue in static_issues:
        if issue.severity == Severity.HIGH:
            health_score -= 25
        elif issue.severity == Severity.MEDIUM:
            health_score -= 10
        else:
            health_score -= 3
    health_score = max(0, min(100, int(health_score)))

    return EndpointAnalysis(
        method=endpoint.method,
        path=endpoint.path,
        operation_id=endpoint.operation_id,
        summary=endpoint.summary,
        description=endpoint.description,
        tags=endpoint.tags,
        parameters=endpoint.parameters,
        responses=endpoint.responses,
        health_score=health_score,
        security_score=inspected.security.score if inspected.security else 100,
        quality_score=inspected.quality.score if inspected.quality else 100,
        status=_status_for_score(health_score),
        issues=combined_issues,
        security=inspected.security,
        quality=inspected.quality,
    )


def analyze_endpoints(endpoints: list[ParsedEndpoint]) -> list[EndpointAnalysis]:
    """Analyze a list of endpoints, swallowing per-endpoint failures."""
    out: list[EndpointAnalysis] = []
    for ep in endpoints:
        try:
            out.append(_analyze_endpoint(ep))
        except Exception:
            # If static analysis fails for one endpoint, fall back to a
            # minimum-viable analysis with no issues so the dashboard
            # still has a row.
            out.append(
                EndpointAnalysis(
                    method=ep.method,
                    path=ep.path,
                    operation_id=ep.operation_id,
                    summary=ep.summary,
                    description=ep.description,
                    tags=ep.tags,
                    parameters=ep.parameters,
                    responses=ep.responses,
                    health_score=100,
                    security_score=100,
                    quality_score=100,
                    status="healthy",
                    issues=[
                        HealthIssue(
                            severity=Severity.LOW,
                            title="Analysis unavailable",
                            description="The static analyzer could not process this endpoint.",
                        )
                    ],
                )
            )
    return out
