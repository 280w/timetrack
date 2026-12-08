import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { classify } from './classify.js';

const BROWSERS = new Set(['msedge', 'chrome', 'firefox', 'brave', 'opera', 'vivaldi']);
const BROWSER_CONTEXT_TTL_MS = 2 * 60 * 1000;

/**
 * Start the Windows foreground-window sampler.
 * The sampler is a long-lived PowerShell process that prints one JSON line per sample.
 *
 * @param {object} options
 * @param {string} options.scriptPath absolute path to collector.ps1
 * @param {number} options.sampleSeconds
 * @param {number} options.idleSeconds
 * @param {ReturnType<import('./store.js').openStore>} options.store
 * @param {(segment: any) => void} [options.onSegmentClosed]
 * @param {(message: string) => void} [options.log]
 */
export function startCollector({ scriptPath, sampleSeconds, idleSeconds, store, onSegmentClosed = () => {}, log = () => {} }) {
  const status = {
    state: 'starting',
    lastSampleAt: null,
    lastApp: '',
    lastTitle: '',
    lastUrl: '',
    lastIdle: 0,
    restarts: 0,
    error: null,
  };

  let child = null;
  let stopped = false;
  let current = null;
  let restartTimer = null;
  let backoff = 1000;
  let readline = null;
  let browserContext = null;

  const powershell = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');

  function freshBrowserContext() {
    if (browserContext === null) return null;
    if (Date.now() - browserContext.ts > BROWSER_CONTEXT_TTL_MS) return null;
    return browserContext;
  }

  function closeCurrent(at) {
    if (current === null) return;
    const end = Math.max(current.start + 250, at);
    try {
      store.closeSegment(current.id, end);
      const closed = { ...current, end };
      current = null;
      onSegmentClosed(closed);
    } catch (error) {
      log(`close segment failed: ${error instanceof Error ? error.message : String(error)}`);
      current = null;
    }
  }

  function openSegment(sample, at) {
    const app = String(sample.proc ?? '');
    const context = BROWSERS.has(app.toLowerCase()) ? freshBrowserContext() : null;
    const url = context?.url ?? '';
    const title = context?.title || String(sample.title ?? '');
    const guessed = classify(app, title, url, store.listRules());
    const row = {
      id: randomUUID(),
      start: at,
      end: at,
      app,
      title,
      category: guessed.category,
      confidence: guessed.confidence,
      reason: guessed.reason,
      deviceId: 'pc',
      source: url === '' ? 'window' : 'browser',
      url,
      content: '',
    };
    try {
      store.createSegment(row);
      current = row;
    } catch (error) {
      log(`create segment failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  function effective(sample) {
    const app = String(sample.proc ?? '');
    const context = BROWSERS.has(app.toLowerCase()) ? freshBrowserContext() : null;
    return {
      app,
      title: context?.title || String(sample.title ?? ''),
      url: context?.url ?? '',
    };
  }

  function handleSample(sample) {
    const at = Number(sample.ts);
    if (!Number.isFinite(at)) return;
    const idle = Number(sample.idle);
    const view = effective(sample);
    status.lastSampleAt = at;
    status.lastApp = view.app;
    status.lastTitle = view.title;
    status.lastUrl = view.url;
    status.lastIdle = Number.isFinite(idle) ? idle : 0;

    if (Number.isFinite(idle) && idle >= idleSeconds) {
      closeCurrent(at);
      status.state = 'idle';
      return;
    }

    status.state = 'running';

    if (current === null) {
      openSegment(sample, at);
      return;
    }
    if (current.app === view.app && current.title === view.title && current.url === view.url) {
      const end = Math.max(current.end, at);
      store.extendSegment(current.id, end);
      current.end = end;
      return;
    }
    closeCurrent(at);
    openSegment(sample, at);
  }

  function setBrowserContext(context) {
    if (context === null || typeof context !== 'object' || typeof context.url !== 'string' || context.url === '') return;
    const next = {
      url: context.url.slice(0, 2000),
      title: typeof context.title === 'string' ? context.title.slice(0, 500) : '',
      ts: Date.now(),
    };
    const previous = browserContext;
    browserContext = next;
    if (current !== null && BROWSERS.has(current.app.toLowerCase()) && previous?.url !== next.url) {
      const app = current.app;
      closeCurrent(Date.now());
      openSegment({ ts: Date.now(), proc: app, title: next.title, idle: 0 }, Date.now());
    }
  }

  function scheduleRestart() {
    if (stopped) return;
    status.restarts += 1;
    const delay = backoff;
    backoff = Math.min(backoff * 2, 30_000);
    restartTimer = setTimeout(() => {
      restartTimer = null;
      launch();
    }, delay);
  }

  function launch() {
    if (stopped) return;
    status.state = 'starting';
    status.error = null;
    try {
      child = spawn(powershell, [
        '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
        '-File', scriptPath, '-SampleSeconds', String(sampleSeconds), '-ParentPid', String(process.pid),
      ], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (error) {
      status.state = 'error';
      status.error = error instanceof Error ? error.message : String(error);
      scheduleRestart();
      return;
    }

    readline = createInterface({ input: child.stdout });
    readline.on('line', (line) => {
      const text = line.trim();
      if (text === '' || text[0] !== '{') return;
      try {
        const sample = JSON.parse(text);
        if (sample !== null && typeof sample === 'object') {
          backoff = 1000;
          handleSample(sample);
        }
      } catch {
        // Ignore partial or malformed lines; the next sample arrives in a few seconds.
      }
    });

    child.stderr.on('data', (chunk) => {
      const text = String(chunk).trim();
      if (text !== '') log(`collector stderr: ${text.slice(0, 300)}`);
    });

    child.on('error', (error) => {
      status.state = 'error';
      status.error = error instanceof Error ? error.message : String(error);
    });

    child.on('exit', (code) => {
      readline?.close();
      readline = null;
      child = null;
      if (stopped) return;
      status.state = 'error';
      status.error = `collector exited with code ${String(code)}`;
      closeCurrent(Date.now());
      scheduleRestart();
    });
  }

  launch();

  return {
    getStatus() {
      return {
        ...status,
        healthy: status.lastSampleAt !== null && Date.now() - status.lastSampleAt < sampleSeconds * 3000 + 5000,
        current: current === null ? null : {
          id: current.id,
          app: current.app,
          title: current.title,
          category: current.category,
          start: current.start,
          deviceId: current.deviceId,
          url: current.url,
        },
      };
    },
    setBrowserContext,
    stop() {
      stopped = true;
      if (restartTimer !== null) {
        clearTimeout(restartTimer);
        restartTimer = null;
      }
      closeCurrent(Date.now());
      if (child !== null) {
        try {
          child.kill();
        } catch {
          // already gone
        }
      }
      status.state = 'stopped';
    },
  };
}
