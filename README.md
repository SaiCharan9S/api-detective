# API Detective

Phase 1 of API Detective: paste any API URL and inspect the response in real time.

```
┌──────────────┐    POST /api/v1/analyze    ┌──────────────┐
│   Frontend   │ ─────────────────────────▶ │   Backend    │ ─── HTTP GET ──▶  Target API
│ React + Vite │ ◀───────────────────────── │ FastAPI +    │
└──────────────┘    status, time, body      │  httpx       │
                                            └──────────────┘
```

## Layout

```
api-detective/
├── backend/      # FastAPI service (Python 3.14)
└── frontend/     # React + TypeScript + Vite + Tailwind dashboard
```

## Quick start

```bash
# 1. Backend
cd backend
./run.sh
# -> http://localhost:8000

# 2. Frontend (new terminal)
cd frontend
cp .env.example .env
npm install
npm run dev
# -> http://localhost:5173
```

## API

### POST `/api/v1/analyze`

```json
{ "url": "https://jsonplaceholder.typicode.com/users/1" }
```

```json
{
  "status_code": 200,
  "response_time_ms": 123.45,
  "headers": { "...": "..." },
  "body": { "...": "..." },
  "content_type": "application/json; charset=utf-8",
  "response_size": 1234,
  "error": null
}
```

## Notes

- Backend and frontend run independently.
- No mock data — every analysis is a real HTTP request.
- Errors (network, timeout, non-2xx) are surfaced cleanly in both UI and JSON.
