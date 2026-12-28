# SkillForge AI — Candidate User Guide (Controlled Beta)

Welcome to the SkillForge AI controlled beta. This guide explains every step available to candidates using actual application routes.

## 1. Account Setup & Authentication
- **Register:** `/register` (use a strong password: 8+ characters with uppercase, lowercase, a number, and a special character).
- **Sign in:** `/login`
- **Verify email:** Open the link to `/verify-email?token=...` (or enter your email on `/verify-email` to request a new link).
- **Forgot / Reset password:** Visit `/forgot-password`, or open `/reset-password?token=...`. *(Note: email delivery requires live SMTP; contact the inviting organization or beta operator if you do not receive emails during pilot testing.)*

## 2. Profile & Resume Uploads
- Visit `/candidate/profile` to update headline, bio, location, portfolio/LinkedIn/GitHub links, skills, education, and experience.
- **Important beta limitation:** **Resume file uploads are currently disabled in production** until private Cloudflare R2 storage and live ClamAV malware scanning are provisioned. Do not submit confidential personal documents during the beta.

## 3. Finding & Starting Assessments
- **Dashboard:** `/candidate/dashboard`
- **Invitations:** `/candidate/invitations` (accept or decline pending invitations).
- **Assigned assessments:** `/candidate/assessments`
- **Instructions:** Review duration, passing rules, navigation settings, and attempt limits on `/candidate/attempts/[attemptId]/instructions` before starting.

## 4. Taking an Assessment (`/candidate/attempts/[attemptId]/exam`)
- **Timer:** Enforced authoritatively by the server. Once expired, answers can no longer be saved or modified.
- **Answer autosave:** Answers save automatically via `PUT` requests as you respond (`180/min` generous limit so rapid edits are never blocked). Wait for the saved confirmation before switching tabs or closing.
- **Flagging questions:** Flag questions to revisit before submitting (if back navigation is enabled).
- **Coding questions (beta limitation):** If an assessment includes coding questions, automated code execution is **`BLOCKED`** while Judge0 CE is not yet deployed.

## 5. Submission, History & Results
- Click **Submit** when finished (submission is idempotent — you cannot submit twice to alter results). You will be taken to `/candidate/attempts/[attemptId]/submitted`.
- **History:** `/candidate/history`
- **Results:** `/candidate/results` and `/candidate/results/[evaluationId]` (note: answer keys and hidden coding test cases are never shown).
- **Personal analytics:** `/candidate/analytics`
- **Practice AI interviews:** `/interviews`, `/interviews/new`, `/interviews/[id]`, `/interviews/[id]/feedback` *(uses mock/configured AI provider during beta)*.

## 6. Troubleshooting
- **Timer expired unexpectedly:** Contact the inviting recruiter if you experienced a connectivity outage; server timers cannot be extended client-side.
- **Logged out after refreshing:** If this occurs on the staging URL, notify the operator (tracked under staging proxy config `F-01`).
- **Any error message:** Share the route URL and error `requestId` (if displayed) with beta support — never send your password.
