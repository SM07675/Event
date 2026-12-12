import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(THIS_DIR, '..', '..');
const SCREENSHOT_DIR = path.join(
  REPO_ROOT,
  'reports',
  'screenshots',
  process.env.SCREENSHOT_PHASE || 'before',
);

export async function maybeScreenshot(page, fileName) {
  if (process.env.CAPTURE_SCREENSHOTS !== '1') {
    return;
  }
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, fileName), fullPage: true });
}
