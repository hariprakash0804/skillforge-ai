# SkillForge AI — Phase 18, Stage 18.5: Error Tracking & Exception Handling

## 1. Global Exception Filter (`GlobalExceptionFilter`)
File: [global-exception.filter.ts](file:///d:/skillforge-ai/apps/api/src/observability/global-exception.filter.ts)

Registered globally via `APP_FILTER` in [app.module.ts](file:///d:/skillforge-ai/apps/api/src/app.module.ts).

### Guarantees
- **5xx / Unexpected Exceptions:**
  - Dispatches to `ErrorTrackerService.captureException(...)` with `requestId`, `correlationId`, route, method, status code, and redacted stack/message.
  - Returns safe generic envelope to clients: `{ statusCode: 500, message: "Internal server error", error: "Internal Server Error", requestId, timestamp }`.
  - **Never leaks** stack traces, SQL queries, database URLs, JWT secrets, or internal error strings in HTTP responses.
- **4xx `HttpException` Responses:**
  - Preserves original HTTP status codes and safe response messages (`ValidationPipe`, `401`, `403`, `404`, `409`, `429`).
  - Attaches `requestId` and `timestamp` for clean user/support correlation.
  - Logs concise structured `warn` entry without request bodies.

## 2. Provider-Independent Error Tracker (`ErrorTrackerService`)
File: [error-tracker.service.ts](file:///d:/skillforge-ai/apps/api/src/observability/error-tracker.service.ts)

- **Zero-cost default:** Redacted structured server logging (`stderr` JSON in production).
- **Optional external hook:** Activates **only** when `ERROR_TRACKING_WEBHOOK_URL` is explicitly configured (compatible with Sentry relay, GlitchTip, Discord/Slack webhook bridges, or self-hosted collectors).
- Fire-and-forget `fetch` with `3s` `AbortController` timeout; transport failures are swallowed so error-reporting outages never crash API requests.
- **Status:** External error-tracking webhook is **`NOT TESTED`** (unconfigured on the zero-cost budget). No external vendor claimed as active.

## 3. Unit Test Verification
Verified in [observability.spec.ts](file:///d:/skillforge-ai/apps/api/src/observability/observability.spec.ts):
- Masks `postgresql://admin:secret@host/db` in `500` responses and invokes `captureException`.
- Preserves `400` `BadRequestException` message with `requestId` attached.
- Guards `inFlightRequests` and `slowRequestsOver1s` metrics against negative counts.
