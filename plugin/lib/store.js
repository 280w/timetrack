import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

/**
 * Open the local SQLite store used as the single source of truth on the PC.
 * @param {string} dataDir absolute directory for the database file
 */
export function openStore(dataDir) {
  mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(join(dataDir, 'timetrack.db'));
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA synchronous = NORMAL');
  db.exec('PRAGMA busy_timeout = 5000');
  db.exec(`
    CREATE TABLE IF NOT EXISTS segments (
      id TEXT PRIMARY KEY,
      start_ms INTEGER NOT NULL,
      end_ms INTEGER NOT NULL,
      app TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'uncategorized',
      reason TEXT NOT NULL DEFAULT '',
      confidence REAL NOT NULL DEFAULT 0,
      open INTEGER NOT NULL DEFAULT 0,
      edited INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_segments_start ON segments (start_ms);
    CREATE INDEX IF NOT EXISTS idx_segments_end ON segments (end_ms);
  `);
  ensureColumn(db, 'segments', 'device_id', "TEXT NOT NULL DEFAULT 'pc'");
  ensureColumn(db, 'segments', 'source', "TEXT NOT NULL DEFAULT 'window'");
  ensureColumn(db, 'segments', 'url', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'segments', 'content', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'model_calls', 'input_tokens', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'model_calls', 'cache_read_tokens', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'model_calls', 'cache_write_tokens', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'model_calls', 'output_tokens', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'devices', 'token_hash', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'devices', 'paired_at', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'devices', 'removed_at', 'INTEGER NOT NULL DEFAULT 0');
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS rules (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      pattern TEXT NOT NULL,
      category TEXT NOT NULL,
      priority INTEGER NOT NULL DEFAULT 50,
      enabled INTEGER NOT NULL DEFAULT 1,
      created_ms INTEGER NOT NULL,
      source TEXT NOT NULL DEFAULT 'seed'
    );
    CREATE TABLE IF NOT EXISTS class_cache (
      key TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      confidence REAL NOT NULL DEFAULT 0,
      reason TEXT NOT NULL DEFAULT '',
      created_ms INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS model_calls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ts INTEGER NOT NULL,
      app TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL DEFAULT '',
      url TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT '',
      ok INTEGER NOT NULL DEFAULT 0,
      error TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS devices (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      platform TEXT NOT NULL DEFAULT '',
      last_seen_ms INTEGER NOT NULL DEFAULT 0,
      connected INTEGER NOT NULL DEFAULT 0,
      removed_at INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS ai_jobs (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL DEFAULT 'summary',
      period TEXT NOT NULL,
      anchor TEXT NOT NULL,
      status TEXT NOT NULL,
      reply TEXT NOT NULL DEFAULT '',
      proposals TEXT NOT NULL DEFAULT '[]',
      usage TEXT NOT NULL DEFAULT 'null',
      cost REAL NOT NULL DEFAULT 0,
      error TEXT NOT NULL DEFAULT '',
      messages TEXT NOT NULL DEFAULT '[]',
      applied TEXT NOT NULL DEFAULT '{}',
      dismissed TEXT NOT NULL DEFAULT '{}',
      created_ms INTEGER NOT NULL,
      updated_ms INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_ai_jobs_lookup ON ai_jobs(period, anchor, created_ms DESC);
    CREATE TABLE IF NOT EXISTS ai_proposal_state (
      identity TEXT PRIMARY KEY,
      state TEXT NOT NULL,
      count INTEGER NOT NULL DEFAULT 1,
      updated_ms INTEGER NOT NULL
    );
  `);
  ensureColumn(db, 'ai_jobs', 'messages', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn(db, 'ai_jobs', 'applied', "TEXT NOT NULL DEFAULT '{}'");
  ensureColumn(db, 'ai_jobs', 'dismissed', "TEXT NOT NULL DEFAULT '{}'");
  db.exec('UPDATE segments SET end_ms = start_ms WHERE end_ms < start_ms');
  db.exec('UPDATE segments SET open = 0 WHERE open = 1');
  seedSettings(db);
  seedDevices(db);
  seedRules(db);
  return new Store(db);
}

function ensureColumn(db, table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((entry) => entry.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function seedSettings(db) {
  const insert = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  insert.run('classify_mode', 'rules');
  insert.run('llm_enabled', '0');
  insert.run('model_participation', 'balanced');
}

function seedDevices(db) {
  const now = Date.now();
  const insert = db.prepare('INSERT OR IGNORE INTO devices (id, name, platform, last_seen_ms, connected) VALUES (?, ?, ?, ?, ?)');
  insert.run('pc', 'PC', 'windows', now, 1);
  insert.run('phone', '手机', 'android', 0, 0);
  insert.run('tablet', '平板', 'android', 0, 0);
  db.prepare("UPDATE devices SET last_seen_ms = ?, connected = 1 WHERE id = 'pc'").run(now);
}

function seedRules(db) {
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_rules_type_pattern ON rules (type, pattern)');
  const now = Date.now();
  const insert = db.prepare(`
    INSERT OR IGNORE INTO rules (id, type, pattern, category, priority, enabled, created_ms, source)
    VALUES (?, ?, ?, ?, ?, 1, ?, 'seed')
  `);
  const rows = [
    ['app', 'code', 'work', 100],
    ['app', 'devenv', 'work', 100],
    ['app', 'idea64', 'work', 100],
    ['app', 'pycharm64', 'work', 100],
    ['app', 'webstorm64', 'work', 100],
    ['app', 'windowsterminal', 'work', 95],
    ['app', 'wps', 'work', 90],
    ['app', 'wpspdf', 'work', 90],
    ['app', 'winword', 'work', 90],
    ['app', 'excel', 'work', 90],
    ['app', 'powerpnt', 'work', 90],
    ['app', 'pen', 'work', 90],
    ['app', 'wechat', 'life', 80],
    ['app', 'weixin', 'life', 80],
    ['app', 'qq', 'life', 80],
    ['app', 'steam', 'entertainment', 80],
    ['app', 'com.hypergryph.arknights', 'entertainment', 80],
    ['app', 'com.orion.notein', 'study', 80],
    ['domain', 'coursera.org', 'study', 80],
    ['domain', 'github.com', 'work', 70],
    ['domain', 'bilibili.com', 'entertainment', 60],
    ['domain', 'zhihu.com', 'life', 50],
    ['title', '考研|高数|线代|概率论|公开课|课程|教程|学习|论文|文献|题库', 'study', 65],
    ['title', '考研|高数|线代|概率论|英语|单词|课程|公开课|网课|教程|学习|论文|文献|题库|刷题|复习|笔记|讲座|知识区|期中|强化班|全解|评分点|真题|试卷|讲义|作业', 'study', 96],
    ['title', '会议|周报|需求|项目|代码|文档|报表|部署', 'work', 55],
    ['title', '直播|鬼畜|番剧|游戏|电影|综艺|电视剧', 'entertainment', 50],
    ['url', 'bilibili\\.com/video', 'entertainment', 45],

    ['app', 'com.tencent.mm', 'life', 80],
    ['app', 'com.tencent.mobileqq', 'life', 80],
    ['app', 'com.tencent.wework', 'work', 80],
    ['app', 'cn.wps.moffice_eng', 'work', 80],
    ['app', 'com.microsoft.office.word', 'work', 80],
    ['app', 'com.microsoft.office.excel', 'work', 80],
    ['app', 'com.microsoft.office.powerpoint', 'work', 80],
    ['app', 'com.tencent.tmgp.sgame', 'entertainment', 80],
    ['app', 'com.tencent.tmgp.pubgmhd', 'entertainment', 80],
    ['app', 'com.miHoYo.Yuanshen', 'entertainment', 80],
    ['app', 'com.ss.android.ugc.aweme', 'entertainment', 80],
    ['app', 'com.tencent.qqlive', 'entertainment', 80],
    ['app', 'com.youku.phone', 'entertainment', 80],
    ['app', 'com.netease.cloudmusic', 'entertainment', 80],
    ['app', 'tv.danmaku.bili', 'entertainment', 40],
    ['app', 'com.zhihu.android', 'life', 50],
    ['app', 'com.taobao.taobao', 'life', 80],
    ['app', 'com.jingdong.app.mall', 'life', 80],
    ['app', 'com.eg.android.AlipayGphone', 'life', 80],
    ['app', 'com.sina.weibo', 'life', 50],
    ['app', 'com.xingin.xhs', 'life', 50],
  ];
  for (const [type, pattern, category, priority] of rows) {
    insert.run(randomUUID(), type, pattern, category, priority, now);
  }
}

class Store {
  /** @param {DatabaseSync} db */
  constructor(db) {
    this.db = db;
    this.insert = db.prepare(`
      INSERT INTO segments (id, start_ms, end_ms, app, title, category, reason, confidence, open, edited, device_id, source, url, content)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?, ?, ?)
    `);
    this.extend = db.prepare('UPDATE segments SET end_ms = ? WHERE id = ?');
    this.closeStmt = db.prepare('UPDATE segments SET end_ms = ?, open = 0 WHERE id = ?');
    this.reclassify = db.prepare('UPDATE segments SET category = ?, edited = 1 WHERE id = ?');
    this.range = db.prepare(`
      SELECT id, start_ms, end_ms, app, title, category, reason, confidence, open, edited,
             device_id, source, url, content
      FROM segments WHERE end_ms > ? AND start_ms < ? ORDER BY start_ms ASC
    `);
    this.byId = db.prepare(`
      SELECT id, start_ms, end_ms, app, title, category, reason, confidence, open, edited,
             device_id, source, url, content
      FROM segments WHERE id = ?
    `);
    this.settingsGet = db.prepare('SELECT value FROM settings WHERE key = ?');
    this.settingsSet = db.prepare(`
      INSERT INTO settings (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `);
    this.rulesList = db.prepare('SELECT * FROM rules WHERE enabled = 1 ORDER BY priority DESC, created_ms ASC');
    this.rulesAll = db.prepare('SELECT * FROM rules ORDER BY priority DESC, created_ms ASC');
    this.ruleInsert = db.prepare(`
      INSERT INTO rules (id, type, pattern, category, priority, enabled, created_ms, source)
      VALUES (?, ?, ?, ?, ?, 1, ?, 'user')
    `);
    this.ruleDelete = db.prepare('DELETE FROM rules WHERE id = ?');
    this.ruleEnable = db.prepare('UPDATE rules SET enabled = ? WHERE id = ?');
    this.cacheGet = db.prepare('SELECT category, confidence, reason FROM class_cache WHERE key = ?');
    this.cacheSet = db.prepare(`
      INSERT INTO class_cache (key, category, confidence, reason, created_ms) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET category = excluded.category, confidence = excluded.confidence,
        reason = excluded.reason, created_ms = excluded.created_ms
    `);
    this.modelInsert = db.prepare(`
      INSERT INTO model_calls (ts, app, title, url, category, ok, error, input_tokens, cache_read_tokens, cache_write_tokens, output_tokens)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    this.devicesList = db.prepare(`
      SELECT id, name, platform, last_seen_ms, connected, paired_at
      FROM devices
      WHERE removed_at = 0
      ORDER BY CASE id WHEN 'pc' THEN 0 ELSE 1 END, name COLLATE NOCASE, id
    `);
    this.devicesArchived = db.prepare(`
      SELECT id, name, platform, last_seen_ms, connected, paired_at, removed_at
      FROM devices
      WHERE removed_at > 0
      ORDER BY removed_at DESC
    `);
    this.deviceGet = db.prepare('SELECT * FROM devices WHERE id = ?');
    this.deviceTouch = db.prepare('UPDATE devices SET last_seen_ms = ?, connected = 1 WHERE id = ?');
    this.deviceByToken = db.prepare('SELECT * FROM devices WHERE token_hash = ? LIMIT 1');
    this.devicePair = db.prepare(`
      INSERT INTO devices (id, name, platform, last_seen_ms, connected, token_hash, paired_at, removed_at)
      VALUES (?, ?, ?, ?, 1, ?, ?, 0)
      ON CONFLICT(id) DO UPDATE SET name = excluded.name, platform = excluded.platform,
        last_seen_ms = excluded.last_seen_ms, connected = 1,
        token_hash = excluded.token_hash, paired_at = excluded.paired_at, removed_at = 0
    `);
    this.deviceRename = db.prepare('UPDATE devices SET name = ? WHERE id = ?');
    this.deviceArchive = db.prepare('UPDATE devices SET removed_at = ?, connected = 0 WHERE id = ?');
    this.deviceRestore = db.prepare('UPDATE devices SET removed_at = 0 WHERE id = ?');
    this.syncedInsert = db.prepare(`
      INSERT INTO segments (id, start_ms, end_ms, app, title, category, reason, confidence, open, edited, device_id, source, url, content)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, 'android', ?, '')
      ON CONFLICT(id) DO UPDATE SET
        end_ms = excluded.end_ms,
        title = excluded.title,
        url = excluded.url,
        category = CASE WHEN segments.edited = 1 THEN segments.category ELSE excluded.category END,
        reason = CASE WHEN segments.edited = 1 THEN segments.reason ELSE excluded.reason END,
        confidence = CASE WHEN segments.edited = 1 THEN segments.confidence ELSE excluded.confidence END
    `);
    this.pending = db.prepare(`
      SELECT id, app, title, url, category, start_ms, end_ms
      FROM segments
      WHERE category = 'uncategorized' AND edited = 0 AND end_ms > ? AND start_ms < ?
      ORDER BY start_ms DESC LIMIT ?
    `);
    this.modelUpdate = db.prepare(`
      UPDATE segments SET category = ?, confidence = ?, reason = ? WHERE id = ? AND edited = 0
    `);
  }

  createSegment(row) {
    this.insert.run(
      row.id, row.start, row.end, row.app, row.title, row.category, row.reason ?? '', row.confidence ?? 0,
      row.deviceId ?? 'pc', row.source ?? 'window', row.url ?? '', row.content ?? '',
    );
  }

  extendSegment(id, end) {
    this.extend.run(end, id);
  }

  closeSegment(id, end) {
    this.closeStmt.run(end, id);
  }

  setCategory(id, category) {
    const info = this.reclassify.run(category, id);
    return info.changes > 0;
  }

  updateFromModel(id, category, confidence, reason) {
    const info = this.modelUpdate.run(category, confidence, reason, id);
    return info.changes > 0;
  }

  segmentsBetween(start, end) {
    return this.range.all(start, end);
  }

  getSegment(id) {
    return this.byId.get(id) ?? null;
  }

  getSetting(key, fallback = null) {
    const row = this.settingsGet.get(key);
    return row === undefined ? fallback : row.value;
  }

  setSetting(key, value) {
    this.settingsSet.run(key, String(value));
  }

  listRules(includeDisabled = false) {
    return (includeDisabled ? this.rulesAll : this.rulesList).all();
  }

  addRule({ type, pattern, category, priority = 50 }) {
    const id = randomUUID();
    this.ruleInsert.run(id, type, pattern, category, priority, Date.now());
    return id;
  }

  deleteRule(id) {
    return this.ruleDelete.run(id).changes > 0;
  }

  setRuleEnabled(id, enabled) {
    return this.ruleEnable.run(enabled ? 1 : 0, id).changes > 0;
  }

  getCachedClassification(key) {
    return this.cacheGet.get(key) ?? null;
  }

  setCachedClassification(key, category, confidence, reason) {
    this.cacheSet.run(key, category, confidence, reason, Date.now());
  }

  recordModelCall({ app, title, url, category, ok, error, inputTokens = 0, cacheReadTokens = 0, cacheWriteTokens = 0, outputTokens = 0 }) {
    this.modelInsert.run(
      Date.now(), app ?? '', title ?? '', url ?? '', category ?? '', ok ? 1 : 0, error ?? '',
      Math.max(0, Number(inputTokens) || 0),
      Math.max(0, Number(cacheReadTokens) || 0),
      Math.max(0, Number(cacheWriteTokens) || 0),
      Math.max(0, Number(outputTokens) || 0),
    );
  }

  modelStats(sinceMs) {
    const row = this.db.prepare(`
      SELECT COUNT(*) AS calls, SUM(ok) AS okCalls,
             SUM(input_tokens) AS inputTokens, SUM(cache_read_tokens) AS cacheReadTokens,
             SUM(cache_write_tokens) AS cacheWriteTokens, SUM(output_tokens) AS outputTokens
      FROM model_calls WHERE ts >= ?
    `).get(sinceMs);
    const last = this.db.prepare(`
      SELECT input_tokens, cache_read_tokens, cache_write_tokens, output_tokens, ts, ok
      FROM model_calls ORDER BY id DESC LIMIT 1
    `).get();
    return {
      calls: Number(row?.calls ?? 0),
      okCalls: Number(row?.okCalls ?? 0),
      inputTokens: Number(row?.inputTokens ?? 0),
      cacheReadTokens: Number(row?.cacheReadTokens ?? 0),
      cacheWriteTokens: Number(row?.cacheWriteTokens ?? 0),
      outputTokens: Number(row?.outputTokens ?? 0),
      last: last === undefined ? null : {
        inputTokens: Number(last.input_tokens ?? 0),
        cacheReadTokens: Number(last.cache_read_tokens ?? 0),
        cacheWriteTokens: Number(last.cache_write_tokens ?? 0),
        outputTokens: Number(last.output_tokens ?? 0),
        ts: Number(last.ts ?? 0),
        ok: Number(last.ok ?? 0) === 1,
      },
    };
  }

  modelCallsSince(sinceMs) {
    return this.db.prepare(`
      SELECT ts, input_tokens, cache_read_tokens, cache_write_tokens, output_tokens
      FROM model_calls WHERE ts >= ? ORDER BY ts ASC
    `).all(sinceMs).map((row) => ({
      ts: Number(row.ts ?? 0),
      inputTokens: Number(row.input_tokens ?? 0),
      cacheReadTokens: Number(row.cache_read_tokens ?? 0),
      cacheWriteTokens: Number(row.cache_write_tokens ?? 0),
      outputTokens: Number(row.output_tokens ?? 0),
    }));
  }

  listDevices() {
    return this.devicesList.all();
  }

  listArchivedDevices() {
    return this.devicesArchived.all();
  }

  getDevice(id) {
    return this.deviceGet.get(id) ?? null;
  }

  renameDevice(id, name) {
    const info = this.deviceRename.run(name, id);
    return info.changes > 0;
  }

  archiveDevice(id) {
    const info = this.deviceArchive.run(Date.now(), id);
    return info.changes > 0;
  }

  restoreDevice(id) {
    const info = this.deviceRestore.run(id);
    return info.changes > 0;
  }

  touchDevice(id) {
    this.deviceTouch.run(Date.now(), id);
  }

  pairDevice({ id, name, platform, tokenHash }) {
    const now = Date.now();
    this.devicePair.run(id, name, platform, now, tokenHash, now);
    return this.devicesList.all().find((device) => device.id === id) ?? null;
  }

  findDeviceByTokenHash(tokenHash) {
    return this.deviceByToken.get(tokenHash) ?? null;
  }

  upsertSyncedSegments(deviceId, rows) {
    let accepted = 0;
    for (const row of rows) {
      const info = this.syncedInsert.run(
        row.id, row.start, row.end, row.app, row.title, row.category, row.reason, row.confidence,
        deviceId, row.url,
      );
      if (info.changes > 0) accepted += 1;
    }
    return accepted;
  }

  pendingUncategorized(start, end, limit = 50) {
    return this.pending.all(start, end, limit);
  }

  markInterruptedAiJobs() {
    const info = this.db.prepare(`
      UPDATE ai_jobs SET status = 'error', error = 'interrupted', updated_ms = ?
      WHERE status = 'running'
    `).run(Date.now());
    return info.changes;
  }

  createAiJob({ type = 'summary', period, anchor }) {
    const id = randomUUID();
    const now = Date.now();
    this.db.prepare(`
      INSERT INTO ai_jobs (id, type, period, anchor, status, reply, proposals, usage, cost, error, created_ms, updated_ms)
      VALUES (?, ?, ?, ?, 'running', '', '[]', 'null', 0, '', ?, ?)
    `).run(id, type, period, anchor, now, now);
    return this.getAiJob(id);
  }

  updateAiJob(id, patch) {
    const current = this.getAiJob(id);
    if (current === null) return null;
    const next = { ...current, ...patch };
    this.db.prepare(`
      UPDATE ai_jobs SET status = ?, reply = ?, proposals = ?, usage = ?, cost = ?, error = ?,
        messages = ?, applied = ?, dismissed = ?, updated_ms = ?
      WHERE id = ?
    `).run(
      next.status,
      next.reply ?? '',
      JSON.stringify(next.proposals ?? []),
      JSON.stringify(next.usage ?? null),
      Number(next.cost) || 0,
      next.error ?? '',
      JSON.stringify(next.messages ?? []),
      JSON.stringify(next.applied ?? {}),
      JSON.stringify(next.dismissed ?? {}),
      Date.now(),
      id,
    );
    return this.getAiJob(id);
  }

  getAiJob(id) {
    const row = this.db.prepare('SELECT * FROM ai_jobs WHERE id = ?').get(id);
    return row === undefined ? null : mapAiJob(row);
  }

  latestAiJob(period, anchor) {
    const row = this.db.prepare(`
      SELECT * FROM ai_jobs WHERE period = ? AND anchor = ? ORDER BY created_ms DESC LIMIT 1
    `).get(period, anchor);
    return row === undefined ? null : mapAiJob(row);
  }

  listSuppressedProposals() {
    const rows = this.db.prepare('SELECT identity, state, count, updated_ms FROM ai_proposal_state').all();
    const result = {};
    for (const row of rows) {
      result[String(row.identity)] = {
        state: String(row.state),
        count: Number(row.count ?? 0),
        updatedMs: Number(row.updated_ms ?? 0),
      };
    }
    return result;
  }

  suppressProposal(identity, state) {
    this.db.prepare(`
      INSERT INTO ai_proposal_state (identity, state, count, updated_ms)
      VALUES (?, ?, 1, ?)
      ON CONFLICT(identity) DO UPDATE SET
        state = excluded.state,
        count = ai_proposal_state.count + 1,
        updated_ms = excluded.updated_ms
    `).run(identity, state, Date.now());
    return this.listSuppressedProposals();
  }

  getDb() {
    return this.db;
  }

  close() {
    try {
      this.db.close();
    } catch {
      // already closed
    }
  }
}

function mapAiJob(row) {
  return {
    id: String(row.id),
    type: String(row.type ?? 'summary'),
    period: String(row.period ?? 'week'),
    anchor: String(row.anchor ?? ''),
    status: String(row.status ?? 'running'),
    reply: String(row.reply ?? ''),
    proposals: parseStoredJson(row.proposals, []),
    usage: parseStoredJson(row.usage, null),
    cost: Number(row.cost ?? 0),
    error: String(row.error ?? ''),
    messages: parseStoredJson(row.messages, []),
    applied: parseStoredJson(row.applied, {}),
    dismissed: parseStoredJson(row.dismissed, {}),
    createdMs: Number(row.created_ms ?? 0),
    updatedMs: Number(row.updated_ms ?? 0),
  };
}

function parseStoredJson(value, fallback) {
  try {
    const parsed = JSON.parse(String(value ?? ''));
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}
