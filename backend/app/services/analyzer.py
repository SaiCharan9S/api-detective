"""Async analyzer that probes a remote API and captures response metadata."""
from __future__ import annotations

import json
import time
from typing import Any
from urllib.parse import urlparse

import httpx

from app.core.config import settings
from app.models.analyze import AnalyzeResponse, ErrorDetail
from app.services.inspector import inspect_response


def _ensure_http_scheme(url: str) -> str:
    """Validate that the URL uses http or https; return the cleaned url string."""
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"}:
        raise ValueError(f"Unsupported URL scheme: {parsed.scheme!r}. Use http or https.")
    if not parsed.netloc:
        raise ValueError("URL is missing a host.")
    return url


def _parse_body(content: bytes, content_type: str) -> object:
    """Decode the response body to a Python object when possible."""
    if not content:
        return None

    lowered = content_type.lower()
    if "json" in lowered:
        try:
            return json.loads(content)
        except json.JSONDecodeError:
            try:
                return content.decode("utf-8", errors="replace")
            except Exception:
                return None

    if "text" in lowered or lowered.startswith("application/xml"):
        try:
            return content.decode("utf-8", errors="replace")
        except Exception:
            return None

    # Fallback: return a preview of the bytes
    try:
        return content.decode("utf-8", errors="replace")
    except Exception:
        return None


async def analyze_url(url: str) -> AnalyzeResponse:
    """Send a GET request to ``url`` and return captured metadata."""
    cleaned_url = _ensure_http_scheme(url)
    timeout = httpx.Timeout(settings.request_timeout, connect=10.0)

    async with httpx.AsyncClient(
        timeout=timeout,
        follow_redirects=settings.follow_redirects,
        headers={"User-Agent": "API-Detective/0.1"},
    ) as client:
        start = time.perf_counter()
        try:
            response = await client.get(cleaned_url)
        except httpx.TimeoutException as exc:
            return inspect_response(
                AnalyzeResponse(
                    status_code=0,
                    response_time_ms=round((time.perf_counter() - start) * 1000, 2),
                    headers={},
                    body=None,
                    content_type="",
                    response_size=0,
                    error=ErrorDetail(message=f"Request timed out: {exc}", type="timeout"),
                ),
                url=cleaned_url,
            )
        except httpx.RequestError as exc:
            return inspect_response(
                AnalyzeResponse(
                    status_code=0,
                    response_time_ms=round((time.perf_counter() - start) * 1000, 2),
                    headers={},
                    body=None,
                    content_type="",
                    response_size=0,
                    error=ErrorDetail(message=str(exc), type="request_error"),
                ),
                url=cleaned_url,
            )
        elapsed_ms = round((time.perf_counter() - start) * 1000, 2)

    raw_content = response.content
    response_size = len(raw_content)
    content_type = response.headers.get("content-type", "")

    body: Any
    if response_size > settings.max_response_size:
        body = {"_truncated": True, "size": response_size, "message": "Response exceeded max size."}
    else:
        body = _parse_body(raw_content, content_type)

    return inspect_response(
        AnalyzeResponse(
            status_code=response.status_code,
            response_time_ms=elapsed_ms,
            headers={k: v for k, v in response.headers.items()},
            body=body,
            content_type=content_type,
            response_size=response_size,
            error=None,
        ),
        url=cleaned_url,
    )
