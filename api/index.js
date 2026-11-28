const express = require('express');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');

const { setSession, getSession, newSessionId } = require('../lib/session');
const { requestCookie } = require('../lib/target');
const { extractCookie } = require('../lib/extract');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '16kb' }));
app.use(cookieParser());

app.post('/api/session', (req, res) => {
  setSession(res, newSessionId());
  res.json({ ok: true });
});

const limiter = rateLimit({
  windowMs: Number(process.env.RATE_WINDOW_MS || 60000),
  max: Number(process.env.RATE_MAX || 5),
  keyGenerator: (req) => getSession(req) || req.ip,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ ok: false, error: 'rate_limited' }),
});

app.get('/api/health', (req, res) => res.json({ ok: true, up: true }));

app.post('/api/gen', limiter, async (req, res) => {
  if (!getSession(req)) return res.status(401).json({ ok: false, error: 'no_session' });

  const service = String((req.body && req.body.service) || '').trim();
  if (!service || service.length > 32) {
    return res.status(400).json({ ok: false, error: 'bad_service' });
  }

  let upstream;
  try {
    upstream = await requestCookie(service);
  } catch (e) {
    return res.status(502).json({ ok: false, error: 'upstream_fail', detail: e.message });
  }

  if (upstream.status >= 300 && upstream.status < 400) {
    return res.status(502).json({ ok: false, error: 'upstream_redirect', location: upstream.location });
  }
  if (upstream.status === 401 || upstream.status === 403) {
    return res.status(502).json({ ok: false, error: 'upstream_auth' });
  }

  const cookie = extractCookie(upstream.text);
  if (!cookie) {
    return res.status(502).json({
      ok: false,
      error: 'no_cookie_in_response',
      sample: upstream.text.slice(0, 240),
    });
  }

  res.json({ ok: true, service, cookie });
});

// Vercel serverless entry — no app.listen
module.exports = app;
