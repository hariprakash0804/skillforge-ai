import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

/**
 * SkillForge AI — Phase 18 k6 Load Testing Suite
 *
 * SAFETY GUARDRAILS:
 *   - Use ONLY synthetic accounts against local or disposable test infrastructure.
 *   - DO NOT run moderate/stress tests against free-tier Render or Neon staging
 *     without explicit approval.
 *
 * Load Profiles (SCENARIO env var):
 *   - smoke    : 1 VU, 30s
 *   - baseline : 5 VUs, 2m
 *   - moderate : 10 VUs (ramp 2 -> 10 -> 0 over 2m)
 *   - stress   : 20 VUs (ramp 5 -> 20 -> 0 over 3m — local/disposable ONLY)
 *
 * Scenarios covered (separate unauthenticated & authenticated flows):
 *   1. Homepage availability        6. Answer autosave
 *   2. Login (Argon2id)             7. Assessment submission (ENABLE_SUBMIT=true)
 *   3. Candidate dashboard          8. Organization analytics
 *   4. Assessment retrieval         9. CSV export
 *   5. Question retrieval          10. Evaluation trigger/queue processing
 */

const BASE_URL = (__ENV.BASE_URL || 'http://localhost:4000/api/v1').replace(/\/+$/, '');
const WEB_URL = (__ENV.WEB_URL || 'http://localhost:3000').replace(/\/+$/, '');
const SCENARIO = (__ENV.SCENARIO || 'smoke').toLowerCase();
const ALLOW_REMOTE_STRESS = __ENV.ALLOW_REMOTE_STRESS === 'true';

const CANDIDATE_EMAIL = __ENV.TEST_EMAIL || '';
const CANDIDATE_PASSWORD = __ENV.TEST_PASSWORD || '';
const ORG_EMAIL = __ENV.ORG_EMAIL || '';
const ORG_PASSWORD = __ENV.ORG_PASSWORD || '';
const ORG_ID = __ENV.ORG_ID || '';
const ASSESSMENT_ID = __ENV.ASSESSMENT_ID || '';
const ENABLE_SUBMIT = __ENV.ENABLE_SUBMIT === 'true';

// Safety check: refuse stress/moderate profiles against free-tier remote hosts by default
const isRemoteHost = /\.(onrender\.com|vercel\.app)/i.test(`${BASE_URL} ${WEB_URL}`);
if (isRemoteHost && (SCENARIO === 'moderate' || SCENARIO === 'stress') && !ALLOW_REMOTE_STRESS) {
  throw new Error(
    `SAFETY ABORT: Refusing ${SCENARIO} load test against remote host. Use local/disposable infra.`,
  );
}

const errorRate = new Rate('sf_errors');
const timeoutRate = new Rate('sf_timeouts');
const homepageLatency = new Trend('sf_homepage_ms');
const healthLatency = new Trend('sf_health_ms');
const authLatency = new Trend('sf_auth_ms');
const autosaveLatency = new Trend('sf_autosave_ms');
const analyticsLatency = new Trend('sf_analytics_ms');
const csvLatency = new Trend('sf_csv_ms');
const evalLatency = new Trend('sf_eval_queue_ms');

const scenarioOptions = {
  smoke: { vus: 1, duration: __ENV.DURATION || '30s' },
  baseline: { vus: Number(__ENV.VUS || 5), duration: __ENV.DURATION || '2m' },
  moderate: {
    stages: [
      { duration: '20s', target: 2 },
      { duration: '80s', target: Number(__ENV.VUS || 10) },
      { duration: '20s', target: 0 },
    ],
  },
  stress: {
    stages: [
      { duration: '30s', target: 5 },
      { duration: '120s', target: Number(__ENV.VUS || 20) },
      { duration: '30s', target: 0 },
    ],
  },
};

export const options = {
  ...(scenarioOptions[SCENARIO] || scenarioOptions.smoke),
  thresholds: {
    http_req_failed: ['rate<0.02'],
    http_req_duration: ['p(50)<300', 'p(95)<1000', 'p(99)<2000'],
    sf_errors: ['rate<0.02'],
    sf_timeouts: ['rate<0.01'],
  },
};

function record(res, label, okFn, trend) {
  if (trend) trend.add(res.timings.duration);
  const timedOut = res.error_code === 1050 || res.status === 0;
  timeoutRate.add(timedOut);
  const ok = check(res, { [label]: okFn });
  errorRate.add(!ok);
  return ok;
}

export default function () {
  // ---------- Unauthenticated Scenarios ----------
  group('Unauthenticated: Homepage & Health Probes', () => {
    const homeRes = http.get(`${WEB_URL}/`, { timeout: '10s' });
    record(homeRes, 'homepage 200', (r) => r.status === 200, homepageLatency);

    const liveRes = http.get(`${BASE_URL}/health/live`, { timeout: '5s' });
    record(liveRes, 'health/live 200', (r) => r.status === 200, healthLatency);

    const readyRes = http.get(`${BASE_URL}/health/ready`, { timeout: '5s' });
    record(readyRes, 'health/ready 200', (r) => r.status === 200, healthLatency);
  });

  // ---------- Authenticated Candidate Scenarios ----------
  if (CANDIDATE_EMAIL && CANDIDATE_PASSWORD) {
    let accessToken = '';
    group('Authenticated: Candidate Login', () => {
      const loginRes = http.post(
        `${BASE_URL}/auth/login`,
        JSON.stringify({ email: CANDIDATE_EMAIL, password: CANDIDATE_PASSWORD }),
        { headers: { 'Content-Type': 'application/json' }, timeout: '10s' },
      );
      record(
        loginRes,
        'candidate login 200 or 429',
        (r) => r.status === 200 || r.status === 429,
        authLatency,
      );
      if (loginRes.status === 200) {
        const body = loginRes.json();
        accessToken = body && body.accessToken ? body.accessToken : '';
      }
    });

    if (accessToken) {
      const headers = {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      };

      group('Authenticated: Candidate Dashboard & Assessment Retrieval', () => {
        const dashRes = http.get(`${BASE_URL}/candidates/me/assessments`, { headers, timeout: '10s' });
        record(dashRes, 'candidate assessments 200', (r) => r.status === 200);

        const analyticsRes = http.get(`${BASE_URL}/candidates/me/analytics`, { headers, timeout: '10s' });
        record(analyticsRes, 'candidate analytics 200', (r) => r.status === 200);
      });

      if (ASSESSMENT_ID) {
        group('Authenticated: Questions, Autosave, Submit & Evaluation Queue', () => {
          const startRes = http.post(`${BASE_URL}/candidate/assessments/${ASSESSMENT_ID}/start`, '{}', {
            headers,
            timeout: '10s',
          });
          if (startRes.status === 200 || startRes.status === 201) {
            const attempt = startRes.json();
            const attemptId = attempt && attempt.id;
            if (attemptId) {
              const qRes = http.get(`${BASE_URL}/candidate/attempts/${attemptId}/questions`, {
                headers,
                timeout: '10s',
              });
              record(qRes, 'questions 200', (r) => r.status === 200);

              if (qRes.status === 200) {
                const body = qRes.json();
                const firstQ = body && body.questions && body.questions[0];
                if (firstQ && firstQ.questionId) {
                  const saveRes = http.put(
                    `${BASE_URL}/candidate/attempts/${attemptId}/answers/${firstQ.questionId}`,
                    JSON.stringify({ answer: { selectedOptionOrder: 0 } }),
                    { headers, timeout: '10s' },
                  );
                  record(
                    saveRes,
                    'autosave 200 or 409',
                    (r) => r.status === 200 || r.status === 409,
                    autosaveLatency,
                  );
                }
              }

              if (ENABLE_SUBMIT) {
                const submitRes = http.post(
                  `${BASE_URL}/candidate/attempts/${attemptId}/submit`,
                  '{}',
                  { headers, timeout: '10s' },
                );
                record(submitRes, 'submit 200', (r) => r.status === 200);

                const evalRes = http.post(
                  `${BASE_URL}/attempts/${attemptId}/evaluate`,
                  '{}',
                  { headers, timeout: '15s' },
                );
                record(evalRes, 'evaluation trigger 200', (r) => r.status === 200, evalLatency);
              }
            }
          }
        });
      }
    }
  }

  // ---------- Authenticated Organization Analytics & CSV Scenarios ----------
  if (ORG_EMAIL && ORG_PASSWORD && ORG_ID) {
    let orgToken = '';
    group('Authenticated: Organization Login, Analytics & CSV Export', () => {
      const loginRes = http.post(
        `${BASE_URL}/auth/organization/login`,
        JSON.stringify({ email: ORG_EMAIL, password: ORG_PASSWORD }),
        { headers: { 'Content-Type': 'application/json' }, timeout: '10s' },
      );
      record(loginRes, 'org login 200 or 429', (r) => r.status === 200 || r.status === 429, authLatency);
      if (loginRes.status === 200) {
        const body = loginRes.json();
        orgToken = body && body.accessToken ? body.accessToken : '';
      }
      if (orgToken) {
        const headers = { Authorization: `Bearer ${orgToken}` };
        const aRes = http.get(`${BASE_URL}/organizations/${ORG_ID}/analytics/overview?days=30`, {
          headers,
          timeout: '10s',
        });
        record(aRes, 'org analytics 200', (r) => r.status === 200, analyticsLatency);

        const csvRes = http.get(
          `${BASE_URL}/organizations/${ORG_ID}/analytics/export/evaluations.csv`,
          { headers, timeout: '15s' },
        );
        record(csvRes, 'csv export 200 or 429', (r) => r.status === 200 || r.status === 429, csvLatency);
      }
    });
  }

  sleep(1);
}
