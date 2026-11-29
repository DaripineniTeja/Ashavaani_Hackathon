import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const base = 'http://localhost:4000';
const output = 'artifacts/youtube-demo';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, recordVideo: { dir: output, size: { width: 1440, height: 900 } } });
const page = await context.newPage();
const pause = (ms) => page.waitForTimeout(ms);

await page.goto(`${base}/`, { waitUntil: 'networkidle' }); await pause(2_000);
await page.getByRole('link', { name: 'Worker login' }).click(); await pause(1_500);
await page.getByLabel('Email').fill(process.env.ASHA_WORKER_EMAIL);
await page.getByRole('textbox', { name: /Password/ }).fill(process.env.ASHA_WORKER_PASSWORD);
await page.getByRole('button', { name: 'Sign in' }).click();
await page.waitForURL('**/dashboard', { timeout: 20_000 }); await pause(3_000);
await page.getByRole('button', { name: /Start voice visit/i }).click(); await pause(2_000);
await page.getByLabel('Answer').fill('Anita, age 28, household HH-102.'); await pause(1_000);
await page.getByRole('button', { name: 'Next question' }).click(); await pause(1_500);
await page.getByLabel('Answer').fill('The person shared that they feel tired today.'); await pause(1_000);
await page.getByRole('button', { name: 'Next question' }).click(); await pause(1_500);
await page.getByLabel('Answer').fill('No additional history was volunteered.'); await pause(1_000);
await page.getByRole('button', { name: 'Load demo' }).click(); await pause(3_000);
await page.getByRole('button', { name: /Ask again/i }).click().catch(() => {}); await pause(1_000);
await page.getByRole('button', { name: /Close voice visit/i }).click().catch(() => {}); await pause(2_000);
await page.getByRole('button', { name: 'Sign out' }).click(); await pause(1_500);

await page.goto(`${base}/admin-login`, { waitUntil: 'networkidle' }); await pause(2_000);
await page.getByLabel('Email').fill(process.env.ASHA_ADMIN_EMAIL);
await page.getByRole('textbox', { name: /Password/ }).fill(process.env.ASHA_ADMIN_PASSWORD);
const { authenticator } = await import('otplib');
await page.getByLabel('6-digit authenticator code').fill(authenticator.generate(process.env.ASHA_ADMIN_TOTP_SECRET));
await page.getByRole('button', { name: 'Sign in' }).click();
await page.waitForURL('**/admin', { timeout: 20_000 }); await pause(5_000);
const worker = page.locator('.worker-link').last();
if (await worker.count()) { await worker.click(); await pause(3_000); }
await page.screenshot({ path: `${output}/youtube-final-frame.png`, fullPage: true });
const videoPath = await page.video().path();
await context.close();
await browser.close();
console.log(videoPath);
