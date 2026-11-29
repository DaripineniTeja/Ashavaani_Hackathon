import http from 'k6/http';
import { check, sleep } from 'k6';
export const options = { vus: 5, duration: '20s' };
const base = __ENV.BASE_URL || 'http://localhost:4000';
export default function () { const response = http.get(`${base}/api/health`); check(response, { 'health is 200': r => r.status === 200 }); sleep(1); }
