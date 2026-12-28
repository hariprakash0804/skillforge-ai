# SkillForge AI — Beta Feedback & Metrics Framework

**Date:** 2026-12-28  
> **Note:** No pilot usage metrics have been collected yet — all current values are **`NOT MEASURED`** until partner organizations begin onboarding. Never fabricate pilot results.

## 1. Organization Metrics
| Metric | Source / Computation | Target (Beta) | Current |
| :--- | :--- | :--- | :--- |
| Registration completion rate | Orgs created `/organization/register` vs. started | `>= 80%` | `NOT MEASURED` |
| Time to first assessment | `assessments.created_at - organizations.created_at` | `< 30 min` | `NOT MEASURED` |
| Assessments created / org | `COUNT(assessments)` per pilot org | `>= 2` | `NOT MEASURED` |
| Assessments published | `COUNT(assessments WHERE status = 'PUBLISHED')` | `>= 1 / org` | `NOT MEASURED` |
| Candidate invitations sent | `COUNT(assessment_invitations)` | `10–20 total` | `NOT MEASURED` |
| Recruiter engagement | Weekly active org members reviewing evaluations | `>= 2 orgs active` | `NOT MEASURED` |

## 2. Candidate Metrics
| Metric | Source / Computation | Target (Beta) | Current |
| :--- | :--- | :--- | :--- |
| Invitation acceptance rate | `ACCEPTED / total invitations` | `>= 70%` | `NOT MEASURED` |
| Assessment start rate | `COUNT(attempts) / ACCEPTED invitations` | `>= 80%` | `NOT MEASURED` |
| Completion rate | `completed / started attempts` | `>= 85%` | `NOT MEASURED` |
| Submission failure rate | Failed `POST .../submit` / total submit attempts | `< 2%` | `NOT MEASURED` |
| Candidate qualitative feedback | Post-assessment survey (1–5 clarity & UX) | `>= 4.0 / 5.0` | `NOT MEASURED` |

## 3. Technical Metrics
| Metric | Source | Target (Beta) | Current |
| :--- | :--- | :--- | :--- |
| API availability | External uptime monitor on `/health/ready` | `>= 99%` (free-tier caveat) | `NOT MEASURED` |
| API latency (warm `p95`) | `GET /admin/monitoring` `httpMetrics.latencyMs.p95` | `< 1000 ms` | Local probe `p50` `2–14 ms`; live RTT `347 ms` |
| HTTP `5xx` error rate | `httpMetrics.errorRate5xx` | `< 2%` | `NOT MEASURED` (beta traffic) |
| Evaluation completion time | `evaluations.completed_at - evaluations.started_at` | `< 5 s` (MCQ) | `75 ms` local 1-Q MCQ |
| Queue backlog | `queue.oldestQueuedJobAgeSeconds` / `deadLetter` | `< 300 s` / `0` | `0` local |
| Authentication failure rate | `httpMetrics.counters.authFailures` | Monitor spikes (`>= 25`/window) | `NOT MEASURED` |

## 4. Business & Pilot Conversion Metrics
- Organization activation (published ≥ 1 assessment + evaluated ≥ 3 candidates)
- Repeat assessment usage (second campaign created within 30 days)
- Willingness to pay & conversion to paid pilot (qualitative interview after week 2)

## 5. Short Beta Feedback Questions (For Partner Orgs & Candidates)
1. What step felt confusing or blocked you?
2. Did session refresh, timer, autosave, and submission behave reliably?
3. Which disabled feature (live SMTP, resume uploads, Judge0 coding sandbox, live AI) is your #1 blocker for real hiring?
4. Would your team run a second assessment campaign without operator hand-holding?
