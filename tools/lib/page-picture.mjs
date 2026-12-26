// What the page of a running desktop program shows, on the display's own size: page-picture.mjs PORT FILE.png
import { chromium } from 'playwright';
const browser = await chromium.connectOverCDP(`http://127.0.0.1:${process.argv[2]}`);
await browser.contexts()[0].pages()[0].screenshot({ path: process.argv[3], timeout: 8000 });
process.exit();
