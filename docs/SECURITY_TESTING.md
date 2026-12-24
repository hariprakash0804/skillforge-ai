# SkillForge AI — Security Testing Guide

## Automated Security Test Suites (Backend — Jest)
Run:
```powershell
npm run test --workspace=@skillforge/api
```
Covers:
- **Auth (`auth.service.spec.ts`, `auth.controller.spec.ts`, `auth-guards.spec.ts`, `auth-dto.validation.spec.ts`):** Argon2id hashing, duplicate email rejection, generic login errors, concurrent refresh token race reuse detection, forced `Secure` cookie in production, CSRF `Origin` rejection (`403`), expired/wrong-type token rejection, RBAC `403`.
- **Multi-tenancy (`org-membership.guard.spec.ts`, `organizations.service.spec.ts`, `invitations.service.spec.ts`):** Cross-tenant denial, org-role precedence over global role, `SUPER_ADMIN` escalation block, last-admin protection, hashed invitation tokens, `devToken` hidden in production.
- **Assessment integrity (`questions.service.spec.ts`, `assessments.service.spec.ts`, `candidate.service.spec.ts`):** Cross-tenant question assignment denied, published assessment immutability, answer-key & hidden test-case stripping, IDOR attempt denial, server-authoritative expiration, optimistic autosave conflict (`409`), idempotent submit.
- **Evaluation engine (`evaluation.spec.ts`):** Deterministic grading, partial credit, negative marking, `BLOCKED` status without Judge0, hidden test-case confidentiality, AI schema validation, atomic lease claim, stale-worker lease fencing, dead-letter recovery.
- **AI & Admin/Analytics (`ai.spec.ts`, `analytics-admin.spec.ts`):** Provider selection, mocked Gemini/Ollama HTTP calls, malformed JSON rejection, quota enforcement (`429`), prompt-injection tag stripping, CSV formula-injection neutralization, Super Admin self-suspension block, refresh token revocation on suspension, production secret validation.

## Static & Dependency Checks
- Unsafe sink scan across 163 TS/TSX files (`dangerouslySetInnerHTML`, `$queryRawUnsafe`, `$executeRawUnsafe`, `eval`, `new Function`, `innerHTML`): **0 findings**.
- Production dependency audit: `npm audit --omit=dev`.
