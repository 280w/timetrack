import { CATEGORIES } from './classify.js';

export const CATEGORY_LABELS = {
  work: '工作',
  study: '学习',
  entertainment: '娱乐',
  life: '生活',
  sleep: '睡眠',
  away: '离开',
  uncategorized: '其他',
};

export const FOCUS_LABELS = {
  study: '更看重学习',
  work: '更看重工作',
  balance: '平衡',
};

const APP_NAMES = {
  'com.tencent.mm': '微信',
  'com.tencent.mobileqq': 'QQ',
  'tv.danmaku.bili': '哔哩哔哩',
  'com.deepseek.chat': 'DeepSeek',
  'com.dragon.read': '番茄免费小说',
  'com.chaoxing.mobile': '学习通',
  'com.hihonor.camera': '相机',
  'com.hihonor.deskclock': '时钟',
  'com.netease.cloudmusic': '网易云音乐',
  'com.android.packageinstaller': '软件包安装程序',
  'cn.wps.moffice_eng': 'WPS Office',
  'com.microsoft.emmx': 'Edge',
};

export const DEFAULT_STANDARDS = {
  studyMinutes: 180,
  workMinutes: 480,
  entertainmentMaxMinutes: 120,
  sleepStart: '23:30',
  focus: 'balance',
};

const FOCUS_VALUES = new Set(Object.keys(FOCUS_LABELS));

export function getStandards(store) {
  let parsed = {};
  try {
    parsed = JSON.parse(store.getSetting('standards', '') || '{}');
  } catch {
    parsed = {};
  }
  return normalizeStandards(parsed, DEFAULT_STANDARDS);
}

export function updateStandards(store, patch) {
  if (patch === null || typeof patch !== 'object') throw new Error('invalid_standards');
  const current = getStandards(store);
  const next = normalizeStandards({ ...current, ...patch }, current);
  store.setSetting('standards', JSON.stringify(next));
  return next;
}

function normalizeStandards(value, fallback) {
  const out = { ...fallback };
  for (const key of ['studyMinutes', 'workMinutes', 'entertainmentMaxMinutes']) {
    const number = Number(value[key]);
    if (Number.isFinite(number)) out[key] = Math.max(0, Math.min(1440, Math.round(number)));
  }
  if (typeof value.sleepStart === 'string' && /^\d{1,2}:\d{2}$/.test(value.sleepStart.trim())) {
    const [hours, minutes] = value.sleepStart.trim().split(':').map(Number);
    if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
      out.sleepStart = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    }
  }
  if (typeof value.focus === 'string' && FOCUS_VALUES.has(value.focus)) out.focus = value.focus;
  return out;
}

export function buildSummary(store, { period = 'week', anchor, standards } = {}) {
  const range = rangeFor(period, anchor);
  if (range === null) return { ok: false, error: 'invalid_period' };
  const activeStandards = standards ?? getStandards(store);
  const bucketMode = period === 'year' ? 'month' : 'day';
  const current = aggregateRange(store, range, activeStandards, { bucketMode, detail: true });
  const previousRange = {
    start: range.prevStart,
    end: range.prevEnd,
    label: range.prevLabel,
  };
  const previous = aggregateRange(store, previousRange, activeStandards, { bucketMode: null, detail: false });
  const dayCount = Math.max(1, Math.round((range.end - range.start) / 86_400_000));
  const now = Date.now();
  const isCurrent = now >= range.start && now < range.end;
  const effectiveEnd = isCurrent ? Math.min(now, range.end) : range.end;
  const elapsedDays = isCurrent
    ? Math.max(1, Math.min(dayCount, Math.ceil((effectiveEnd - range.start) / 86_400_000)))
    : dayCount;
  const prevDayCount = Math.max(1, Math.round((range.prevEnd - range.prevStart) / 86_400_000));

  const dailyAvgMs = current.unionMs / elapsedDays;
  const previousDailyAvgMs = previous.unionMs / prevDayCount;
  const goals = goalsFor(activeStandards, current, elapsedDays);
  const compare = {
    label: range.prevLabel,
    start: range.prevStart,
    end: range.prevEnd,
    totalDeviceMs: previous.totalDeviceMs,
    unionMs: previous.unionMs,
    dailyAvgMs: previousDailyAvgMs,
    category: {},
    totalDeltaPct: deltaPct(current.unionMs, previous.unionMs),
    dailyAvgDeltaPct: deltaPct(dailyAvgMs, previousDailyAvgMs),
  };
  for (const category of new Set([...Object.keys(current.categoryMs), ...Object.keys(previous.categoryMs)])) {
    const currentMs = current.categoryMs[category] ?? 0;
    const previousMs = previous.categoryMs[category] ?? 0;
    compare.category[category] = {
      currentMs,
      previousMs,
      deltaMs: currentMs - previousMs,
      deltaPct: deltaPct(currentMs, previousMs),
    };
  }

  return {
    ok: true,
    period,
    anchor: range.anchor,
    label: range.label,
    rangeStart: range.start,
    rangeEnd: range.end,
    isCurrent,
    dayCount,
    elapsedDays,
    activeDays: current.activeDays,
    segmentCount: current.segmentCount,
    totalDeviceMs: current.totalDeviceMs,
    unionMs: current.unionMs,
    parallelMs: current.parallelMs,
    untrackedMs: current.untrackedMs,
    dailyAvgMs,
    categoryMs: current.categoryMs,
    categoryByDevice: current.categoryByDevice,
    deviceMs: current.deviceMs,
    apps: current.apps,
    buckets: current.buckets,
    topStudy: current.topStudy,
    topWork: current.topWork,
    studyCount: current.studyCount,
    workCount: current.workCount,
    lateMs: current.lateMs,
    lateDays: current.lateDays,
    goals,
    standards: activeStandards,
    compare,
  };
}

function aggregateRange(store, range, standards, options) {
  const rows = store.segmentsBetween(range.start, range.end);
  const segments = [];
  for (const row of rows) {
    const start = Math.max(Number(row.start_ms), range.start);
    const end = Math.min(Number(row.end_ms), range.end);
    if (!(end > start)) continue;
    const previous = segments[segments.length - 1];
    if (
      previous !== undefined
      && previous.device_id === row.device_id
      && previous.app === row.app
      && previous.title === row.title
      && previous.url === row.url
      && previous.category === row.category
      && start - previous.end_ms <= 5000
    ) {
      previous.end_ms = end;
      previous.open = previous.open || row.open;
      continue;
    }
    segments.push({ ...row, start_ms: start, end_ms: end });
  }

  const buckets = options.bucketMode === null ? null : makeBuckets(range.start, range.end, options.bucketMode);
  const bucketMap = buckets === null ? null : new Map(buckets.map((bucket) => [bucket.key, bucket]));
  const deviceIntervals = {};
  const intervals = [];
  const categoryIntervals = {};
  const categoryDeviceIntervals = {};
  const appIntervals = {};
  const bucketIntervals = new Map();
  const bucketCategoryIntervals = new Map();
  const bucketLateIntervals = new Map();
  const lateIntervals = [];
  const appAgg = new Map();
  const activeDays = new Set();
  const lateDaySet = new Set();
  const sleepMinutes = parseSleepMinutes(standards.sleepStart);
  const topStudy = [];
  const topWork = [];
  let studyCount = 0;
  let workCount = 0;

  for (const segment of segments) {
    const device = String(segment.device_id ?? 'pc');
    const category = String(segment.category ?? 'uncategorized');
    const app = String(segment.app ?? '');
    const isAndroid = String(segment.source ?? '') === 'android' || device !== 'pc';
    const title = String(segment.title ?? '').trim();
    const fallbackName = isAndroid ? (APP_NAMES[app] ?? app) : app;
    const name = isAndroid && title && title !== app && !title.includes('.') ? title : (fallbackName || '(未知应用)');
    const duration = segment.end_ms - segment.start_ms;

    const appEntry = appAgg.get(app) ?? { app, name, categoryIntervals: {} };
    if (appEntry.name === app && name !== app) appEntry.name = name;
    appAgg.set(app, appEntry);

    if (options.detail) {
      if (category === 'study') studyCount += 1;
      if (category === 'work') workCount += 1;
      const item = {
        id: String(segment.id),
        start: segment.start_ms,
        end: segment.end_ms,
        durationMs: duration,
        app,
        name,
        title,
        deviceId: device,
        source: String(segment.source ?? ''),
        category,
      };
      if (category === 'study') topStudy.push(item);
      if (category === 'work') topWork.push(item);
    }

    let cursor = segment.start_ms;
    while (cursor < segment.end_ms) {
      const cursorDate = new Date(cursor);
      const dayStart = new Date(cursorDate.getFullYear(), cursorDate.getMonth(), cursorDate.getDate()).getTime();
      const dayEnd = new Date(cursorDate.getFullYear(), cursorDate.getMonth(), cursorDate.getDate() + 1).getTime();
      const pieceEnd = Math.min(segment.end_ms, dayEnd);
      const dayKey = localDateKey(cursor);
      activeDays.add(dayKey);

      pushInterval(categoryIntervals, category, cursor, pieceEnd);
      categoryDeviceIntervals[device] ??= {};
      pushInterval(categoryDeviceIntervals[device], category, cursor, pieceEnd);
      pushInterval(appIntervals, app, cursor, pieceEnd);
      pushInterval(appEntry.categoryIntervals, category, cursor, pieceEnd);
      deviceIntervals[device] ??= [];
      deviceIntervals[device].push([cursor, pieceEnd]);
      intervals.push([cursor, pieceEnd]);

      const lateStart = dayStart + sleepMinutes * 60_000;
      const lateFrom = Math.max(cursor, lateStart);
      const lateTo = Math.min(pieceEnd, dayEnd);
      const lateOverlap = lateTo > lateFrom ? lateTo - lateFrom : 0;
      if (lateOverlap > 0) {
        lateIntervals.push([lateFrom, lateTo]);
        lateDaySet.add(dayKey);
      }

      if (bucketMap !== null) {
        const key = options.bucketMode === 'month'
          ? `${cursorDate.getFullYear()}-${String(cursorDate.getMonth() + 1).padStart(2, '0')}`
          : dayKey;
        const bucket = bucketMap.get(key);
        if (bucket !== undefined) {
          const list = bucketIntervals.get(key);
          if (list === undefined) bucketIntervals.set(key, [[cursor, pieceEnd]]);
          else list.push([cursor, pieceEnd]);
          const categoryMap = bucketCategoryIntervals.get(key);
          if (categoryMap === undefined) {
            bucketCategoryIntervals.set(key, { [category]: [[cursor, pieceEnd]] });
          } else {
            pushInterval(categoryMap, category, cursor, pieceEnd);
          }
          if (lateOverlap > 0) {
            const lateList = bucketLateIntervals.get(key);
            if (lateList === undefined) bucketLateIntervals.set(key, [[lateFrom, lateTo]]);
            else lateList.push([lateFrom, lateTo]);
          }
        }
      }
      cursor = pieceEnd;
    }
  }

  const deviceMs = {};
  let totalDeviceMs = 0;
  for (const [device, list] of Object.entries(deviceIntervals)) {
    const ms = unionLength(list);
    deviceMs[device] = ms;
    totalDeviceMs += ms;
  }
  const unionMs = unionLength(intervals);

  const categoryMs = {};
  for (const [category, list] of Object.entries(categoryIntervals)) {
    categoryMs[category] = unionLength(list);
  }
  const categoryByDevice = {};
  for (const [device, categories] of Object.entries(categoryDeviceIntervals)) {
    categoryByDevice[device] = {};
    for (const [category, list] of Object.entries(categories)) {
      categoryByDevice[device][category] = unionLength(list);
    }
  }

  const apps = [...appAgg.values()].map((entry) => {
    const ms = unionLength(appIntervals[entry.app] ?? []);
    const category = Object.entries(entry.categoryIntervals)
      .map(([key, list]) => [key, unionLength(list)])
      .sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'uncategorized';
    return { app: entry.app, name: entry.name, ms, category };
  }).sort((a, b) => b.ms - a.ms);

  if (buckets !== null) {
    for (const bucket of buckets) {
      bucket.ms = unionLength(bucketIntervals.get(bucket.key) ?? []);
      const categories = bucketCategoryIntervals.get(bucket.key) ?? {};
      for (const [category, list] of Object.entries(categories)) {
        bucket.categoryMs[category] = unionLength(list);
      }
      bucket.studyMs = bucket.categoryMs.study ?? 0;
      bucket.workMs = bucket.categoryMs.work ?? 0;
      bucket.entertainmentMs = bucket.categoryMs.entertainment ?? 0;
      bucket.lateMs = unionLength(bucketLateIntervals.get(bucket.key) ?? []);
    }
  }

  topStudy.sort((a, b) => b.start - a.start);
  topWork.sort((a, b) => b.start - a.start);
  const lateMs = unionLength(lateIntervals);

  return {
    totalDeviceMs,
    unionMs,
    parallelMs: Math.max(0, totalDeviceMs - unionMs),
    untrackedMs: Math.max(0, (range.end - range.start) - unionMs),
    categoryMs,
    categoryByDevice,
    deviceMs,
    apps,
    buckets,
    topStudy: topStudy.slice(0, 500),
    topWork: topWork.slice(0, 500),
    studyCount,
    workCount,
    activeDays: activeDays.size,
    segmentCount: segments.length,
    lateMs,
    lateDays: lateDaySet.size,
  };
}

function pushInterval(map, key, start, end) {
  (map[key] ??= []).push([start, end]);
}

function makeBuckets(start, end, mode) {
  const buckets = [];
  if (mode === 'month') {
    const first = new Date(start);
    const year = first.getFullYear();
    for (let month = 0; month < 12; month += 1) {
      const bucketStart = new Date(year, month, 1).getTime();
      const bucketEnd = new Date(year, month + 1, 1).getTime();
      buckets.push({
        key: `${year}-${String(month + 1).padStart(2, '0')}`,
        label: `${month + 1}月`,
        start: bucketStart,
        end: bucketEnd,
        ms: 0,
        categoryMs: {},
        studyMs: 0,
        workMs: 0,
        entertainmentMs: 0,
        lateMs: 0,
      });
    }
    return buckets;
  }

  let cursor = start;
  while (cursor < end) {
    const date = new Date(cursor);
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime();
    const dayEnd = Math.min(next, end);
    buckets.push({
      key: localDateKey(cursor),
      label: `${date.getMonth() + 1}/${date.getDate()}`,
      start: cursor,
      end: dayEnd,
      ms: 0,
      categoryMs: {},
      studyMs: 0,
      workMs: 0,
      entertainmentMs: 0,
      lateMs: 0,
    });
    cursor = dayEnd;
  }
  return buckets;
}

function goalsFor(standards, current, elapsedDays) {
  const studyAvgMs = (current.categoryMs.study ?? 0) / elapsedDays;
  const workAvgMs = (current.categoryMs.work ?? 0) / elapsedDays;
  const entertainmentAvgMs = (current.categoryMs.entertainment ?? 0) / elapsedDays;
  const studyTargetMs = standards.studyMinutes * 60_000;
  const workTargetMs = standards.workMinutes * 60_000;
  const entertainmentMaxMs = standards.entertainmentMaxMinutes * 60_000;
  return {
    studyMinutes: standards.studyMinutes,
    workMinutes: standards.workMinutes,
    entertainmentMaxMinutes: standards.entertainmentMaxMinutes,
    sleepStart: standards.sleepStart,
    focus: standards.focus,
    study: {
      avgMs: studyAvgMs,
      targetMs: studyTargetMs,
      percent: studyTargetMs > 0 ? (studyAvgMs / studyTargetMs) * 100 : 0,
    },
    work: {
      avgMs: workAvgMs,
      targetMs: workTargetMs,
      percent: workTargetMs > 0 ? (workAvgMs / workTargetMs) * 100 : 0,
    },
    entertainment: {
      avgMs: entertainmentAvgMs,
      maxMs: entertainmentMaxMs,
      percent: entertainmentMaxMs > 0 ? (entertainmentAvgMs / entertainmentMaxMs) * 100 : 0,
      over: entertainmentMaxMs > 0 && entertainmentAvgMs > entertainmentMaxMs,
    },
    late: {
      ms: current.lateMs,
      days: current.lateDays,
      sleepStart: standards.sleepStart,
    },
  };
}

function rangeFor(period, anchor) {
  const date = parseDate(anchor ?? localDateKey(Date.now()));
  if (date === null) return null;
  if (period === 'week') {
    const dayOfWeek = (date.getDay() + 6) % 7;
    const startDate = addDays(date, -dayOfWeek);
    const endDate = addDays(startDate, 7);
    const prevStartDate = addDays(startDate, -7);
    return {
      start: startDate.getTime(),
      end: endDate.getTime(),
      prevStart: prevStartDate.getTime(),
      prevEnd: startDate.getTime(),
      label: `${shortDate(startDate)} - ${shortDate(addDays(endDate, -1))}`,
      prevLabel: `${shortDate(prevStartDate)} - ${shortDate(addDays(startDate, -1))}`,
      anchor: localDateKey(startDate.getTime()),
    };
  }
  if (period === 'month') {
    const year = date.getFullYear();
    const month = date.getMonth();
    const startDate = new Date(year, month, 1);
    const endDate = new Date(year, month + 1, 1);
    const prevStartDate = new Date(year, month - 1, 1);
    return {
      start: startDate.getTime(),
      end: endDate.getTime(),
      prevStart: prevStartDate.getTime(),
      prevEnd: startDate.getTime(),
      label: `${year}年${month + 1}月`,
      prevLabel: `${prevStartDate.getFullYear()}年${prevStartDate.getMonth() + 1}月`,
      anchor: localDateKey(startDate.getTime()),
    };
  }
  if (period === 'year') {
    const year = date.getFullYear();
    const startDate = new Date(year, 0, 1);
    const endDate = new Date(year + 1, 0, 1);
    return {
      start: startDate.getTime(),
      end: endDate.getTime(),
      prevStart: new Date(year - 1, 0, 1).getTime(),
      prevEnd: startDate.getTime(),
      label: `${year}年`,
      prevLabel: `${year - 1}年`,
      anchor: localDateKey(startDate.getTime()),
    };
  }
  return null;
}

export function periodRange(period, anchor) {
  return rangeFor(period, anchor);
}

function parseDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? ''));
  if (match === null) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(date.getTime())) return null;
  if (date.getFullYear() !== Number(match[1]) || date.getMonth() !== Number(match[2]) - 1 || date.getDate() !== Number(match[3])) return null;
  return date;
}

function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function shortDate(date) {
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

function localDateKey(value) {
  const date = value instanceof Date ? value : new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function parseSleepMinutes(value) {
  const [hours, minutes] = String(value ?? '23:30').split(':').map(Number);
  return Math.max(0, Math.min(1439, (Number.isFinite(hours) ? hours : 23) * 60 + (Number.isFinite(minutes) ? minutes : 30)));
}

function deltaPct(current, previous) {
  if (previous > 0) return ((current - previous) / previous) * 100;
  return current > 0 ? null : 0;
}

function unionLength(intervals) {
  if (intervals.length === 0) return 0;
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

export { CATEGORIES };
