export function Header() {
  return (
    <header className="flex flex-col gap-2">
      <p className="text-xs uppercase tracking-[0.3em] text-sky-400">API Detective</p>
      <h1 className="text-4xl font-bold tracking-tight text-ink-50 sm:text-5xl">
        Inspect any API endpoint in real time.
      </h1>
      <p className="max-w-2xl text-sm text-ink-400 sm:text-base">
        Paste a public API URL, fire a request through our backend, and inspect the response —
        status, timing, headers and a pretty-printed body.
      </p>
    </header>
  );
}
