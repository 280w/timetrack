import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { classify } from './classify.js';

/**
 * Import raw samples written by the standalone collector while DSH was closed.
 * The file is JSONL: {ts, proc, title, idle}. Only timestamps newer than the
 * last imported timestamp are processed, so restarts do not duplicate rows.
 */
export function importStandaloneSamples({ collectorDir, store, idleSeconds = 300, log = () => {} }) {
  const samplesPath = join(collectorDir, 'data', 'samples.jsonl');
  if (!existsSync(samplesPath)) return 0;
  const statePath = join(collectorDir, 'data', 'import-state.json');
  let lastTs = 0;
  try {
    if (existsSync(statePath)) {
      const state = JSON.parse(readFileSync(statePath, 'utf8'));
      lastTs = Number(state.lastTs) || 0;
    }
  } catch {
    lastTs = 0;
  }

  let text = '';
  try {
    text = readFileSync(samplesPath, 'utf8');
  } catch (error) {
    log(`read standalone samples failed: ${error instanceof Error ? error.message : String(error)}`);
    return 0;
  }

  const samples = [];
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === '') continue;
    try {
      const sample = JSON.parse(line);
      const ts = Number(sample.ts);
      if (!Number.isFinite(ts) || ts <= lastTs) continue;
      samples.push({
        ts,
        proc: String(sample.proc ?? ''),
        title: String(sample.title ?? '').slice(0, 500),
        idle: Number(sample.idle),
      });
    } catch {
      // A line being appended right now may be partial; skip it.
    }
  }
  if (samples.length === 0) return 0;
  samples.sort((a, b) => a.ts - b.ts);
  const ceiling = lastTs;
  let imported = 0;
  let current = null;

  function close(at) {
    if (current === null) return;
    const end = Math.max(current.start, Math.min(at, current.lastTs));
    const duration = end - current.start;
    if (duration >= 1000 && current.app !== '') {
      const guessed = classify(current.app, current.title, '', store.listRules());
      const row = {
        id: randomUUID(),
        start: current.start,
        end,
        app: current.app,
        title: current.title,
        category: guessed.category,
        reason: guessed.reason,
        confidence: guessed.confidence,
        deviceId: 'pc',
        source: 'window',
        url: '',
        content: '',
      };
      try {
        store.createSegment(row);
        store.closeSegment(row.id, end);
        imported += 1;
      } catch (error) {
        log(`import segment failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    current = null;
  }

  for (const sample of samples) {
    if (sample.idle >= idleSeconds || sample.proc === '') {
      if (current !== null) close(sample.ts);
      continue;
    }
    if (current === null) {
      current = { start: sample.ts, lastTs: sample.ts, app: sample.proc, title: sample.title };
      continue;
    }
    if (sample.ts - current.lastTs > 15000) {
      close(current.lastTs);
      current = { start: sample.ts, lastTs: sample.ts, app: sample.proc, title: sample.title };
      continue;
    }
    if (current.app !== sample.proc || current.title !== sample.title) {
      close(sample.ts);
      current = { start: sample.ts, lastTs: sample.ts, app: sample.proc, title: sample.title };
      continue;
    }
    current.lastTs = sample.ts;
  }
  if (current !== null) close(current.lastTs);

  const maxTs = samples.reduce((max, sample) => Math.max(max, sample.ts), ceiling);
  try {
    mkdirSync(join(collectorDir, 'data'), { recursive: true });
    writeFileSync(statePath, JSON.stringify({ lastTs: maxTs }), 'utf8');
  } catch (error) {
    log(`write import state failed: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (imported > 0) log(`imported ${imported} standalone segment(s)`);
  return imported;
}
