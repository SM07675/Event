import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const E2E_DIR = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(E2E_DIR, '..');
const BACKEND_PYTHON = path.resolve(FRONTEND_DIR, '..', 'backend', '.venv', 'Scripts', 'python.exe');
const VITE_BIN = path.resolve(FRONTEND_DIR, 'node_modules', 'vite', 'bin', 'vite.js');

async function waitForUrl(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok || response.status < 500) {
        return;
      }
    } catch {
      // Server still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for E2E server at ${url}`);
}

function killTree(child) {
  if (!child || child.killed || !child.pid) {
    return;
  }
  if (process.platform === 'win32') {
    try {
      execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      return;
    } catch {
      // Fall back to standard kill if taskkill reports process already exited.
    }
  }
  try {
    child.kill('SIGKILL');
  } catch {
    // Ignore exit race.
  }
}

export default async function globalSetup() {
  const logsDir = path.join(FRONTEND_DIR, 'coverage');
  fs.mkdirSync(logsDir, { recursive: true });

  const backendProc = spawn(BACKEND_PYTHON, [path.join(E2E_DIR, 'start_e2e_backend.py')], {
    cwd: FRONTEND_DIR,
    stdio: 'ignore',
    windowsHide: true,
  });

  const frontendProc = spawn(
    process.execPath,
    [VITE_BIN, '--host', '127.0.0.1', '--port', '5174', '--strictPort'],
    {
      cwd: FRONTEND_DIR,
      env: { ...process.env, VITE_API_BASE_URL: 'http://127.0.0.1:8010' },
      stdio: 'ignore',
      windowsHide: true,
    },
  );

  try {
    await Promise.all([
      waitForUrl('http://127.0.0.1:8010/openapi.json'),
      waitForUrl('http://127.0.0.1:5174'),
    ]);
  } catch (err) {
    killTree(frontendProc);
    killTree(backendProc);
    throw err;
  }

  return async () => {
    killTree(frontendProc);
    killTree(backendProc);
  };
}
