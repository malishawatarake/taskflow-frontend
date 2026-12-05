# TaskFlow Studio

An intelligent task management application combining a React dashboard, a Python REST API, explainable task prioritization, and supervised machine learning.

## Features

- Create, edit, complete, delete, search, and filter tasks.
- Set difficulty, importance, an optional deadline, and estimated effort.
- Rank pending tasks with explainable priority scores.
- Suggest task categories using a trained text classifier.
- Visualize completion, priority distribution, and upcoming estimated workload.
- Switch between light and dark themes and open Spotlight-style search with Ctrl+K.

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite, JavaScript, CSS, SVG |
| Backend | Python, FastAPI, Uvicorn, Pydantic |
| Database | SQLite |
| Machine learning | scikit-learn, TF-IDF, logistic regression |
| Testing | pytest, FastAPI TestClient |

## Architecture

```mermaid
flowchart TD
    A[React dashboard] <-->|HTTP and JSON| B[FastAPI REST API]
    B --> C[(SQLite)]
    B --> D[Rule-based priority engine]
    B --> E[ML category classifier]
```

The priority engine uses weighted rules for urgency (40 points), importance (30), difficulty (20), and estimated effort (10). It returns ranked pending tasks and explanatory reasons. The separate ML classifier learns from labeled task titles using TF-IDF features and logistic regression. Category predictions are suggestions, not saved task metadata.

## Run locally

Prerequisites: Python (developed with Python 3.13), Node.js and npm compatible with the frontend's Vite version, and the backend and frontend source folders.

### Backend (Windows PowerShell)

From the `taskflow-api` folder:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn api:app --reload
```

API: http://127.0.0.1:8000  
Interactive API documentation: http://127.0.0.1:8000/docs

### Frontend (separate terminal)

From the `taskflow-frontend` folder:

```powershell
npm ci
npm run dev
```

Open http://localhost:5173 (or the URL shown in the terminal). The frontend defaults to the local API. For a hosted API, configure the public build-time `VITE_API_URL` environment variable and rebuild. Configure the backend to allow the actual frontend origin.

## Public demonstration mode

In a separate backend terminal, stop any running server before switching modes:

```powershell
$env:TASKFLOW_DEMO_MODE = "true"
.\.venv\Scripts\python.exe -m uvicorn api:app --reload
```

The server uses `taskflow_demo.db` instead of `tasks.db`, creates eight fictional tasks on first startup, and rejects task creation, updates and deletion with HTTP 403. Reading tasks, recommendations and AI classification remains available. To return to local writable mode, stop the server, set `$env:TASKFLOW_DEMO_MODE = "false"`, and restart.

For public hosting set `TASKFLOW_DEMO_MODE=true` on the backend and `CORS_ORIGINS` to the exact hosted frontend origin. Set `VITE_API_URL` on the frontend to the hosted backend URL before building. CORS is not authentication. Never deploy the private database or expose the unauthenticated writable mode.

## API reference

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/` | API version and demo-mode status |
| GET | `/tasks` | Retrieve all tasks |
| GET | `/tasks/{task_id}` | Retrieve a task |
| POST | `/tasks` | Create a task |
| PUT | `/tasks/{task_id}` | Update a task |
| DELETE | `/tasks/{task_id}` | Delete a task |
| GET | `/recommendations` | Retrieve ranked pending tasks |
| POST | `/ai/category` | Suggest a category for a task title |

Example classifier request:

```json
{"title": "Fix Python code bug"}
```

Example response:

```json
{"title": "Fix Python code bug", "category": "Software development"}
```

## Testing

From the backend folder:

```powershell
.\.venv\Scripts\python.exe -m pytest -v
```

The suite covers task CRUD, input validation, database migrations and constraints, priority ranking, and classifier behavior. The release candidate passed all 60 backend tests, including demo isolation and write protection. The Studio frontend production build passed before the final demo UI update. Classifier behavior tests are not a measure of real-world model accuracy.

From the frontend folder:

```powershell
npm run build
```

## Screenshots

Add screenshots of the Studio dashboard, both themes, and the ML category suggestion here. Use fictional task data and remove any personal information.

## Release and limitations

- Status: v1.0 release candidate; hosted deployment and final verification pending.
- The application was developed as a guided learning project, with hands-on implementation, testing and debugging and AI-assisted frontend and ML development.
- The classifier uses a small hand-labeled dataset and has not been validated for broad generalization.
- Authentication and per-user task isolation are not implemented. Do not expose a shared, unrestricted writable API or upload a private task database.
- SQLite storage on an ephemeral hosting filesystem may reset. A hosted demo must use fictional data; a production release would need durable storage and appropriate access controls.
- Workload analytics represent estimated hours by upcoming deadlines, not measured productivity or actual time spent.

## Roadmap

- Authentication, authorization, and user-specific workspaces.
- Persistent production storage and improved automated integration coverage.
- A larger, independently evaluated ML dataset.

## Live Demo

- Application: https://malishawatarake.github.io/taskflow-frontend/
- REST API: https://malisha.pythonanywhere.com/
- API Documentation: https://malisha.pythonanywhere.com/docs

## Release Status

Version: 1.0.0
Released: December 5, 2026
Automated tests: 60 passed
Deployment: Successful

The public demo uses fictional data and read-only task
access. Machine-learning classification remains interactive.