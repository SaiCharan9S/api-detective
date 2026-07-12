import type {
  AnalyzeApiError,
  AnalyzeResponse,
  SpecScanEndpoint,
  SpecScanResponse,
  TestGenerationResponse,
} from '../types/analyze';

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

export async function generateTests(
  endpoint: SpecScanEndpoint,
  signal?: AbortSignal,
): Promise<TestGenerationResponse> {
  // Build a slim endpoint payload that matches the backend's ParsedEndpoint
  // shape. We strip the analyzer-only fields so the backend doesn't reject it.
  const slim = {
    method: endpoint.method,
    path: endpoint.path,
    operation_id: endpoint.operation_id,
    summary: endpoint.summary,
    description: endpoint.description,
    tags: endpoint.tags,
    parameters: endpoint.parameters,
    responses: endpoint.responses,
    declared_status: inferDeclaredStatus(endpoint),
    security_required: false, // the spec-scan row doesn't carry this; the backend defaults to false
    request_body_description: null,
  };

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/generate-tests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: slim }),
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
      (payload as AnalyzeApiError | null)?.detail ??
      `Request failed with status ${response.status}`;
    throw new AnalyzeServiceError(detail, response.status);
  }

  return payload as TestGenerationResponse;
}

function inferDeclaredStatus(endpoint: SpecScanEndpoint): number | null {
  // The dashboard's SpecScanEndpoint doesn't carry declared_status. Pick
  // the first numeric 2xx from `responses` so the backend can default to it.
  for (const key of Object.keys(endpoint.responses)) {
    if (key === 'default') continue;
    const n = Number.parseInt(key, 10);
    if (Number.isFinite(n) && n >= 200 && n < 300) return n;
  }
  return null;
}
