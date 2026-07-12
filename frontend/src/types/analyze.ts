/** Domain types for the analyze endpoint. Mirrors the backend Pydantic models. */

export type Severity = 'Low' | 'Medium' | 'High';

export interface AnalyzeError {
  message: string;
  type: string | null;
}

export interface PerformanceInsight {
  response_time_ms: number;
  response_size: number;
  performance_score: number;
}

/**
 * Spec-shaped headers object. The backend returns the full flat
 * `Record<string, string>` for compatibility with Phase 1, but for the
 * Phase 2 cards we expose a dedicated `missing_headers` list.
 */
export interface HeadersInsight {
  missing_headers: string[];
}

export interface ResponseInsight {
  is_json: boolean;
  is_empty: boolean;
  response_size_kb: number;
}

export interface EndpointInfo {
  redirected: boolean;
  status_code: number;
}

export interface HealthIssue {
  severity: Severity;
  title: string;
  description: string;
}

export interface AnalyzeResponse {
  // --- Phase 1: raw capture (unchanged) ---
  status_code: number;
  response_time_ms: number;
  headers: Record<string, string>;
  body: unknown;
  content_type: string;
  response_size: number;
  error: AnalyzeError | null;

  // --- Phase 2: inspector output ---
  performance?: PerformanceInsight;
  /** Spec uses `headers.missing_headers` — exposed as a separate insight object. */
  headers_insight?: HeadersInsight;
  response_insight?: ResponseInsight;
  endpoint?: EndpointInfo;
  health_score?: number;
  issues?: HealthIssue[];
}

export interface AnalyzeApiError {
  detail: string;
}
