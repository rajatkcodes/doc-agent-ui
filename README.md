# Doc Agent UI

Dark-themed React chat interface for the [autonomous-doc-agent](../autonomous-doc-agent)
backend. Prompt the agent in plain language; it plans its own task list, and the UI
streams live progress — status, percent, per-subtask states — then offers the finished
Word document for download. The **History** drawer lists every past prompt with its
document and a download button.

## Run

The backend must be up on `localhost:8000` (see the backend README — `make up`).

```bash
npm install
npm run dev        # http://localhost:5173
```

All API calls (`/agent`, `/history`, `/documents`) are proxied to the backend by the
Vite dev server (`BACKEND_URL` env var overrides the target), so there is no CORS
configuration anywhere.

## How it maps to the backend

| UI                              | Backend                        |
|---------------------------------|--------------------------------|
| Send prompt                     | `POST /agent` → 202 + job id   |
| Live job card (poll every 2s)   | `GET /history/{request_id}`    |
| History drawer                  | `GET /history?page=1`          |
| Download buttons                | `GET /documents/{request_id}`  |
| Header health dot (every 20s)   | `GET /health`                  |
