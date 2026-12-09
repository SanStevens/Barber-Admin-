'use strict';
/* Barber Admin — servidor seguro (sem dependências, Node >= 18)
 *
 * Checklist de segurança aplicado:
 * 1. Segredos só em variáveis de ambiente; nada de chave/token no front-end.
 * 2. Front-end nunca acessa o banco: tudo passa por esta API com validação
 *    no servidor e princípio do menor privilégio (papéis admin/barbeiro).
 * 3. Senhas nunca são expostas; dados sensíveis cifrados em repouso
 *    (AES-256-GCM) quando DATA_ENCRYPTION_KEY está definida.
 * 4. Validação/sanitização de entradas, limites de tamanho/formato,
 *    proteção contra XSS (CSP + escape no front) e SQL Injection
 *    (não há SQL; se houver, use consultas parametrizadas).
 * 5. Autenticação no back-end, senha com scrypt (hash forte, sal por usuário),
 *    sessão HttpOnly, CSRF, rate-limit de login e MFA TOTP opcional.
 * 6. Logs de auditoria encadeados por hash (adulteração detectável),
 *    registro de logins falhos e alerta no console em tentativas repetidas.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..');
const DATA_FILE = process.env.DATA_FILE || path.join(ROOT, 'data', 'barber-admin.json');
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || '127.0.0.1';
const SESSION_TTL = Number(process.env.SESSION_TTL_HOURS || 12) * 3600 * 1000;
const MAX_BODY = 2 * 1024 * 1024; // 2 MB

/* ---------- Criptografia em repouso (AES-256-GCM) ---------- */
function encryptionKey() {
  const raw = process.env.DATA_ENCRYPTION_KEY || '';
  if (!raw) return null;
  const key = /^[0-9a-f]{64}$/i.test(raw) ? Buffer.from(raw, 'hex') : Buffer.from(raw, 'base64');
  if (key.length !== 32) throw new Error('DATA_ENCRYPTION_KEY deve ter 32 bytes (64 hex ou base64).');
  return key;
}
const ENC_KEY = encryptionKey();

function loadDB() {
  if (!fs.existsSync(DATA_FILE)) return { users: [], state: null, audit: [] };
  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  if (raw.startsWith('enc:v1:')) {
    if (!ENC_KEY) throw new Error('Dados cifrados, mas DATA_ENCRYPTION_KEY não foi definida.');
    const [, , ivB64, tagB64, dataB64] = raw.split(':');
    const decipher = crypto.createDecipheriv('aes-256-gcm', ENC_KEY, Buffer.from(ivB64, 'base64'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
    return JSON.parse(Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64')), decipher.final()]).toString('utf8'));
  }
  return JSON.parse(raw);
}
function saveDB() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  const json = JSON.stringify(db);
  let out = json;
  if (ENC_KEY) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', ENC_KEY, iv);
    const data = Buffer.concat([cipher.update(json, 'utf8'), cipher.final()]);
    out = `enc:v1:${iv.toString('base64')}:${cipher.getAuthTag().toString('base64')}:${data.toString('base64')}`;
  }
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, out, { mode: 0o600 });
  fs.renameSync(tmp, DATA_FILE);
}
let db = loadDB();

/* ---------- Auditoria encadeada por hash ---------- */
function audit(event, user, detail = '') {
  const prev = db.audit.length ? db.audit[db.audit.length - 1].hash : 'GENESIS';
  const entry = { at: new Date().toISOString(), event, user: user || '-', detail: String(detail).slice(0, 200), prev };
  entry.hash = crypto.createHash('sha256').update(JSON.stringify(entry)).digest('hex');
  db.audit.push(entry);
  if (db.audit.length > 5000) db.audit = db.audit.slice(-5000);
  saveDB();
  return entry;
}

/* ---------- Senhas (scrypt) e TOTP (MFA) ---------- */
function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt.toString('base64')}$${hash.toString('base64')}`;
}
function verifyPassword(password, stored) {
  try {
    const [, N, r, p, saltB64, hashB64] = stored.split('$');
    const expected = Buffer.from(hashB64, 'base64');
    const actual = crypto.scryptSync(password, Buffer.from(saltB64, 'base64'), expected.length,
      { N: Number(N), r: Number(r), p: Number(p) });
    return crypto.timingSafeEqual(actual, expected);
  } catch { return false; }
}
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32Encode(buf) {
  let bits = 0, value = 0, out = '';
  for (const byte of buf) { value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}
function base32Decode(str) {
  let bits = 0, value = 0; const out = [];
  for (const ch of str.replace(/=+$/, '').toUpperCase()) {
    value = (value << 5) | B32.indexOf(ch); bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}
function totpCode(secret, at = Date.now()) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30000)));
  const hmac = crypto.createHmac('sha1', base32Decode(secret)).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 15;
  const code = ((hmac[offset] & 127) << 24 | hmac[offset + 1] << 16 | hmac[offset + 2] << 8 | hmac[offset + 3]) % 1000000;
  return String(code).padStart(6, '0');
}
function verifyTotp(secret, code) {
  if (!/^\d{6}$/.test(code || '')) return false;
  return [-1, 0, 1].some(step => crypto.timingSafeEqual(
    Buffer.from(totpCode(secret, Date.now() + step * 30000)), Buffer.from(code)));
}

/* ---------- Sessões, CSRF e rate-limit ---------- */
const sessions = new Map(); // hash(token) -> {username, role, csrf, expires}
const loginAttempts = new Map(); // ip+user -> {count, until}
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');

function createSession(res, user) {
  const token = crypto.randomBytes(32).toString('base64url');
  const csrf = crypto.randomBytes(24).toString('base64url');
  sessions.set(sha256(token), { username: user.username, role: user.role, csrf, expires: Date.now() + SESSION_TTL });
  const secure = process.env.COOKIE_SECURE === '1' ? '; Secure' : '';
  res.setHeader('Set-Cookie',
    `ba_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL / 1000}${secure}`);
  return csrf;
}
function getSession(req) {
  const cookie = (req.headers.cookie || '').split(';').map(s => s.trim())
    .find(s => s.startsWith('ba_session='));
  if (!cookie) return null;
  const session = sessions.get(sha256(cookie.slice('ba_session='.length)));
  if (!session || session.expires < Date.now()) return null;
  return session;
}
function rateLimited(key) {
  const rec = loginAttempts.get(key);
  return rec && rec.until > Date.now() && rec.count >= 5;
}
function recordLoginFailure(key, username) {
  const rec = loginAttempts.get(key) || { count: 0, until: 0 };
  rec.count += 1; rec.until = Date.now() + 15 * 60000;
  loginAttempts.set(key, rec);
  if (rec.count >= 5) console.warn(`[ALERTA] ${rec.count} tentativas de login falhadas para "${username}" (${key}).`);
}

/* ---------- Validação de entradas ---------- */
const isLoopback = req => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
function cleanString(v, max = 200) {
  return typeof v === 'string' ? v.replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, max) : '';
}
function validateState(state) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) return 'estado inválido';
  const json = JSON.stringify(state);
  if (json.length > MAX_BODY) return 'estado grande demais';
  if (/"__proto__"|"constructor"\s*:/.test(json)) return 'chaves proibidas';
  for (const key of ['clients', 'appointments', 'transactions', 'services', 'durations']) {
    if (state[key] !== undefined && (!Array.isArray(state[key]) || state[key].length > 10000))
      return `${key} inválido`;
  }
  const walk = (v, depth) => {
    if (depth > 8) return false;
    if (typeof v === 'string') return v.length <= 300000; // logo em data URL
    if (Array.isArray(v)) return v.every(x => walk(x, depth + 1));
    if (v && typeof v === 'object') return Object.values(v).every(x => walk(x, depth + 1));
    return ['number', 'boolean'].includes(typeof v) || v === null;
  };
  return walk(state, 0) ? null : 'conteúdo inválido';
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', chunk => { size += chunk.length;
      if (size > MAX_BODY) { reject(new Error('body grande demais')); req.destroy(); }
      else chunks.push(chunk); });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(new Error('JSON inválido')); }
    });
    req.on('error', reject);
  });
}

/* ---------- HTTP ---------- */
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; " +
  "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
function securityHeaders(res) {
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  if (process.env.COOKIE_SECURE === '1')
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
}
function sendJSON(res, status, obj) {
  securityHeaders(res);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.md': 'text/markdown',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };
function serveStatic(req, res, urlPath) {
  const rel = urlPath === '/' ? 'index.html' : decodeURIComponent(urlPath.slice(1));
  const file = path.resolve(ROOT, rel);
  const blocked = !file.startsWith(ROOT + path.sep) && file !== ROOT ||
    rel.startsWith('server/') || rel.startsWith('data/') || rel.startsWith('.') ||
    rel.includes('/.') || rel.endsWith('.env');
  if (blocked || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    securityHeaders(res); res.writeHead(404); return res.end('Não encontrado');
  }
  securityHeaders(res);
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}

async function handleAPI(req, res, url) {
  const route = `${req.method} ${url.pathname}`;
  const session = getSession(req);
  const requireAuth = (role) => {
    if (!session) { sendJSON(res, 401, { error: 'não autenticado' }); return false; }
    if (role && session.role !== role) { sendJSON(res, 403, { error: 'sem permissão' }); return false; }
    if (req.method !== 'GET' && req.headers['x-csrf-token'] !== session.csrf) {
      sendJSON(res, 403, { error: 'token CSRF inválido' }); return false;
    }
    return true;
  };

  if (route === 'GET /api/me') {
    if (!session) return sendJSON(res, 401, { authenticated: false, setupRequired: db.users.length === 0 });
    return sendJSON(res, 200, { authenticated: true, username: session.username, role: session.role, csrf: session.csrf });
  }

  if (route === 'POST /api/setup') {
    if (db.users.length) return sendJSON(res, 409, { error: 'sistema já configurado' });
    if (!isLoopback(req)) return sendJSON(res, 403, { error: 'configuração inicial só no próprio aparelho' });
    const body = await readBody(req);
    const username = cleanString(body.username, 40).toLowerCase();
    const password = String(body.password || '');
    if (!/^[a-z0-9._-]{3,40}$/.test(username)) return sendJSON(res, 400, { error: 'usuário inválido' });
    if (password.length < 10) return sendJSON(res, 400, { error: 'senha precisa de 10+ caracteres' });
    const user = { username, role: 'admin', passwordHash: hashPassword(password), totpSecret: null, createdAt: new Date().toISOString() };
    db.users.push(user); saveDB();
    audit('setup_admin_created', username);
    const csrf = createSession(res, user);
    return sendJSON(res, 201, { ok: true, username, role: 'admin', csrf });
  }

  if (route === 'POST /api/login') {
    const body = await readBody(req);
    const username = cleanString(body.username, 40).toLowerCase();
    const key = `${req.socket.remoteAddress}|${username}`;
    if (rateLimited(key)) return sendJSON(res, 429, { error: 'muitas tentativas; aguarde 15 minutos' });
    const user = db.users.find(u => u.username === username);
    const okPassword = user && verifyPassword(String(body.password || ''), user.passwordHash);
    const okTotp = !user?.totpSecret || verifyTotp(user.totpSecret, String(body.totp || ''));
    if (!okPassword || !okTotp) {
      recordLoginFailure(key, username);
      audit('login_failed', username, req.socket.remoteAddress);
      return sendJSON(res, 401, { error: 'usuário, senha ou código inválidos' });
    }
    loginAttempts.delete(key);
    audit('login_success', username, req.socket.remoteAddress);
    const csrf = createSession(res, user);
    return sendJSON(res, 200, { ok: true, username, role: user.role, csrf });
  }

  if (route === 'POST /api/logout') {
    if (!requireAuth()) return;
    const cookie = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('ba_session='));
    if (cookie) sessions.delete(sha256(cookie.slice('ba_session='.length)));
    audit('logout', session.username);
    res.setHeader('Set-Cookie', 'ba_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
    return sendJSON(res, 200, { ok: true });
  }

  if (route === 'GET /api/state') {
    if (!requireAuth()) return;
    return sendJSON(res, 200, { state: db.state });
  }
  if (route === 'PUT /api/state') {
    if (!requireAuth()) return;
    const body = await readBody(req);
    const problem = validateState(body.state);
    if (problem) return sendJSON(res, 400, { error: problem });
    // Menor privilégio: só admin altera identidade/ajustes sensíveis.
    if (session.role !== 'admin' && db.state &&
        JSON.stringify(body.state.settings || {}) !== JSON.stringify(db.state.settings || {}))
      return sendJSON(res, 403, { error: 'só o admin altera os ajustes' });
    db.state = body.state; saveDB();
    audit('state_updated', session.username);
    return sendJSON(res, 200, { ok: true });
  }

  if (route === 'POST /api/users') { // admin cria barbeiro/admin
    if (!requireAuth('admin')) return;
    const body = await readBody(req);
    const username = cleanString(body.username, 40).toLowerCase();
    const role = body.role === 'admin' ? 'admin' : 'barbeiro';
    if (!/^[a-z0-9._-]{3,40}$/.test(username) || String(body.password || '').length < 10)
      return sendJSON(res, 400, { error: 'usuário inválido ou senha curta (10+)' });
    if (db.users.some(u => u.username === username)) return sendJSON(res, 409, { error: 'usuário já existe' });
    db.users.push({ username, role, passwordHash: hashPassword(String(body.password)), totpSecret: null, createdAt: new Date().toISOString() });
    saveDB(); audit('user_created', session.username, `${username} (${role})`);
    return sendJSON(res, 201, { ok: true });
  }

  if (route === 'POST /api/mfa/setup') {
    if (!requireAuth()) return;
    const user = db.users.find(u => u.username === session.username);
    user.pendingTotpSecret = base32Encode(crypto.randomBytes(20)); saveDB();
    audit('mfa_setup_started', session.username);
    return sendJSON(res, 200, { secret: user.pendingTotpSecret,
      otpauth: `otpauth://totp/BarberAdmin:${encodeURIComponent(session.username)}?secret=${user.pendingTotpSecret}&issuer=BarberAdmin` });
  }
  if (route === 'POST /api/mfa/enable') {
    if (!requireAuth()) return;
    const body = await readBody(req);
    const user = db.users.find(u => u.username === session.username);
    if (!user.pendingTotpSecret || !verifyTotp(user.pendingTotpSecret, String(body.code || '')))
      return sendJSON(res, 400, { error: 'código MFA inválido' });
    user.totpSecret = user.pendingTotpSecret; delete user.pendingTotpSecret; saveDB();
    audit('mfa_enabled', session.username);
    return sendJSON(res, 200, { ok: true });
  }

  if (route === 'GET /api/audit') {
    if (!requireAuth('admin')) return;
    return sendJSON(res, 200, { audit: db.audit.slice(-200).reverse() });
  }

  return sendJSON(res, 404, { error: 'rota não encontrada' });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (url.pathname.startsWith('/api/')) return await handleAPI(req, res, url);
    if (req.method !== 'GET') { securityHeaders(res); res.writeHead(405); return res.end(); }
    return serveStatic(req, res, url.pathname);
  } catch (err) {
    console.error('[erro]', err.message);
    if (!res.headersSent) sendJSON(res, 400, { error: 'requisição inválida' });
  }
});

/* Admin inicial via ambiente (opcional): ADMIN_USERNAME + ADMIN_PASSWORD */
if (!db.users.length && process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD) {
  if (process.env.ADMIN_PASSWORD.length < 10) throw new Error('ADMIN_PASSWORD precisa de 10+ caracteres.');
  db.users.push({ username: process.env.ADMIN_USERNAME.toLowerCase(), role: 'admin',
    passwordHash: hashPassword(process.env.ADMIN_PASSWORD), totpSecret: null, createdAt: new Date().toISOString() });
  saveDB(); audit('setup_admin_created', process.env.ADMIN_USERNAME.toLowerCase(), 'via ambiente');
}

server.listen(PORT, HOST, () => {
  console.log(`Barber Admin em http://${HOST}:${PORT}`);
  console.log(ENC_KEY ? 'Dados cifrados em repouso (AES-256-GCM).'
    : 'AVISO: defina DATA_ENCRYPTION_KEY para cifrar os dados em repouso.');
  if (!db.users.length) console.log('Primeiro acesso: abra o sistema neste aparelho e crie o admin.');
});
