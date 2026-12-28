# SkillForge AI — Organization User Guide (Controlled Beta)

This guide covers actual routes and workflows available to **Organization Admins** and **Recruiters** during the controlled beta.

## 1. Registration & Sign In
- **Register an organization:** Visit `/organization/register`. Enter organization name, admin name, work email, strong password (8+ chars with upper, lower, number, and symbol), and accept terms. You become the initial `ORGANIZATION_ADMIN`.
- **Sign in:** Visit `/organization/login` (separate from candidate `/login`).
- **Password recovery:** Visit `/forgot-password`, or open `/reset-password?token=...` from a reset link. *(Note: automated email delivery requires SMTP to be configured; contact the beta operator if emails are not enabled yet.)*
- **Workspace switcher:** Visit `/organizations` to open your workspace or `/organizations/new` to create another.

## 2. Roles & Access Control
| Capability | `ORGANIZATION_ADMIN` | `RECRUITER` |
| :--- | :---: | :---: |
| Create / edit / archive organization settings | Yes | No |
| Invite, suspend, reactivate, remove members | Yes | No |
| Manage question bank & assessments | Yes | Yes |
| Invite candidates & review evaluations | Yes | Yes |
| View org analytics & export CSV | Yes | Yes |
| Delete own account via user management | **Blocked (`403`)** | **Blocked (`403`)** |

## 3. Team Member Management
- **View / manage members:** `/organizations/[id]/members` (change roles, suspend, reactivate, remove; removing the last active admin is prevented).
- **Send invitations:** `/organizations/[id]/invitations`. Team members accept via `/invitations/accept?token=...`.

## 4. Question Bank
- **Browse / filter:** `/organizations/[id]/questions`
- **Create question:** `/organizations/[id]/questions/new`
  - Supported types: `MCQ_SINGLE`, `MCQ_MULTIPLE`, `TRUE_FALSE`, `SHORT_ANSWER`, `CODING`.
  - **Beta note:** `CODING` questions can be authored and stored, but automated sandbox execution requires Judge0 CE (currently `BLOCKED` in beta).
- **Edit question:** `/organizations/[id]/questions/[questionId]/edit`

## 5. Assessments & Publishing
- **List assessments:** `/organizations/[id]/assessments`
- **Create assessment:** `/organizations/[id]/assessments/new` (duration, passing marks, randomization, back navigation, max attempts, optional start/end window).
- **Edit / preview:** `/organizations/[id]/assessments/[assessmentId]/edit` and `/organizations/[id]/assessments/[assessmentId]/preview`.
- **Publish:** Open `/organizations/[id]/assessments/[assessmentId]` and click **Publish**. Publishing creates an immutable snapshot so later question edits never corrupt active candidate attempts.

## 6. Inviting Candidates & Reviewing Results
- Invite candidates by email from the assessment detail page. *(If SMTP is not yet live in staging, share the portal URL manually after inviting.)*
- **Review evaluations:** `/organizations/[id]/evaluations` and `/organizations/[id]/evaluations/[evaluationId]`.
  - Objective questions (`MCQ_SINGLE`, `MCQ_MULTIPLE`, `TRUE_FALSE`, normalized `SHORT_ANSWER`) grade deterministically.
  - AI-assisted short answers are always flagged `NEEDS_REVIEW` for human confirmation.
  - Unconfigured coding questions display `BLOCKED`.

## 7. Analytics, CSV Exports & AI Tools
- **Analytics:** `/organizations/[id]/analytics` (filter by 7 / 30 / 90 days; **Export CSV** downloads up to `5,000` rows — throttled at `10/min`).
- **AI Workspace:** `/organizations/[id]/ai` (`question-generator`, `assessment-generator`, `performance`, `usage`). Drafts are **never** auto-published; review before adding to assessments. In beta mock mode, responses are deterministic synthetic drafts unless live Gemini/Ollama keys are configured.
- **Settings:** `/organizations/[id]/settings`

## 8. Troubleshooting
- **Unexpected sign-out on refresh:** Ensure the deployment uses the Vercel same-origin API proxy (`F-01`); report to the operator with browser & URL.
- **`429 Too Many Requests`:** Built-in rate limits protect login (`10/min`), registration (`5/min`), AI (`20/min`), and CSV exports (`10/min`). Wait 60 seconds and retry.
- **`500 Internal Server Error`:** Copy the displayed `requestId` and share it with beta support.
