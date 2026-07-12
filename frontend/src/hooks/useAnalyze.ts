import { useCallback, useRef, useState } from 'react';
import { analyzeUrl, AnalyzeServiceError } from '../services/analyzeService';
import type { AnalyzeResponse } from '../types/analyze';

interface UseAnalyzeState {
  data: AnalyzeResponse | null;
  isLoading: boolean;
  error: string | null;
  analyze: (url: string) => Promise<void>;
  reset: () => void;
}

export function useAnalyze(): UseAnalyzeState {
  const [data, setData] = useState<AnalyzeResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const analyze = useCallback(async (url: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setError(null);
    setData(null);

    try {
      const result = await analyzeUrl(url, controller.signal);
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

  return { data, isLoading, error, analyze, reset };
}
