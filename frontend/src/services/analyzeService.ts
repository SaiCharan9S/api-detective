import type { AnalyzeApiError, AnalyzeResponse, SpecScanResponse } from '../types/analyze';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

export class AnalyzeServiceError extends Error {
  public readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'AnalyzeServiceError';
    this.status = status;
  }
}

export async function analyzeUrl(url: string, signal?: AbortSignal): Promise<AnalyzeResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new AnalyzeServiceError('Request was cancelled.');
    }
    throw new AnalyzeServiceError('Network error: the backend is unreachable.');
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    // ignore – we will surface a generic message below
  }

  if (!response.ok) {
    const detail = (payload as AnalyzeApiError | null)?.detail ?? `Request failed with status ${response.status}`;
    throw new AnalyzeServiceError(detail, response.status);
  }

  return payload as AnalyzeResponse;
}

export async function scanSpec(
  spec: string,
  signal?: AbortSignal,
): Promise<SpecScanResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/scan-spec`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ spec }),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new AnalyzeServiceError('Request was cancelled.');
    }
    throw new AnalyzeServiceError('Network error: the backend is unreachable.');
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    // ignore — handled below
  }

  if (!response.ok) {
    const detail =
      (payload as AnalyzeApiError | null)?.detail ?? `Request failed with status ${response.status}`;
    throw new AnalyzeServiceError(detail, response.status);
  }

  return payload as SpecScanResponse;
}
