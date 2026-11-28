const out = document.getElementById('out');
const gen = document.getElementById('gen');
const copyBtn = document.getElementById('copy');
const againBtn = document.getElementById('again');
const actions = document.getElementById('actions');
const svc = document.getElementById('svc');

let lastCookie = '';

async function ensureSession() {
  await fetch('/api/session', { method: 'POST', credentials: 'same-origin' });
}

function setOut(text, isErr) {
  out.textContent = text;
  out.className = isErr ? 'err' : '';
}

function busy(b) {
  gen.disabled = b;
  gen.textContent = b ? 'working…' : 'Request cookie';
}

async function request() {
  busy(true);
  setOut('working…', false);
  actions.hidden = true;
  lastCookie = '';

  try {
    await ensureSession();
    const r = await fetch('/api/gen', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ service: svc.value }),
    });
    const j = await r.json();
    if (j.ok && j.cookie) {
      lastCookie = j.cookie;
      setOut(j.cookie, false);
      actions.hidden = false;
    } else {
      let msg = 'error: ' + (j.error || 'unknown');
      if (j.sample) msg += '\n\n' + j.sample;
      if (j.detail) msg += '\n' + j.detail;
      setOut(msg, true);
    }
  } catch (e) {
    setOut('error: ' + e.message, true);
  } finally {
    busy(false);
  }
}

gen.addEventListener('click', request);
againBtn.addEventListener('click', request);
copyBtn.addEventListener('click', async () => {
  if (!lastCookie) return;
  try {
    await navigator.clipboard.writeText(lastCookie);
    copyBtn.textContent = 'Copied';
    setTimeout(() => (copyBtn.textContent = 'Copy'), 1200);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = lastCookie;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
});
