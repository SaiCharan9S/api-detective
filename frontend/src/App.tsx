import { useState } from 'react';
import { Header } from './components/Header';
import { AnalyzeForm } from './components/AnalyzeForm';
import { ResultPanel } from './components/ResultPanel';
import { ErrorBanner } from './components/ErrorBanner';
import { Skeleton } from './components/Skeleton';
import { SpecDashboard } from './components/OpenApiScanner/SpecDashboard';
import { useAnalyze } from './hooks/useAnalyze';
import { useScanSpec } from './hooks/useScanSpec';
import { isValidUrl } from './utils/validation';
import type { AnalyzeResponse, AppMode } from './types/analyze';

function App() {
  const analyzeState = useAnalyze();
  const scanState = useScanSpec();
  const [mode, setMode] = useState<AppMode>('endpoint');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (url: string) => {
    if (!isValidUrl(url)) {
      setValidationError('Please enter a valid http(s) URL.');
      return;
    }
    setValidationError(null);
    await analyzeState.analyze(url);
  };

  const handleResetAnalyze = () => {
    analyzeState.reset();
    setValidationError(null);
  };

  const result: AnalyzeResponse | null = analyzeState.data ?? null;

  return (
    <div className="mx-auto flex min-h-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
      <Header mode={mode} onModeChange={setMode} />

      {mode === 'endpoint' ? (
        <>
          <AnalyzeForm
            onSubmit={handleSubmit}
            isLoading={analyzeState.isLoading}
            onReset={handleResetAnalyze}
            hasResult={!!result}
          />

          {(validationError || analyzeState.error) && (
            <ErrorBanner message={validationError ?? analyzeState.error ?? ''} />
          )}

          {analyzeState.isLoading && <EndpointLoadingSkeleton />}

          {!analyzeState.isLoading && result && <ResultPanel result={result} />}
        </>
      ) : (
        <SpecDashboard
          data={scanState.data}
          isLoading={scanState.isLoading}
          error={scanState.error}
          onSubmit={scanState.scan}
          onReset={scanState.reset}
        />
      )}
    </div>
  );
}

function EndpointLoadingSkeleton() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-6">
      <div className="flex items-center gap-3 text-sm text-ink-300">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-ink-700 border-t-sky-400" />
        <span>Probing the endpoint…</span>
      </div>
      <div className="card flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-8">
        <div
          className="h-40 w-40 animate-pulse rounded-full bg-ink-700/40 ring-8 ring-ink-800/40"
          aria-hidden
        />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-72" />
          <Skeleton className="h-3 w-full" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-xl" />
              <Skeleton className="h-4 w-32" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          </div>
        ))}
      </div>
      <div className="card flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-xl" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    </div>
  );
}

export default App;
