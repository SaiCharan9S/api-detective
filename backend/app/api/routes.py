"""HTTP routes for the API Detective service."""
from fastapi import APIRouter, HTTPException, status

from app.models.analyze import AnalyzeRequest, AnalyzeResponse
from app.services.analyzer import analyze_url

router = APIRouter()


@router.post("/analyze", response_model=AnalyzeResponse)
async def analyze(payload: AnalyzeRequest) -> AnalyzeResponse:
    """Analyze the provided API URL and return response metadata."""
    try:
        return await analyze_url(str(payload.url))
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except Exception as exc:  # pragma: no cover - defensive guard
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unexpected error: {exc}",
        ) from exc
