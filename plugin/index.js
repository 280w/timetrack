import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { openStore } from './lib/store.js';
import { startCollector } from './lib/collector.js';
import { importStandaloneSamples } from './lib/collector-import.js';
import { startApi } from './lib/api.js';
import { startSyncServer } from './lib/sync.js';
import { createModelClassifier } from './lib/model.js';
import { createAnalyst } from './lib/analyst.js';
import { registerTools } from './lib/tools.js';

/** The plugin needs tools plus the profile's LLM route for optional model classification. */
export const inject = ['tools', 'llm', 'agentDefaultModel'];

const DEFAULT_HOME = process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local');
const DEFAULTS = {
  dataDir: join(DEFAULT_HOME, 'TimeTrack', 'data'),
  collectorDir: join(DEFAULT_HOME, 'TimeTrack', 'collector'),
  port: 43110,
  syncPort: 43111,
  syncHost: '0.0.0.0',
  sampleSeconds: 5,
  idleSeconds: 300,
};

/**
 * Host half: Windows sampler + SQLite + local HTTP API + LAN sync + Agent tools.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {Partial<typeof DEFAULTS>} [config]
 */
export function apply(ctx, config = {}) {
  const settings = { ...DEFAULTS, ...config };
  const log = (message) => {
    try {
      console.log(`[timetrack] ${message}`);
    } catch {
      // ignore logging failures
    }
  };

  let runtime = null;

  ctx.effect(() => {
    let activeFlag = null;
    try {
      const store = openStore(settings.dataDir);
      const interrupted = store.markInterruptedAiJobs();
      if (interrupted > 0) log(`marked ${interrupted} interrupted AI job(s)`);
      const model = createModelClassifier({ ctx, store, log });
      const analyst = createAnalyst({ ctx, store, log });
      try {
        mkdirSync(settings.collectorDir, { recursive: true });
        activeFlag = join(settings.collectorDir, 'active.flag');
        writeFileSync(activeFlag, String(process.pid), 'utf8');
        const imported = importStandaloneSamples({
          collectorDir: settings.collectorDir,
          store,
          idleSeconds: settings.idleSeconds,
          log,
        });
        if (imported > 0) log(`imported ${imported} standalone segment(s)`);
      } catch (error) {
        log(`standalone import failed: ${error instanceof Error ? error.message : String(error)}`);
      }
      const scriptPath = fileURLToPath(new URL('./collector.ps1', import.meta.url));
      const collector = startCollector({
        scriptPath,
        sampleSeconds: settings.sampleSeconds,
        idleSeconds: settings.idleSeconds,
        store,
        onSegmentClosed: (segment) => {
          const mode = store.getSetting('classify_mode', 'rules');
          if (mode !== 'hybrid') return;
          const participation = store.getSetting('model_participation', 'balanced');
          const fromAppRule = String(segment.reason ?? '').startsWith('rule:app:');
          const hasContent = String(segment.title ?? '') !== '' || String(segment.url ?? '') !== '';
          const needsReview = participation === 'aggressive'
            || segment.category === 'uncategorized'
            || segment.confidence < 0.5
            || (participation === 'balanced' && fromAppRule && hasContent);
          if (!needsReview) return;
          model.classify({ app: segment.app, title: segment.title, url: segment.url })
            .then((result) => {
              if (result === null || result.category === 'uncategorized') return;
              if (segment.category !== 'uncategorized' && segment.confidence >= 0.5) {
                if (result.category === segment.category) return;
                if (result.confidence < 0.6) return;
              }
              store.updateFromModel(segment.id, result.category, result.confidence, result.reason);
            })
            .catch((error) => log(`hybrid classify failed: ${error instanceof Error ? error.message : String(error)}`));
        },
        log,
      });
      const sync = startSyncServer({
        store,
        port: Number(settings.syncPort) || 43111,
        host: settings.syncHost,
        log,
      });
      const api = startApi({
        store,
        collector,
        model,
        analyst,
        sync,
        port: settings.port,
        log,
      });
      runtime = { store, collector, api, model, analyst, sync };
      log(`started; data=${settings.dataDir}; api=http://127.0.0.1:${settings.port}; sync=0.0.0.0:${settings.syncPort}`);
    } catch (error) {
      log(`startup failed: ${error instanceof Error ? error.stack ?? error.message : String(error)}`);
    }

    return () => {
      const current = runtime;
      runtime = null;
      if (activeFlag !== null) {
        try {
          unlinkSync(activeFlag);
        } catch {
          // already gone
        }
        activeFlag = null;
      }
      if (current === null) return;
      current.collector.stop();
      current.api.close();
      current.sync.close();
      current.store.close();
      log('stopped');
    };
  }, 'timetrack: runtime');

  ctx.effect(() => {
    if (runtime === null) return () => {};
    const dispose = registerTools(ctx, runtime);
    return () => dispose();
  }, 'timetrack: tools');
}
