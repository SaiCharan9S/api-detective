import { useState } from 'react';
import { Header } from './components/Header';
import { AnalyzeForm } from './components/AnalyzeForm';
import { ResultPanel } from './components/ResultPanel';
import { ErrorBanner } from './components/ErrorBanner';
import { useAnalyze } from './hooks/useAnalyze';
import { isValidUrl } from './utils/validation';
import type { AnalyzeResponse } from './types/analyze';

function App() {
  const { data, isLoading, error, analyze, reset } = useAnalyze();
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (url: string) => {
    if (!isValidUrl(url)) {
      setValidationError('Please enter a valid http(s) URL.');
      return;
    }
    setValidationError(null);
    await analyze(url);
  };

  const handleReset = () => {
    reset();
    setValidationError(null);
  };

  const result: AnalyzeResponse | null = data ?? null;

  return (
    <div className="mx-auto flex min-h-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
      <Header />

      <AnalyzeForm onSubmit={handleSubmit} isLoading={isLoading} onReset={handleReset} hasResult={!!result} />

      {(validationError || error) && <ErrorBanner message={validationError ?? error ?? ''} />}

      {isLoading && (
        <div className="flex items-center justify-center py-16" role="status" aria-live="polite">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-ink-700 border-t-sky-400" />
          <span className="sr-only">Analyzing API endpoint</span>
        </div>
      )}

      {!isLoading && result && <ResultPanel result={result} />}
    </div>
  );
}

export default App;
