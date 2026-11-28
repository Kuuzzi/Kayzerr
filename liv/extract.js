// Pull a Netflix cookie string out of a target response.
// Tries JSON shapes first, then HTML regex fallbacks.

const JSON_PATHS = [
  (j) => j.cookie,
  (j) => j.data && j.data.cookie,
  (j) => j.result && j.result.cookie,
  (j) => j.account && j.account.cookie,
  (j) => j.data && j.data.account && j.data.account.cookie,
  (j) => j.data && j.data.cookies,
  (j) => j.cookies,
];

function fromJson(text) {
  let j;
  try {
    j = JSON.parse(text);
  } catch {
    return null;
  }
  for (const get of JSON_PATHS) {
    let v;
    try {
      v = get(j);
    } catch {
      continue;
    }
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return null;
}

const HTML_PATTERNS = [
  /(NetflixId=[^;<\s"']+;[^<"']*)/i,
  /(NetflixId=[^\s"<]+)/i,
  /(SecureNetflixId=[^\s"<]+)/i,
  /<code[^>]*>([^<]*NetflixId=[^<]+)<\/code>/i,
  /<pre[^>]*>([^<]*NetflixId=[^<]+)<\/pre>/i,
];

function fromHtml(text) {
  for (const re of HTML_PATTERNS) {
    const m = text.match(re);
    if (m && m[1]) return m[1].trim();
  }
  return null;
}

function extractCookie(text) {
  return fromJson(text) || fromHtml(text) || null;
}

module.exports = { extractCookie };
