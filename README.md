# SkillForge AI

AI-powered technical assessment and recruitment platform built as a modular monorepo.

> **Current status:** Phase 1 — Foundation completed (monorepo, Next.js web app, NestJS API with health check & Swagger, Prisma PostgreSQL schema, FastAPI AI service skeleton, shared packages, and Docker Compose).

## Architecture

```
skillforge-ai/
├── apps/
│   ├── web/          # Next.js 14 (App Router, TypeScript strict, Tailwind, TanStack Query)
│   ├── api/          # NestJS 10 (REST /api/v1, Swagger /api/docs, Prisma ORM, Jest)
│   └── ai-service/   # FastAPI skeleton (Gemini / Ollama / mock provider ready)
├── packages/
│   ├── config/       # Shared TypeScript base configuration
│   ├── shared-types/ # Shared enums and API contracts
│   └── validation/   # Shared Zod validation schemas
├── docs/
│   └── setup-guide.md
├── docker-compose.yml
├── .env.example
└── package.json
```

## Quick Start

1. Copy `.env.example` to `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Install workspace dependencies:
   ```powershell
   npm install
   ```
3. Build shared packages and generate Prisma client:
   ```powershell
   npm run build --workspace=@skillforge/shared-types
   npm run build --workspace=@skillforge/validation
   npm run prisma:generate
   ```
4. Start PostgreSQL & Redis (requires Docker Desktop or local PostgreSQL):
   ```powershell
   docker compose up -d
   ```
5. Run API and Web in separate terminals:
   ```powershell
   npm run dev:api
   npm run dev:web
   ```

- Web App: `http://localhost:3000`
- API Health: `http://localhost:4000/api/v1/health`
- API Docs (Swagger): `http://localhost:4000/api/docs`

See [docs/setup-guide.md](docs/setup-guide.md) for prerequisite installation commands on Windows.
