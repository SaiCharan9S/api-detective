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

export interface PaginationInsight {
  has_pagination: boolean;
  detected_fields: string[];
  style: string | null;
}

export interface NamingInsight {
  style: string | null;
  consistent: boolean;
  total_fields: number;
}

export interface ValidationInsight {
  has_validation: boolean;
  detected_fields: string[];
}

export interface DuplicateFieldInsight {
  empty_objects: number;
  empty_arrays: number;
  null_fields: number;
  duplicate_keys: string[];
}

export type StatusCodeCategory =
  | 'info'
  | 'success'
  | 'redirect'
  | 'client_error'
  | 'server_error'
  | 'unreachable';

export interface StatusCodeInsight {
  status_code: number;
  category: StatusCodeCategory;
  appropriate: boolean;
  note: string | null;
}

export interface ErrorStructureInsight {
  is_error: boolean;
  present_fields: string[];
  expected_fields: string[];
  consistent: boolean;
}

export interface QualityInsight {
  score: number;
  pagination: PaginationInsight;
  naming: NamingInsight;
  validation: ValidationInsight;
  duplicates: DuplicateFieldInsight;
  status_code: StatusCodeInsight | null;
  error_structure: ErrorStructureInsight | null;
  issues: HealthIssue[];
}

export interface AIReview {
  summary: string;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  priority_fixes: string[];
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
  quality?: QualityInsight;
  ai_review?: AIReview | null;
}

export interface AnalyzeApiError {
  detail: string;
}

export type AppMode = 'endpoint' | 'spec';

// --- Phase 7: OpenAPI / Swagger spec scanner ---

export type EndpointStatus = 'healthy' | 'warning' | 'critical';

export interface SpecParameter {
  name: string;
  in_: string;
  required: boolean;
  schema_type: string | null;
  description: string | null;
}

export interface SpecScanEndpoint {
  method: string;
  path: string;
  operation_id: string | null;
  summary: string | null;
  description: string | null;
  tags: string[];
  parameters: SpecParameter[];
  responses: Record<string, string>;
  health_score: number;
  security_score: number;
  quality_score: number;
  status: EndpointStatus;
  issues: HealthIssue[];
}

export interface SpecSummary {
  total_endpoints: number;
  healthy: number;
  warnings: number;
  critical: number;
  average_health: number;
  tag_breakdown: Record<string, number>;
  truncated: boolean;
}

export interface SpecScanResponse {
  version: string;
  title: string;
  api_version: string | null;
  summary: SpecSummary;
  endpoints: SpecScanEndpoint[];
  ai_review: AIReview | null;
}

// --- Phase 8: API Test Generator ---

export type TestCategory =
  | 'positive'
  | 'negative'
  | 'boundary'
  | 'security'
  | 'performance'
  | 'authentication';

export type TestFormat = 'pytest' | 'postman' | 'jest' | 'restassured';

export interface TestCase {
  name: string;
  category: TestCategory;
  description: string;
  expected_status: number | null;
  request_hint: Record<string, unknown>;
}

export interface TestPlan {
  endpoint_method: string;
  endpoint_path: string;
  operation_id: string | null;
  cases: TestCase[];
}

export interface GeneratedFile {
  format: TestFormat;
  filename: string;
  language: string;
  content: string;
}

export interface TestGenerationResponse {
  plan: TestPlan;
  files: GeneratedFile[];
}
