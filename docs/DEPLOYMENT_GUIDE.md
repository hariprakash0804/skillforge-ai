# Production Deployment Guide

## Hosting Options Evaluated
| Option | Free / Low-Cost Tier | Docker | PostgreSQL | Best Fit |
|---|---|---|---|---|
| **Render + Neon/Supabase** | Free Postgres (Neon/Supabase) + paid web services for always-on | Yes | Managed | Easiest managed setup |
| **Railway** | Low-cost usage-based (limited trial credit) | Yes | Managed | Simple monorepo Docker deploys |
| **Fly.io** | Small free/low-cost VMs | Yes | Managed/attached | Global edge + Docker |
| **Single VPS (Hetzner / DO / Oracle Free)** | Free (Oracle Ampere) or ~$5/mo | Yes | `docker-compose.prod.yml` | Full control, lowest cost |

## Production Environment Checklist
- `NODE_ENV=production`
- `DATABASE_URL` (TLS-enabled PostgreSQL URL; use connection pooling such as PgBouncer/Neon pooler for serverless scaling)
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (distinct random values, ≥ 32 chars each)
- `CORS_ORIGIN` (exact HTTPS web origin, no wildcard `*`)
- `COOKIE_SECURE=true` (enforced automatically when `NODE_ENV=production`)
- `NEXT_PUBLIC_API_URL` (HTTPS API URL baked into Web build)
- Optional: `AI_PROVIDER=gemini` + `GEMINI_API_KEY`, or `OLLAMA_BASE_URL`
- Optional: `JUDGE0_API_URL` + `JUDGE0_API_KEY` (until set, coding evaluation safely returns `BLOCKED`)

## Migration Procedure
Never run `prisma migrate reset` in production. Always run:
```bash
npx prisma migrate deploy
```
