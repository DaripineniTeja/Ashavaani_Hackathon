import { chromium } from '@playwright/test';
import { resolve } from 'node:path';

const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await browser.newPage({ viewport: { width: 1240, height: 1754 }, deviceScaleFactor: 1 });
await page.goto(`file://${resolve('docs/ASHAVAANI_END_TO_END_GUIDE.html')}`, { waitUntil: 'load' });
await page.pdf({
  path: 'docs/ASHAVAANI_END_TO_END_GUIDE.pdf',
  format: 'A4',
  printBackground: true,
  displayHeaderFooter: true,
  headerTemplate: '<span></span>',
  footerTemplate: '<div style="width:100%;font:8px Arial;color:#5f7771;text-align:center"><span class="pageNumber"></span> / <span class="totalPages"></span> · AshaVaani End-to-End Guide</div>',
  margin: { top: '14mm', right: '15mm', bottom: '17mm', left: '15mm' }
});
await browser.close();
console.log('Rendered docs/ASHAVAANI_END_TO_END_GUIDE.pdf');
