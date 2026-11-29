'use strict';
// Entry point. Creates the http server, loads the fixtures index, prints the
// local URL. Node stdlib only. Run with: node server/server.js
const http = require('node:http');
const path = require('node:path');
const { createRouter, serveStatic, sendJson } = require('./router');
const { createApi } = require('./api');

const WEB_DIR = path.join(__dirname, '..', 'web');

// Mode resolution per PLAN 5.3: live only when VERDICT_MODE is live and every
// required variable is set. Otherwise log what is missing and fall back to
// mock. The server never fails to start because live credentials are absent.
function resolveMode() {
  if (process.env.VERDICT_MODE === 'decision') {
    if (process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_API_KEY.trim().length > 0) {
      return 'decision';
    }
    console.log('Decision mode requested but not configured. Missing: OPENROUTER_API_KEY. Falling back to mock mode.');
    return 'mock';
  }
  if (process.env.VERDICT_MODE !== 'live') return 'mock';
  const required = ['VERDICT_LLM_API_KEY', 'VERDICT_LLM_MODEL', 'VERDICT_LLM_BASE_URL', 'VERDICT_SEARCH_API_KEY', 'VERDICT_SEARCH_BASE_URL'];
  const missing = required.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    console.log('Live mode requested but not configured. Missing: ' + missing.join(', ') + '. Falling back to mock mode.');
    return 'mock';
  }
  return 'live';
}

function createServer() {
  const mode = resolveMode();
  const router = createRouter();
  const api = createApi(() => mode);
  api.register(router);

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const pathname = url.pathname;
    try {
      if (pathname === '/' && req.method === 'GET') {
        serveStatic(res, WEB_DIR, 'index.html');
        return;
      }
      if (pathname.startsWith('/share/') && req.method === 'GET') {
        serveStatic(res, WEB_DIR, 'share.html');
        return;
      }
      if (pathname.startsWith('/app/') && req.method === 'GET') {
        serveStatic(res, WEB_DIR, pathname.slice('/app/'.length));
        return;
      }
      const matched = router.match(req.method, pathname);
      if (matched) {
        matched.handler(req, res, matched.params, url.searchParams);
        return;
      }
      sendJson(res, 404, { error: 'not found', details: [pathname] });
    } catch (err) {
      sendJson(res, 500, { error: 'internal error', details: [err.message] });
    }
  });
  return server;
}

if (require.main === module) {
  const port = Number(process.env.VERDICT_PORT || 4173);
  const server = createServer();
  server.listen(port, () => {
    console.log('Verdict is running at http://localhost:' + port + ' (mode: ' + resolveMode() + ')');
  });
  const shutdown = () => server.close(() => process.exit(0));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = { createServer, resolveMode };
