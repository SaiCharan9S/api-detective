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

/**
 * CORS analysis. Each field is the *name* of the CORS response header when
 * present, or null when absent. Values are never reported.
 */
export interface CorsInsight {
  allow_origin: string | null;
  allow_methods: string | null;
  allow_headers: string | null;
  allow_credentials: string | null;
  expose_headers: string | null;
  max_age: string | null;
}

export interface SecurityInsight {
  score: number;
  https: boolean;
  missing_headers: string[];
  cors: CorsInsight;
  /** Header *names* (e.g. "server", "x-powered-by") — never values. */
  technology_leaks: string[];
  /** Field *names* (e.g. "user.api_key") found in the body — never values. */
  sensitive_fields: string[];
  /** True if any auth-related header name is present (e.g. WWW-Authenticate). */
  authentication: boolean;
  issues: HealthIssue[];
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

  // --- Phase 3: security inspector output ---
  security?: SecurityInsight;
}

export interface AnalyzeApiError {
  detail: string;
}
