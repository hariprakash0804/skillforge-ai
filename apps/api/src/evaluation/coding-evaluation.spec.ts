import { ConfigService } from '@nestjs/config';
import { EvaluationStatus } from '@prisma/client';
import { CodingEvaluationService } from './coding-evaluation.service';

function makeConfig(overrides: Record<string, string | undefined> = {}): ConfigService {
  const values: Record<string, string | undefined> = {
    JUDGE0_API_URL: 'https://judge0.internal',
    JUDGE0_AUTH_TOKEN: 'secret-auth-token',
    JUDGE0_TIMEOUT_MS: '5000',
    JUDGE0_POLL_TIMEOUT_MS: '3000',
    JUDGE0_MAX_RETRIES: '2',
    ...overrides,
  };
  return {
    get: jest.fn((key: string) => values[key]),
  } as unknown as ConfigService;
}

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: jest.fn().mockResolvedValue(body),
  } as unknown as Response;
}

describe('CodingEvaluationService (Judge0 Hardened Adapter)', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('submits asynchronously, polls token, enforces network=false & resource limits, and hides hidden test data', async () => {
    const fetchMock = jest
      .fn()
      // 1. /languages
      .mockResolvedValueOnce(jsonResponse([{ id: 63, name: 'JavaScript' }]))
      // 2. submit tc1 (visible)
      .mockResolvedValueOnce(jsonResponse({ token: 'tok-1' }))
      // 3. poll tc1 -> Processing (2)
      .mockResolvedValueOnce(jsonResponse({ status: { id: 2 } }))
      // 4. poll tc1 -> Accepted (3)
      .mockResolvedValueOnce(jsonResponse({ status: { id: 3 } }))
      // 5. submit tc2 (hidden)
      .mockResolvedValueOnce(jsonResponse({ token: 'tok-2' }))
      // 6. poll tc2 -> Wrong Answer (4)
      .mockResolvedValueOnce(jsonResponse({ status: { id: 4 }, stderr: 'SECRET_HIDDEN_STDERR' }));

    global.fetch = fetchMock;

    const service = new CodingEvaluationService(makeConfig());
    const result = await service.evaluate(
      'console.log(1);',
      'javascript',
      [
        { input: '1', expectedOutput: '1', isHidden: false },
        { input: 'SECRET_IN', expectedOutput: 'SECRET_OUT', isHidden: true },
      ],
      10,
      2000,
      256,
    );

    expect(result.status).toBe(EvaluationStatus.COMPLETED);
    expect(result.obtainedMarks).toBe(5);
    expect(result.executionDetails.passedCount).toBe(1);
    expect(result.executionDetails.visiblePassedCount).toBe(1);
    expect(result.executionDetails.statusCounts).toEqual({
      accepted: 1,
      wrongAnswer: 1,
      timeLimitExceeded: 0,
      compileError: 0,
      runtimeError: 0,
      other: 0,
    });

    // Ensure hidden inputs, expected outputs, stderr, and auth tokens NEVER leak
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain('SECRET_IN');
    expect(serialized).not.toContain('SECRET_OUT');
    expect(serialized).not.toContain('SECRET_HIDDEN_STDERR');
    expect(serialized).not.toContain('secret-auth-token');

    // Verify sandbox payload and auth header
    const submitCall = fetchMock.mock.calls[1];
    expect(submitCall[0]).toContain('wait=false');
    expect((submitCall[1].headers as Record<string, string>)['X-Auth-Token']).toBe('secret-auth-token');
    const body = JSON.parse(submitCall[1].body as string);
    expect(body.enable_network).toBe(false);
    expect(body.max_processes_and_or_threads).toBe(64);
    expect(body.memory_limit).toBe(256 * 1024);
    expect(body.cpu_time_limit).toBe(2);
  });

  it('exits early on compilation error and sanitizes visible compile output', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(jsonResponse([{ id: 63 }]))
      .mockResolvedValueOnce(jsonResponse({ token: 'tok-ce' }))
      .mockResolvedValueOnce(
        jsonResponse({
          status: { id: 6 },
          compile_output: '/box/main.js:1 SyntaxError: Unexpected token',
        }),
      );

    global.fetch = fetchMock;

    const service = new CodingEvaluationService(makeConfig());
    const result = await service.evaluate(
      'const = ;',
      'javascript',
      [
        { input: '1', expectedOutput: '1', isHidden: false },
        { input: '2', expectedOutput: '2', isHidden: true },
      ],
      10,
    );

    // Did not submit second test case after compilation error
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(result.status).toBe(EvaluationStatus.COMPLETED);
    expect(result.obtainedMarks).toBe(0);
    expect(result.executionDetails.statusCounts?.compileError).toBe(2);
    expect(result.executionDetails.visibleErrorSummary).toContain('[sandbox]');
    expect(result.executionDetails.visibleErrorSummary).not.toContain('/box/');
  });

  it('tracks runtime errors and time limit exceeded statuses', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(jsonResponse([{ id: 71 }]))
      .mockResolvedValueOnce(jsonResponse({ token: 'tok-re' }))
      .mockResolvedValueOnce(jsonResponse({ status: { id: 11 }, stderr: 'ZeroDivisionError' }))
      .mockResolvedValueOnce(jsonResponse({ token: 'tok-tle' }))
      .mockResolvedValueOnce(jsonResponse({ status: { id: 5 } }));

    global.fetch = fetchMock;

    const service = new CodingEvaluationService(makeConfig());
    const result = await service.evaluate(
      'print(1/0)',
      'python',
      [
        { input: 'a', expectedOutput: 'b', isHidden: false },
        { input: 'c', expectedOutput: 'd', isHidden: true },
      ],
      10,
    );

    expect(result.executionDetails.statusCounts?.runtimeError).toBe(1);
    expect(result.executionDetails.statusCounts?.timeLimitExceeded).toBe(1);
    expect(result.executionDetails.visibleErrorSummary).toContain('ZeroDivisionError');
  });

  it('rejects unsupported languages locally and when missing from Judge0 /languages', async () => {
    const service = new CodingEvaluationService(makeConfig());
    const localUnsupported = await service.evaluate(
      'puts 1',
      'cobol',
      [{ input: '', expectedOutput: '1', isHidden: false }],
      10,
    );
    expect(localUnsupported.status).toBe(EvaluationStatus.FAILED);
    expect(localUnsupported.executionDetails.statusReason).toBe('UNSUPPORTED_LANGUAGE');

    global.fetch = jest.fn().mockResolvedValueOnce(jsonResponse([{ id: 63 }])); // python 71 missing
    const remoteUnsupported = await service.evaluate(
      'print(1)',
      'python',
      [{ input: '', expectedOutput: '1', isHidden: false }],
      10,
    );
    expect(remoteUnsupported.status).toBe(EvaluationStatus.FAILED);
    expect(remoteUnsupported.executionDetails.statusReason).toBe('UNSUPPORTED_LANGUAGE_ON_PROVIDER');
  });

  it('rejects oversized source code (>100 KB) before hitting Judge0', async () => {
    const fetchMock = jest.fn();
    global.fetch = fetchMock;
    const service = new CodingEvaluationService(makeConfig());
    const res = await service.evaluate(
      'a'.repeat(101 * 1024),
      'javascript',
      [{ input: '', expectedOutput: '', isHidden: false }],
      10,
    );
    expect(res.status).toBe(EvaluationStatus.FAILED);
    expect(res.executionDetails.statusReason).toBe('SOURCE_TOO_LARGE');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('retries transient HTTP 429 and 503 responses before succeeding', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(jsonResponse([{ id: 63 }]))
      .mockResolvedValueOnce(jsonResponse({}, 429))
      .mockResolvedValueOnce(jsonResponse({}, 503))
      .mockResolvedValueOnce(jsonResponse({ token: 'tok-ok' }))
      .mockResolvedValueOnce(jsonResponse({ status: { id: 3 } }));

    global.fetch = fetchMock;

    const service = new CodingEvaluationService(makeConfig());
    const res = await service.evaluate(
      'console.log(1)',
      'javascript',
      [{ input: '', expectedOutput: '1', isHidden: false }],
      10,
    );
    expect(res.status).toBe(EvaluationStatus.COMPLETED);
    expect(res.obtainedMarks).toBe(10);
  });

  it('handles invalid Judge0 response (missing token) cleanly', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce(jsonResponse([{ id: 63 }]))
      .mockResolvedValueOnce(jsonResponse({ notAToken: true }));

    const service = new CodingEvaluationService(makeConfig({ JUDGE0_MAX_RETRIES: '0' }));
    const res = await service.evaluate(
      'console.log(1)',
      'javascript',
      [{ input: '', expectedOutput: '1', isHidden: false }],
      10,
    );
    expect(res.status).toBe(EvaluationStatus.FAILED);
    expect(res.executionDetails.statusReason).toBe('INVALID_PROVIDER_RESPONSE');
  });

  it('returns POLL_TIMEOUT when Judge0 stays in queue past poll deadline', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce(jsonResponse([{ id: 63 }]))
      .mockResolvedValueOnce(jsonResponse({ token: 'tok-stuck' }))
      .mockResolvedValue(jsonResponse({ status: { id: 1 } })); // In Queue forever

    const service = new CodingEvaluationService(
      makeConfig({ JUDGE0_POLL_TIMEOUT_MS: '1000', JUDGE0_MAX_RETRIES: '0' }),
    );
    const res = await service.evaluate(
      'console.log(1)',
      'javascript',
      [{ input: '', expectedOutput: '1', isHidden: false }],
      10,
    );
    expect(res.status).toBe(EvaluationStatus.FAILED);
    expect(res.executionDetails.statusReason).toBe('POLL_TIMEOUT');
  });

  it('returns BLOCKED when JUDGE0_API_URL is empty', async () => {
    const service = new CodingEvaluationService(makeConfig({ JUDGE0_API_URL: '' }));
    const res = await service.evaluate(
      'console.log(1)',
      'javascript',
      [{ input: 'SECRET', expectedOutput: 'OUT', isHidden: true }],
      10,
    );
    expect(res.status).toBe(EvaluationStatus.BLOCKED);
    expect(res.executionDetails.configured).toBe(false);
    expect(JSON.stringify(res)).not.toContain('SECRET');
  });
});
