# Docker Setup Guide

## Local Development (`docker-compose.yml`)
Starts PostgreSQL 16 and Redis 7 with localhost port bindings for running `apps/api` and `apps/web` locally:
```powershell
docker compose up -d
```

## Production Stack (`docker-compose.prod.yml`)
Runs PostgreSQL (internal network only, **no exposed host port**), NestJS API, and Next.js Web using non-root multi-stage images:
```bash
cp .env.example .env
# Fill in strong secrets in .env (never commit .env!)
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml up -d
# Apply Prisma migrations safely:
docker compose -f docker-compose.prod.yml exec api npx prisma migrate deploy
```

## Images
- `infrastructure/docker/api.Dockerfile` — Node 24 LTS Alpine, Prisma client generated, non-root `node` user, health check on `GET /api/v1/health`.
- `infrastructure/docker/web.Dockerfile` — Node 24 LTS Alpine, non-root `node` user, health check on `GET /`.
- `.dockerignore` prevents `.env`, secrets, `node_modules`, `.next`, `dist`, and `uploads` from entering image build contexts.
