# CI/CD Workflows

## Continuous Integration (`.github/workflows/ci.yml`)
Triggers on `push` and `pull_request` to `main`:
1. `npm ci`
2. Build `@skillforge/shared-types` and `@skillforge/validation`
3. `prisma validate` and `prisma generate`
4. `npm run lint` (strict TypeScript checks on API & Web)
5. `npm run test` (Jest backend unit/security suite)
6. `npm run build:api` and `npm run build:web`
7. `npm audit --omit=dev --audit-level=critical`
8. Docker image build verification for both `api` and `web`

## Continuous Delivery (`.github/workflows/cd.yml`)
Triggers **only** on push to `main` or manual `workflow_dispatch` (never pull requests):
- Authenticates to GHCR with `GITHUB_TOKEN` (no credentials printed).
- Builds and pushes versioned Docker images (`<sha>` and `latest`).
- Supports rollback by re-running `workflow_dispatch` with a previous `image_tag`.

Required GitHub Secret for CD:
- `NEXT_PUBLIC_API_URL` (production HTTPS API base URL, e.g. `https://api.yourdomain.com/api/v1`).
