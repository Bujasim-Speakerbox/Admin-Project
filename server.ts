import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHEET_CONFIG_PATH = path.join(__dirname, '.sheet-config.json');

const APPS_SCRIPT_URL_REGEX =
  /^https:\/\/script\.google\.com\/(?:a\/macros\/[^/]+\/)?macros\/s\/[a-zA-Z0-9_-]+\/exec$|^https:\/\/script\.google\.com\/a\/macros\/[^/]+\/s\/[a-zA-Z0-9_-]+\/exec$/;

function validateAppsScriptUrl(rawUrl: unknown): URL | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    const cleanTarget = `${parsed.origin}${parsed.pathname}`;
    if (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'script.google.com' &&
      APPS_SCRIPT_URL_REGEX.test(cleanTarget)
    ) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

function readStoredSheetUrl(): string {
  try {
    if (fs.existsSync(SHEET_CONFIG_PATH)) {
      const raw = fs.readFileSync(SHEET_CONFIG_PATH, 'utf8');
      const parsed = JSON.parse(raw) as { webAppUrl?: unknown };
      const valid = validateAppsScriptUrl(parsed?.webAppUrl);
      if (valid) return valid.toString();
    }
  } catch {
    // Ignore malformed config file
  }
  const envUrl =
    process.env.GOOGLE_APPS_SCRIPT_URL ||
    process.env.VITE_GOOGLE_APPS_SCRIPT_URL ||
    '';
  const validEnv = validateAppsScriptUrl(envUrl);
  return validEnv ? validEnv.toString() : '';
}

function writeStoredSheetUrl(webAppUrl: string): void {
  try {
    if (!webAppUrl) {
      if (fs.existsSync(SHEET_CONFIG_PATH)) {
        fs.unlinkSync(SHEET_CONFIG_PATH);
      }
      return;
    }
    fs.writeFileSync(
      SHEET_CONFIG_PATH,
      JSON.stringify({ webAppUrl, updatedAt: new Date().toISOString() }, null, 2),
      'utf8'
    );
  } catch (err) {
    console.warn('Unable to persist .sheet-config.json:', err);
  }
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '5mb' }));

  app.get('/api/sheet-config', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      ok: true,
      webAppUrl: readStoredSheetUrl(),
    });
  });

  app.post('/api/sheet-config', (req, res) => {
    const rawUrl = req.body?.webAppUrl;
    if (rawUrl === '' || rawUrl === null) {
      writeStoredSheetUrl('');
      res.status(200).json({ ok: true, webAppUrl: '' });
      return;
    }

    const valid = validateAppsScriptUrl(rawUrl);
    if (!valid) {
      res.status(400).json({
        ok: false,
        error:
          'Invalid Google Apps Script Web App URL. It must start with https://script.google.com/.../exec.',
      });
      return;
    }

    const normalized = valid.toString();
    writeStoredSheetUrl(normalized);
    res.status(200).json({ ok: true, webAppUrl: normalized });
  });

  app.post('/api/sheets-proxy', async (req, res) => {
    const { url, method, payload } = req.body ?? {};
    const targetUrl = validateAppsScriptUrl(url);

    if (!targetUrl) {
      res.status(400).json({
        ok: false,
        error:
          'Invalid Google Apps Script Web App URL. It must start with https://script.google.com/macros/s/.../exec.',
      });
      return;
    }

    const reqMethod = method === 'POST' ? 'POST' : 'GET';

    try {
      if (reqMethod === 'GET') {
        targetUrl.searchParams.set('_ts', String(Date.now()));
      }

      const upstreamRes = await fetch(targetUrl.toString(), {
        method: reqMethod,
        redirect: 'follow',
        cache: 'no-store',
        signal: AbortSignal.timeout(30000),
        headers:
          reqMethod === 'POST'
            ? {
                'Content-Type': 'text/plain;charset=utf-8',
                Accept: 'application/json',
              }
            : {
                Accept: 'application/json',
              },
        ...(reqMethod === 'POST'
          ? {
              body: JSON.stringify(payload ?? {}),
            }
          : {}),
      });

      const finalUrl = upstreamRes.url || '';
      const text = await upstreamRes.text();

      if (
        finalUrl.includes('accounts.google.com') ||
        text.trimStart().startsWith('<')
      ) {
        res.status(200).json({
          ok: false,
          error:
            'Google Apps Script returned an HTML/login page instead of JSON. Make sure your Web App is deployed with "Execute as: Me" and "Who has access: Anyone", and includes doGet(e) and doPost(e).',
        });
        return;
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(text) as Record<string, unknown>;
      } catch {
        res.status(200).json({
          ok: false,
          error:
            'Could not read JSON from the Google Apps Script Web App URL. Verify your deployment has doGet(e) and doPost(e) and "Who has access: Anyone".',
        });
        return;
      }

      if (!upstreamRes.ok && parsed.ok !== false) {
        res.status(200).json({
          ok: false,
          error: `Google Apps Script request failed (HTTP ${upstreamRes.status}).`,
        });
        return;
      }

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(parsed);
    } catch (err) {
      const detail =
        err instanceof Error && err.name === 'TimeoutError'
          ? 'Google Apps Script timed out while responding.'
          : 'Could not reach the Google Apps Script Web App URL. Check your network connection and verify the deployed URL is still active.';
      res.status(200).json({
        ok: false,
        error: detail,
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
