import crypto from 'node:crypto';

/**
 * Password gate for the whole site (pages + WebSocket).
 * The password lives only in the SITE_PASSWORD environment variable (set in the Render dashboard).
 * Changing it invalidates every existing login. Without it the site stays locked.
 */
const COOKIE = 'site_auth';
const LOGIN_PATH = '/__login';
const LOGOUT_PATH = '/__logout';
const MAX_AGE = 60 * 60 * 24 * 30;
const MAX_TRIES = 8;
const TRY_WINDOW_MS = 15 * 60 * 1000;

const password = () => process.env.SITE_PASSWORD ?? '';
const sha = (s) => crypto.createHash('sha256').update(s).digest();
const token = () => crypto.createHmac('sha256', password()).update('site-gate-v1').digest('base64url');
const tries = new Map();

function cookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

function clientIp(req) {
  return String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() || req.socket.remoteAddress || '?';
}

export function isAuthed(req) {
  if (!password()) return false;
  const got = cookies(req)[COOKIE];
  if (!got) return false;
  const a = Buffer.from(got);
  const b = Buffer.from(token());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function page(res, status, { next = '/', error = '', locked = false } = {}) {
  const body = locked
    ? '<p>Site kilitli. Yönetici henüz şifre belirlemedi.</p>'
    : `<form method="post" action="${LOGIN_PATH}">
  <input type="hidden" name="next" value="${esc(next)}">
  <input type="password" name="password" placeholder="Şifre" autofocus required autocomplete="current-password">
  <button type="submit">Giriş</button>
  ${error ? `<p class="err">${esc(error)}</p>` : ''}
</form>`;
  res.writeHead(status, {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    'x-robots-tag': 'noindex, nofollow',
    'x-frame-options': 'DENY',
  });
  res.end(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Giriş</title><style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#111418;color:#e9ecef;font-family:system-ui,sans-serif}
.box{background:#1c2027;padding:28px 26px;border-radius:14px;box-shadow:0 10px 40px #0008;width:min(320px,86vw);text-align:center}
h1{font-size:20px;margin:0 0 16px}input,button{width:100%;box-sizing:border-box;padding:12px;border-radius:9px;border:1px solid #343a40;font-size:16px;margin-top:8px}
input{background:#0f1216;color:#fff}button{background:#0b7a55;color:#fff;border:0;font-weight:700;cursor:pointer}.err{color:#ff8787;margin:10px 0 0}
</style></head><body><div class="box"><h1>🔒 Özel erişim</h1>${body}</div></body></html>`);
}

function safeNext(n) {
  const s = String(n ?? '/');
  return s.startsWith('/') && !s.startsWith('//') && !s.startsWith(LOGIN_PATH) ? s : '/';
}

function readBody(req, limit = 4096) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > limit) {
        reject(new Error('too large'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

/** Returns true when the request was answered by the gate (login page / redirect / block). */
export function gate(req, res) {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';

  if (url.pathname === LOGOUT_PATH) {
    res.writeHead(303, { location: '/', 'set-cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}` }).end();
    return true;
  }
  if (!password()) {
    page(res, 503, { locked: true });
    return true;
  }
  if (url.pathname === LOGIN_PATH && req.method === 'POST') {
    const ip = clientIp(req);
    const now = Date.now();
    const rec = tries.get(ip);
    if (rec && now - rec.start < TRY_WINDOW_MS && rec.n >= MAX_TRIES) {
      page(res, 429, { error: 'Çok fazla deneme. 15 dakika sonra tekrar dene.' });
      return true;
    }
    readBody(req).then((raw) => {
      const form = new URLSearchParams(raw);
      const next = safeNext(form.get('next'));
      const ok = crypto.timingSafeEqual(sha(form.get('password') ?? ''), sha(password()));
      if (!ok) {
        const r = rec && now - rec.start < TRY_WINDOW_MS ? rec : { start: now, n: 0 };
        r.n++;
        tries.set(ip, r);
        setTimeout(() => page(res, 401, { next, error: 'Şifre yanlış.' }), 600);
        return;
      }
      tries.delete(ip);
      res.writeHead(303, {
        location: next,
        'set-cookie': `${COOKIE}=${token()}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; SameSite=Lax${secure}`,
        'cache-control': 'no-store',
      }).end();
    }, () => {
      res.writeHead(413).end();
    });
    return true;
  }
  if (isAuthed(req)) return false;
  page(res, 401, { next: safeNext(url.pathname === LOGIN_PATH ? url.searchParams.get('next') : url.pathname + url.search) });
  return true;
}

setInterval(() => {
  const now = Date.now();
  for (const [ip, r] of tries) if (now - r.start > TRY_WINDOW_MS) tries.delete(ip);
}, TRY_WINDOW_MS).unref();
