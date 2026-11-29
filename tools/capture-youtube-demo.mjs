import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const base = 'http://localhost:4000';
const output = path.resolve('artifacts/youtube-demo/screens');
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: chrome });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
let number = 1;
const shot = async (name) => { await page.screenshot({ path: path.join(output, `${String(number++).padStart(2, '0')}-${name}.png`), fullPage: true }); };

await page.goto(`${base}/`, { waitUntil: 'networkidle' }); await shot('home');
await page.goto(`${base}/how-it-works`, { waitUntil: 'networkidle' }); await shot('how-it-works');
await page.goto(`${base}/privacy`, { waitUntil: 'networkidle' }); await shot('privacy');
await page.goto(`${base}/register`, { waitUntil: 'networkidle' }); await shot('worker-registration');
await page.goto(`${base}/admin-login`, { waitUntil: 'networkidle' }); await shot('admin-login');
await page.goto(`${base}/login`, { waitUntil: 'networkidle' }); await shot('worker-login');

const workerEmail = process.env.ASHA_WORKER_EMAIL;
const workerPassword = process.env.ASHA_WORKER_PASSWORD;
if (workerEmail && workerPassword) {
  await page.getByLabel('Email').fill(workerEmail);
  await page.getByRole('textbox', { name: /Password/ }).fill(workerPassword);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL('**/dashboard', { timeout: 20_000 });
  await page.waitForLoadState('networkidle'); await shot('worker-dashboard');
  await page.getByRole('button', { name: /Start voice visit/i }).click();
  await page.getByRole('dialog').waitFor(); await shot('guided-questionnaire');
  await page.getByRole('button', { name: 'Load demo' }).click(); await shot('captured-answers-review');
  await page.getByRole('button', { name: 'Extract visit details' }).click();
  await page.getByText(/activities extracted|points extracted|Review every detail/i).waitFor({ timeout: 180_000 }).catch(() => {});
  await page.waitForTimeout(2_000); await shot('structured-review');
  await page.getByRole('button', { name: /Read back aloud/i }).click().catch(() => {}); await shot('read-back-confirmation');
  await page.getByRole('button', { name: /Close voice visit/i }).click().catch(() => {});
}

await page.goto(`${base}/admin-login`, { waitUntil: 'networkidle' }); await shot('admin-portal-entry');
await browser.close();
console.log(`Captured ${number - 1} demo screens in ${output}`);
