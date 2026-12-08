import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { CATEGORIES } from './classify.js';
import { buildDay, dayBounds, localDateString } from './api.js';

/**
 * The plugin lives in the profile, while @deepseek-ai/dsh-tools ships with the
 * DSH installation. Resolve the installed copy instead of installing a second one.
 */
async function resolveDefineTool() {
  const anchors = [];
  if (process.env.DSH_INSTALL_DIR) {
    anchors.push(join(process.env.DSH_INSTALL_DIR, 'package.json'));
  }
  const executableDir = dirname(process.execPath);
  anchors.push(join(executableDir, 'resources', 'app.asar', 'dsh', 'node_modules', '@deepseek-ai', 'dsh', 'package.json'));
  anchors.push(join(executableDir, '..', 'resources', 'app.asar', 'dsh', 'node_modules', '@deepseek-ai', 'dsh', 'package.json'));

  for (const anchor of anchors) {
    try {
      const require = createRequire(anchor);
      const resolved = require.resolve('@deepseek-ai/dsh-tools');
      const module = await import(pathToFileURL(resolved).href);
      if (typeof module.defineTool === 'function') return module.defineTool;
    } catch {
      // try the next anchor
    }
  }
  throw new Error('timetrack: cannot resolve @deepseek-ai/dsh-tools from the DSH installation');
}

const defineTool = await resolveDefineTool();

/**
 * Register the Agent-facing tools. They read the same SQLite store as the page.
 *
 * @param {object} ctx Cordis context with the `tools` service injected
 * @param {object} deps
 * @param {ReturnType<import('./store.js').openStore>} deps.store
 * @param {ReturnType<import('./collector.js').startCollector>} deps.collector
 * @param {ReturnType<import('./model.js').createModelClassifier> | null} deps.model
 */
export function registerTools(ctx, { store, collector, model }) {
  const disposers = [];
  const add = (definition) => {
    const dispose = ctx.tools.register(definition);
    if (typeof dispose === 'function') disposers.push(dispose);
  };

  add(defineTool({
    name: 'timetrack_summary',
    description: '汇总本机时间统计：按类别和应用统计指定日期范围的用时，并给出设备、并集和并行时长。',
    parameters: {
      date: { type: 'string', description: '结束日期，格式 YYYY-MM-DD，默认今天' },
      days: { type: 'number', description: '向前统计的天数，1–31，默认 1' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute(args) {
      const days = Math.min(Math.max(Math.trunc(args.days ?? 1), 1), 31);
      const endDate = args.date ?? localDateString(new Date());
      const dates = [];
      const endBounds = dayBounds(endDate);
      if (endBounds === null) return JSON.stringify({ ok: false, error: 'invalid_date' });
      for (let offset = days - 1; offset >= 0; offset -= 1) {
        const date = new Date(endBounds.start);
        date.setDate(date.getDate() - offset);
        dates.push(localDateString(date));
      }

      const categoryMs = {};
      const appMs = {};
      const deviceMs = {};
      let totalDeviceMs = 0;
      let unionMs = 0;
      let parallelMs = 0;
      const perDay = [];
      for (const date of dates) {
        const day = buildDay(store, collector, date);
        if (!day.ok) continue;
        totalDeviceMs += day.totalDeviceMs;
        unionMs += day.unionMs;
        parallelMs += day.parallelMs;
        for (const [category, ms] of Object.entries(day.categoryMs)) {
          categoryMs[category] = (categoryMs[category] ?? 0) + ms;
        }
        for (const app of day.apps) {
          appMs[app.app] = (appMs[app.app] ?? 0) + app.ms;
        }
        for (const device of day.devices) {
          deviceMs[device.id] = (deviceMs[device.id] ?? 0) + device.ms;
        }
        perDay.push({
          date,
          deviceMs: day.totalDeviceMs,
          unionMs: day.unionMs,
          parallelMs: day.parallelMs,
          untrackedMs: day.untrackedMs,
        });
      }

      const payload = {
        ok: true,
        from: dates[0],
        to: dates[dates.length - 1],
        totalDeviceMs,
        totalDevice: formatDuration(totalDeviceMs),
        unionMs,
        union: formatDuration(unionMs),
        parallelMs,
        parallel: formatDuration(parallelMs),
        categories: Object.entries(categoryMs)
          .map(([category, ms]) => ({ category, ms, human: formatDuration(ms) }))
          .sort((a, b) => b.ms - a.ms),
        apps: Object.entries(appMs)
          .map(([app, ms]) => ({ app, ms, human: formatDuration(ms) }))
          .sort((a, b) => b.ms - a.ms)
          .slice(0, 20),
        devices: Object.entries(deviceMs)
          .map(([device, ms]) => ({ device, ms, human: formatDuration(ms) }))
          .sort((a, b) => b.ms - a.ms),
        days: perDay,
      };
      return JSON.stringify(payload, null, 2);
    },
  }));

  add(defineTool({
    name: 'timetrack_timeline',
    description: '查看某一天的详细时间线：每个时间段在用什么应用、窗口标题或页面是什么、归到哪个类别。',
    parameters: {
      date: { type: 'string', description: '日期，格式 YYYY-MM-DD，默认今天' },
      limit: { type: 'number', description: '最多返回多少段，默认 120，最大 500' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute(args) {
      const date = args.date ?? localDateString(new Date());
      const limit = Math.min(Math.max(Math.trunc(args.limit ?? 120), 1), 500);
      const day = buildDay(store, collector, date);
      if (!day.ok) return JSON.stringify({ ok: false, error: 'invalid_date' });
      const segments = day.segments.slice(-limit).map((segment) => {
        const short = segment.durationMs < 60_000;
        return {
          time: `${formatClock(segment.start, short)}–${formatClock(segment.end, short)}`,
          duration: formatDuration(segment.durationMs),
          device: segment.deviceId,
          app: segment.app,
          title: segment.title,
          url: segment.url,
          category: segment.category,
          confidence: segment.confidence,
          edited: segment.edited,
        };
      });
      return JSON.stringify({
        ok: true,
        date,
        deviceTotal: formatDuration(day.totalDeviceMs),
        union: formatDuration(day.unionMs),
        parallel: formatDuration(day.parallelMs),
        untracked: formatDuration(day.untrackedMs),
        segments,
        truncated: day.segments.length > limit,
      }, null, 2);
    },
  }));

  add(defineTool({
    name: 'timetrack_set_category',
    description: '把时间线中的某一段改成指定类别。修改后会标记为用户编辑，不会被自动规则覆盖。',
    parameters: {
      segmentId: { type: 'string', required: true, description: '时间线段的 id' },
      category: {
        type: 'string',
        required: true,
        enum: [...CATEGORIES],
        description: '目标类别',
      },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute(args) {
      if (!CATEGORIES.includes(args.category)) {
        return JSON.stringify({ ok: false, error: 'invalid_category', allowed: CATEGORIES });
      }
      const updated = store.setCategory(args.segmentId, args.category);
      if (!updated) return JSON.stringify({ ok: false, error: 'segment_not_found' });
      return JSON.stringify({ ok: true, segmentId: args.segmentId, category: args.category });
    },
  }));

  add(defineTool({
    name: 'timetrack_rules',
    description: '管理分类规则：列出、新增、删除或启停应用/域名/标题/URL 规则。',
    parameters: {
      action: { type: 'string', required: true, enum: ['list', 'add', 'delete', 'toggle'], description: '操作' },
      type: { type: 'string', enum: ['app', 'domain', 'title', 'url'], description: '新增规则时使用' },
      pattern: { type: 'string', description: '新增规则时使用：应用名、域名、标题正则或 URL 正则' },
      category: { type: 'string', enum: [...CATEGORIES], description: '新增规则时使用：目标类别' },
      ruleId: { type: 'string', description: '删除或启停时使用' },
      enabled: { type: 'boolean', description: '启停时使用' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute(args) {
      try {
        if (args.action === 'list') {
          return JSON.stringify({ ok: true, rules: store.listRules(true) }, null, 2);
        }
        if (args.action === 'add') {
          if (!['app', 'domain', 'title', 'url'].includes(args.type ?? '') || !args.pattern || !CATEGORIES.includes(args.category ?? '')) {
            return JSON.stringify({ ok: false, error: 'invalid_rule' });
          }
          if (args.type === 'title' || args.type === 'url') new RegExp(args.pattern, 'i');
          const id = store.addRule({ type: args.type, pattern: args.pattern, category: args.category, priority: 70 });
          return JSON.stringify({ ok: true, id, rules: store.listRules(true) }, null, 2);
        }
        if (args.action === 'delete') {
          if (!args.ruleId) return JSON.stringify({ ok: false, error: 'ruleId_required' });
          return JSON.stringify({ ok: store.deleteRule(args.ruleId), rules: store.listRules(true) }, null, 2);
        }
        if (args.action === 'toggle') {
          if (!args.ruleId) return JSON.stringify({ ok: false, error: 'ruleId_required' });
          return JSON.stringify({ ok: store.setRuleEnabled(args.ruleId, args.enabled !== false), rules: store.listRules(true) }, null, 2);
        }
        return JSON.stringify({ ok: false, error: 'unknown_action' });
      } catch (error) {
        return JSON.stringify({ ok: false, error: error instanceof Error ? error.message : String(error) });
      }
    },
  }));

  add(defineTool({
    name: 'timetrack_classify',
    description: '用模型给指定时间段或当天未分类的段重新分类。只在用户要求 AI 分类时调用。',
    parameters: {
      segmentId: { type: 'string', description: '只分类这一段的 id；省略则批量处理当天的未分类段' },
      date: { type: 'string', description: '批量分类的日期，默认今天' },
      limit: { type: 'number', description: '批量最多处理多少段，默认 10，最大 30' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute(args) {
      if (model === null) return JSON.stringify({ ok: false, error: 'model_unavailable' });
      if (typeof args.segmentId === 'string' && args.segmentId !== '') {
        const row = store.getSegment(args.segmentId);
        if (row === null) return JSON.stringify({ ok: false, error: 'segment_not_found' });
        const result = await model.classify({ app: row.app, title: row.title, url: row.url });
        if (result === null) return JSON.stringify({ ok: false, error: 'model_failed', detail: model.getLastError() });
        const updated = result.category === 'uncategorized' ? false : store.setCategory(row.id, result.category);
        return JSON.stringify({ ok: true, segmentId: row.id, updated, ...result });
      }
      const date = args.date ?? localDateString(new Date());
      const bounds = dayBounds(date);
      if (bounds === null) return JSON.stringify({ ok: false, error: 'invalid_date' });
      const limit = Math.min(Math.max(Math.trunc(args.limit ?? 10), 1), 30);
      const rows = store.pendingUncategorized(bounds.start, bounds.end, limit);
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
      return JSON.stringify({ ok: true, date, updated, failed, examined: rows.length });
    },
  }));

  add(defineTool({
    name: 'timetrack_devices',
    description: '查看设备列表、每台设备今天的时长和最后同步时间。',
    parameters: {},
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute() {
      const day = buildDay(store, collector, localDateString(new Date()));
      return JSON.stringify({
        ok: true,
        devices: day.ok ? day.devices : store.listDevices(),
        union: day.ok ? formatDuration(day.unionMs) : null,
        parallel: day.ok ? formatDuration(day.parallelMs) : null,
        collector: collector.getStatus(),
      }, null, 2);
    },
  }));

  add(defineTool({
    name: 'timetrack_status',
    description: '检查时间统计采集器是否在运行、最后一次采样时间、当前前台应用，以及今天已记录时长。',
    parameters: {},
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute() {
      const status = collector.getStatus();
      const today = buildDay(store, collector, localDateString(new Date()));
      return JSON.stringify({
        ok: true,
        collector: status,
        today: today.ok ? {
          deviceTotal: formatDuration(today.totalDeviceMs),
          union: formatDuration(today.unionMs),
          parallel: formatDuration(today.parallelMs),
          untracked: formatDuration(today.untrackedMs),
        } : null,
      }, null, 2);
    },
  }));

  return () => {
    for (const dispose of disposers) {
      try {
        dispose();
      } catch {
        // already disposed with the fiber
      }
    }
  };
}

function formatClock(ms, withSeconds = false) {
  const date = new Date(ms);
  const base = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  if (!withSeconds) return base;
  return `${base}:${String(date.getSeconds()).padStart(2, '0')}`;
}

function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '0 分钟';
  if (ms < 60_000) return `${Math.max(1, Math.round(ms / 1000))} 秒`;
  const totalMinutes = Math.round(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} 分钟`;
  if (minutes === 0) return `${hours} 小时`;
  return `${hours} 小时 ${minutes} 分钟`;
}
