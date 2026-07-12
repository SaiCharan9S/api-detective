# API Detective – Backend

FastAPI service that probes any public API endpoint and returns status, headers, timing and body.

Requires Python 3.14. Install with:

```bash
python3.14 -m venv .venv
source .venv/bin/activate   # or .venv\Scripts\activate on Windows
pip install -r requirements.txt
```

## Run

```bash
cd backend
./run.sh
```

The service listens on http://localhost:8000.

## Endpoints

- `POST /api/v1/analyze` – analyze a URL.
- `GET /health` – health check.

## Request

```json
{ "url": "https://jsonplaceholder.typicode.com/users/1" }
```

## Response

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
