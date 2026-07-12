# API Detective – Frontend

React + Vite + TypeScript + TailwindCSS dashboard for the API Detective backend.

## Run

```bash
cd frontend
cp .env.example .env       # adjust VITE_API_BASE_URL if needed
npm install
npm run dev
```

Open http://localhost:5173.

The Vite dev server proxies `/api/*` to `http://localhost:8000`, so you can also set
`VITE_API_BASE_URL=/api/v1` and skip CORS during development.
