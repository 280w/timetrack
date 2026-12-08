import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createDecipheriv, createHash, randomBytes, randomInt } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import { classify } from './classify.js';

const ANDROID_APK_PATH = fileURLToPath(new URL('../assets/TimeTrack-debug.apk', import.meta.url));

const MAX_BODY_BYTES = 4 * 1024 * 1024;
const PAIR_WINDOW_MS = 10 * 60 * 1000;
const PAIR_MAX_ATTEMPTS = 20;
const pairFailures = new Map();

function canTryPair(client) {
  const now = Date.now();
  const entry = pairFailures.get(client);
  if (entry === undefined || now >= entry.resetAt) {
    pairFailures.set(client, { count: 0, resetAt: now + PAIR_WINDOW_MS });
    return true;
  }
  return entry.count < PAIR_MAX_ATTEMPTS;
}

function recordPairFailure(client) {
  const now = Date.now();
  const entry = pairFailures.get(client);
  if (entry === undefined || now >= entry.resetAt) {
    pairFailures.set(client, { count: 1, resetAt: now + PAIR_WINDOW_MS });
    return;
  }
  entry.count += 1;
}

function clearPairFailures(client) {
  pairFailures.delete(client);
}

export function getLanUrls(port) {
  const entries = [];
  const seen = new Set();
  for (const [name, addresses] of Object.entries(networkInterfaces())) {
    for (const address of addresses ?? []) {
      if (address.family !== 'IPv4' || address.internal) continue;
      if (address.address.startsWith('169.254.')) continue;
      if (seen.has(address.address)) continue;
      seen.add(address.address);
      const virtual = /vEthernet|VMware|VirtualBox|Hyper-V|WSL|Loopback|Teredo|Tailscale|ZeroTier/i.test(name);
      const isWifiOrEthernet = /WLAN|Wi-?Fi|Wireless|以太网|Ethernet/i.test(name);
      entries.push({ name, address: address.address, virtual, isWifiOrEthernet, url: `http://${address.address}:${port}` });
    }
  }
  const rank = (entry) => {
    let score = entry.virtual ? -10 : 0;
    if (/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(entry.address)) score += 20;
    if (entry.address.startsWith('192.168.')) score += 3;
    else if (entry.address.startsWith('10.')) score += 2;
    else if (/^172\.(1[6-9]|2\d|3[01])\./.test(entry.address)) score += 1;
    if (entry.isWifiOrEthernet) score += 2;
    return score;
  };
  return entries.sort((a, b) => rank(b) - rank(a)).map((entry) => entry.url);
}

export function ensurePairCode(store) {
  const current = store.getSetting('sync_pair_code', '');
  if (/^\d{6}$/.test(current)) return current;
  const code = String(randomInt(100000, 1000000));
  store.setSetting('sync_pair_code', code);
  return code;
}

export function regeneratePairCode(store) {
  const code = String(randomInt(100000, 1000000));
  store.setSetting('sync_pair_code', code);
  return code;
}

export function startSyncServer({ store, port = 43111, host = '0.0.0.0', log = () => {} }) {
  let listening = false;
  let lastError = null;

  const server = createServer((request, response) => {
    handle(request, response).catch((error) => {
      log(`sync error: ${error instanceof Error ? error.message : String(error)}`);
      sendJson(response, 500, { ok: false, error: 'internal_error' });
    });
  });

  server.on('error', (error) => {
    lastError = error instanceof Error ? error.message : String(error);
    listening = false;
    log(`sync listen failed on ${host}:${port}: ${lastError}`);
  });

  server.listen(port, host, () => {
    listening = true;
    log(`sync listening on http://${host}:${port}; LAN: ${getLanUrls(port).join(', ')}`);
  });

  async function handle(request, response) {
    setCors(request, response);
    if ((request.method ?? 'GET') === 'OPTIONS') {
      response.writeHead(204);
      response.end();
      return;
    }
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    const pathname = url.pathname;

    if (request.method === 'GET' && pathname === '/api/ping') {
      sendJson(response, 200, { ok: true, listening, time: Date.now() });
      return;
    }

    if (request.method === 'GET' && pathname === '/apk') {
      sendApkFile(response);
      return;
    }

    if (request.method === 'GET' && pathname === '/') {
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      response.end(`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>时间统计 APK</title>
<style>body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:32px 20px}.box{max-width:420px;margin:0 auto;background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:28px 24px}h1{font-size:22px;margin:0 0 8px}p{font-size:14px;line-height:1.7;color:#475569}a{display:inline-block;margin-top:14px;background:#2563eb;color:#fff;text-decoration:none;padding:12px 18px;border-radius:10px;font-size:15px}small{display:block;margin-top:16px;color:#94a3b8;font-size:12px}</style>
</head><body><div class="box"><h1>时间统计</h1><p>Android 客户端 APK 已随插件内置。下载后安装，授予“使用情况访问”权限，再在 App 里填 PC 地址和配对码。</p><a href="/apk">下载 APK</a><small>只在本机/局域网/Tailscale 内提供，不经过云端。</small></div></body></html>`);
      return;
    }

    if (request.method === 'POST' && pathname === '/api/pair') {
      const client = request.socket.remoteAddress ?? 'unknown';
      if (!canTryPair(client)) {
        sendJson(response, 429, { ok: false, error: 'too_many_pair_attempts' });
        return;
      }
      const body = await readJson(request);
      if (body === null || typeof body !== 'object') {
        sendJson(response, 400, { ok: false, error: 'invalid_body' });
        return;
      }
      const code = String(body.code ?? '').trim();
      if (code !== ensurePairCode(store)) {
        recordPairFailure(client);
        sendJson(response, 403, { ok: false, error: 'invalid_code' });
        return;
      }
      clearPairFailures(client);
      const deviceId = normalizeDeviceId(body.deviceId);
      if (deviceId === null) {
        sendJson(response, 400, { ok: false, error: 'invalid_device' });
        return;
      }
      const name = String(body.name ?? '').trim().slice(0, 40) || deviceId;
      const platform = String(body.platform ?? 'android').slice(0, 20);
      const token = randomBytes(24).toString('hex');
      const tokenHash = sha256(token);
      store.pairDevice({ id: deviceId, name, platform, tokenHash });
      log(`paired ${deviceId} (${name})`);
      sendJson(response, 200, { ok: true, token, deviceId, name, serverTime: Date.now() });
      return;
    }

    if (request.method === 'POST' && pathname === '/api/sync/segments') {
      const token = readToken(request);
      const device = token === '' ? null : store.findDeviceByTokenHash(sha256(token));
      if (device === null) {
        sendJson(response, 401, { ok: false, error: 'unauthorized' });
        return;
      }
      if (Number(device.removed_at ?? 0) > 0) {
        sendJson(response, 403, { ok: false, error: 'device_removed' });
        return;
      }
      let body = await readJson(request);
      if (body !== null && typeof body === 'object' && body.encrypted === true) {
        try {
          const iv = Buffer.from(String(body.iv ?? ''), 'base64');
          const payload = Buffer.from(String(body.payload ?? ''), 'base64');
          if (iv.length !== 12 || payload.length <= 16) throw new Error('bad encrypted payload');
          const decipher = createDecipheriv('aes-256-gcm', sha256Buffer(token), iv);
          decipher.setAuthTag(payload.subarray(payload.length - 16));
          const decrypted = Buffer.concat([
            decipher.update(payload.subarray(0, payload.length - 16)),
            decipher.final(),
          ]).toString('utf8');
          body = JSON.parse(decrypted);
        } catch {
          sendJson(response, 400, { ok: false, error: 'invalid_encrypted_payload' });
          return;
        }
      }
      if (body === null || typeof body !== 'object' || !Array.isArray(body.segments)) {
        sendJson(response, 400, { ok: false, error: 'invalid_body' });
        return;
      }
      const rows = [];
      for (const raw of body.segments.slice(0, 8000)) {
        const row = normalizeSegment(raw);
        if (row === null) continue;
        const guessed = classify(row.app, row.title, row.url, store.listRules());
        rows.push({ ...row, category: guessed.category, confidence: guessed.confidence, reason: guessed.reason });
      }
      const accepted = store.upsertSyncedSegments(device.id, rows);
      store.touchDevice(device.id);
      sendJson(response, 200, {
        ok: true,
        accepted,
        received: rows.length,
        deviceId: device.id,
        serverTime: Date.now(),
      });
      return;
    }

    sendJson(response, 404, { ok: false, error: 'not_found' });
  }

  return {
    close() {
      return new Promise((resolve) => {
        server.close(() => resolve());
        setTimeout(resolve, 1500);
      });
    },
    info() {
      return {
        port,
        host,
        listening,
        error: lastError,
        urls: getLanUrls(port),
        code: ensurePairCode(store),
        devices: store.listDevices(),
        archived: store.listArchivedDevices(),
      };
    },
    regenerateCode() {
      return regeneratePairCode(store);
    },
  };
}

function normalizeDeviceId(value) {
  const text = String(value ?? '').trim().toLowerCase();
  return /^[a-z0-9_-]{1,40}$/.test(text) ? text : null;
}

function normalizeSegment(raw) {
  if (raw === null || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' ? raw.id.slice(0, 200) : '';
  const start = Number(raw.start ?? raw.startMs);
  const end = Number(raw.end ?? raw.endMs);
  if (id === '' || !Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  if (end - start > 24 * 3600 * 1000) return null;
  const app = typeof raw.app === 'string' ? raw.app.slice(0, 120) : '';
  const title = typeof raw.title === 'string' ? raw.title.slice(0, 500) : '';
  const url = typeof raw.url === 'string' ? raw.url.slice(0, 2000) : '';
  return { id, start: Math.round(start), end: Math.round(end), app, title, url };
}

function readToken(request) {
  const header = request.headers.authorization;
  if (typeof header === 'string' && /^Bearer\s+/i.test(header)) return header.replace(/^Bearer\s+/i, '').trim();
  const alt = request.headers['x-timetrack-token'];
  return typeof alt === 'string' ? alt.trim() : '';
}

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function sha256Buffer(value) {
  return createHash('sha256').update(value).digest();
}

function setCors(request, response) {
  const origin = typeof request.headers.origin === 'string' ? request.headers.origin : '';
  const allowed = /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i.test(origin)
    || /^(chrome-extension|ms-browser-extension|moz-extension|extension):\/\//i.test(origin)
    || origin === 'dsh-app://app';
  if (allowed) {
    response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Vary', 'Origin');
  }
  response.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  response.setHeader('Access-Control-Allow-Headers', 'content-type,authorization,x-timetrack-token');
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
}

function sendApkFile(response) {
  if (!existsSync(ANDROID_APK_PATH)) {
    sendJson(response, 404, { ok: false, error: 'apk_not_found' });
    return;
  }
  const stat = statSync(ANDROID_APK_PATH);
  response.writeHead(200, {
    'content-type': 'application/vnd.android.package-archive',
    'content-length': stat.size,
    'content-disposition': 'attachment; filename="TimeTrack-debug.apk"',
    'cache-control': 'no-store',
  });
  createReadStream(ANDROID_APK_PATH).pipe(response);
}

function sendJson(response, status, value) {
  if (response.writableEnded) return;
  const body = JSON.stringify(value);
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
  });
  response.end(body);
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('body too large'));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => {
      if (chunks.length === 0) {
        resolve(null);
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        resolve(null);
      }
    });
    request.on('error', reject);
  });
}
