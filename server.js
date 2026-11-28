require('dotenv').config?.(); // optional; harmless if dotenv not installed

const express = require('express');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');

const { setSession, getSession, newSessionId } = require('./lib/session');
const { requestCookie } = require('./lib/target');
const { extractCookie } = require('./lib/extract');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '16kb' }));
app.use(cookieParser());
app.use(express.static('public'));

// ---- session bootstrap ----
app.post('/api/session', (req, res) => {
  const id = newSessionId();
  setSession(res, id);
  res.json({ ok: true });
});

// ---- rate limit per session, fallback to IP ----
const limiter = rateLimit({
  windowMs: Number(process.env.RATE_WINDOW_MS || 60000),
  max: Number(process.env.RATE_MAX || 5),
  keyGenerator: (req) => getSession(req) || req.ip,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ ok: false, error: 'rate_limited' }),
});

// ---- health ----
app.get('/api/health', (req, res) => res.json({ ok: true, up: true }));

// ---- the relay ----
app.post('/api/gen', limiter, async (req, res) => {
  if (!getSession(req)) {
    return res.status(401).json({ ok: false, error: 'no_session' });
  }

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
    return res.status(502).json({
      ok: false,
      error: 'upstream_redirect',
      detail: 'target redirected — auth cookie likely missing/expired',
      location: upstream.location,
    });
  }

  if (upstream.status === 401 || upstream.status === 403) {
    return res.status(502).json({
      ok: false,
      error: 'upstream_auth',
      detail: 'target rejected our session cookie',
    });
  }

  const cookie = extractCookie(upstream.text);
  if (!cookie) {
    return res.status(502).json({
      ok: false,
      error: 'no_cookie_in_response',
      upstreamStatus: upstream.status,
      sample: upstream.text.slice(0, 240),
    });
  }

  res.json({ ok: true, service, cookie });
});

// ---- errors ----
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ ok: false, error: 'internal' });
});

const PORT = Number(process.env.PORT || 3000);
app.listen(PORT, () => {
  console.log('bench up on :' + PORT);
});
