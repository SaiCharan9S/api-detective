"""Security-focused inspection of an analyzed API response."""
from __future__ import annotations

from typing import Any, Iterable, Mapping
from urllib.parse import urlparse

from app.models.analyze import (
    CorsInsight,
    HealthIssue,
    SecurityInsight,
    Severity,
)


# Security-related headers we want present on a public API. The list intentionally
# overlaps with the general "recommended headers" set but is curated for
# *security* specifically.
SECURITY_HEADERS: tuple[str, ...] = (
    "strict-transport-security",
    "content-security-policy",
    "x-content-type-options",
    "x-frame-options",
    "referrer-policy",
    "permissions-policy",
)

# Headers that, when present, leak technology fingerprints. We report the
# header *name* (never the value) so the inspector can be used against any
# third-party endpoint.
TECHNOLOGY_LEAK_HEADERS: tuple[str, ...] = (
    "server",
    "x-powered-by",
    "x-aspnet-version",
    "x-aspnetmvc-version",
    "x-runtime",
    "x-generator",
    "x-application-context",
    "via",
)

# Field names that look like they carry sensitive data. The comparison is
# case-insensitive and we only ever report the *key*, never the value.
SENSITIVE_FIELD_NAMES: tuple[str, ...] = (
    "password",
    "passwd",
    "pwd",
    "secret",
    "api_key",
    "apikey",
    "api-key",
    "access_token",
    "refresh_token",
    "authorization",
    "auth",
    "token",
    "private_key",
    "privatekey",
    "client_secret",
    "credit_card",
    "creditcard",
    "card_number",
    "cvv",
    "ssn",
    "social_security",
    "tax_id",
)


def _lower_keys(headers: Mapping[str, str]) -> dict[str, str]:
    """Return a new dict with lower-cased keys for case-insensitive lookup."""
    return {k.lower(): v for k, v in headers.items()}


def _missing_security_headers(headers: Mapping[str, str]) -> list[str]:
    present = set(_lower_keys(headers).keys())
    return [h for h in SECURITY_HEADERS if h not in present]


def _detect_cors(headers: Mapping[str, str]) -> CorsInsight:
    """Extract CORS-related header *names* (values kept opaque)."""
    lower = _lower_keys(headers)
    # Only report whether each header is present (the spec says "key names").
    return CorsInsight(
        allow_origin="access-control-allow-origin" if "access-control-allow-origin" in lower else None,
        allow_methods=(
            "access-control-allow-methods" if "access-control-allow-methods" in lower else None
        ),
        allow_headers=(
            "access-control-allow-headers" if "access-control-allow-headers" in lower else None
        ),
        allow_credentials=(
            "access-control-allow-credentials"
            if "access-control-allow-credentials" in lower
            else None
        ),
        expose_headers=(
            "access-control-expose-headers"
            if "access-control-expose-headers" in lower
            else None
        ),
        max_age="access-control-max-age" if "access-control-max-age" in lower else None,
    )


def _detect_tech_leaks(headers: Mapping[str, str]) -> list[str]:
    present = set(_lower_keys(headers).keys())
    return [h for h in TECHNOLOGY_LEAK_HEADERS if h in present]


def _walk_keys(value: Any, path: str = "", out: set[str] | None = None) -> set[str]:
    """Recursively collect all *key names* in a JSON-ish body. Values are not stored."""
    if out is None:
        out = set()
    if isinstance(value, dict):
        for k, v in value.items():
            key = str(k)
            full = f"{path}.{key}" if path else key
            out.add(full)
            _walk_keys(v, full, out)
    elif isinstance(value, list):
        for item in value:
            _walk_keys(item, path, out)
    return out


def _detect_sensitive_fields(body: Any) -> list[str]:
    """Return the *names* (not values) of fields that look sensitive."""
    if body is None:
        return []
    keys = _walk_keys(body)
    sensitive: set[str] = set()
    for key in keys:
        lower = key.lower()
        for marker in SENSITIVE_FIELD_NAMES:
            if marker in lower:
                sensitive.add(key)
                break
    return sorted(sensitive)


def _detect_auth(headers: Mapping[str, str]) -> bool:
    """True if any header advertises an authentication-related capability.

    This is a *capability* check, not a credential check: we only look at
    header *names*, never their values.
    """
    lower = _lower_keys(headers)
    auth_markers = (
        "www-authenticate",
        "authorization",
        "x-auth-token",
        "x-api-key",
        "x-csrf-token",
        "set-cookie",
    )
    return any(name in lower for name in auth_markers)


def _cors_value(headers: Mapping[str, str], name: str) -> str | None:
    """Return the lower-cased value of a CORS header if present."""
    lower = {k.lower(): v for k, v in headers.items()}
    return lower.get(name)


def _build_security_issues(
    *,
    https: bool,
    missing: Iterable[str],
    cors: CorsInsight,
    tech_leaks: Iterable[str],
    sensitive_fields: Iterable[str],
    auth_present: bool,
    raw_headers: Mapping[str, str],
) -> list[HealthIssue]:
    issues: list[HealthIssue] = []

    # Transport security.
    if not https:
        issues.append(
            HealthIssue(
                severity=Severity.HIGH,
                title="Connection is not HTTPS",
                description="The URL uses plain HTTP, so traffic is unencrypted.",
            )
        )

    # Missing security headers.
    for header in missing:
        if header == "strict-transport-security":
            issues.append(
                HealthIssue(
                    severity=Severity.HIGH,
                    title="Missing HSTS header",
                    description=(
                        "Strict-Transport-Security is not set. "
                        "Downgrade attacks on HTTPS are possible."
                    ),
                )
            )
        elif header == "content-security-policy":
            issues.append(
                HealthIssue(
                    severity=Severity.MEDIUM,
                    title="Missing Content-Security-Policy header",
                    description=(
                        "CSP is not set. Injection and XSS impact is harder to limit."
                    ),
                )
            )
        elif header == "x-frame-options":
            issues.append(
                HealthIssue(
                    severity=Severity.MEDIUM,
                    title="Missing X-Frame-Options header",
                    description="Clickjacking protection header is not set.",
                )
            )
        elif header == "x-content-type-options":
            issues.append(
                HealthIssue(
                    severity=Severity.MEDIUM,
                    title="Missing X-Content-Type-Options header",
                    description="MIME-sniffing protection header is not set.",
                )
            )
        elif header == "referrer-policy":
            issues.append(
                HealthIssue(
                    severity=Severity.LOW,
                    title="Missing Referrer-Policy header",
                    description="Referrer information may leak to third parties.",
                )
            )
        elif header == "permissions-policy":
            issues.append(
                HealthIssue(
                    severity=Severity.LOW,
                    title="Missing Permissions-Policy header",
                    description="Browser feature access is not constrained.",
                )
            )
        else:
            issues.append(
                HealthIssue(
                    severity=Severity.LOW,
                    title=f"Missing {header} header",
                    description=f"The '{header}' security header is not set.",
                )
            )

    # CORS — warn on overly permissive Access-Control-Allow-Origin=*.
    acao = _cors_value(raw_headers, "access-control-allow-origin")
    if acao == "*":
        acac = _cors_value(raw_headers, "access-control-allow-credentials")
        if acac is not None:
            issues.append(
                HealthIssue(
                    severity=Severity.HIGH,
                    title="CORS allows any origin with credentials",
                    description=(
                        "Access-Control-Allow-Origin is '*' while credentials are "
                        "permitted — this is a security violation."
                    ),
                )
            )
        else:
            issues.append(
                HealthIssue(
                    severity=Severity.MEDIUM,
                    title="CORS allows any origin",
                    description="Access-Control-Allow-Origin is set to '*'.",
                )
            )

    # Technology leakage.
    if tech_leaks:
        issues.append(
            HealthIssue(
                severity=Severity.LOW,
                title="Server technology disclosed via response headers",
                description=(
                    "The response exposes headers that identify the underlying "
                    "server technology. Consider stripping them."
                ),
            )
        )

    # Sensitive fields in payload.
    if sensitive_fields:
        issues.append(
            HealthIssue(
                severity=Severity.HIGH,
                title="Sensitive data found in response body",
                description=(
                    "The response body contains fields whose names suggest "
                    "sensitive data. Verify they are intentional and protected."
                ),
            )
        )

    # Note authentication presence as a positive signal only if explicitly
    # advertised by the server. Browsers don't expose Authorization to JS so
    # we never inspect request-side auth.
    if not auth_present and https:
        issues.append(
            HealthIssue(
                severity=Severity.LOW,
                title="No authentication advertised",
                description=(
                    "The response does not advertise any authentication "
                    "mechanism (e.g. WWW-Authenticate, Set-Cookie)."
                ),
            )
        )

    return issues


def _compute_score(issues: Iterable[HealthIssue]) -> int:
    """Start at 100, deduct points per issue, clamp to [0, 100]."""
    score = 100
    for issue in issues:
        if issue.severity == Severity.HIGH:
            score -= 25
        elif issue.severity == Severity.MEDIUM:
            score -= 12
        else:
            score -= 5
    return max(0, min(100, score))


def analyze_security(
    *,
    url: str,
    headers: Mapping[str, str],
    body: Any,
) -> SecurityInsight:
    """Build the full SecurityInsight for a single request."""
    parsed = urlparse(url)
    https = parsed.scheme.lower() == "https"

    missing = _missing_security_headers(headers)
    cors = _detect_cors(headers)
    tech_leaks = _detect_tech_leaks(headers)
    sensitive = _detect_sensitive_fields(body)
    auth_present = _detect_auth(headers)

    issues = _build_security_issues(
        https=https,
        missing=missing,
        cors=cors,
        tech_leaks=tech_leaks,
        sensitive_fields=sensitive,
        auth_present=auth_present,
        raw_headers=headers,
    )
    score = _compute_score(issues)

    return SecurityInsight(
        score=score,
        https=https,
        missing_headers=missing,
        cors=cors,
        technology_leaks=tech_leaks,
        sensitive_fields=sensitive,
        authentication=auth_present,
        issues=issues,
    )
