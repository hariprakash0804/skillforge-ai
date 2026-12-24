# Setup Guide (Windows)

## Detected Environment

During Phase 1 setup on this machine:
- **Node.js** `v20.15.1` — installed
- **npm** `10.8.2` — installed (used for workspaces)
- **Git** `2.56.0.windows.4` — installed
- **PostgreSQL** — not installed
- **Docker Desktop** — not installed
- **Python** — not installed

## Installing Missing Prerequisites

### Option A: Docker Desktop (recommended for PostgreSQL + Redis)
```powershell
winget install Docker.DockerDesktop
```
After restarting Docker Desktop:
```powershell
docker compose up -d
```

### Option B: Local PostgreSQL (without Docker)
```powershell
winget install PostgreSQL.PostgreSQL.16
```
Then create the database matching `.env.example`:
```sql
CREATE USER skillforge WITH PASSWORD 'skillforge_dev_password';
CREATE DATABASE skillforge_ai OWNER skillforge;
```

### Python (for AI Service in Phase 7)
```powershell
winget install Python.Python.3.12
```
Then run:
```powershell
cd apps\ai-service
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## Database Migration (once PostgreSQL is running)
```powershell
npm run prisma:migrate --workspace=@skillforge/api -- --name init
```
