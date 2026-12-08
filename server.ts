import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const APPS_SCRIPT_URL_REGEX =
  /^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/;

function validateAppsScriptUrl(rawUrl: unknown): URL | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'script.google.com' &&
      APPS_SCRIPT_URL_REGEX.test(`${parsed.origin}${parsed.pathname}`)
    ) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '5mb' }));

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
        signal: AbortSignal.timeout(20000),
        ...(reqMethod === 'POST'
          ? {
              headers: {
                'Content-Type': 'text/plain;charset=utf-8',
              },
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
