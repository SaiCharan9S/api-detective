"""Render a TestPlan as executable code in 4 formats.

Each renderer is a pure function that takes a ``TestPlan`` and a
``ParsedEndpoint`` and returns a ``GeneratedFile``.

Filenames follow the ``method_path_test.<ext>`` convention, sanitised so
they are safe across all operating systems.
"""
from __future__ import annotations

import json
import re
from typing import Any

from app.models.openapi import GeneratedFile, ParsedEndpoint, TestPlan


# Reasonable default for the BASE_URL when one is not declared.
_DEFAULT_BASE_URL = "https://api.example.com"

# Performance budget in seconds. The same constant is referenced from
# all four renderers so a future change is a one-liner.
_PERF_BUDGET_SECONDS = 2.0


# ---------------------------------------------------------------------------
# Filename helpers
# ---------------------------------------------------------------------------


def _safe_filename_segment(value: str) -> str:
    """Lowercase, replace path separators and unsafe chars with underscores."""
    cleaned = re.sub(r"[^A-Za-z0-9]+", "_", value).strip("_").lower()
    return cleaned or "endpoint"


def _filename(endpoint: ParsedEndpoint, ext: str) -> str:
    base = f"{_safe_filename_segment(endpoint.method)}_{_safe_filename_segment(endpoint.path)}"
    return f"{base}_test.{ext}"


# ---------------------------------------------------------------------------
# Shared code-fragment helpers
# ---------------------------------------------------------------------------


def _param_literal(value: Any, language: str) -> str:
    """Render a Python-like value as a literal in the target language."""
    if isinstance(value, bool):
        return "true" if value else "false" if language != "python" else ("True" if value else "False")
    if isinstance(value, (int, float)):
        return str(value)
    if isinstance(value, list):
        inner = ", ".join(_param_literal(v, language) for v in value)
        return f"[{inner}]"
    if value is None:
        return "null" if language in {"javascript", "json", "java"} else "None"
    # strings — escape minimally so generated code parses.
    escaped = str(value).replace("\\", "\\\\").replace('"', '\\"')
    if language == "python":
        return f'"{escaped}"'
    return f'"{escaped}"'


def _format_headers(headers: dict[str, str], language: str) -> str:
    """Return a fragment rendering the headers dict in the target language."""
    if not headers:
        return "{}"
    items: list[str] = []
    for k, v in headers.items():
        items.append(f"{_param_literal(k, language)}: {_param_literal(v, language)}")
    body = ", ".join(items)
    if language == "python":
        return "{" + body + "}"
    return "{" + body + "}"


def _format_params(params: dict[str, Any], language: str) -> str:
    """Return a fragment rendering query/path params in the target language."""
    return _format_headers(params, language)  # same shape


def _format_body(body: Any, language: str) -> str:
    """Return a body literal in the target language. ``None`` → ``None``/``null``."""
    if body is None:
        return "None" if language == "python" else "null"
    if isinstance(body, dict):
        return json.dumps(body, ensure_ascii=False)
    return _param_literal(body, language)


# ---------------------------------------------------------------------------
# Per-format renderers
# ---------------------------------------------------------------------------


def render_pytest(plan: TestPlan, endpoint: ParsedEndpoint) -> GeneratedFile:
    """Render the plan as a self-contained pytest module."""
    method = endpoint.method.upper()
    lines: list[str] = [
        '"""Auto-generated tests for '
        f'{method} {endpoint.path}.',
        "",
        "Run with:",
        f"    API_BASE_URL=https://api.example.com pytest {endpoint.method}_{_safe_filename_segment(endpoint.path)}_test.py",
        "",
        "Replace the REPLACE_WITH_TOKEN placeholders with real values before running.",
        '"""',
        "",
        "from __future__ import annotations",
        "",
        "import os",
        "import time",
        "",
        "import httpx",
        "import pytest",
        "",
        "",
        f"BASE_URL = os.environ.get('API_BASE_URL', '{_DEFAULT_BASE_URL}')",
        f"PATH = '{endpoint.path}'",
        "PERF_BUDGET_SECONDS = " + str(_PERF_BUDGET_SECONDS),
        "",
        "",
        "@pytest.fixture()",
        "def client():",
        "    with httpx.Client(base_url=BASE_URL, timeout=10.0) as c:",
        "        yield c",
        "",
        "",
    ]

    for idx, case in enumerate(plan.cases, start=1):
        hint = case.request_hint
        test_name = _safe_filename_segment(case.name)
        decorator_args = case.category
        method_literal = hint.get("method", method)
        path_literal = hint.get("path", endpoint.path)
        headers_literal = _format_headers(hint.get("headers", {}), "python")
        params_literal = _format_params(hint.get("params", {}), "python")
        body_literal = _format_body(hint.get("body"), "python")

        lines.extend(
            [
                f"@pytest.mark.{decorator_args}",
                f"def test_{idx:02d}_{test_name}(client):",
                f'    """{case.description}"""',
                f"    start = time.perf_counter()",
                f"    response = client.{method_literal.lower()}(",
                f"        '{path_literal}',",
                f"        params={params_literal},",
                f"        headers={headers_literal},",
                f"        json={body_literal},",
                f"    )",
                f"    elapsed = time.perf_counter() - start",
            ]
        )

        if case.category == "performance":
            lines.append(f"    assert elapsed < PERF_BUDGET_SECONDS, f'{{elapsed:.2f}}s exceeded budget'")
        if case.category == "authentication" and case.expected_status is not None:
            lines.append(f"    assert response.status_code == {case.expected_status}")
        if case.category in {"positive", "negative"} and case.expected_status is not None:
            lines.append(f"    assert response.status_code == {case.expected_status}")
        if case.category == "security":
            # Either rejected, or sanitised — never a 5xx.
            lines.append("    assert response.status_code < 500, 'Server error after injection payload'")
        if case.category == "boundary":
            lines.append("    assert response.status_code < 500, 'Server error on boundary values'")
        if case.category == "authentication" and case.expected_status is None:
            lines.append("    # Spec does not declare an auth requirement; flag for review.")
        lines.append("")

    return GeneratedFile(
        format="pytest",
        filename=_filename(endpoint, "py"),
        language="python",
        content="\n".join(lines).rstrip() + "\n",
    )


def render_postman(plan: TestPlan, endpoint: ParsedEndpoint) -> GeneratedFile:
    """Render the plan as a Postman v2.1.0 collection."""
    method = endpoint.method.upper()
    base_url = _DEFAULT_BASE_URL

    items: list[dict[str, Any]] = []
    for idx, case in enumerate(plan.cases, start=1):
        hint = case.request_hint
        method_literal = (hint.get("method") or method).upper()
        path_literal = hint.get("path") or endpoint.path

        # Path variables → Postman-style {{var}}.
        postman_path: list[str] = []
        for segment in path_literal.split("/"):
            if not segment:
                postman_path.append("")
                continue
            if segment.startswith("{") and segment.endswith("}"):
                postman_path.append("{{" + segment[1:-1] + "}}")
            else:
                postman_path.append(segment)

        url_path = [base_url.rstrip("/")] + [seg for seg in postman_path if seg != ""]

        # Build raw request.
        request: dict[str, Any] = {
            "method": method_literal,
            "header": [
                {"key": k, "value": v, "type": "text"}
                for k, v in (hint.get("headers") or {}).items()
            ],
            "url": {
                "raw": "/".join(url_path),
                "host": [url_path[0].split("://", 1)[-1]] if "://" in url_path[0] else [url_path[0]],
                "path": url_path[1:],
            },
        }

        query = hint.get("params") or {}
        if query:
            request["url"]["query"] = [
                {"key": k, "value": str(v), "disabled": False} for k, v in query.items()
            ]

        body = hint.get("body")
        if body is not None:
            request["body"] = {
                "mode": "raw",
                "raw": json.dumps(body, ensure_ascii=False, indent=2),
                "options": {"raw": {"language": "json"}},
            }

        # Test script.
        test_lines: list[str] = [f"// Auto-generated by API Detective — {case.category} test."]
        if case.expected_status is not None and case.category in {"positive", "negative", "authentication"}:
            test_lines.append(
                f"pm.test('status code is {case.expected_status}', () => pm.response.to.have.status({case.expected_status}));"
            )
        if case.category == "performance":
            test_lines.append(
                f"pm.test('response under {_PERF_BUDGET_SECONDS}s', () => pm.expect(pm.response.responseTime).to.be.below({_PERF_BUDGET_SECONDS * 1000}));"
            )
        if case.category == "security":
            test_lines.append(
                "pm.test('no server error after injection payload', () => pm.expect(pm.response.code).to.be.below(500));"
            )
        if case.category == "boundary":
            test_lines.append(
                "pm.test('no server error on boundary values', () => pm.expect(pm.response.code).to.be.below(500));"
            )
        if case.category == "authentication" and case.expected_status is None:
            test_lines.append("// Spec does not declare an auth requirement; flag for review.")

        item: dict[str, Any] = {
            "name": f"{case.category.title()} - {case.name}",
            "request": request,
            "event": [
                {
                    "listen": "test",
                    "script": {"type": "text/javascript", "exec": test_lines},
                }
            ],
        }
        items.append(item)

    collection: dict[str, Any] = {
        "info": {
            "_postman_id": "auto-generated",
            "name": f"{method} {endpoint.path}",
            "description": case_description_block(endpoint),
            "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
        },
        "item": items,
    }

    return GeneratedFile(
        format="postman",
        filename=_filename(endpoint, "postman_collection.json"),
        language="json",
        content=json.dumps(collection, ensure_ascii=False, indent=2) + "\n",
    )


def render_jest(plan: TestPlan, endpoint: ParsedEndpoint) -> GeneratedFile:
    """Render the plan as a Jest + axios test file."""
    method = endpoint.method.upper()
    lines: list[str] = [
        "/**",
        f" * Auto-generated Jest tests for {method} {endpoint.path}.",
        " *",
        " * Run with:",
        f" *   API_BASE_URL=https://api.example.com npx jest {endpoint.method}_{_safe_filename_segment(endpoint.path)}_test.js",
        " *",
        " * Replace REPLACE_WITH_TOKEN placeholders with real values.",
        " */",
        "",
        "'use strict';",
        "",
        "const axios = require('axios');",
        "",
        f"const BASE_URL = process.env.API_BASE_URL || '{_DEFAULT_BASE_URL}';",
        f"const PATH = '{endpoint.path}';",
        f"const PERF_BUDGET_MS = {int(_PERF_BUDGET_SECONDS * 1000)};",
        "",
        "function makeClient(extraHeaders = {}) {",
        "  return axios.create({",
        "    baseURL: BASE_URL,",
        "    timeout: 10000,",
        "    headers: { 'Content-Type': 'application/json', ...extraHeaders },",
        "  });",
        "}",
        "",
    ]

    for idx, case in enumerate(plan.cases, start=1):
        hint = case.request_hint
        test_name = re.sub(r"[^A-Za-z0-9]+", "_", case.name).strip("_").lower() or f"case_{idx}"
        method_literal = (hint.get("method") or method).lower()
        path_literal = hint.get("path") or endpoint.path
        headers_literal = _format_headers(hint.get("headers", {}), "javascript")
        params_literal = _format_params(hint.get("params", {}), "javascript")
        body_literal = _format_body(hint.get("body"), "javascript")

        lines.extend(
            [
                f"describe('{case.category} — {case.name}', () => {{",
                f"  test('{case.name}', async () => {{",
                f"    const client = makeClient({headers_literal});",
                "    const start = Date.now();",
                f"    let response;",
                f"    try {{",
                f"      response = await client.{{{method_literal}}}({_param_literal(path_literal, 'javascript')}, {{",
                f"        params: {params_literal},",
                f"        ...({body_literal} === null ? {{}} : {{ data: {body_literal} }}),",
                "      });",
                "    } catch (err) {",
                "      response = err.response;",
                "    }",
                "    const elapsed = Date.now() - start;",
            ]
        )

        if case.category == "performance":
            lines.append(f"    expect(elapsed).toBeLessThan(PERF_BUDGET_MS);")
        if case.category in {"positive", "negative", "authentication"} and case.expected_status is not None:
            lines.append(f"    expect(response.status).toBe({case.expected_status});")
        if case.category == "security":
            lines.append("    expect(response.status).toBeLessThan(500);")
        if case.category == "boundary":
            lines.append("    expect(response.status).toBeLessThan(500);")
        if case.category == "authentication" and case.expected_status is None:
            lines.append("    // Spec does not declare an auth requirement; flag for review.")

        lines.extend(["  });", "});", ""])

    return GeneratedFile(
        format="jest",
        filename=_filename(endpoint, "test.js"),
        language="javascript",
        content="\n".join(lines).rstrip() + "\n",
    )


def render_restassured(plan: TestPlan, endpoint: ParsedEndpoint) -> GeneratedFile:
    """Render the plan as a RestAssured + JUnit 5 test class."""
    method = endpoint.method.upper()
    method_to_rs = {
        "GET": "get",
        "POST": "post",
        "PUT": "put",
        "PATCH": "patch",
        "DELETE": "delete",
        "OPTIONS": "options",
        "HEAD": "head",
    }
    class_name = (
        "Test"
        + endpoint.method.capitalize()
        + "".join(part.capitalize() for part in re.split(r"[^A-Za-z0-9]+", endpoint.path) if part)
    )

    lines: list[str] = [
        "import static io.restassured.RestAssured.given;",
        "import static org.hamcrest.Matchers.lessThan;",
        "",
        "import io.restassured.RestAssured;",
        "import org.junit.jupiter.api.BeforeAll;",
        "import org.junit.jupiter.api.Test;",
        "",
        f"/// Auto-generated tests for {method} {endpoint.path}.",
        f"/// Run with: mvn -Dtest={class_name} test",
        "public class " + class_name + " {",
        "",
        f"    private static final String BASE_URL = System.getenv().getOrDefault(\"API_BASE_URL\", \"{_DEFAULT_BASE_URL}\");",
        f"    private static final String PATH = \"{endpoint.path}\";",
        f"    private static final long PERF_BUDGET_MS = {int(_PERF_BUDGET_SECONDS * 1000)};",
        "",
        "    @BeforeAll",
        "    static void setup() {",
        "        RestAssured.baseURI = BASE_URL;",
        "    }",
        "",
    ]

    for idx, case in enumerate(plan.cases, start=1):
        hint = case.request_hint
        method_literal = (hint.get("method") or method).lower()
        rs_method = method_to_rs.get(method_literal.upper(), method_literal)
        method_name = "test" + re.sub(r"[^A-Za-z0-9]+", "_", case.name).strip("_")
        headers_literal = _format_headers(hint.get("headers", {}), "java")
        params_literal = _format_params(hint.get("params", {}), "java")
        body_literal = _format_body(hint.get("body"), "java")

        lines.extend(
            [
                f"    @Test",
                f"    void {method_name}() {{",
                f"        var request = given()",
                f"            .headers({headers_literal})",
                f"            .queryParams({params_literal})",
            ]
        )
        if body_literal not in {"null", "None"}:
            lines.append(f"            .body({body_literal})")
        path_literal = hint.get("path") or endpoint.path
        lines.append(f"            .when()")
        lines.append(f"            .{rs_method}(\"{path_literal}\")")
        lines.append(f"            .then()")

        assertions: list[str] = []
        if case.category in {"positive", "negative", "authentication"} and case.expected_status is not None:
            assertions.append(f".statusCode({case.expected_status})")
        if case.category == "performance":
            assertions.append(f".time(lessThan(PERF_BUDGET_MS))")
        if case.category == "security":
            assertions.append(".statusCode(lessThan(500))")
        if case.category == "boundary":
            assertions.append(".statusCode(lessThan(500))")
        if not assertions:
            assertions.append("// no assertions — see TestPlan in the dashboard")
        lines.append("            " + "\n            ".join(assertions) + ";")
        lines.append("    }")
        lines.append("")

    lines.append("}")
    return GeneratedFile(
        format="restassured",
        filename=_filename(endpoint, "java"),
        language="java",
        content="\n".join(lines).rstrip() + "\n",
    )


# ---------------------------------------------------------------------------
# Public entry point
# ---------------------------------------------------------------------------


def case_description_block(endpoint: ParsedEndpoint) -> str:
    """Return a small Markdown-ish description for the Postman collection header."""
    bits: list[str] = []
    if endpoint.summary:
        bits.append(endpoint.summary)
    if endpoint.description:
        bits.append(endpoint.description)
    if endpoint.operation_id:
        bits.append(f"`operationId: {endpoint.operation_id}`")
    return "\n\n".join(bits) or f"Auto-generated collection for {endpoint.method.upper()} {endpoint.path}."


def render_all(plan: TestPlan, endpoint: ParsedEndpoint) -> list[GeneratedFile]:
    """Render the plan in all 4 formats."""
    return [
        render_pytest(plan, endpoint),
        render_postman(plan, endpoint),
        render_jest(plan, endpoint),
        render_restassured(plan, endpoint),
    ]
