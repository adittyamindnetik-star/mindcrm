import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const errors = new Rate('legal_read_errors');
const boardLatency = new Trend('legal_board_latency', true);
const diaryLatency = new Trend('legal_diary_latency', true);
const reportLatency = new Trend('legal_report_latency', true);
const base = (__ENV.TARGET_URL || '').replace(/\/$/, '');
const date = __ENV.TARGET_DATE || '';
const token = __ENV.API_TOKEN || '';
const workspace = __ENV.WORKSPACE_ID || '';

if (!base || !token || !workspace || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
  throw new Error('Set TARGET_URL, API_TOKEN, WORKSPACE_ID, and TARGET_DATE (YYYY-MM-DD).');
}
if (__ENV.LOAD_TEST_APPROVED !== 'YES') {
  throw new Error('Set LOAD_TEST_APPROVED=YES only after owner approval for this target.');
}

export const options = {
  stages: [
    { duration: '1m', target: 2 },
    { duration: '3m', target: 10 },
    { duration: '1m', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<1000'],
    legal_read_errors: ['rate<0.01'],
    legal_board_latency: ['p(95)<1000'],
    legal_diary_latency: ['p(95)<1000'],
    legal_report_latency: ['p(95)<1000'],
  },
};

export default function () {
  const headers = {
    Authorization: `Bearer ${token}`,
    'x-workspace': workspace,
    Accept: 'application/json',
  };
  const requests = [
    { name: 'board', url: `${base}/v1/legal/board?limit=100&offset=0` },
    { name: 'diary', url: `${base}/v1/legal/diary?date=${date}&view=day` },
    { name: 'report', url: `${base}/v1/legal/reports?kind=register&from=${date}&to=${date}` },
  ];
  const responses = http.batch(requests.map(request => ({ method: 'GET', url: request.url, params: { headers, timeout: '15s' } })));
  for (let i = 0; i < responses.length; i++) {
    const response = responses[i];
    const ok = check(response, { [`${requests[i].name} returns 200`]: r => r.status === 200 });
    errors.add(!ok);
    if (i === 0) boardLatency.add(response.timings.duration);
    if (i === 1) diaryLatency.add(response.timings.duration);
    if (i === 2) reportLatency.add(response.timings.duration);
  }
  sleep(1);
}
