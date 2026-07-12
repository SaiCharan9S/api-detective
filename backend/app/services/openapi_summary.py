"""Aggregate counts and averages for the OpenAPI dashboard."""
from __future__ import annotations

from app.models.openapi import EndpointAnalysis, SpecSummary


def summarize(analyses: list[EndpointAnalysis]) -> SpecSummary:
    """Compute the dashboard header aggregates from the per-endpoint analyses."""
    if not analyses:
        return SpecSummary(
            total_endpoints=0,
            healthy=0,
            warnings=0,
            critical=0,
            average_health=0.0,
            tag_breakdown={},
            truncated=False,
        )

    healthy = sum(1 for a in analyses if a.status == "healthy")
    warning = sum(1 for a in analyses if a.status == "warning")
    critical = sum(1 for a in analyses if a.status == "critical")
    avg = sum(a.health_score for a in analyses) / len(analyses)

    tag_breakdown: dict[str, int] = {}
    for a in analyses:
        if not a.tags:
            tag_breakdown.setdefault("(untagged)", 0)
            tag_breakdown["(untagged)"] += 1
        for t in a.tags:
            tag_breakdown[t] = tag_breakdown.get(t, 0) + 1

    return SpecSummary(
        total_endpoints=len(analyses),
        healthy=healthy,
        warnings=warning,
        critical=critical,
        average_health=round(avg, 1),
        tag_breakdown=tag_breakdown,
        truncated=False,
    )
