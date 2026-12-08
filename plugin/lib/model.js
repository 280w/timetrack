import { createHash } from 'node:crypto';

const MODEL_CATEGORIES = new Set(['work', 'study', 'entertainment', 'life', 'uncategorized']);

/**
 * Optional model classifier using the running DSH LLM service and the profile's
 * default provider/model. It sends only app, title and a query-stripped URL.
 *
 * @param {object} options
 * @param {any} options.ctx Cordis context with `llm` and `agentDefaultModel`
 * @param {ReturnType<import('./store.js').openStore>} options.store
 * @param {(message: string) => void} [options.log]
 */
export function createModelClassifier({ ctx, store, log = () => {} }) {
  let lastError = null;
  let chain = Promise.resolve();

  async function run({ app, title, url }) {
    const cleanTitle = String(title ?? '').slice(0, 300);
    const cleanUrl = stripUrl(url);
    const cleanApp = String(app ?? '').slice(0, 120);
    if (cleanApp === '' && cleanTitle === '' && cleanUrl === '') return null;

    const key = createHash('sha1')
      .update(`${cleanApp}\u0000${cleanTitle}\u0000${cleanUrl}`)
      .digest('hex');
    const cached = store.getCachedClassification(key);
    if (cached !== null) {
      return { category: cached.category, confidence: cached.confidence, reason: cached.reason, cached: true };
    }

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

    const prompt = [
      '你是个人时间统计的分类器。根据应用名、窗口标题和 URL，把这段时间归入一个类别。',
      '类别只能从：work, study, entertainment, life, uncategorized。',
      '只输出一个 JSON 对象：{"category":"work","confidence":0.9,"reason":"不超过20字"}',
      '不要输出 markdown、解释或其他文字。',
      `应用：${cleanApp || '未知'}`,
      `标题：${cleanTitle || '未知'}`,
      `URL：${cleanUrl || '无'}`,
    ].join('\n');

    let text = '';
    let usage = null;
    try {
      const stream = ctx.llm.stream({
        provider: selection.provider,
        model: selection.model,
        system: '你只输出严格 JSON，不输出任何其他内容。',
        messages: [{ role: 'user', content: [{ type: 'text', text: prompt }] }],
        temperature: 0,
        maxTokens: 1200,
      });
      for await (const chunk of stream) {
        if (chunk.type === 'text-delta') text += chunk.text;
        if (chunk.type === 'usage') usage = chunk.usage;
        if (chunk.type === 'finish' && chunk.reason?.kind !== 'stop') {
          throw new Error(`llm ${chunk.reason?.kind ?? 'unknown'}: ${chunk.reason?.failure?.code ?? ''}`);
        }
      }
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      store.recordModelCall({ app: cleanApp, title: cleanTitle, url: cleanUrl, category: '', ok: false, error: lastError, ...tokenCounts(usage) });
      log(`model classify failed: ${lastError}`);
      return null;
    }

    const parsed = parseJsonObject(text);
    if (parsed === null || typeof parsed.category !== 'string' || !MODEL_CATEGORIES.has(parsed.category)) {
      lastError = 'model returned an unusable category';
      store.recordModelCall({ app: cleanApp, title: cleanTitle, url: cleanUrl, category: '', ok: false, error: lastError, ...tokenCounts(usage) });
      return null;
    }
    const confidence = Math.max(0, Math.min(1, Number(parsed.confidence) || 0.6));
    const reason = typeof parsed.reason === 'string' ? parsed.reason.slice(0, 80) : 'model';
    store.setCachedClassification(key, parsed.category, confidence, reason);
    store.recordModelCall({ app: cleanApp, title: cleanTitle, url: cleanUrl, category: parsed.category, ok: true, error: '', ...tokenCounts(usage) });
    lastError = null;
    return { category: parsed.category, confidence, reason };
  }

  return {
    classify(input) {
      const task = chain.then(() => run(input), () => run(input));
      chain = task.catch(() => {});
      return task;
    },
    getLastError() {
      return lastError;
    },
  };
}

function stripUrl(url) {
  if (typeof url !== 'string' || url === '') return '';
  try {
    const parsed = new URL(url);
    return `${parsed.origin}${parsed.pathname}`.slice(0, 300);
  } catch {
    return url.slice(0, 300);
  }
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
