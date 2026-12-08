import { CATEGORIES } from './classify.js';
import { CATEGORY_LABELS, FOCUS_LABELS } from './summary.js';

const RULE_TYPES = new Set(['app', 'domain', 'title', 'url']);
const GOAL_KEYS = new Set(['studyMinutes', 'workMinutes', 'entertainmentMaxMinutes']);
const FOCUS_VALUES = new Set(Object.keys(FOCUS_LABELS));

/**
 * AI analyst for weekly/monthly/yearly summaries. It receives aggregates and
 * application names only; window titles and URLs never leave the machine.
 */
export function createAnalyst({ ctx, store, log = () => {} }) {
  let lastError = null;
  let chain = Promise.resolve();

  async function run({ mode, summary, message = '', history = [] }) {
    let selection;
    try {
      selection = ctx.agentDefaultModel.currentSelection();
    } catch (error) {
      lastError = `no default model: ${error instanceof Error ? error.message : String(error)}`;
      return null;
    }
    if (selection === undefined || selection === null || typeof selection.provider !== 'string' || typeof selection.model !== 'string') {
      lastError = 'no default model selection';
      return null;
    }

    const context = compactSummary(summary);
    const system = [
      '你是个人时间统计的 AI 顾问。你只能看到聚合统计和应用名/包名；看不到窗口标题、网页内容、URL 或用户设备上的其他内容。',
      '不要声称看过具体内容，不要编造标题或网页；信息不足就明确说不足。',
      '你的目标是帮用户看懂时间去向、发现问题和调整标准（时间目标、分类规则、作息、评价倾向），建议要具体、可执行，避免空泛。',
      '分类规则里的 app pattern 必须使用下面应用列表中的 package 字段（例如 com.tencent.mm），不要用中文显示名；只有用户在对话里明确给出标题/域名时才提议 title/domain/url。',
      '只输出一个严格 JSON 对象，不要 markdown 代码围栏或其他文字：',
      '{"reply":"中文回复，可用简单 Markdown 列表","proposals":[{"kind":"rule","type":"app","pattern":"com.tencent.mm","category":"study","reason":"不超过30字"},{"kind":"goal","key":"studyMinutes","value":240,"reason":"..."},{"kind":"sleep","value":"23:30","reason":"..."},{"kind":"focus","value":"balance","reason":"..."}]}',
      'proposals 最多 3 条；没有提议就给空数组。所有修改都要用户确认后才生效，不要声称已经改好。',
      `评价倾向：${FOCUS_LABELS[summary.standards?.focus] ?? '平衡'}`,
    ].join('\n');

    let prompt;
    if (mode === 'chat') {
      const transcript = history.slice(-8).map((entry) => {
        const role = entry.role === 'assistant' ? '助手' : '用户';
        return `${role}：${String(entry.content ?? '').slice(0, 1200)}`;
      }).join('\n');
      prompt = [
        '这是当前周期的聚合数据：',
        JSON.stringify(context),
        transcript ? `最近对话：\n${transcript}` : '',
        `用户新问题：${String(message).slice(0, 2000)}`,
        '请回答用户，并在合适时给出最多 3 条可确认的标准修改提议。',
      ].filter(Boolean).join('\n\n');
    } else {
      prompt = [
        '请分析这个周期的个人时间统计：',
        JSON.stringify(context),
        '请指出：1) 时间主要去向；2) 与上期相比最明显的变化；3) 最值得改的 2-3 个问题；4) 具体可执行的调整建议。',
        '如果数据太少（比如只有一两天），直接说明不足以判断长期趋势，不要编造。',
      ].join('\n\n');
    }

    let text = '';
    let usage = null;
    try {
      const stream = ctx.llm.stream({
        provider: selection.provider,
        model: selection.model,
        system,
        messages: [{ role: 'user', content: [{ type: 'text', text: prompt }] }],
        temperature: mode === 'chat' ? 0.2 : 0.3,
        maxTokens: 4000,
      });
      for await (const chunk of stream) {
        if (chunk.type === 'text-delta') text += chunk.text;
        if (chunk.type === 'usage') usage = chunk.usage;
        if (chunk.type === 'finish' && chunk.reason?.kind !== 'stop') {
          if (chunk.reason?.kind === 'max-tokens') continue;
          throw new Error(`llm ${chunk.reason?.kind ?? 'unknown'}: ${chunk.reason?.failure?.code ?? ''}`);
        }
      }
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      store.recordModelCall({
        app: 'AI 分析', title: mode === 'chat' ? '对话' : '周期总结', url: '', category: '',
        ok: false, error: lastError, ...tokenCounts(usage),
      });
      log(`analyst failed: ${lastError}`);
      return null;
    }

    lastError = null;
    store.recordModelCall({
      app: 'AI 分析', title: mode === 'chat' ? '对话' : '周期总结', url: '', category: '',
      ok: true, error: '', ...tokenCounts(usage),
    });
    const parsed = parseJsonObject(text);
    const reply = parsed !== null && typeof parsed.reply === 'string' && parsed.reply.trim() !== ''
      ? parsed.reply.trim()
      : extractReplyFromText(text);
    let proposals = parsed !== null ? sanitizeProposals(parsed.proposals) : [];
    if (proposals.length === 0) proposals = sanitizeProposals(extractProposalsFromText(text));
    return { reply, proposals, usage };
  }

  return {
    analyze(input) {
      const task = chain.then(() => run({ ...input, mode: 'analysis' }), () => run({ ...input, mode: 'analysis' }));
      chain = task.catch(() => {});
      return task;
    },
    chat(input) {
      const task = chain.then(() => run({ ...input, mode: 'chat' }), () => run({ ...input, mode: 'chat' }));
      chain = task.catch(() => {});
      return task;
    },
    getLastError() {
      return lastError;
    },
  };
}

function compactSummary(summary) {
  const categoryTotal = Object.values(summary.categoryMs).reduce((sum, ms) => sum + ms, 0);
  return {
    period: summary.period,
    label: summary.label,
    range: `${new Date(summary.rangeStart).toLocaleDateString('zh-CN')} - ${new Date(summary.rangeEnd - 1).toLocaleDateString('zh-CN')}`,
    elapsedDays: summary.elapsedDays,
    dayCount: summary.dayCount,
    activeDays: summary.activeDays,
    totalHours: round1(summary.unionMs / 3_600_000),
    deviceHours: round1(summary.totalDeviceMs / 3_600_000),
    parallelHours: round1(summary.parallelMs / 3_600_000),
    dailyAvgMinutes: Math.round(summary.dailyAvgMs / 60_000),
    categories: Object.entries(summary.categoryMs)
      .map(([key, ms]) => ({
        name: CATEGORY_LABELS[key] ?? key,
        hours: round1(ms / 3_600_000),
        percent: categoryTotal > 0 ? Math.round((ms / categoryTotal) * 100) : 0,
      }))
      .sort((a, b) => b.hours - a.hours),
    apps: summary.apps.slice(0, 15).map((app) => ({
      name: app.name,
      package: app.app,
      hours: round1(app.ms / 3_600_000),
      category: CATEGORY_LABELS[app.category] ?? app.category,
    })),
    trend: (summary.buckets ?? []).map((bucket) => ({
      label: bucket.label,
      hours: round1(bucket.ms / 3_600_000),
      studyMinutes: Math.round(bucket.studyMs / 60_000),
      workMinutes: Math.round(bucket.workMs / 60_000),
      entertainmentMinutes: Math.round(bucket.entertainmentMs / 60_000),
    })),
    goals: {
      studyMinutes: summary.standards.studyMinutes,
      workMinutes: summary.standards.workMinutes,
      entertainmentMaxMinutes: summary.standards.entertainmentMaxMinutes,
      sleepStart: summary.standards.sleepStart,
      focus: FOCUS_LABELS[summary.standards.focus] ?? '平衡',
      studyAvgMinutes: Math.round(summary.goals.study.avgMs / 60_000),
      studyPercent: Math.round(summary.goals.study.percent),
      workAvgMinutes: Math.round(summary.goals.work.avgMs / 60_000),
      workPercent: Math.round(summary.goals.work.percent),
      entertainmentAvgMinutes: Math.round(summary.goals.entertainment.avgMs / 60_000),
      entertainmentPercent: Math.round(summary.goals.entertainment.percent),
      lateHours: round1(summary.lateMs / 3_600_000),
      lateDays: summary.lateDays,
    },
    compare: {
      label: summary.compare.label,
      totalHours: round1(summary.compare.unionMs / 3_600_000),
      dailyAvgMinutes: Math.round(summary.compare.dailyAvgMs / 60_000),
      categories: Object.entries(summary.compare.category)
        .map(([key, value]) => ({
          name: CATEGORY_LABELS[key] ?? key,
          currentHours: round1(value.currentMs / 3_600_000),
          previousHours: round1(value.previousMs / 3_600_000),
          deltaPct: value.deltaPct === null ? 'new' : Math.round(value.deltaPct),
        }))
        .sort((a, b) => b.currentHours - a.currentHours),
    },
  };
}

function sanitizeProposals(raw) {
  if (!Array.isArray(raw)) return [];
  const proposals = [];
  for (const item of raw.slice(0, 4)) {
    if (item === null || typeof item !== 'object') continue;
    if (item.kind === 'rule') {
      const type = String(item.type ?? '');
      const pattern = String(item.pattern ?? '').trim().slice(0, 200);
      const category = String(item.category ?? '');
      if (!RULE_TYPES.has(type) || pattern === '' || !CATEGORIES.includes(category)) continue;
      if ((type === 'title' || type === 'url')) {
        try {
          new RegExp(pattern, 'i');
        } catch {
          continue;
        }
      }
      proposals.push({
        kind: 'rule',
        type,
        pattern,
        category,
        reason: String(item.reason ?? '').slice(0, 160),
      });
    } else if (item.kind === 'goal') {
      const key = String(item.key ?? '');
      const value = Number(item.value);
      if (!GOAL_KEYS.has(key) || !Number.isFinite(value)) continue;
      proposals.push({
        kind: 'goal',
        key,
        value: Math.max(0, Math.min(1440, Math.round(value))),
        reason: String(item.reason ?? '').slice(0, 160),
      });
    } else if (item.kind === 'sleep') {
      const value = String(item.value ?? '');
      if (!/^\d{1,2}:\d{2}$/.test(value)) continue;
      proposals.push({ kind: 'sleep', value, reason: String(item.reason ?? '').slice(0, 160) });
    } else if (item.kind === 'focus') {
      const value = String(item.value ?? '');
      if (!FOCUS_VALUES.has(value)) continue;
      proposals.push({ kind: 'focus', value, reason: String(item.reason ?? '').slice(0, 160) });
    }
    if (proposals.length >= 3) break;
  }
  return proposals;
}

function tokenCounts(usage) {
  if (usage === null || typeof usage !== 'object') {
    return { inputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0 };
  }
  return {
    inputTokens: Math.max(0, Number(usage.inputTokens ?? 0)),
    cacheReadTokens: Math.max(0, Number(usage.cacheReadTokens ?? 0)),
    cacheWriteTokens: Math.max(0, Number(usage.cacheWriteTokens ?? 0)),
    outputTokens: Math.max(0, Number(usage.outputTokens ?? 0)),
  };
}

function parseJsonObject(text) {
  const match = /\{[\s\S]*\}/.exec(String(text ?? ''));
  if (match === null) return null;
  try {
    const value = JSON.parse(match[0]);
    return value !== null && typeof value === 'object' ? value : null;
  } catch {
    return null;
  }
}

function extractReplyFromText(text) {
  let raw = String(text ?? '').trim();
  raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  const closed = /"reply"\s*:\s*"((?:\\.|[^"\\])*)"/.exec(raw);
  if (closed !== null) return decodeJsonString(closed[1]);
  const open = /"reply"\s*:\s*"/.exec(raw);
  if (open !== null) {
    let rest = raw.slice(open.index + open[0].length);
    const proposalsAt = rest.search(/",?\s*"proposals"\s*:/);
    if (proposalsAt >= 0) rest = rest.slice(0, proposalsAt);
    rest = rest.replace(/"\s*\}?\s*$/, '');
    return decodeJsonString(rest);
  }
  return raw.replace(/\\n/g, '\n').replace(/\\"/g, '"');
}

function decodeJsonString(value) {
  try {
    return JSON.parse(`"${value}"`);
  } catch {
    return value.replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  }
}

function extractProposalsFromText(text) {
  const raw = String(text ?? '');
  const marker = raw.indexOf('"proposals"');
  if (marker < 0) return [];
  const start = raw.indexOf('[', marker);
  if (start < 0) return [];
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < raw.length; index += 1) {
    const character = raw[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === '"') inString = false;
      continue;
    }
    if (character === '"') {
      inString = true;
    } else if (character === '[') {
      depth += 1;
    } else if (character === ']') {
      depth -= 1;
      if (depth === 0) {
        try {
          const value = JSON.parse(raw.slice(start, index + 1));
          return Array.isArray(value) ? value : [];
        } catch {
          return [];
        }
      }
    }
  }
  return [];
}

function round1(value) {
  return Math.round(value * 10) / 10;
}
