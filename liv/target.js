const fetch = require('node-fetch');

const BASE = process.env.RAYENV_BASE || 'https://rayenv.web.id';
const GEN_PATH = process.env.RAYENV_GEN_PATH || '/api/generate';
const SESSION_COOKIE = process.env.RAYENV_COOKIE || '';
const AUTH_HEADER = process.env.RAYENV_AUTH_HEADER || '';
const AUTH_VALUE = process.env.RAYENV_AUTH_VALUE || '';
const TIMEOUT = Number(process.env.UPSTREAM_TIMEOUT_MS || 20000);

// adjust if the target expects different field names
function bodyShape(service) {
  return { service };
}

function headers() {
  const h = {
    'user-agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
      '(KHTML, like Gecko) Chrome/124.0 Safari/537.36',
    accept: 'application/json, text/plain, */*',
    'content-type': 'application/json',
    referer: BASE + '/dashboard',
    origin: BASE,
  };
  if (SESSION_COOKIE) h.cookie = SESSION_COOKIE;
  if (AUTH_HEADER && AUTH_VALUE) h[AUTH_HEADER.toLowerCase()] = AUTH_VALUE;
  return h;
}

async function requestCookie(service) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const res = await fetch(BASE + GEN_PATH, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(bodyShape(service)),
      redirect: 'manual',
      signal: controller.signal,
    });
    const text = await res.text();
    return { status: res.status, text, location: res.headers.get('location') };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { requestCookie };
