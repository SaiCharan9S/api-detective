"""Deterministic 7-case test-plan generator for a single endpoint.

The planner is *pure*: it takes a ``ParsedEndpoint`` and returns a
``TestPlan`` with exactly 7 cases spanning the categories the user
requested: positive, negative (×2), boundary, security, performance,
authentication.

No AI. No random data. Same input → same plan.
"""
from __future__ import annotations

from typing import Any

from app.models.openapi import ParsedEndpoint, TestCase, TestPlan


# Realistic-ish payload values. String values are short to keep generated
# code readable; numeric values are within range of typical APIs.
_SAMPLE_INT = 1
_SAMPLE_BIG_INT = 999_999_999
_SAMPLE_STRING = "sample"
_SAMPLE_BOUNDARY_STRING = ""  # empty string is a common boundary case
_SAMPLE_SQL_INJECTION = "'; DROP TABLE users;--"
_SAMPLE_XSS = "<script>alert(1)</script>"


def _success_status(endpoint: ParsedEndpoint) -> int:
    """Return the success status code the plan should assert for positive tests."""
    if endpoint.declared_status and 200 <= endpoint.declared_status < 300:
        return endpoint.declared_status
    # Sensible defaults by method.
    if endpoint.method.lower() == "post":
        return 201
    if endpoint.method.lower() == "delete":
        return 204
    return 200


def _param_for_param(spec_param, *, evil: bool = False, boundary: bool = False) -> Any:
    """Build a sample value for a single OpenAPI parameter."""
    st = (spec_param.schema_type or "string").lower()
    if evil:
        # Pick a payload that breaks naive string handling.
        if st in {"string", None}:
            return _SAMPLE_SQL_INJECTION if spec_param.in_ == "query" else _SAMPLE_XSS
    if boundary:
        if st in {"integer", "number"}:
            return _SAMPLE_BIG_INT
        if st in {"string"}:
            return _SAMPLE_BOUNDARY_STRING
    if st in {"integer", "number"}:
        return _SAMPLE_INT
    if st == "boolean":
        return True
    if st in {"array"}:
        return [_SAMPLE_STRING]
    return _SAMPLE_STRING


def _required_path_params(endpoint: ParsedEndpoint) -> list:
    return [p for p in endpoint.parameters if p.in_ == "path" and p.required]


def _path_substituted(endpoint: ParsedEndpoint, *, evil: bool = False, boundary: bool = False) -> str:
    """Return the path with path-param placeholders replaced by sample values."""
    path = endpoint.path
    for p in _required_path_params(endpoint):
        value = _param_for_param(p, evil=evil, boundary=boundary)
        path = path.replace("{" + p.name + "}", str(value))
    return path


def _params_dict(
    endpoint: ParsedEndpoint,
    *,
    evil: bool = False,
    boundary: bool = False,
    include_query: bool = True,
    include_header: bool = True,
) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for p in endpoint.parameters:
        if p.in_ == "path":
            continue  # path handled separately
        if p.in_ == "query" and not include_query:
            continue
        if p.in_ == "header" and not include_header:
            continue
        out[p.name] = _param_for_param(p, evil=evil, boundary=boundary)
    return out


def _body_for_method(endpoint: ParsedEndpoint, *, evil: bool = False, boundary: bool = False) -> dict[str, Any] | None:
    """Return a sample JSON body for POST/PUT/PATCH, else None."""
    if endpoint.method.lower() not in {"post", "put", "patch"}:
        return None
    if evil:
        return {"name": _SAMPLE_SQL_INJECTION, "tag": _SAMPLE_XSS}
    if boundary:
        return {"name": _SAMPLE_BOUNDARY_STRING, "tag": _SAMPLE_BOUNDARY_STRING}
    return {"name": _SAMPLE_STRING, "tag": _SAMPLE_STRING}


def _hint(
    method: str,
    path: str,
    *,
    headers: dict[str, str] | None = None,
    params: dict[str, Any] | None = None,
    body: Any = None,
) -> dict[str, Any]:
    return {
        "method": method,
        "path": path,
        "headers": dict(headers or {}),
        "params": dict(params or {}),
        "body": body,
    }


def _auth_headers(endpoint: ParsedEndpoint, *, with_auth: bool) -> dict[str, str]:
    if not endpoint.security_required:
        return {}
    if not with_auth:
        return {}
    return {"Authorization": "Bearer REPLACE_WITH_TOKEN"}


def build_test_plan(endpoint: ParsedEndpoint) -> TestPlan:
    """Return a 7-case test plan for ``endpoint``."""
    method = endpoint.method.upper()
    success_status = _success_status(endpoint)

    cases: list[TestCase] = []

    # 1. Positive — happy path.
    cases.append(
        TestCase(
            name="sends valid request and expects success status",
            category="positive",
            description=(
                f"Sends a {method} request to {endpoint.path} with declared parameters and a "
                f"valid body (when applicable). Asserts the documented success status code."
            ),
            expected_status=success_status,
            request_hint=_hint(
                method,
                _path_substituted(endpoint),
                headers=_auth_headers(endpoint, with_auth=True),
                params=_params_dict(endpoint),
                body=_body_for_method(endpoint),
            ),
        )
    )

    # 2. Negative — missing/invalid body for write methods.
    if method in {"POST", "PUT", "PATCH"}:
        cases.append(
            TestCase(
                name="rejects request with invalid body",
                category="negative",
                description=(
                    f"Sends a {method} to {endpoint.path} with an obviously invalid body shape "
                    "to verify the API returns a 4xx client error."
                ),
                expected_status=400,
                request_hint=_hint(
                    method,
                    _path_substituted(endpoint),
                    headers=_auth_headers(endpoint, with_auth=True),
                    body={"invalid": True, "_note": "intentionally malformed payload"},
                ),
            )
        )
    else:
        # For GET/DELETE/etc — send an invalid query param value.
        cases.append(
            TestCase(
                name="rejects request with invalid query parameter",
                category="negative",
                description=(
                    f"Sends a {method} to {endpoint.path} with an invalid query parameter value "
                    "to verify the API returns a 4xx client error."
                ),
                expected_status=400,
                request_hint=_hint(
                    method,
                    _path_substituted(endpoint),
                    headers=_auth_headers(endpoint, with_auth=True),
                    params={"invalid_param": "x" * 5000},
                ),
            )
        )

    # 3. Negative — wrong type on a typed parameter.
    typed = [p for p in endpoint.parameters if p.schema_type in {"integer", "number", "boolean"}]
    if typed:
        target = typed[0]
        bad_value = "not-a-number" if target.schema_type in {"integer", "number"} else "definitely-not-a-bool"
        cases.append(
            TestCase(
                name="rejects wrong-type parameter",
                category="negative",
                description=(
                    f"Provides '{bad_value}' for the typed parameter "
                    f"'{target.name}' (in {target.in_}) to verify input validation."
                ),
                expected_status=400,
                request_hint=_hint(
                    method,
                    _path_substituted(endpoint),
                    headers=_auth_headers(endpoint, with_auth=True),
                    params={target.name: bad_value} if target.in_ == "query" else {},
                    body=None,
                ),
            )
        )
    else:
        # Fall back to a path-not-found style test.
        cases.append(
            TestCase(
                name="rejects missing required path parameter",
                category="negative",
                description=(
                    "Targets a non-existent path under the same prefix to verify routing returns "
                    "a 4xx (typically 404) rather than a 5xx."
                ),
                expected_status=404,
                request_hint=_hint(method, "/this-path-should-not-exist"),
            )
        )

    # 4. Boundary — empty / extreme values.
    cases.append(
        TestCase(
            name="handles boundary values gracefully",
            category="boundary",
            description=(
                f"Sends a {method} to {endpoint.path} with extreme boundary values (empty strings, "
                "very large integers) to verify the API does not crash or 500."
            ),
            expected_status=None,
            request_hint=_hint(
                method,
                _path_substituted(endpoint, boundary=True),
                headers=_auth_headers(endpoint, with_auth=True),
                params=_params_dict(endpoint, boundary=True),
                body=_body_for_method(endpoint, boundary=True),
            ),
        )
    )

    # 5. Security — injection payload.
    cases.append(
        TestCase(
            name="rejects injection payload without 500ing",
            category="security",
            description=(
                "Sends a known injection payload (SQL/XSS) in a string field to verify the API "
                "either rejects it (4xx) or sanitises it, without leaking a 5xx."
            ),
            expected_status=None,
            request_hint=_hint(
                method,
                _path_substituted(endpoint, evil=True),
                headers=_auth_headers(endpoint, with_auth=True),
                params=_params_dict(endpoint, evil=True),
                body=_body_for_method(endpoint, evil=True),
            ),
        )
    )

    # 6. Performance — completes within a budget.
    cases.append(
        TestCase(
            name="responds within performance budget",
            category="performance",
            description=(
                f"Sends a {method} to {endpoint.path} and asserts the round-trip completes in under "
                "2.0 seconds. Adjust the budget to match the API's SLO."
            ),
            expected_status=None,
            request_hint=_hint(
                method,
                _path_substituted(endpoint),
                headers=_auth_headers(endpoint, with_auth=True),
                params=_params_dict(endpoint),
                body=_body_for_method(endpoint),
            ),
        )
    )

    # 7. Authentication — depends on whether the endpoint declares security.
    if endpoint.security_required:
        cases.append(
            TestCase(
                name="rejects unauthenticated request",
                category="authentication",
                description=(
                    f"Sends a {method} to {endpoint.path} with no Authorization header. Asserts the "
                    "API returns 401 (or 403), proving the endpoint enforces authentication."
                ),
                expected_status=401,
                request_hint=_hint(
                    method,
                    _path_substituted(endpoint),
                    headers={},
                    params=_params_dict(endpoint),
                    body=_body_for_method(endpoint),
                ),
            )
        )
    else:
        cases.append(
            TestCase(
                name="documents missing authentication",
                category="authentication",
                description=(
                    f"Sends a {method} to {endpoint.path} and records the actual status. The spec "
                    "does not declare an authentication requirement — flag this for review."
                ),
                expected_status=None,
                request_hint=_hint(
                    method,
                    _path_substituted(endpoint),
                    params=_params_dict(endpoint),
                    body=_body_for_method(endpoint),
                ),
            )
        )

    return TestPlan(
        endpoint_method=endpoint.method.lower(),
        endpoint_path=endpoint.path,
        operation_id=endpoint.operation_id,
        cases=cases,
    )
