import { useCallback, useRef, useState } from 'react';
import { AnalyzeServiceError, scanSpec } from '../services/analyzeService';
import type { SpecScanResponse } from '../types/analyze';

interface UseScanSpecState {
  data: SpecScanResponse | null;
  isLoading: boolean;
  error: string | null;
  scan: (spec: string) => Promise<void>;
  reset: () => void;
}

export function useScanSpec(): UseScanSpecState {
  const [data, setData] = useState<SpecScanResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const scan = useCallback(async (spec: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setError(null);
    setData(null);

    try {
      const result = await scanSpec(spec, controller.signal);
      setData(result);
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }
      const message = err instanceof AnalyzeServiceError ? err.message : 'Unexpected error.';
      setError(message);
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setData(null);
    setError(null);
    setIsLoading(false);
  }, []);

  return { data, isLoading, error, scan, reset };
}
