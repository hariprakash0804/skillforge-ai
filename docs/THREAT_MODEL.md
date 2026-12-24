# SkillForge AI — Threat Model

## 1. System Overview
Multi-tenant AI-powered technical assessment platform:
- **Web (`apps/web`):** Next.js 14 App Router (in-memory access tokens, HTTP-only refresh cookie).
- **API (`apps/api`):** NestJS 10 REST API (`/api/v1`), Prisma ORM, PostgreSQL.
- **External/Optional Services:** Judge0 CE (isolated code execution), Gemini/Ollama (AI providers), Redis/BullMQ (future distributed queue).

## 2. Trust Boundaries
1. Browser ↔ NestJS API (untrusted client input; CORS + CSRF Origin check + DTO validation).
2. Tenant A ↔ Tenant B (enforced via `OrgMembershipGuard` + `organizationId`-scoped Prisma queries).
3. Candidate ↔ Assessment Integrity (sanitized snapshots strip answer keys, explanations, hidden test cases).
4. NestJS API ↔ External AI / Code Execution (untrusted prompt delimiters; zero in-process code execution).

## 3. Key Threats & Mitigations
| Threat | Mitigation | Status |
|---|---|---|
| Credential stuffing / enumeration | Argon2id hashing, timing-safe dummy verify, generic login errors, rate limiting | Verified |
| Refresh token theft / replay | SHA-256 hashed DB storage, atomic conditional claim, reuse revokes all sessions | Verified |
| Cross-tenant IDOR | `OrgMembershipGuard` verifies active membership + org-specific role | Verified |
| Suspended user continued access | `updateUserStatus()` atomically revokes all active refresh tokens | Fixed in Phase 9 |
| Concurrent job double-grading | Unique `idempotencyKey`, atomic lease claim, fenced lease check on completion | Verified |
| Formula injection in CSV exports | `escapeCsvCell()` prefixes `=`, `+`, `-`, `@`, `\t`, `\r` with `'` | Verified |
| Arbitrary candidate code execution | Zero in-process execution; Judge0 CE adapter returns `BLOCKED` if unconfigured | Verified |
| Prompt injection | `wrapUntrustedInput()` strips forged delimiter tags; Zod validates all LLM JSON | Verified |
| Malicious resume uploads | MIME allowlist, size limit (10 MB), filename sanitization | Dev metadata adapter only |
