import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

/**
 * SkillForge AI — k6 Performance & Load Testing Suite
 * SAFETY: Use ONLY synthetic accounts against a dedicated staging environment.
 * Never target production without explicit authorization.
 *
 * Scenarios (SCENARIO env var):
 *   - smoke    (1 VU, 30s)
 *   - baseline (5 VUs, 2m)
 *   - load     (ramp 5 -> 25 -> 0 VUs over 3m)
 */

const BASE_URL = (__ENV.BASE_URL || 'http://localhost:4000/api/v1').replace(/\/+$/, '');
const SCENARIO = (__ENV.SCENARIO || 'smoke').toLowerCase();
const TEST_EMAIL = __ENV.TEST_EMAIL || '';
const TEST_PASSWORD = __ENV.TEST_PASSWORD || '';
const ASSESSMENT_ID = __ENV.ASSESSMENT_ID || '';
const ENABLE_SUBMIT = __ENV.ENABLE_SUBMIT === 'true';

const errorRate = new Rate('sf_errors');
const healthLatency = new Trend('sf_health_latency_ms');
const authLatency = new Trend('sf_auth_latency_ms');
const autosaveLatency = new Trend('sf_autosave_latency_ms');

const scenarioOptions = {
  smoke: { vus: 1, duration: '30s' },
  baseline: { vus: Number(__ENV.VUS || 5), duration: __ENV.DURATION || '2m' },
  load: {
    stages: [
      { duration: '30s', target: 5 },
      { duration: '90s', target: Number(__ENV.VUS || 25) },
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
  },
};

export default function () {
  group('Health & Readiness Probes', () => {
    const liveRes = http.get(`${BASE_URL}/health/live`);
    healthLatency.add(liveRes.timings.duration);
    const liveOk = check(liveRes, { 'live 200': (r) => r.status === 200 });
    errorRate.add(!liveOk);

    const readyRes = http.get(`${BASE_URL}/health/ready`);
    const readyOk = check(readyRes, { 'ready 200': (r) => r.status === 200 });
    errorRate.add(!readyOk);
  });

  if (!TEST_EMAIL || !TEST_PASSWORD) {
    sleep(1);
    return;
  }

  let accessToken = '';
  group('Authentication', () => {
    const loginRes = http.post(
      `${BASE_URL}/auth/login`,
      JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD }),
      { headers: { 'Content-Type': 'application/json' } },
    );
    authLatency.add(loginRes.timings.duration);
    const ok = check(loginRes, {
      'login 200 or 429': (r) => r.status === 200 || r.status === 429,
    });
    errorRate.add(!ok);
    if (loginRes.status === 200) {
      const parsed = loginRes.json();
      accessToken = parsed && parsed.accessToken ? parsed.accessToken : '';
    }
  });

  if (!accessToken) {
    sleep(1);
    return;
  }

  const authHeaders = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  };

  group('Candidate Dashboard & Analytics', () => {
    const assessRes = http.get(`${BASE_URL}/candidates/me/assessments`, { headers: authHeaders });
    errorRate.add(!check(assessRes, { 'assessments 200': (r) => r.status === 200 }));

    const analyticsRes = http.get(`${BASE_URL}/candidates/me/analytics`, { headers: authHeaders });
    errorRate.add(!check(analyticsRes, { 'analytics 200': (r) => r.status === 200 }));
  });

  if (ASSESSMENT_ID) {
    group('Exam Start, Questions, Autosave & Optional Submit', () => {
      const startRes = http.post(`${BASE_URL}/candidate/assessments/${ASSESSMENT_ID}/start`, '{}', {
        headers: authHeaders,
      });
      if (startRes.status === 200 || startRes.status === 201) {
        const attempt = startRes.json();
        const attemptId = attempt && attempt.id;
        if (attemptId) {
          const qRes = http.get(`${BASE_URL}/candidate/attempts/${attemptId}/questions`, {
            headers: authHeaders,
          });
          errorRate.add(!check(qRes, { 'questions 200': (r) => r.status === 200 }));

          if (qRes.status === 200) {
            const payload = qRes.json();
            const firstQ = payload && payload.questions && payload.questions[0];
            if (firstQ && firstQ.questionId) {
              const saveRes = http.put(
                `${BASE_URL}/candidate/attempts/${attemptId}/answers/${firstQ.questionId}`,
                JSON.stringify({ answer: { selectedOptionOrder: 0 } }),
                { headers: authHeaders },
              );
              autosaveLatency.add(saveRes.timings.duration);
              errorRate.add(
                !check(saveRes, {
                  'autosave 200 or 409': (r) => r.status === 200 || r.status === 409,
                }),
              );
            }
          }

          if (ENABLE_SUBMIT) {
            const submitRes = http.post(
              `${BASE_URL}/candidate/attempts/${attemptId}/submit`,
              '{}',
              { headers: authHeaders },
            );
            errorRate.add(!check(submitRes, { 'submit 200': (r) => r.status === 200 }));
          }
        }
      }
    });
  }

  sleep(1);
}
