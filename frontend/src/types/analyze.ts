/** Domain types for the analyze endpoint. Mirrors the backend Pydantic models. */

export interface AnalyzeError {
  message: string;
  type: string | null;
}

export interface AnalyzeResponse {
  status_code: number;
  response_time_ms: number;
  headers: Record<string, string>;
  body: unknown;
  content_type: string;
  response_size: number;
  error: AnalyzeError | null;
}

export interface AnalyzeApiError {
  detail: string;
}
