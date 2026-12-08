import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CATEGORIES } from './classify.js';
import { estimateCost, pricingSnapshot } from './pricing.js';
import { buildSummary, getStandards, updateStandards } from './summary.js';

const ANDROID_APK_PATH = fileURLToPath(new URL('../assets/TimeTrack-debug.apk', import.meta.url));

const MAX_BODY_BYTES = 256 * 1024;
const RULE_TYPES = new Set(['app', 'domain', 'title', 'url']);
const CLASSIFY_MODES = new Set(['rules', 'hybrid', 'manual']);
const MODEL_PARTICIPATION = new Set(['conservative', 'balanced', 'aggressive']);

/**
 * @param {object} options
 * @param {ReturnType<import('./store.js').openStore>} options.store
 * @param {ReturnType<import('./collector.js').startCollector>} options.collector
 * @param {ReturnType<import('./model.js').createModelClassifier> | null} options.model
 * @param {number} options.port
 * @param {(message: string) => void} [options.log]
 */
export function startApi({ store, collector, model, analyst = null, sync = null, port, log = () => {} }) {
  let lastError = null;
  let listening = false;

  const server = createServer((request, response) => {
    handle(request, response).catch((error) => {
      log(`api error: ${error instanceof Error ? error.message : String(error)}`);
      sendJson(response, 500, { ok: false, error: 'internal_error' });
    });
  });

  server.on('error', (error) => {
    lastError = error instanceof Error ? error.message : String(error);
    listening = false;
    log(`api listen failed on 127.0.0.1:${port}: ${lastError}`);
  });

  server.listen(port, '127.0.0.1', () => {
    listening = true;
    log(`api listening on http://127.0.0.1:${port}`);
  });

  /**
   * @param {import('node:http').IncomingMessage} request
   * @param {import('node:http').ServerResponse} response
   */
  async function handle(request, response) {
    setCors(request, response);
    const method = request.method ?? 'GET';
    if (method === 'OPTIONS') {
      response.writeHead(204);
      response.end();
      return;
    }

    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    const pathname = url.pathname;

    if (method === 'GET' && pathname === '/api/health') {
      sendJson(response, 200, {
        ok: true,
        listening,
        error: lastError,
        collector: collector.getStatus(),
        modelAvailable: model !== null,
        modelError: model?.getLastError() ?? null,
        now: Date.now(),
      });
      return;
    }

    if (method === 'GET' && pathname === '/api/day') {
      const date = url.searchParams.get('date') ?? localDateString(new Date());
      const payload = buildDay(store, collector, date);
      sendJson(response, 200, payload);
      return;
    }

    if (method === 'GET' && pathname === '/api/summary') {
      const period = url.searchParams.get('period') ?? 'week';
      const anchor = url.searchParams.get('anchor') ?? localDateString(new Date());
      const payload = buildSummary(store, { period, anchor });
      sendJson(response, payload.ok ? 200 : 400, payload);
      return;
    }

    if (method === 'GET' && pathname === '/api/standards') {
      sendJson(response, 200, { ok: true, standards: getStandards(store) });
      return;
    }

    if (method === 'PUT' && pathname === '/api/standards') {
      const body = await readJsonBody(request);
      if (body === null || typeof body !== 'object') {
        sendJson(response, 400, { ok: false, error: 'invalid_body' });
        return;
      }
      try {
        const standards = updateStandards(store, body);
        sendJson(response, 200, { ok: true, standards });
      } catch (error) {
        sendJson(response, 400, { ok: false, error: error instanceof Error ? error.message : 'invalid_standards' });
      }
      return;
    }

    if (method === 'POST' && pathname === '/api/ai/summary') {
      if (analyst === null) {
        sendJson(response, 503, { ok: false, error: 'analyst_unavailable' });
        return;
      }
      const body = await readJsonBody(request);
      const options = body !== null && typeof body === 'object' ? body : {};
      const period = typeof options.period === 'string' ? options.period : 'week';
      const anchor = typeof options.anchor === 'string' ? options.anchor : localDateString(new Date());
      const summary = buildSummary(store, { period, anchor });
      if (!summary.ok) {
        sendJson(response, 400, summary);
        return;
      }
      const result = await analyst.analyze({ summary });
      if (result === null) {
        sendJson(response, 502, { ok: false, error: analyst.getLastError() ?? 'ai_failed' });
        return;
      }
      sendJson(response, 200, aiPayload(result));
      return;
    }

    if (method === 'POST' && pathname === '/api/ai/chat') {
      if (analyst === null) {
        sendJson(response, 503, { ok: false, error: 'analyst_unavailable' });
        return;
      }
      const body = await readJsonBody(request);
      if (body === null || typeof body !== 'object' || typeof body.message !== 'string' || body.message.trim() === '') {
        sendJson(response, 400, { ok: false, error: 'invalid_message' });
        return;
      }
      const period = typeof body.period === 'string' ? body.period : 'week';
      const anchor = typeof body.anchor === 'string' ? body.anchor : localDateString(new Date());
      const summary = buildSummary(store, { period, anchor });
      if (!summary.ok) {
        sendJson(response, 400, summary);
        return;
      }
      const history = Array.isArray(body.history)
        ? body.history.slice(-8).map((entry) => ({
          role: entry?.role === 'assistant' ? 'assistant' : 'user',
          content: String(entry?.content ?? '').slice(0, 1200),
        }))
        : [];
      const result = await analyst.chat({ summary, message: body.message.trim().slice(0, 2000), history });
      if (result === null) {
        sendJson(response, 502, { ok: false, error: analyst.getLastError() ?? 'ai_failed' });
        return;
      }
      sendJson(response, 200, aiPayload(result));
      return;
    }

    if (method === 'GET' && pathname === '/api/ai/proposals/suppressed') {
      sendJson(response, 200, { ok: true, suppressed: store.listSuppressedProposals() });
      return;
    }

    if (method === 'POST' && pathname === '/api/ai/proposals/suppress') {
      const body = await readJsonBody(request);
      const identity = typeof body?.identity === 'string' ? body.identity.trim().slice(0, 300) : '';
      const state = body?.state === 'dismissed' ? 'dismissed' : body?.state === 'applied' ? 'applied' : '';
      if (identity === '' || state === '') {
        sendJson(response, 400, { ok: false, error: 'invalid_proposal' });
        return;
      }
      sendJson(response, 200, { ok: true, suppressed: store.suppressProposal(identity, state) });
      return;
    }

    if (method === 'GET' && pathname === '/api/ai/jobs/latest') {
      const period = url.searchParams.get('period') ?? 'week';
      const anchor = url.searchParams.get('anchor') ?? localDateString(new Date());
      sendJson(response, 200, { ok: true, job: store.latestAiJob(period, anchor) });
      return;
    }

    if (method === 'POST' && pathname === '/api/ai/jobs') {
      if (analyst === null) {
        sendJson(response, 503, { ok: false, error: 'analyst_unavailable' });
        return;
      }
      const body = await readJsonBody(request);
      const options = body !== null && typeof body === 'object' ? body : {};
      const period = typeof options.period === 'string' ? options.period : 'week';
      const anchor = typeof options.anchor === 'string' ? options.anchor : localDateString(new Date());
      const summary = buildSummary(store, { period, anchor });
      if (!summary.ok) {
        sendJson(response, 400, summary);
        return;
      }
      const job = store.createAiJob({ type: 'summary', period, anchor });
      analyst.analyze({ summary }).then((result) => {
        if (result === null) {
          store.updateAiJob(job.id, { status: 'error', error: analyst.getLastError() ?? 'ai_failed' });
          return;
        }
        store.updateAiJob(job.id, {
          status: 'done',
          reply: result.reply,
          proposals: result.proposals,
          usage: result.usage,
          cost: result.usage === null ? 0 : estimateCost(result.usage, new Date()),
        });
      }).catch((error) => {
        store.updateAiJob(job.id, {
          status: 'error',
          error: error instanceof Error ? error.message : String(error),
        });
      });
      sendJson(response, 202, { ok: true, job });
      return;
    }

    const aiJobMatch = /^\/api\/ai\/jobs\/([^/]+)$/.exec(pathname);
    if (method === 'GET' && aiJobMatch !== null) {
      const job = store.getAiJob(decodeURIComponent(aiJobMatch[1]));
      if (job === null) {
        sendJson(response, 404, { ok: false, error: 'job_not_found' });
        return;
      }
      sendJson(response, 200, { ok: true, job });
      return;
    }

    if (method === 'PATCH' && aiJobMatch !== null) {
      const id = decodeURIComponent(aiJobMatch[1]);
      const current = store.getAiJob(id);
      if (current === null) {
        sendJson(response, 404, { ok: false, error: 'job_not_found' });
        return;
      }
      const body = await readJsonBody(request);
      if (body === null || typeof body !== 'object') {
        sendJson(response, 400, { ok: false, error: 'invalid_body' });
        return;
      }
      const patch = {};
      if (Array.isArray(body.messages)) {
        patch.messages = body.messages.slice(-50).map((entry) => ({
          role: entry?.role === 'assistant' ? 'assistant' : 'user',
          content: String(entry?.content ?? '').slice(0, 4000),
        }));
      }
      if (body.applied !== null && typeof body.applied === 'object' && !Array.isArray(body.applied)) {
        patch.applied = body.applied;
      }
      if (body.dismissed !== null && typeof body.dismissed === 'object' && !Array.isArray(body.dismissed)) {
        patch.dismissed = body.dismissed;
      }
      if (Array.isArray(body.proposals)) {
        patch.proposals = body.proposals;
      }
      if (body.usage === null || (typeof body.usage === 'object' && !Array.isArray(body.usage))) {
        patch.usage = body.usage;
      }
      if (Number.isFinite(Number(body.cost))) {
        patch.cost = Number(body.cost);
      }
      const job = store.updateAiJob(id, patch);
      sendJson(response, 200, { ok: true, job });
      return;
    }

    if (method === 'GET' && pathname === '/api/recent') {
      const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? 50), 1), 500);
      const now = Date.now();
      const rows = store.segmentsBetween(now - 24 * 3600 * 1000, now + 1000).slice(-limit).reverse();
      sendJson(response, 200, { segments: rows.map(toWireSegment) });
      return;
    }

    if (method === 'GET' && pathname === '/api/android/apk') {
      sendApk(response, ANDROID_APK_PATH);
      return;
    }

    if (method === 'GET' && pathname === '/api/devices') {
      sendJson(response, 200, {
        devices: store.listDevices(),
        archived: store.listArchivedDevices(),
      });
      return;
    }

    const devicePath = /^\/api\/devices\/([a-z0-9_-]{1,40})(\/restore)?$/.exec(pathname);
    if (devicePath !== null) {
      const deviceId = devicePath[1];
      if (method === 'PATCH' && devicePath[2] === undefined) {
        const body = await readJsonBody(request);
        const name = String(body?.name ?? '').trim().slice(0, 40);
        if (name === '') {
          sendJson(response, 400, { ok: false, error: 'invalid_name' });
          return;
        }
        if (store.getDevice(deviceId) === null) {
          sendJson(response, 404, { ok: false, error: 'device_not_found' });
          return;
        }
        store.renameDevice(deviceId, name);
        sendJson(response, 200, { ok: true, devices: store.listDevices(), archived: store.listArchivedDevices() });
        return;
      }
      if (method === 'DELETE' && devicePath[2] === undefined) {
        if (deviceId === 'pc') {
          sendJson(response, 400, { ok: false, error: 'cannot_remove_pc' });
          return;
        }
        if (store.getDevice(deviceId) === null) {
          sendJson(response, 404, { ok: false, error: 'device_not_found' });
          return;
        }
        store.archiveDevice(deviceId);
        sendJson(response, 200, { ok: true, devices: store.listDevices(), archived: store.listArchivedDevices() });
        return;
      }
      if (method === 'POST' && devicePath[2] === '/restore') {
        if (store.getDevice(deviceId) === null) {
          sendJson(response, 404, { ok: false, error: 'device_not_found' });
          return;
        }
        store.restoreDevice(deviceId);
        sendJson(response, 200, { ok: true, devices: store.listDevices(), archived: store.listArchivedDevices() });
        return;
      }
    }

    if (method === 'GET' && pathname === '/api/settings') {
      sendJson(response, 200, settingsPayload(store, model));
      return;
    }

    if (method === 'PUT' && pathname === '/api/settings') {
      const body = await readJsonBody(request);
      if (body === null || typeof body !== 'object') {
        sendJson(response, 400, { ok: false, error: 'invalid_body' });
        return;
      }
      if (typeof body.classifyMode === 'string') {
        if (!CLASSIFY_MODES.has(body.classifyMode)) {
          sendJson(response, 400, { ok: false, error: 'invalid_mode', allowed: [...CLASSIFY_MODES] });
          return;
        }
        store.setSetting('classify_mode', body.classifyMode);
        store.setSetting('llm_enabled', body.classifyMode === 'rules' ? '0' : '1');
      }
      if (typeof body.llmEnabled === 'boolean') {
        store.setSetting('llm_enabled', body.llmEnabled ? '1' : '0');
        if (!body.llmEnabled) store.setSetting('classify_mode', 'rules');
      }
      if (typeof body.modelParticipation === 'string') {
        if (!MODEL_PARTICIPATION.has(body.modelParticipation)) {
          sendJson(response, 400, { ok: false, error: 'invalid_model_participation', allowed: [...MODEL_PARTICIPATION] });
          return;
        }
        store.setSetting('model_participation', body.modelParticipation);
      }
      sendJson(response, 200, { ok: true, ...settingsPayload(store, model) });
      return;
    }

    if (method === 'GET' && pathname === '/api/sync/info') {
      sendJson(response, 200, { ok: true, ...(sync === null ? { available: false } : sync.info()) });
      return;
    }

    if (method === 'POST' && pathname === '/api/sync/code') {
      if (sync === null) {
        sendJson(response, 503, { ok: false, error: 'sync_unavailable' });
        return;
      }
      const code = sync.regenerateCode();
      sendJson(response, 200, { ok: true, code, ...sync.info() });
      return;
    }

    if (method === 'GET' && pathname === '/api/rules') {
      sendJson(response, 200, { rules: store.listRules(true) });
      return;
    }

    if (method === 'POST' && pathname === '/api/rules') {
      const body = await readJsonBody(request);
      if (body === null || typeof body !== 'object') {
        sendJson(response, 400, { ok: false, error: 'invalid_body' });
        return;
      }
      const type = String(body.type ?? '');
      const pattern = String(body.pattern ?? '').trim();
      const category = String(body.category ?? '');
      if (!RULE_TYPES.has(type) || pattern === '' || !CATEGORIES.includes(category)) {
        sendJson(response, 400, { ok: false, error: 'invalid_rule', types: [...RULE_TYPES], categories: CATEGORIES });
        return;
      }
      if (type === 'title' || type === 'url') {
        try {
          new RegExp(pattern, 'i');
        } catch {
          sendJson(response, 400, { ok: false, error: 'invalid_pattern' });
          return;
        }
      }
      const priority = Math.min(Math.max(Number(body.priority ?? 60), 1), 999);
      let id;
      try {
        id = store.addRule({ type, pattern, category, priority });
      } catch {
        sendJson(response, 409, { ok: false, error: 'rule_exists' });
        return;
      }
      sendJson(response, 200, { ok: true, id, rules: store.listRules(true) });
      return;
    }

    const ruleMatch = /^\/api\/rules\/([^/]+)$/.exec(pathname);
    if (ruleMatch !== null && (method === 'DELETE' || method === 'PATCH')) {
      const id = decodeURIComponent(ruleMatch[1]);
      if (method === 'DELETE') {
        const removed = store.deleteRule(id);
        sendJson(response, removed ? 200 : 404, { ok: removed, rules: store.listRules(true) });
        return;
      }
      const body = await readJsonBody(request);
      const enabled = body !== null && typeof body === 'object' ? Boolean(body.enabled) : false;
      const changed = store.setRuleEnabled(id, enabled);
      sendJson(response, changed ? 200 : 404, { ok: changed, rules: store.listRules(true) });
      return;
    }

    if (method === 'POST' && pathname === '/api/browser/active') {
      const body = await readJsonBody(request);
      if (body === null || typeof body !== 'object' || typeof body.url !== 'string') {
        sendJson(response, 400, { ok: false, error: 'invalid_body' });
        return;
      }
      collector.setBrowserContext({ url: body.url, title: body.title });
      sendJson(response, 200, { ok: true });
      return;
    }

    if (method === 'POST' && pathname === '/api/classify/pending') {
      if (model === null) {
        sendJson(response, 503, { ok: false, error: 'model_unavailable' });
        return;
      }
      const body = await readJsonBody(request);
      const date = body !== null && typeof body === 'object' && typeof body.date === 'string'
        ? body.date
        : localDateString(new Date());
      const bounds = dayBounds(date);
      if (bounds === null) {
        sendJson(response, 400, { ok: false, error: 'invalid_date' });
        return;
      }
      const rows = store.pendingUncategorized(bounds.start, bounds.end, 20);
      let updated = 0;
      let failed = 0;
      for (const row of rows) {
        const result = await model.classify({ app: row.app, title: row.title, url: row.url });
        if (result === null) {
          failed += 1;
          continue;
        }
        if (store.updateFromModel(row.id, result.category, result.confidence, result.reason)) updated += 1;
      }
      sendJson(response, 200, { ok: true, updated, failed, remaining: Math.max(0, rows.length - updated - failed) });
      return;
    }

    const classifyMatch = /^\/api\/classify\/segment\/([^/]+)$/.exec(pathname);
    if (method === 'POST' && classifyMatch !== null) {
      if (model === null) {
        sendJson(response, 503, { ok: false, error: 'model_unavailable' });
        return;
      }
      const id = decodeURIComponent(classifyMatch[1]);
      const row = store.getSegment(id);
      if (row === null) {
        sendJson(response, 404, { ok: false, error: 'segment_not_found' });
        return;
      }
      const result = await model.classify({ app: row.app, title: row.title, url: row.url });
      if (result === null) {
        sendJson(response, 502, { ok: false, error: 'model_failed', detail: model.getLastError() });
        return;
      }
      const updated = result.category === 'uncategorized' ? false : store.setCategory(id, result.category);
      sendJson(response, 200, { ok: true, updated, segment: toWireSegment(store.getSegment(id)), result });
      return;
    }

    if (method === 'GET' && pathname === '/api/model/stats') {
      const today = dayBounds(localDateString(new Date()));
      const stats = today === null
        ? { calls: 0, okCalls: 0, inputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0, last: null }
        : store.modelStats(today.start);
      const rows = today === null ? [] : store.modelCallsSince(today.start);
      const cost = rows.reduce((sum, row) => sum + estimateCost(row, new Date(row.ts)), 0);
      const totalInputTokens = stats.inputTokens + stats.cacheReadTokens + stats.cacheWriteTokens;
      const lastTotalInput = stats.last === null ? 0 : stats.last.inputTokens + stats.last.cacheReadTokens + stats.last.cacheWriteTokens;
      const lastCost = stats.last === null ? 0 : estimateCost(stats.last, new Date(stats.last.ts));
      sendJson(response, 200, {
        ok: true,
        today: { ...stats, totalInputTokens, cost },
        last: stats.last === null ? null : { ...stats.last, totalInputTokens: lastTotalInput, cost: lastCost },
        lastCost,
        pricing: pricingSnapshot(new Date()),
        lastError: model?.getLastError() ?? null,
      });
      return;
    }

    const match = /^\/api\/segments\/([^/]+)\/category$/.exec(pathname);
    if (method === 'POST' && match !== null) {
      const id = decodeURIComponent(match[1]);
      const body = await readJsonBody(request);
      const category = body !== null && typeof body === 'object' ? body.category : undefined;
      if (typeof category !== 'string' || !CATEGORIES.includes(category)) {
        sendJson(response, 400, { ok: false, error: 'invalid_category', allowed: CATEGORIES });
        return;
      }
      const updated = store.setCategory(id, category);
      if (!updated) {
        sendJson(response, 404, { ok: false, error: 'segment_not_found' });
        return;
      }
      const segment = store.getSegment(id);
      sendJson(response, 200, { ok: true, segment: segment === null ? null : toWireSegment(segment) });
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
    get listening() {
      return listening;
    },
    get error() {
      return lastError;
    },
  };
}

function sendApk(response, path) {
  if (!existsSync(path)) {
    sendJson(response, 404, { ok: false, error: 'apk_not_found' });
    return;
  }
  const stat = statSync(path);
  response.writeHead(200, {
    'content-type': 'application/vnd.android.package-archive',
    'content-length': stat.size,
    'content-disposition': 'attachment; filename="TimeTrack-debug.apk"',
    'cache-control': 'no-store',
  });
  createReadStream(path).pipe(response);
}

function settingsPayload(store, model) {
  const classifyMode = store.getSetting('classify_mode', 'rules');
  const llmEnabled = store.getSetting('llm_enabled', '0') === '1';
  return {
    classifyMode,
    llmEnabled,
    modelParticipation: store.getSetting('model_participation', 'balanced'),
    modelAvailable: model !== null,
    modelError: model?.getLastError() ?? null,
    categories: CATEGORIES,
  };
}

function aiPayload(result) {
  return {
    ok: true,
    reply: result.reply,
    proposals: result.proposals ?? [],
    usage: result.usage ?? null,
    cost: result.usage === null ? 0 : estimateCost(result.usage, new Date()),
    pricing: pricingSnapshot(new Date()),
  };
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
  response.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  response.setHeader('Access-Control-Allow-Headers', 'content-type');
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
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

function readJsonBody(request) {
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

export function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function dayBounds(dateString) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString);
  if (match === null) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const start = new Date(year, month - 1, day, 0, 0, 0, 0);
  if (Number.isNaN(start.getTime())) return null;
  const end = new Date(year, month - 1, day + 1, 0, 0, 0, 0);
  return { start: start.getTime(), end: end.getTime() };
}

/**
 * Build one day of segments and totals, clipped to the local day.
 * @param {ReturnType<import('./store.js').openStore>} store
 * @param {ReturnType<import('./collector.js').startCollector>} collector
 * @param {string} date
 */
export function buildDay(store, collector, date) {
  const bounds = dayBounds(date);
  if (bounds === null) {
    return { ok: false, error: 'invalid_date' };
  }
  const rows = store.segmentsBetween(bounds.start, bounds.end);
  /** @type {Array<ReturnType<typeof toWireSegment>>} */
  const segments = [];
  for (const row of rows) {
    const start = Math.max(row.start_ms, bounds.start);
    const end = Math.min(row.end_ms, bounds.end);
    if (end <= start) continue;
    const segment = toWireSegment({ ...row, start_ms: start, end_ms: end });
    const previous = segments[segments.length - 1];
    if (
      previous !== undefined
      && previous.deviceId === segment.deviceId
      && previous.app === segment.app
      && previous.title === segment.title
      && previous.url === segment.url
      && previous.category === segment.category
      && segment.start - previous.end <= 5000
    ) {
      previous.end = segment.end;
      previous.durationMs = previous.end - previous.start;
      previous.open = previous.open || segment.open;
      continue;
    }
    segments.push(segment);
  }

  const categoryMs = {};
  const categoryByDevice = {};
  const appMs = {};
  const categoryIntervals = {};
  const categoryDeviceIntervals = {};
  const appIntervals = {};
  const deviceIntervals = {};
  const intervals = [];
  for (const segment of segments) {
    const device = segment.deviceId;
    addInterval(categoryIntervals, segment.category, segment.start, segment.end);
    categoryDeviceIntervals[device] ??= {};
    addInterval(categoryDeviceIntervals[device], segment.category, segment.start, segment.end);
    const appKey = segment.app === '' ? '(unknown)' : segment.app;
    addInterval(appIntervals, appKey, segment.start, segment.end);
    deviceIntervals[device] ??= [];
    deviceIntervals[device].push([segment.start, segment.end]);
    intervals.push([segment.start, segment.end]);
  }
  for (const [category, list] of Object.entries(categoryIntervals)) {
    categoryMs[category] = unionLength(list);
  }
  for (const [device, categories] of Object.entries(categoryDeviceIntervals)) {
    categoryByDevice[device] = {};
    for (const [category, list] of Object.entries(categories)) {
      categoryByDevice[device][category] = unionLength(list);
    }
  }
  for (const [app, list] of Object.entries(appIntervals)) {
    appMs[app] = unionLength(list);
  }
  const deviceMs = {};
  let totalDeviceMs = 0;
  for (const [device, list] of Object.entries(deviceIntervals)) {
    const ms = unionLength(list);
    deviceMs[device] = ms;
    totalDeviceMs += ms;
  }
  const unionMs = unionLength(intervals);
  const dayMs = bounds.end - bounds.start;
  const parallelIntervals = parallelRuns(segments, bounds.start, dayMs);
  const status = collector.getStatus();
  const devices = store.listDevices().map((device) => ({
    ...device,
    ms: deviceMs[device.id] ?? 0,
  }));
  return {
    ok: true,
    date,
    dayStart: bounds.start,
    dayEnd: bounds.end,
    dayMs,
    trackedMs: totalDeviceMs,
    totalDeviceMs,
    unionMs,
    parallelMs: Math.max(0, totalDeviceMs - unionMs),
    untrackedMs: Math.max(0, dayMs - unionMs),
    categoryMs,
    categoryByDevice,
    deviceMs,
    parallelIntervals,
    apps: Object.entries(appMs)
      .map(([app, ms]) => ({ app, ms }))
      .sort((a, b) => b.ms - a.ms),
    segments,
    devices,
    current: status.current,
    collector: {
      state: status.state,
      healthy: status.healthy,
      lastSampleAt: status.lastSampleAt,
      lastApp: status.lastApp,
      lastTitle: status.lastTitle,
      lastUrl: status.lastUrl,
      restarts: status.restarts,
      error: status.error,
    },
  };
}

function parallelRuns(segments, dayStart, dayMs) {
  const devicesByMinute = Array.from({ length: Math.ceil(dayMs / 60000) }, () => new Set());
  for (const segment of segments) {
    const from = Math.max(0, Math.floor((segment.start - dayStart) / 60000));
    const to = Math.min(devicesByMinute.length, Math.ceil((segment.end - dayStart) / 60000));
    for (let index = from; index < to; index += 1) devicesByMinute[index].add(segment.deviceId);
  }
  const runs = [];
  let start = -1;
  for (let index = 0; index < devicesByMinute.length; index += 1) {
    const active = devicesByMinute[index].size >= 2;
    if (active && start < 0) start = index;
    if (!active && start >= 0) {
      runs.push([dayStart + start * 60000, dayStart + index * 60000]);
      start = -1;
    }
  }
  if (start >= 0) runs.push([dayStart + start * 60000, dayStart + devicesByMinute.length * 60000]);
  return runs;
}

function addInterval(map, key, start, end) {
  (map[key] ??= []).push([start, end]);
}

function unionLength(intervals) {  if (intervals.length === 0) return 0;
  const sorted = intervals.slice().sort((a, b) => a[0] - b[0]);
  let total = 0;
  let [start, end] = sorted[0];
  for (let index = 1; index < sorted.length; index += 1) {
    const [nextStart, nextEnd] = sorted[index];
    if (nextStart <= end) {
      end = Math.max(end, nextEnd);
    } else {
      total += end - start;
      start = nextStart;
      end = nextEnd;
    }
  }
  total += end - start;
  return total;
}

function toWireSegment(row) {
  const start = Number(row.start_ms);
  const end = Number(row.end_ms);
  return {
    id: String(row.id),
    start,
    end,
    durationMs: Math.max(0, end - start),
    app: String(row.app ?? ''),
    title: String(row.title ?? ''),
    category: String(row.category ?? 'uncategorized'),
    reason: String(row.reason ?? ''),
    confidence: Number(row.confidence ?? 0),
    open: Number(row.open ?? 0) === 1,
    edited: Number(row.edited ?? 0) === 1,
    deviceId: String(row.device_id ?? 'pc'),
    source: String(row.source ?? 'window'),
    url: String(row.url ?? ''),
    content: String(row.content ?? ''),
  };
}
