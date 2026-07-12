"""API design quality analysis.

The quality inspector looks at the shape of a response body and the status
code to detect:
  - empty objects/arrays/null fields
  - duplicate field names
  - pagination hints (only *field names* are reported, never values)
  - naming-convention consistency (snake_case / camelCase)
  - validation error shapes (e.g. `errors`, `field_errors`)
  - status-code appropriateness
  - error-schema consistency (presence of `message`/`error`/`code`)

Only *names* of fields are ever reported; values are not stored.
"""
from __future__ import annotations

import re
from typing import Any, Iterable, Mapping

from app.models.analyze import (
    DuplicateFieldInsight,
    ErrorStructureInsight,
    HealthIssue,
    NamingInsight,
    PaginationInsight,
    QualityInsight,
    Severity,
    StatusCodeInsight,
    ValidationInsight,
)


# Field *names* that suggest pagination metadata. Comparison is
# case-insensitive; substring match is fine for things like
# "next_page_url" → "page".
PAGINATION_FIELDS: tuple[str, ...] = (
    "page",
    "per_page",
    "page_size",
    "limit",
    "offset",
    "total",
    "total_count",
    "total_pages",
    "count",
    "next",
    "prev",
    "previous",
    "next_page",
    "prev_page",
    "previous_page",
    "cursor",
    "next_cursor",
    "has_next",
    "has_more",
    "links",
)

# Field *names* that suggest a validation error envelope.
VALIDATION_FIELDS: tuple[str, ...] = (
    "errors",
    "error",
    "field_errors",
    "validation_errors",
    "details",
    "violations",
    "messages",
    "formErrors",
    "fieldErrors",
)

# Field *names* expected in a well-formed error body.
ERROR_SCHEMA_FIELDS: tuple[str, ...] = (
    "message",
    "error",
    "code",
    "detail",
    "errors",
    "status",
    "status_code",
)


def _is_snake(name: str) -> bool:
    return bool(re.fullmatch(r"[a-z][a-z0-9_]*", name))


def _is_camel(name: str) -> bool:
    return bool(re.fullmatch(r"[a-z][a-zA-Z0-9]*", name)) and any(c.isupper() for c in name)


def _walk(
    value: Any,
    path: str = "",
    on_duplicate: set[str] | None = None,
) -> list[tuple[str, Any]]:
    """Recursively yield (dotted_path, value) pairs.

    ``on_duplicate`` collects paths that appear more than once at the same
    parent level.
    """
    out: list[tuple[str, Any]] = []
    if isinstance(value, dict):
        seen: set[str] = set()
        for k, v in value.items():
            key = str(k)
            full = f"{path}.{key}" if path else key
            if key in seen and on_duplicate is not None:
                on_duplicate.add(full)
            else:
                seen.add(key)
            out.append((full, v))
            out.extend(_walk(v, full, on_duplicate))
    elif isinstance(value, list):
        for item in value:
            out.extend(_walk(item, path, on_duplicate))
    return out


def _top_level_keys(body: Any) -> list[str]:
    if isinstance(body, dict):
        return [str(k) for k in body.keys()]
    return []


def _detect_pagination(body: Any) -> PaginationInsight:
    keys = [k.lower() for k in _top_level_keys(body)]
    detected = [name for name in PAGINATION_FIELDS if name in keys]

    style: str | None = None
    if any(f in detected for f in ("page", "per_page", "page_size", "total_pages")):
        style = "page-based"
    elif "limit" in detected or "offset" in detected or "total" in detected or "total_count" in detected:
        style = "offset/limit"
    elif "cursor" in detected or "next_cursor" in detected:
        style = "cursor"

    # Pagination only makes sense if the body also contains an array of items.
    has_items = isinstance(body, dict) and any(isinstance(v, list) for v in body.values())
    has_pagination = bool(detected) and has_items

    return PaginationInsight(
        has_pagination=has_pagination,
        detected_fields=detected,
        style=style,
    )


def _detect_naming(body: Any) -> NamingInsight:
    if not isinstance(body, dict) or not body:
        return NamingInsight(style=None, consistent=True, total_fields=0)

    keys = [str(k) for k in body.keys()]
    snake = sum(1 for k in keys if _is_snake(k))
    camel = sum(1 for k in keys if _is_camel(k))

    style: str | None
    if snake and not camel:
        style = "snake_case"
    elif camel and not snake:
        style = "camelCase"
    elif snake and camel:
        style = "mixed"
    else:
        style = None

    return NamingInsight(
        style=style,
        consistent=style in (None, "snake_case", "camelCase"),
        total_fields=len(keys),
    )


def _detect_validation(body: Any) -> ValidationInsight:
    if not isinstance(body, dict):
        return ValidationInsight(has_validation=False, detected_fields=[])

    keys_lower = {k.lower() for k in body.keys()}
    detected = [name for name in VALIDATION_FIELDS if name in keys_lower]
    return ValidationInsight(
        has_validation=bool(detected),
        detected_fields=detected,
    )


def _detect_duplicates(body: Any) -> DuplicateFieldInsight:
    if not isinstance(body, dict):
        return DuplicateFieldInsight()

    empty_objects = 0
    empty_arrays = 0
    null_fields = 0
    duplicate_keys: set[str] = set()
    seen_at_level: set[str] = set()

    for k, v in body.items():
        key = str(k)
        if key in seen_at_level:
            duplicate_keys.add(key)
        else:
            seen_at_level.add(key)
        if v is None:
            null_fields += 1
        elif isinstance(v, dict) and not v:
            empty_objects += 1
        elif isinstance(v, list) and not v:
            empty_arrays += 1

    # Recursively find nested empties.
    for _, v in body.items():
        if isinstance(v, (dict, list)):
            for path, value in _walk(v):
                if value is None:
                    null_fields += 1
                elif isinstance(value, dict) and not value:
                    empty_objects += 1
                elif isinstance(value, list) and not value:
                    empty_arrays += 1

    return DuplicateFieldInsight(
        empty_objects=empty_objects,
        empty_arrays=empty_arrays,
        null_fields=null_fields,
        duplicate_keys=sorted(duplicate_keys),
    )


def _analyze_status_code(status_code: int) -> StatusCodeInsight:
    if status_code == 0:
        return StatusCodeInsight(
            status_code=0,
            category="unreachable",
            appropriate=False,
            note="Endpoint did not respond.",
        )
    if 100 <= status_code < 200:
        return StatusCodeInsight(
            status_code=status_code,
            category="info",
            appropriate=True,
            note="Informational response.",
        )
    if 200 <= status_code < 300:
        return StatusCodeInsight(
            status_code=status_code,
            category="success",
            appropriate=True,
            note=None,
        )
    if 300 <= status_code < 400:
        return StatusCodeInsight(
            status_code=status_code,
            category="redirect",
            appropriate=True,
            note="Resource redirected.",
        )
    if 400 <= status_code < 500:
        return StatusCodeInsight(
            status_code=status_code,
            category="client_error",
            appropriate=True,
            note=None,
        )
    # 5xx
    return StatusCodeInsight(
        status_code=status_code,
        category="server_error",
        appropriate=False,
        note="Server error responses should not occur for a healthy endpoint.",
    )


def _analyze_error_structure(
    body: Any,
    status_code: int,
) -> ErrorStructureInsight:
    is_error = status_code == 0 or status_code >= 400
    if not is_error:
        return ErrorStructureInsight(is_error=False, present_fields=[], expected_fields=[], consistent=True)

    present: list[str] = []
    if isinstance(body, dict):
        lower = {k.lower() for k in body.keys()}
        present = [f for f in ERROR_SCHEMA_FIELDS if f in lower]

    expected = list(ERROR_SCHEMA_FIELDS)
    # An error body should at minimum have a `message` OR an `error`/`code` field.
    consistent = any(f in present for f in ("message", "error", "code"))

    return ErrorStructureInsight(
        is_error=is_error,
        present_fields=present,
        expected_fields=expected,
        consistent=consistent,
    )


def _build_quality_issues(
    pagination: PaginationInsight,
    naming: NamingInsight,
    validation: ValidationInsight,
    duplicates: DuplicateFieldInsight,
    status: StatusCodeInsight,
    error_structure: ErrorStructureInsight,
) -> list[HealthIssue]:
    issues: list[HealthIssue] = []

    # Pagination
    if isinstance(pagination, PaginationInsight) and not pagination.has_pagination:
        # Only flag if the body looks like a collection of items.
        issues.append(
            HealthIssue(
                severity=Severity.LOW,
                title="No pagination metadata detected",
                description=(
                    "If this endpoint returns a list, consider adding "
                    "pagination fields (page, limit, total, next, cursor, …)."
                ),
            )
        )

    # Naming consistency
    if not naming.consistent and naming.total_fields > 0:
        issues.append(
            HealthIssue(
                severity=Severity.MEDIUM,
                title="Inconsistent field naming convention",
                description=(
                    "Top-level fields mix naming styles. "
                    "Pick snake_case or camelCase and stick to it."
                ),
            )
        )

    # Validation
    if not validation.has_validation and status.status_code >= 400:
        issues.append(
            HealthIssue(
                severity=Severity.LOW,
                title="No validation error fields detected",
                description=(
                    "Error responses should expose validation details "
                    "(e.g. errors, field_errors, details)."
                ),
            )
        )

    # Duplicates / empties
    if duplicates.duplicate_keys:
        issues.append(
            HealthIssue(
                severity=Severity.HIGH,
                title="Duplicate response keys",
                description=(
                    "The response contains repeated key names. "
                    "Most JSON parsers will collapse these silently."
                ),
            )
        )
    if duplicates.empty_objects > 0:
        issues.append(
            HealthIssue(
                severity=Severity.LOW,
                title="Empty objects in response",
                description=f"{duplicates.empty_objects} empty object(s) detected.",
            )
        )
    if duplicates.empty_arrays > 0:
        issues.append(
            HealthIssue(
                severity=Severity.LOW,
                title="Empty arrays in response",
                description=f"{duplicates.empty_arrays} empty array(s) detected.",
            )
        )
    if duplicates.null_fields > 3:
        issues.append(
            HealthIssue(
                severity=Severity.MEDIUM,
                title="Many null fields",
                description=(
                    f"{duplicates.null_fields} fields are null. "
                    "Consider omitting null fields or using typed responses."
                ),
            )
        )

    # Status code
    if not status.appropriate and status.status_code != 0:
        issues.append(
            HealthIssue(
                severity=Severity.HIGH,
                title="Inappropriate status code",
                description=(
                    status.note
                    or f"Status {status.status_code} is unexpected for a healthy endpoint."
                ),
            )
        )

    # Error schema
    if error_structure.is_error and not error_structure.consistent:
        issues.append(
            HealthIssue(
                severity=Severity.MEDIUM,
                title="Missing error schema",
                description=(
                    "Error response does not include a 'message', 'error' or 'code' field. "
                    "Standardize the error envelope for client consumers."
                ),
            )
        )

    return issues


def _compute_score(issues: Iterable[HealthIssue]) -> int:
    score = 100
    for issue in issues:
        if issue.severity == Severity.HIGH:
            score -= 25
        elif issue.severity == Severity.MEDIUM:
            score -= 12
        else:
            score -= 5
    return max(0, min(100, score))


def analyze_quality(
    *,
    body: Any,
    status_code: int,
) -> QualityInsight:
    pagination = _detect_pagination(body)
    naming = _detect_naming(body)
    validation = _detect_validation(body)
    duplicates = _detect_duplicates(body)
    status = _analyze_status_code(status_code)
    error_structure = _analyze_error_structure(body, status_code)

    issues = _build_quality_issues(
        pagination, naming, validation, duplicates, status, error_structure
    )
    score = _compute_score(issues)

    return QualityInsight(
        score=score,
        pagination=pagination,
        naming=naming,
        validation=validation,
        duplicates=duplicates,
        status_code=status,
        error_structure=error_structure,
        issues=issues,
    )
