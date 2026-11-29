import { chromium } from '@playwright/test';
import path from 'node:path';

const output = path.resolve('artifacts/youtube-demo/screens');
const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
const email = process.env.ASHA_ADMIN_EMAIL;
const password = process.env.ASHA_ADMIN_PASSWORD;
const totpSecret = process.env.ASHA_ADMIN_TOTP_SECRET;
if (!email || !password || !totpSecret) throw new Error('Admin demo environment variables are required.');
const { authenticator } = await import('otplib');
await page.goto('http://localhost:4000/admin-login', { waitUntil: 'networkidle' });
await page.getByLabel('Email').fill(email);
await page.getByRole('textbox', { name: /Password/ }).fill(password);
await page.getByLabel('6-digit authenticator code').fill(authenticator.generate(totpSecret));
await page.getByRole('button', { name: 'Sign in' }).click();
await page.waitForURL('**/admin', { timeout: 20_000 });
await page.waitForLoadState('networkidle');
await page.screenshot({ path: path.join(output, '10-admin-dashboard.png'), fullPage: true });
const worker = page.locator('.worker-link').last();
if (await worker.count()) { await worker.click(); await page.waitForTimeout(800); await page.screenshot({ path: path.join(output, '11-admin-worker-details.png'), fullPage: true }); }
await browser.close();
console.log('Captured admin demo screens.');
