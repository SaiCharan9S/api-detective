"""Pure OpenAPI / Swagger spec parser.

Supports the common subset of:
  - OpenAPI 3.x (object has `openapi: "3.0.x"` or `"3.1.x"`)
  - Swagger 2.0 (object has `swagger: "2.0"`)

The parser is *pure* — no I/O, no analyzer calls. It produces a normalized
``ParsedSpec`` for downstream consumers.
"""
from __future__ import annotations

from typing import Any

from app.models.openapi import ParsedEndpoint, ParsedSpec, SpecParameter


# OpenAPI 3.0 / 3.1 / Swagger 2.0 all use these HTTP methods. We normalize to
# lower case.
_HTTP_METHODS: tuple[str, ...] = (
    "get",
    "post",
    "put",
    "patch",
    "delete",
    "options",
    "head",
    "trace",
)


class SpecError(ValueError):
    """Raised when the spec cannot be parsed or is unsupported."""


def detect_version(spec: dict[str, Any]) -> str:
    """Return a short version label for the spec, or ``"unknown"``."""
    if not isinstance(spec, dict):
        return "unknown"
    if isinstance(spec.get("openapi"), str) and spec["openapi"].startswith("3."):
        return f"openapi {spec['openapi']}"
    if isinstance(spec.get("swagger"), str) and spec["swagger"].startswith("2."):
        return f"swagger {spec['swagger']}"
    return "unknown"


def _info_field(spec: dict[str, Any], *keys: str) -> str | None:
    """Fetch a field from ``info`` returning the first non-empty value."""
    info = spec.get("info")
    if not isinstance(info, dict):
        return None
    for key in keys:
        value = info.get(key)
        if isinstance(value, str) and value:
            return value
        if isinstance(value, (int, float)):
            return str(value)
    return None


def _schema_type(schema: Any) -> str | None:
    """Extract a human-readable type label from a schema object."""
    if not isinstance(schema, dict):
        return None
    if "$ref" in schema:
        ref = str(schema["$ref"])
        return ref.rsplit("/", 1)[-1] or ref
    t = schema.get("type")
    if isinstance(t, str):
        return t
    if "enum" in schema and isinstance(schema["enum"], list) and schema["enum"]:
        return "enum"
    if "oneOf" in schema or "anyOf" in schema or "allOf" in schema:
        return "object"
    return None


def _resolve_param(param: Any) -> SpecParameter:
    """Normalize a parameter entry (3.x or 2.0)."""
    if not isinstance(param, dict):
        return SpecParameter(name="?", in_="query", required=False, schema_type=None, description=None)
    name = str(param.get("name") or "?")
    in_ = str(param.get("in") or "query")
    required = bool(param.get("required", False))
    description = param.get("description")
    schema_type = _schema_type(param.get("schema") or param.get("type") or None)
    return SpecParameter(
        name=name,
        in_=in_,
        required=required,
        schema_type=schema_type,
        description=str(description) if isinstance(description, str) else None,
    )


def _first_success_status(responses: dict[str, Any]) -> int | None:
    """Pick the most specific success status declared for the operation."""
    if not isinstance(responses, dict):
        return None
    # 200 → 201 → 202 → 204 → 2xx — prefer the first declared one.
    for candidate in ("200", "201", "202", "203", "204", "2XX", "default"):
        if candidate in responses:
            try:
                if candidate == "default":
                    return 200
                if candidate == "2XX":
                    return 200
                return int(candidate)
            except ValueError:
                continue
    # Fallback: any 2xx declared under another key.
    for key in responses.keys():
        if isinstance(key, str) and key.startswith("2"):
            try:
                return int(key)
            except ValueError:
                continue
    return None


def _responses_to_descriptions(responses: dict[str, Any]) -> tuple[dict[str, str], int | None]:
    """Flatten responses to {status: description} + a chosen success status."""
    flat: dict[str, str] = {}
    if not isinstance(responses, dict):
        return flat, None
    for status, body in responses.items():
        if isinstance(status, str) and isinstance(body, dict):
            desc = body.get("description")
            flat[status] = str(desc) if isinstance(desc, str) else ""
        else:
            flat[str(status)] = ""
    return flat, _first_success_status(responses)


def _has_security(op: dict[str, Any], spec: dict[str, Any]) -> bool:
    """Determine if the operation requires authentication."""
    sec = op.get("security")
    if isinstance(sec, list) and sec:
        return True
    if sec is None:
        # Fall back to the spec-level security requirement.
        spec_sec = spec.get("security")
        if isinstance(spec_sec, list) and spec_sec:
            return True
    return False


def _request_body_description(op: dict[str, Any]) -> str | None:
    body = op.get("requestBody")
    if isinstance(body, dict):
        desc = body.get("description")
        if isinstance(desc, str) and desc:
            return desc
    return None


def _parse_endpoint(method: str, path: str, op: dict[str, Any], spec: dict[str, Any]) -> ParsedEndpoint:
    """Build a ParsedEndpoint from a single operation object."""
    params: list[SpecParameter] = []
    raw_params = op.get("parameters")
    if isinstance(raw_params, list):
        params = [_resolve_param(p) for p in raw_params]

    responses, declared = _responses_to_descriptions(op.get("responses") or {})

    return ParsedEndpoint(
        method=method.lower(),
        path=path,
        operation_id=str(op["operationId"]) if isinstance(op.get("operationId"), str) else None,
        summary=str(op["summary"]) if isinstance(op.get("summary"), str) else None,
        description=str(op["description"]) if isinstance(op.get("description"), str) else None,
        tags=[str(t) for t in op["tags"]] if isinstance(op.get("tags"), list) else [],
        parameters=params,
        responses=responses,
        declared_status=declared,
        security_required=_has_security(op, spec),
        request_body_description=_request_body_description(op),
    )


def _extract_base_url(spec: dict[str, Any]) -> str | None:
    """Pull a single base URL from the spec, if declared."""
    # OpenAPI 3.x — ``servers`` is a list of {url, ...} objects.
    servers = spec.get("servers")
    if isinstance(servers, list) and servers:
        first = servers[0]
        if isinstance(first, dict):
            url = first.get("url")
            if isinstance(url, str):
                return url
    # Swagger 2.0 — host + basePath + schemes.
    host = spec.get("host")
    base_path = spec.get("basePath")
    schemes = spec.get("schemes")
    if isinstance(host, str):
        scheme = "https"
        if isinstance(schemes, list) and schemes and isinstance(schemes[0], str):
            scheme = schemes[0]
        path_part = base_path if isinstance(base_path, str) and base_path.startswith("/") else (base_path or "")
        return f"{scheme}://{host}{path_part}"
    return None


def parse_spec(spec: dict[str, Any]) -> ParsedSpec:
    """Parse a JSON spec (already deserialized) into a ``ParsedSpec``."""
    if not isinstance(spec, dict):
        raise SpecError("Spec must be a JSON object.")

    version = detect_version(spec)
    if version == "unknown":
        raise SpecError(
            "Unsupported spec: expected `openapi: 3.x` or `swagger: 2.0` at the document root."
        )

    title = _info_field(spec, "title") or ""
    api_version = _info_field(spec, "version")

    endpoints: list[ParsedEndpoint] = []
    paths = spec.get("paths")
    if isinstance(paths, dict):
        for path, path_item in paths.items():
            if not isinstance(path, str) or not isinstance(path_item, dict):
                continue
            for method in _HTTP_METHODS:
                op = path_item.get(method)
                if isinstance(op, dict):
                    endpoints.append(_parse_endpoint(method, path, op, spec))

    return ParsedSpec(
        version=version,
        title=title,
        api_version=api_version,
        base_url=_extract_base_url(spec),
        endpoints=endpoints,
    )
