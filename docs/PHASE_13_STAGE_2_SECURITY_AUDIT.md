# Phase 13 — Stage 2: Authentication, RBAC, Rate Limiting & Multi-Tenant Isolation Audit

**Date:** 2026-12-26  
**Scope:** Complete endpoint audit across all 12 NestJS controllers, global rate limiting (`APP_GUARD`), multi-tenant isolation, privilege-escalation protection, and session revocation.

## 1. Complete Endpoint Security Matrix (12 Controllers)

| Controller | Route Pattern | Method(s) | Auth | Role / Ownership | Tenant Guard | Throttle | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `HealthController` | `/health` | GET | Public | — | — | `@SkipThrottle()` | PASS |
| `AuthController` | `/auth/register` | POST | `@Public()` | Self-assigns `CANDIDATE` only | — | `5/min` | PASS |
| `AuthController` | `/auth/login` | POST | `@Public()` | Active user, Argon2id + dummy verify | — | `10/min` | PASS |
| `AuthController` | `/auth/organization/register` | POST | `@Public()` | Atomic org + `ORGANIZATION_ADMIN` (never `SUPER_ADMIN`) | New tenant | `5/min` | PASS |
| `AuthController` | `/auth/organization/login` | POST | `@Public()` | `SUPER_ADMIN` or active `ORG_ADMIN`/`RECRUITER` membership | Active org | `10/min` | PASS |
| `AuthController` | `/auth/refresh` | POST | `@Public()` + CSRF Origin | HTTP-only cookie, atomic rotation, reuse detection | — | `20/min` | PASS |
| `AuthController` | `/auth/logout` | POST | `@Public()` + CSRF Origin | Revokes cookie session | — | Global `120/min` | PASS |
| `AuthController` | `/auth/logout-all` | POST | `JwtAuthGuard` | Authenticated user only | — | Global `120/min` | PASS |
| `AuthController` | `/auth/me` | GET | `JwtAuthGuard` | Authenticated user only | — | Global `120/min` | PASS |
| `AuthController` | `/auth/forgot-password` | POST | `@Public()` | Returns `501` (honest unconfigured SMTP) | — | `5/min` | PASS |
| `AdminController` | `/admin/overview`, `/monitoring`, `/organizations`, `/users`, `/:id/status` | GET, PATCH | `JwtAuthGuard`, `RolesGuard` | `SUPER_ADMIN` only | Platform | Global `120/min` | PASS |
| `AdminController` | `/admin/export/organizations.csv` | GET | `JwtAuthGuard`, `RolesGuard` | `SUPER_ADMIN` only | Platform | `10/min` | PASS |
| `OrganizationsController` | `/organizations` | POST, GET | `JwtAuthGuard` | Creates org (creator=`ORG_ADMIN`) / lists own active orgs | User-scoped | Global `120/min` | PASS |
| `OrganizationsController` | `/organizations/:id` | GET | `JwtAuthGuard`, `OrgMembershipGuard` | `ORG_ADMIN`, `RECRUITER` | Active org + active member | Global `120/min` | PASS |
| `OrganizationsController` | `/organizations/:id` | PATCH, DELETE | `JwtAuthGuard`, `OrgMembershipGuard` | `ORG_ADMIN` (soft-archive on DELETE) | Active org + active member | Global `120/min` | PASS |
| `OrganizationsController` | `/organizations/:id/members`, `/:memberId` | GET | `JwtAuthGuard`, `OrgMembershipGuard` | `ORG_ADMIN`, `RECRUITER` | Active org + active member | Global `120/min` | PASS |
| `OrganizationsController` | `/organizations/:id/members/:memberId` | PATCH, DELETE | `JwtAuthGuard`, `OrgMembershipGuard` | `ORG_ADMIN`; **fixed self-PATCH bypass**; last-admin guard; blocks `SUPER_ADMIN` | Active org + active member | Global `120/min` | PASS |
| `OrganizationsController` | `/organizations/:id/invitations` | POST, GET, `/:invitationId/revoke` | `JwtAuthGuard`, `OrgMembershipGuard` | `ORG_ADMIN` (create/revoke), `ORG_ADMIN`/`RECRUITER` (list) | Active org + active member | Global `120/min` | PASS |
| `InvitationsController` | `/invitations/accept` | POST | `JwtAuthGuard` | Email match + atomic claim + active org check | Token-scoped | Global `120/min` | PASS |
| `QuestionsController` | `/organizations/:id/questions/*` | POST, GET, PATCH, DELETE | `JwtAuthGuard`, `OrgMembershipGuard` | `ORG_ADMIN`, `RECRUITER` | Active org + active member | Global `120/min` | PASS |
| `AssessmentsController` | `/organizations/:id/assessments/*` | POST, GET, PATCH, DELETE | `JwtAuthGuard`, `OrgMembershipGuard` | `ORG_ADMIN`, `RECRUITER` | Active org + active member | Global `120/min` | PASS |
| `CandidateController` | `/candidates/me/*`, `/invitations/:id/accept|decline` | GET, PATCH, POST, DELETE | `JwtAuthGuard` | Current user ownership (`user.id`) | User-scoped | Global `120/min` | PASS |
| `CandidateController` | `/organizations/:id/assessments/:assessmentId/invitations` | POST, GET | `JwtAuthGuard`, `OrgMembershipGuard` | `ORG_ADMIN`, `RECRUITER` | Active org + active member | Global `120/min` | PASS |
| `CandidateController` | `/candidate/assessments/:id/*`, `/candidate/attempts/:attemptId/*` | GET, POST | `JwtAuthGuard` | Candidate ownership (`user.id`) | User-scoped | Global `120/min` | PASS |
| `CandidateController` | `/candidate/attempts/:attemptId/answers/:qId` & `/flag/:qId` | PUT, POST | `JwtAuthGuard` | Candidate ownership (`user.id`) | User-scoped | `180/min` (exam-safe) | PASS |
| `EvaluationController` | `/attempts/:attemptId/evaluate` | POST | `JwtAuthGuard` | Owner, `SUPER_ADMIN`, or **active** `ORG_ADMIN`/`RECRUITER` (**FIXED**) | Org-checked | Global `120/min` | PASS |
| `EvaluationController` | `/attempts/:attemptId/evaluation`, `/evaluations/:evalId` | GET | `JwtAuthGuard` | Owner (sanitized), `SUPER_ADMIN`, or **active** `ORG_ADMIN`/`RECRUITER` (**FIXED**) | Org-checked | Global `120/min` | PASS |
| `EvaluationController` | `/candidates/me/results` | GET | `JwtAuthGuard` | Candidate ownership (`user.id`) | User-scoped | Global `120/min` | PASS |
| `EvaluationController` | `/organizations/:id/evaluations/*` | GET, POST, PATCH | `JwtAuthGuard`, `OrgMembershipGuard` | `ORG_ADMIN`, `RECRUITER` | Active org + active member | Global `120/min` | PASS |
| `AiController` | `/organizations/:id/ai/generate-*`, `/analyze-performance` | POST | `JwtAuthGuard`, `OrgMembershipGuard` | `ORG_ADMIN`, `RECRUITER` | Active org + active member | `20/min` | PASS |
| `AiController` | `/organizations/:id/ai/usage` | GET | `JwtAuthGuard`, `OrgMembershipGuard` | `ORG_ADMIN`, `RECRUITER` | Active org + active member | Global `120/min` | PASS |
| `AnalyticsController` | `/organizations/:id/analytics/overview` | GET | `JwtAuthGuard`, `OrgMembershipGuard` | `ORG_ADMIN`, `RECRUITER` | Active org + active member | Global `120/min` | PASS |
| `AnalyticsController` | `/organizations/:id/analytics/export/evaluations.csv` | GET | `JwtAuthGuard`, `OrgMembershipGuard` | `ORG_ADMIN`, `RECRUITER` | Active org + active member | `10/min` | PASS |
| `AnalyticsController` | `/candidates/me/analytics` | GET | `JwtAuthGuard` | Candidate ownership (`user.id`) | User-scoped | Global `120/min` | PASS |
| `InterviewsController` | `/interviews/*` | POST, GET | `JwtAuthGuard` | Current user ownership (`user.id`) | User-scoped | Global `120/min` | PASS |

## 2. Authorization Findings & Fixes
1. **[HIGH — FIXED] Removed/suspended member bypass in `EvaluationService`:**
   - `triggerEvaluation()` and `authorizeAndMap()` queried `organizationMember` without verifying `membership.status === MembershipStatus.ACTIVE`. A `SUSPENDED` or `REMOVED` recruiter/admin could still trigger evaluations or view full reviewer/execution details.
   - **Fix:** Added `membership.status !== MembershipStatus.ACTIVE` rejection in both methods ([evaluation.service.ts](file:///d:/skillforge-ai/apps/api/src/evaluation/evaluation.service.ts)).
2. **[MEDIUM — FIXED] Self-deletion / self-suspension bypass via `PATCH /organizations/:id/members/:memberId`:**
   - `UpdateMemberDto` accepted `status: MembershipStatus.REMOVED` or `SUSPENDED`, bypassing the `DELETE` endpoint's self-deletion check.
   - **Fix:** Rejected self-removal (`403`, `"You cannot delete your own account."`) and self-suspension (`403`, `"You cannot suspend your own account."`) inside `OrganizationsService.updateMember()` ([organizations.service.ts](file:///d:/skillforge-ai/apps/api/src/organizations/organizations.service.ts)).
3. **[MEDIUM — FIXED] Missing global rate limiting (`APP_GUARD`):**
   - `ThrottlerGuard` previously covered only `AuthController`.
   - **Fix:** Registered `ThrottlerGuard` globally via `APP_GUARD` in [app.module.ts](file:///d:/skillforge-ai/apps/api/src/app.module.ts) (`120/min` global baseline), removed duplicate class-level `@UseGuards(ThrottlerGuard)` from [auth.controller.ts](file:///d:/skillforge-ai/apps/api/src/auth/auth.controller.ts) to prevent double-counting, added `@SkipThrottle()` on [health.controller.ts](file:///d:/skillforge-ai/apps/api/src/health/health.controller.ts), tightened AI (`20/min`) and CSV export (`10/min`) endpoints, and set exam-safe autosave/flag limits (`180/min`) on [candidate.controller.ts](file:///d:/skillforge-ai/apps/api/src/candidates/candidate.controller.ts).

## 3. Session & Token Security Review
- `JwtAuthGuard` verifies JWT signature + `type === 'access'` AND queries PostgreSQL on every request for live `user.status === ACTIVE`, `isActive`, `deletedAt`, and `role` → **immediate access-token revocation on user suspension/deletion and immediate role sync**.
- `OrgMembershipGuard` queries PostgreSQL on every request for live `organization.status === ACTIVE`, `deletedAt`, `membership.status === ACTIVE`, and `membership.role` → **immediate org access revocation on membership removal/suspension or org archival**.
- Refresh tokens use atomic conditional update (`revokedAt: null`), reuse detection (revokes all sessions for the user), SHA-256 storage, HTTP-only cookies, and CSRF `Origin`/`Referer` enforcement.

## 4. Files Modified / Created
- [app.module.ts](file:///d:/skillforge-ai/apps/api/src/app.module.ts)
- [auth.controller.ts](file:///d:/skillforge-ai/apps/api/src/auth/auth.controller.ts)
- [health.controller.ts](file:///d:/skillforge-ai/apps/api/src/health/health.controller.ts)
- [ai.controller.ts](file:///d:/skillforge-ai/apps/api/src/ai/ai.controller.ts)
- [admin.controller.ts](file:///d:/skillforge-ai/apps/api/src/admin/admin.controller.ts)
- [analytics.controller.ts](file:///d:/skillforge-ai/apps/api/src/analytics/analytics.controller.ts)
- [candidate.controller.ts](file:///d:/skillforge-ai/apps/api/src/candidates/candidate.controller.ts)
- [evaluation.service.ts](file:///d:/skillforge-ai/apps/api/src/evaluation/evaluation.service.ts)
- [organizations.service.ts](file:///d:/skillforge-ai/apps/api/src/organizations/organizations.service.ts)
- [stage2-security.spec.ts](file:///d:/skillforge-ai/apps/api/src/auth/guards/stage2-security.spec.ts)

## 5. Remaining Risks / Next Stages
- **Distributed rate-limit store:** `@nestjs/throttler` currently uses in-memory storage per API process; multi-replica production deployments should move throttling storage to Redis.
- **Per-user vs per-IP throttling:** Currently keyed by client IP (respects `TRUST_PROXY=true` behind reverse proxies); corporate NAT offices running simultaneous candidate exams may benefit from keying authenticated routes by `user.id`.
- **Recommended Next Stage:** **Stage 3 — Secure Judge0 Sandbox Integration & Evaluation Hardening**.
