const crypto = require('crypto');

const SECRET = process.env.SESSION_SECRET || 'change-me-in-env';

function sign(v) {
  return crypto.createHmac('sha256', SECRET).update(v).digest('hex');
}

function setSession(res, id) {
  res.cookie('sid', id + '.' + sign(id), {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 1000 * 60 * 60 * 24 * 7,
  });
}

function getSession(req) {
  const raw = req.cookies && req.cookies.sid;
  if (!raw) return null;
  const idx = raw.lastIndexOf('.');
  if (idx < 1) return null;
  const id = raw.slice(0, idx);
  const sig = raw.slice(idx + 1);
  const expect = sign(id);
  if (sig.length !== expect.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null;
  return id;
}

function newSessionId() {
  return crypto.randomBytes(16).toString('hex');
}

module.exports = { setSession, getSession, newSessionId };
