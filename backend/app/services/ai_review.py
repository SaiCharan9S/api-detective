"""AI review service — sends inspector findings to a local Ollama instance.

The service is defensive: if Ollama is unreachable, the configured model is
missing, or the model produces invalid output, ``None`` is returned and the
inspector surfaces an "AI unavailable" panel on the frontend.
"""
from __future__ import annotations

import json
import logging
import re
from typing import Any

import httpx
from ollama import Client, ResponseError

from app.core.config import settings
from app.models.analyze import (
    AIReview,
    AnalyzeResponse,
    QualityInsight,
    SecurityInsight,
)


log = logging.getLogger(__name__)


def _summarize_security(security: SecurityInsight | None) -> dict[str, Any]:
    if security is None:
        return {"available": False}
    return {
        "available": True,
        "score": security.score,
        "https": security.https,
        "missing_headers": list(security.missing_headers),
        "technology_leaks": list(security.technology_leaks),
        "sensitive_fields": list(security.sensitive_fields),
        "cors_headers_present": [
            name
            for name in (
                security.cors.allow_origin,
                security.cors.allow_methods,
                security.cors.allow_headers,
                security.cors.allow_credentials,
                security.cors.expose_headers,
                security.cors.max_age,
            )
            if name is not None
        ],
        "issues": [
            {"severity": i.severity.value, "title": i.title}
            for i in security.issues
        ],
    }


def _summarize_quality(quality: QualityInsight | None) -> dict[str, Any]:
    if quality is None:
        return {"available": False}
    summary: dict[str, Any] = {
        "available": True,
        "score": quality.score,
        "pagination": {
            "has_pagination": quality.pagination.has_pagination,
            "style": quality.pagination.style,
            "fields": list(quality.pagination.detected_fields),
        },
        "naming": {
            "style": quality.naming.style,
            "consistent": quality.naming.consistent,
            "total_fields": quality.naming.total_fields,
        },
        "validation": {
            "has_validation": quality.validation.has_validation,
            "fields": list(quality.validation.detected_fields),
        },
        "duplicates": {
            "empty_objects": quality.duplicates.empty_objects,
            "empty_arrays": quality.duplicates.empty_arrays,
            "null_fields": quality.duplicates.null_fields,
            "duplicate_keys": list(quality.duplicates.duplicate_keys),
        },
        "status_code": None,
        "error_structure": None,
        "issues": [
            {"severity": i.severity.value, "title": i.title}
            for i in quality.issues
        ],
    }
    if quality.status_code is not None:
        summary["status_code"] = {
            "status_code": quality.status_code.status_code,
            "category": quality.status_code.category,
            "appropriate": quality.status_code.appropriate,
        }
    if quality.error_structure is not None:
        summary["error_structure"] = {
            "is_error": quality.error_structure.is_error,
            "consistent": quality.error_structure.consistent,
            "present_fields": list(quality.error_structure.present_fields),
        }
    return summary


def _summarize_performance(response: AnalyzeResponse) -> dict[str, Any]:
    if response.performance is None:
        return {"available": False}
    return {
        "available": True,
        "response_time_ms": response.performance.response_time_ms,
        "response_size": response.performance.response_size,
        "performance_score": response.performance.performance_score,
    }


def _build_prompt(findings: dict[str, Any]) -> str:
    """Return the prompt that constrains the model to the provided findings."""
    findings_json = json.dumps(findings, indent=2)
    return (
        "You are an API quality reviewer. You will be given a JSON object that\n"
        "contains ONLY the findings produced by an automated analyzer of one\n"
        "HTTP endpoint. Your job is to write a short, honest review of those\n"
        "findings.\n"
        "\n"
        "Hard rules:\n"
        " 1. Use ONLY facts present in the JSON. Never invent headers, status\n"
        "    codes, scores, or values that are not in the JSON.\n"
        " 2. If a section has no findings, return an empty list. Do not pad\n"
        "    with generic advice.\n"
        " 3. Be concise. Each item in a list should be one short sentence.\n"
        " 4. Reference the analyzer's findings explicitly (e.g. 'Missing HSTS'\n"
        "    is OK because that header name appears in `security.missing_headers`).\n"
        "\n"
        "Return a JSON object with EXACTLY these keys, in this order:\n"
        '  "summary":           a 2-4 sentence executive summary,\n'
        '  "strengths":         list of short strings,\n'
        '  "weaknesses":        list of short strings,\n'
        '  "recommendations":   list of short strings (mix of security,\n'
        "                        performance, and API design guidance),\n"
        '  "priority_fixes":    list of short strings ordered by impact,\n'
        "                        most important first.\n"
        "\n"
        "Output ONLY the JSON. No prose, no markdown code fences, no comments.\n"
        "\n"
        "Analyzer findings (JSON):\n"
        f"{findings_json}\n"
    )


# Match a ```json ... ``` block, or the first {...} object in the response.
_FENCED_JSON = re.compile(r"```(?:json)?\s*(\{.*?\})\s*```", re.DOTALL)
_BARE_JSON = re.compile(r"(\{.*\})", re.DOTALL)


def _parse_review(text: str) -> AIReview | None:
    """Tolerantly extract the JSON object from the model's response."""
    if not text:
        return None

    candidate: str | None = None
    match = _FENCED_JSON.search(text)
    if match:
        candidate = match.group(1)
    else:
        match = _BARE_JSON.search(text)
        if match:
            candidate = match.group(1)

    if candidate is None:
        return None

    try:
        data = json.loads(candidate)
    except json.JSONDecodeError:
        return None

    if not isinstance(data, dict):
        return None

    def _as_str_list(value: Any) -> list[str]:
        if isinstance(value, list):
            return [str(item).strip() for item in value if str(item).strip()]
        if isinstance(value, str) and value.strip():
            return [value.strip()]
        return []

    return AIReview(
        summary=str(data.get("summary", "")).strip(),
        strengths=_as_str_list(data.get("strengths")),
        weaknesses=_as_str_list(data.get("weaknesses")),
        recommendations=_as_str_list(data.get("recommendations")),
        priority_fixes=_as_str_list(data.get("priority_fixes")),
    )


def generate_ai_review(response: AnalyzeResponse) -> AIReview | None:
    """Run the AI review. Returns ``None`` if Ollama is unavailable or fails."""
    findings = {
        "url": response.headers.get("host", ""),  # opaque, used only for context
        "status_code": response.status_code,
        "performance": _summarize_performance(response),
        "security": _summarize_security(response.security),
        "quality": _summarize_quality(response.quality),
        "issues": [
            {"severity": i.severity.value, "title": i.title}
            for i in response.issues
        ],
    }
    prompt = _build_prompt(findings)

    try:
        client = Client(host=settings.ollama_host)
        result = client.generate(
            model=settings.ollama_model,
            prompt=prompt,
            stream=False,
            options={
                "temperature": 0.2,
                "num_predict": settings.ai_max_tokens,
            },
        )
    except (httpx.ConnectError, httpx.TimeoutException, ConnectionError, OSError) as exc:
        log.warning("Ollama unavailable: %s", exc)
        return None
    except ResponseError as exc:
        log.warning("Ollama response error: %s", exc)
        return None
    except Exception as exc:  # noqa: BLE001 - defensive: never let AI break the analysis
        log.warning("Ollama unexpected error: %s", exc)
        return None

    text: str = ""
    if isinstance(result, dict):
        text = result.get("response", "") or ""
    else:
        text = getattr(result, "response", "") or ""

    review = _parse_review(text)
    if review is None:
        log.warning("Failed to parse AI review output (truncated=%s)", len(text) < 5)
        return None
    return review
