window.__ModuleLoader__.load({
  id: '@local/dsh-timetrack',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useCallback, useEffect, useMemo, useRef, useState } = React;

    const API = 'http://127.0.0.1:43110';
    const NS = 'timetrack';
    const PANEL_ID = 'timetrack';

    const CATEGORY_LABELS = {
      work: '工作',
      study: '学习',
      entertainment: '娱乐',
      life: '生活',
      sleep: '睡眠',
      away: '离开',
      uncategorized: '其他',
    };
    const CATEGORY_COLORS = {
      work: '#3b82f6',
      study: '#8b5cf6',
      entertainment: '#f59e0b',
      life: '#10b981',
      sleep: '#64748b',
      away: '#94a3b8',
      uncategorized: '#cbd5e1',
    };
    const CHIP = {
      work: ['#EFF6FF', '#2563EB'],
      study: ['#F5F3FF', '#7C3AED'],
      entertainment: ['#FFFBEB', '#B45309'],
      life: ['#ECFDF5', '#047857'],
      sleep: ['#F1F5F9', '#475569'],
      away: ['#F1F5F9', '#64748B'],
      uncategorized: ['#F8FAFC', '#64748B'],
    };
    const DEVICE_LABELS = { pc: 'PC', phone: '手机', tablet: '平板' };
    const ANDROID_APP_LABELS = {
      'com.tencent.mm': '微信',
      'com.tencent.mobileqq': 'QQ',
      'tv.danmaku.bili': '哔哩哔哩',
      'com.deepseek.chat': 'DeepSeek',
      'com.local.deadline': 'Deadline',
      'com.dragon.read': '番茄免费小说',
      'com.chaoxing.mobile': '学习通',
      'com.ygkj.chelaile.standard': '车来了',
      'com.hihonor.wallet': '荣耀钱包',
      'com.xunmeng.pinduoduo': '拼多多',
      'com.android.packageinstaller': '软件包安装程序',
      'com.hihonor.camera': '相机',
      'com.hihonor.deskclock': '时钟',
      'com.netease.cloudmusic': '网易云音乐',
      'com.hihonor.coauthservice': '安全认证服务',
      'com.tencent.tmgp.sgame': '王者荣耀',
      'com.tencent.tmgp.pubgmhd': '和平精英',
      'com.hypergryph.arknights': '明日方舟',
      'com.orion.notein': 'Notein',
      'com.ss.android.ugc.aweme': '抖音',
      'com.tencent.qqlive': '腾讯视频',
      'com.youku.phone': '优酷',
      'com.eg.android.AlipayGphone': '支付宝',
      'com.taobao.taobao': '淘宝',
      'com.jingdong.app.mall': '京东',
      'com.sina.weibo': '微博',
      'com.zhihu.android': '知乎',
      'com.xingin.xhs': '小红书',
      'cn.wps.moffice_eng': 'WPS Office',
      'com.microsoft.office.word': 'Word',
      'com.tencent.wework': '企业微信',
      'com.tencent.mtt': 'QQ 浏览器',
      'com.tencent.qqmusic': 'QQ 音乐',
      'com.microsoft.emmx': 'Edge',
      'com.android.chrome': 'Chrome',
      'com.android.settings': '设置',
      'com.hihonor.health': '运动健康',
      'com.hihonor.appmarket': '应用市场',
      'com.hihonor.notepad': '备忘录',
      'com.hihonor.calendar': '日历',
      'com.hihonor.email': '电子邮件',
      'com.hihonor.contacts': '联系人',
      'com.hihonor.mms': '信息',
      'com.hihonor.dialer': '电话',
      'com.hihonor.filemanager': '文件管理',
      'com.hihonor.systemmanager': '系统管家',
    };

    function appDisplayName(segment) {
      const raw = segment.app || '';
      if (segment.deviceId !== 'pc' || segment.source === 'android') {
        const mapped = ANDROID_APP_LABELS[raw];
        if (mapped) return mapped;
        const title = (segment.title || '').trim();
        if (title && title !== raw && !title.includes('.')) return title;
      }
      return raw || '(未知应用)';
    }

    function segmentSecondary(segment) {
      if (segment.deviceId === 'pc') return segment.title || '—';
      if (segment.deviceId === 'tablet') return '平板应用';
      return '手机应用';
    }
    const RULE_TYPES = { app: '应用', domain: '域名', title: '标题', url: 'URL' };
    const MODES = [
      ['rules', '纯本地规则', '按应用、域名、标题规则判断，完全离线'],
      ['hybrid', '规则 + 模型', '只对未分类或低置信度的段调用模型'],
      ['manual', '仅手动', '只有点某段的 AI 分类时才发送一次'],
    ];
    const FOCUS_LABELS = { study: '更看重学习', work: '更看重工作', balance: '平衡' };
    const PARTICIPATION = [
      ['conservative', '保守', '只处理未分类/低置信度'],
      ['balanced', '平衡', '应用级规则也交模型复核，可覆盖'],
      ['aggressive', '积极', '所有新段都复核，调用更多'],
    ];
    const zh = { panel: '时间统计', title: '时间统计' };
    const en = { panel: 'Time tracking', title: 'Time tracking' };

    const S = {
      page: {
        boxSizing: 'border-box',
        width: '100%',
        maxWidth: 1220,
        margin: '0 auto',
        padding: '20px 24px 40px',
        color: 'var(--dsw-alias-text-primary, #1f2329)',
        fontFamily: 'inherit',
        fontSize: 13,
      },
      header: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
      h1: { fontSize: 24, fontWeight: 600, margin: 0 },
      muted: { color: 'var(--dsw-alias-text-secondary, #6b7280)', fontSize: 12 },
      tiny: { color: 'var(--dsw-alias-text-secondary, #6b7280)', fontSize: 11 },
      card: {
        background: 'var(--dsw-alias-bg-elevated, #ffffff)',
        border: '1px solid var(--dsw-alias-border-secondary, #e5e7eb)',
        borderRadius: 12,
        padding: '14px 16px',
      },
      row: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
      dot: { width: 8, height: 8, borderRadius: 4, display: 'inline-block', flex: '0 0 auto' },
      tabs: { display: 'flex', gap: 4, marginTop: 12, padding: 3, background: '#F3F4F6', borderRadius: 9, width: 'fit-content' },
      tab: { border: 'none', background: 'transparent', color: '#6B7280', fontSize: 12, padding: '6px 14px', borderRadius: 7, cursor: 'pointer' },
      tabActive: { border: '1px solid #E5E7EB', background: '#FFFFFF', color: '#1F2329', fontSize: 12, padding: '5px 13px', borderRadius: 7, cursor: 'pointer', fontWeight: 600 },
      stats: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginTop: 12 },
      stat: { background: '#FFFFFF', border: '1px solid #E5E7EB', borderRadius: 10, padding: '11px 13px', display: 'flex', flexDirection: 'column', gap: 3 },
      statLabel: { fontSize: 10, color: '#6B7280' },
      statValue: { fontSize: 23, fontWeight: 600, fontVariantNumeric: 'tabular-nums' },
      statSub: { fontSize: 10, color: '#6B7280' },
      total: { fontSize: 32, fontWeight: 600, fontVariantNumeric: 'tabular-nums' },
      timeline: { position: 'relative', height: 40, background: '#EEF1F5', borderRadius: 8, overflow: 'hidden' },
      ticks: { position: 'relative', height: 16, marginTop: 2 },
      tick: { position: 'absolute', top: 0, transform: 'translateX(-50%)', fontSize: 9, color: '#6B7280' },
      legend: { display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 8 },
      legendItem: { display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: '#4B5563' },
      body: { display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap', marginTop: 12 },
      detail: { flex: '1 1 560px', minWidth: 0 },
      rail: { width: 300, flex: '0 0 300px', display: 'flex', flexDirection: 'column', gap: 12 },
      list: { display: 'flex', flexDirection: 'column', marginTop: 7, maxHeight: 430, overflow: 'auto' },
      item: { display: 'grid', gridTemplateColumns: '110px 92px minmax(0, 1fr) 168px', gap: 10, alignItems: 'center', padding: '7px 2px', borderBottom: '1px solid #F3F4F6' },
      mono: { fontVariantNumeric: 'tabular-nums', fontSize: 11 },
      title: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 11 },
      url: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 10, color: '#9CA3AF' },
      select: { fontSize: 11, padding: '3px 5px', borderRadius: 6, border: '1px solid #D1D5DB', background: '#FFFFFF', color: '#1F2329', maxWidth: 104 },
      button: { fontSize: 11, padding: '5px 9px', borderRadius: 7, border: '1px solid #D1D5DB', background: '#FFFFFF', color: '#374151', cursor: 'pointer' },
      primary: { fontSize: 11, padding: '5px 10px', borderRadius: 7, border: '1px solid #2563EB', background: '#2563EB', color: '#FFFFFF', cursor: 'pointer' },
      error: { color: '#B91C1C', fontSize: 12 },
      barRow: { display: 'grid', gridTemplateColumns: '54px minmax(0, 1fr) 66px', gap: 8, alignItems: 'center', marginTop: 7 },
      barTrack: { height: 6, background: '#EEF1F5', borderRadius: 3, overflow: 'hidden' },
      laneRow: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 },
      laneLabel: { width: 74, flex: '0 0 74px', display: 'flex', flexDirection: 'column', gap: 1 },
      laneTrack: { position: 'relative', flex: '1 1 auto', height: 28, background: '#EEF1F5', borderRadius: 6, overflow: 'hidden' },
      empty: { position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, color: '#94A3B8' },
      ruleRow: { display: 'grid', gridTemplateColumns: '44px minmax(0, 1fr) 64px 88px', gap: 8, alignItems: 'center', padding: '7px 2px', borderBottom: '1px solid #F3F4F6' },
      input: { fontSize: 11, padding: '5px 7px', borderRadius: 6, border: '1px solid #D1D5DB', background: '#FFFFFF', color: '#1F2329' },
      switch: { width: 36, height: 20, borderRadius: 10, background: '#E5E7EB', position: 'relative', cursor: 'pointer', flex: '0 0 auto' },
      switchOn: { width: 36, height: 20, borderRadius: 10, background: '#2563EB', position: 'relative', cursor: 'pointer', flex: '0 0 auto' },
      knob: { position: 'absolute', top: 2, left: 2, width: 16, height: 16, borderRadius: 8, background: '#FFFFFF' },
      knobOn: { position: 'absolute', top: 2, left: 18, width: 16, height: 16, borderRadius: 8, background: '#FFFFFF' },
    };

    function Icon({ size = 16 }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': true,
      },
        h('circle', { cx: 12, cy: 12, r: 8.5 }),
        h('path', { d: 'M12 7.5v5l3 1.8' }),
      );
    }

    function localDateString(date = new Date()) {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }

    function clock(ms, withSeconds = false) {
      const date = new Date(ms);
      const base = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
      return withSeconds ? `${base}:${String(date.getSeconds()).padStart(2, '0')}` : base;
    }

    function range(segment) {
      const short = segment.end - segment.start < 60000;
      return `${clock(segment.start, short)}–${clock(segment.end, short)}`;
    }

    function duration(ms) {
      if (!Number.isFinite(ms) || ms <= 0) return '0 分钟';
      if (ms < 60000) return `${Math.max(1, Math.round(ms / 1000))} 秒`;
      const minutes = Math.round(ms / 60000);
      const hours = Math.floor(minutes / 60);
      const rest = minutes % 60;
      if (hours === 0) return `${rest} 分钟`;
      if (rest === 0) return `${hours} 小时`;
      return `${hours} 小时 ${rest} 分`;
    }

    function percent(ms, total) {
      if (!Number.isFinite(ms) || !Number.isFinite(total) || total <= 0) return '0%';
      return `${Math.max(0, Math.min(100, (ms / total) * 100)).toFixed(1)}%`;
    }

    function compactDuration(ms) {
      if (!Number.isFinite(ms) || ms <= 0) return '0';
      if (ms < 60000) return `${Math.max(1, Math.round(ms / 1000))}s`;
      const minutes = Math.round(ms / 60000);
      if (minutes < 60) return `${minutes}m`;
      const hours = Math.floor(minutes / 60);
      const rest = minutes % 60;
      return rest === 0 ? `${hours}h` : `${hours}h${rest}m`;
    }

    function formatTokens(value) {
      const count = Number(value) || 0;
      if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(2)}M`;
      if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
      return String(count);
    }

    function formatCost(value) {
      const cost = Number(value) || 0;
      if (cost === 0) return '¥0.0000';
      if (cost < 0.01) return `¥${cost.toFixed(4)}`;
      if (cost < 1) return `¥${cost.toFixed(3)}`;
      return `¥${cost.toFixed(2)}`;
    }

    function host(url) {
      if (!url) return '';
      try {
        return new URL(url).hostname;
      } catch {
        return url;
      }
    }

    async function api(path, options = {}) {
      const response = await fetch(`${API}${path}`, {
        cache: 'no-store',
        ...options,
        headers: {
          ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
          ...(options.headers ?? {}),
        },
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? `HTTP ${response.status}`);
      return payload;
    }

    function HoverDetail({ segment, hint = '把鼠标移到时间块上查看详情' }) {
      if (segment === null || segment === undefined) {
        return h('div', { style: { ...S.tiny, marginTop: 8, minHeight: 54, display: 'flex', alignItems: 'center' } }, hint);
      }
      return h('div', {
        style: {
          ...S.card,
          marginTop: 8,
          minHeight: 54,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '8px 12px',
          borderColor: '#D1D5DB',
        },
      },
        h('div', { style: { width: 6, alignSelf: 'stretch', borderRadius: 3, background: CATEGORY_COLORS[segment.category] ?? '#94A3B8' } }),
        h('div', { style: { flex: 1, minWidth: 0 } },
          h('div', { style: { display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' } },
            h('span', { style: { fontSize: 16, fontWeight: 600 } }, range(segment)),
            h('span', { style: S.tiny }, duration(segment.durationMs)),
            h(CategoryChip, { category: segment.category }),
          ),
          h('div', { title: segment.app, style: { fontSize: 12, fontWeight: 500, marginTop: 1, ...S.title } }, appDisplayName(segment)),
          h('div', { style: { ...S.tiny, ...S.title } }, segmentSecondary(segment)),
          segment.url ? h('div', { style: S.url }, segment.url) : null,
        ),
        h('div', { style: { ...S.tiny, textAlign: 'right', flex: '0 0 auto' } }, segment.edited ? '人工' : '自动'),
      );
    }

    function Timeline({ segments, dayStart, dayEnd, now }) {
      const [hovered, setHovered] = useState(null);
      const total = Math.max(1, dayEnd - dayStart);
      const ticks = [];
      for (let hour = 0; hour <= 24; hour += 3) {
        ticks.push(h('span', { key: hour, style: { ...S.tick, left: `${(hour / 24) * 100}%` } }, `${String(hour).padStart(2, '0')}:00`));
      }
      return h('div', null,
        h('div', { style: { position: 'relative', padding: '4px 0' } },
          h('div', { style: { ...S.timeline, overflow: 'visible' } },
            segments.map((segment) => {
              const hover = hovered?.id === segment.id;
              return h('div', {
                key: segment.id,
                title: `${range(segment)}  ${appDisplayName(segment)}  ${segmentSecondary(segment)}`,
                onMouseEnter: () => setHovered(segment),
                onMouseLeave: () => setHovered(null),
                style: {
                  position: 'absolute',
                  left: `${Math.min(((segment.start - dayStart) / total) * 100, 99.9)}%`,
                  width: `${Math.max(((segment.end - segment.start) / total) * 100, 0.06)}%`,
                  minWidth: 2,
                  top: hover ? -4 : 0,
                  bottom: hover ? -4 : 0,
                  zIndex: hover ? 6 : 1,
                  background: CATEGORY_COLORS[segment.category] ?? CATEGORY_COLORS.uncategorized,
                  opacity: segment.open ? 0.72 : 1,
                  borderRight: '1px solid rgba(255,255,255,0.35)',
                  outline: hover ? '2px solid #111827' : 'none',
                  outlineOffset: -1,
                  filter: hover ? 'brightness(1.12) saturate(1.1)' : 'none',
                  boxShadow: hover ? '0 4px 10px rgba(15,23,42,0.25)' : 'none',
                  cursor: 'pointer',
                  transition: 'top 100ms ease, bottom 100ms ease, filter 100ms ease, box-shadow 100ms ease',
                },
              }, h('span', { style: { position: 'absolute', left: -3, right: -3, top: -6, bottom: -6 } }));
            }),
            now !== null && now >= dayStart && now <= dayEnd
              ? h('div', { style: { position: 'absolute', left: `${((now - dayStart) / total) * 100}%`, top: 0, bottom: 0, width: 1.5, background: '#111827', opacity: 0.55 } })
              : null,
          ),
          h('div', { style: S.ticks }, ticks),
        ),
        h(HoverDetail, { segment: hovered }),
      );
    }

    function CategoryLegend({ categoryMs }) {
      const entries = Object.entries(categoryMs ?? {}).filter(([, ms]) => ms > 0).sort((a, b) => b[1] - a[1]);
      if (entries.length === 0) return h('div', { style: S.tiny }, '还没有分类数据。');
      return h('div', { style: S.legend },
        entries.map(([category, ms]) => h('span', { key: category, style: S.legendItem },
          h('span', { style: { ...S.dot, background: CATEGORY_COLORS[category] ?? '#94A3B8' } }),
          `${CATEGORY_LABELS[category] ?? category} ${duration(ms)}`,
        )),
      );
    }

    function CategoryBars({ categoryMs, dayMs }) {
      const entries = Object.entries(categoryMs ?? {}).sort((a, b) => b[1] - a[1]);
      if (entries.length === 0) return h('div', { style: S.tiny }, '暂无数据。');
      return h('div', null, entries.map(([category, ms]) => h('div', { key: category, style: { marginTop: 8 } },
        h('div', { style: { ...S.row, justifyContent: 'space-between', gap: 4 } },
          h('span', { style: { fontSize: 11, color: '#4B5563' } }, CATEGORY_LABELS[category] ?? category),
          h('span', { style: { ...S.mono, color: '#374151' } }, duration(ms)),
        ),
        h('div', { style: { ...S.barTrack, marginTop: 4 } },
          h('div', { style: { height: '100%', width: percent(ms, dayMs), background: CATEGORY_COLORS[category] ?? '#94A3B8' } }),
        ),
      )));
    }

    function CategoryChip({ category }) {
      const [bg, fg] = CHIP[category] ?? CHIP.uncategorized;
      return h('span', { style: { background: bg, color: fg, fontSize: 10, padding: '2px 6px', borderRadius: 5, whiteSpace: 'nowrap' } }, CATEGORY_LABELS[category] ?? category);
    }

    function SegmentList({ segments, settings, onReclassify, onAI, busy }) {
      const [limit, setLimit] = useState(200);
      const visible = segments.slice(Math.max(0, segments.length - limit)).reverse();
      return h('div', { style: S.list },
        visible.map((segment) => h('div', { key: segment.id, style: S.item },
          h('span', { style: { ...S.mono, color: '#6B7280' } }, range(segment)),
          h('span', { style: { display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 } },
            h('span', { style: { ...S.dot, background: CATEGORY_COLORS[segment.category] ?? '#94A3B8' } }),
            h('span', { title: segment.app, style: { ...S.tiny, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, appDisplayName(segment)),
          ),
          h('div', { style: { minWidth: 0 } },
            h('div', { title: segment.title, style: S.title }, segmentSecondary(segment)),
            segment.url ? h('div', { title: segment.url, style: S.url }, host(segment.url)) : null,
          ),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'flex-end' } },
            h('select', {
              value: segment.category,
              style: S.select,
              disabled: busy,
              onChange: (event) => onReclassify(segment.id, event.target.value),
            }, Object.keys(CATEGORY_LABELS).map((key) => h('option', { key, value: key }, CATEGORY_LABELS[key]))),
            segment.category === 'uncategorized' && settings?.llmEnabled && settings?.modelAvailable
              ? h('button', { type: 'button', style: S.button, disabled: busy, onClick: () => onAI(segment.id) }, 'AI')
              : null,
          ),
        )),
        segments.length > limit
          ? h('div', { style: { ...S.row, justifyContent: 'center', marginTop: 8 } },
            h('button', {
              type: 'button',
              style: S.button,
              onClick: () => setLimit((current) => current + 200),
            }, `显示更早的 ${Math.min(200, segments.length - limit)} 段（共 ${segments.length} 段）`),
          )
          : null,
      );
    }

    function Stat({ label, value, sub, color }) {
      return h('div', { style: S.stat },
        h('span', { style: S.statLabel }, label),
        h('span', { style: { ...S.statValue, color: color ?? '#1F2329' } }, value),
        sub ? h('span', { style: S.statSub }, sub) : null,
      );
    }

    function decodeAIString(value) {
      try {
        return JSON.parse(`"${value}"`);
      } catch {
        return value.replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
      }
    }

    function cleanAIReply(text) {
      let raw = String(text ?? '').trim();
      if (raw === '') return '';
      raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
      if (raw.startsWith('{"reply"') || raw.includes('"reply":')) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed !== null && typeof parsed === 'object' && typeof parsed.reply === 'string') return parsed.reply;
        } catch {
          // fall through to extraction
        }
        const closed = /"reply"\s*:\s*"((?:\\.|[^"\\])*)"/.exec(raw);
        if (closed !== null) return decodeAIString(closed[1]);
        const open = /"reply"\s*:\s*"/.exec(raw);
        if (open !== null) {
          let rest = raw.slice(open.index + open[0].length);
          const proposalsAt = rest.search(/",?\s*"proposals"\s*:/);
          if (proposalsAt >= 0) rest = rest.slice(0, proposalsAt);
          rest = rest.replace(/"\s*\}?\s*$/, '');
          return decodeAIString(rest);
        }
      }
      return raw.replace(/\\n/g, '\n').replace(/\\"/g, '"');
    }

    function plainAIText(text) {
      return cleanAIReply(text)
        .replace(/\*\*(.+?)\*\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/^#{1,6}\s*/gm, '')
        .trim();
    }

    function proposalText(proposal) {
      if (proposal.kind === 'rule') {
        const name = ANDROID_APP_LABELS[proposal.pattern] ?? proposal.pattern;
        return `把「${name}」归为「${CATEGORY_LABELS[proposal.category] ?? proposal.category}」`;
      }
      if (proposal.kind === 'goal') {
        const labels = {
          studyMinutes: '学习目标',
          workMinutes: '工作目标',
          entertainmentMaxMinutes: '娱乐上限',
        };
        return `${labels[proposal.key] ?? proposal.key} → ${proposal.value} 分钟/天`;
      }
      if (proposal.kind === 'sleep') return `作息起点 → ${proposal.value}`;
      if (proposal.kind === 'focus') return `评价倾向 → ${FOCUS_LABELS[proposal.value] ?? proposal.value}`;
      return '调整标准';
    }

    function proposalIdentity(proposal) {
      if (proposal.kind === 'rule') return `rule|${proposal.type}|${proposal.pattern}|${proposal.category}`;
      if (proposal.kind === 'goal') return `goal|${proposal.key}|${proposal.value}`;
      if (proposal.kind === 'sleep') return `sleep|${proposal.value}`;
      if (proposal.kind === 'focus') return `focus|${proposal.value}`;
      return `proposal|${JSON.stringify(proposal)}`;
    }

    function SummaryTrend({ buckets, period }) {
      if (!Array.isArray(buckets) || buckets.length === 0) {
        return h('div', { style: { ...S.tiny, padding: '12px 0' } }, '还没有趋势数据。');
      }
      const max = Math.max(1, ...buckets.map((bucket) => bucket.ms));
      const categories = ['work', 'study', 'entertainment', 'life', 'sleep', 'away', 'uncategorized'];
      const showEvery = buckets.length > 15 ? 5 : 1;
      return h('div', {
        style: {
          display: 'flex',
          alignItems: 'flex-end',
          gap: buckets.length > 20 ? 2 : 6,
          height: 152,
          marginTop: 10,
        },
      },
      buckets.map((bucket, index) => {
        const categorySum = Object.values(bucket.categoryMs).reduce((sum, ms) => sum + ms, 0);
        return h('div', {
          key: bucket.key,
          style: { flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 },
        },
        h('div', {
          title: `${bucket.label}  ${duration(bucket.ms)}`,
          style: {
            width: '100%',
            maxWidth: 34,
            height: 122,
            display: 'flex',
            flexDirection: 'column-reverse',
            background: '#F3F4F6',
            borderRadius: 4,
            overflow: 'hidden',
          },
        },
        categories.map((category) => {
          const ms = bucket.categoryMs[category] ?? 0;
          if (ms <= 0 || categorySum <= 0 || bucket.ms <= 0) return null;
          const height = (bucket.ms / max) * (ms / categorySum) * 100;
          return h('div', {
            key: category,
            style: { height: `${height}%`, background: CATEGORY_COLORS[category] ?? '#94A3B8' },
          });
        })),
        h('span', { style: { fontSize: 9, color: '#6B7280', whiteSpace: 'nowrap' } },
          (period === 'year' || index % showEvery === 0 || index === buckets.length - 1) ? bucket.label : ''),
        );
      }));
    }

    function SummaryGoalBar({ label, value, target, percentValue, color, over }) {
      const width = Math.max(0, Math.min(100, Number(percentValue) || 0));
      return h('div', { style: { marginTop: 9 } },
        h('div', { style: { ...S.row, justifyContent: 'space-between' } },
          h('span', { style: { fontSize: 11, fontWeight: 500 } }, label),
          h('span', { style: S.tiny }, `${compactDuration(value)} / ${compactDuration(target)} · ${Math.round(Number(percentValue) || 0)}%`),
        ),
        h('div', { style: { ...S.barTrack, marginTop: 4 } },
          h('div', { style: { width: `${width}%`, height: '100%', background: over ? '#EF4444' : color } })),
      );
    }

    function SummaryCategoryRows({ summary }) {
      const total = Object.values(summary.categoryMs).reduce((sum, ms) => sum + ms, 0);
      const categories = ['work', 'study', 'entertainment', 'life', 'sleep', 'away', 'uncategorized'];
      const rows = categories.filter((category) => (summary.categoryMs[category] ?? 0) > 0
        || (summary.compare.category[category]?.previousMs ?? 0) > 0);
      if (rows.length === 0) return h('div', { style: { ...S.tiny, marginTop: 8 } }, '这个周期还没有分类数据。');
      rows.sort((a, b) => (summary.categoryMs[b] ?? 0) - (summary.categoryMs[a] ?? 0));
      return rows.map((category) => {
        const ms = summary.categoryMs[category] ?? 0;
        const previous = summary.compare.category[category]?.previousMs ?? 0;
        const delta = ms - previous;
        const deltaText = previous === 0
          ? (ms > 0 ? '新增' : '—')
          : `${delta >= 0 ? '+' : '-'}${compactDuration(Math.abs(delta))}`;
        return h('div', {
          key: category,
          style: { display: 'grid', gridTemplateColumns: '58px minmax(0, 1fr) 54px 64px', gap: 8, alignItems: 'center', marginTop: 7 },
        },
        h('span', { style: S.tiny }, CATEGORY_LABELS[category] ?? category),
        h('div', { style: S.barTrack },
          h('div', { style: { width: percent(ms, total), height: '100%', background: CATEGORY_COLORS[category] ?? '#94A3B8' } })),
        h('span', { style: { ...S.mono, textAlign: 'right' } }, compactDuration(ms)),
        h('span', {
          style: {
            ...S.tiny,
            textAlign: 'right',
            color: delta > 0 ? '#B45309' : delta < 0 ? '#047857' : '#6B7280',
          },
        }, deltaText),
        );
      });
    }

    function SummaryApps({ apps }) {
      if (!Array.isArray(apps) || apps.length === 0) {
        return h('div', { style: { ...S.tiny, marginTop: 8 } }, '这个周期还没有应用数据。');
      }
      const max = Math.max(1, ...apps.map((app) => app.ms));
      return apps.slice(0, 8).map((app) => {
        const name = ANDROID_APP_LABELS[app.app] ?? app.name ?? app.app ?? '(未知应用)';
        return h('div', {
          key: app.app || name,
          style: { display: 'grid', gridTemplateColumns: '86px minmax(0, 1fr) 48px 52px', gap: 8, alignItems: 'center', marginTop: 7 },
        },
        h('span', { title: app.app, style: { ...S.tiny, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, name),
        h('div', { style: S.barTrack },
          h('div', { style: { width: `${(app.ms / max) * 100}%`, height: '100%', background: CATEGORY_COLORS[app.category] ?? '#94A3B8' } })),
        h('span', { style: { ...S.mono, textAlign: 'right' } }, compactDuration(app.ms)),
        h(CategoryChip, { category: app.category }),
        );
      });
    }

    function SummaryDetails({ title, items, total }) {
      const shown = items.length;
      const countText = total !== undefined && total > shown ? `显示 ${shown} / 共 ${total} 段` : `${shown} 段`;
      const rows = items.length === 0
        ? h('div', { style: { ...S.tiny, marginTop: 6 } }, '这个周期还没有记录。')
        : h('div', {
          style: { maxHeight: 300, overflowY: 'auto', marginTop: 4, paddingRight: 3 },
        }, items.map((item) => {
          const date = new Date(item.start);
          return h('div', {
            key: item.id,
            style: { display: 'grid', gridTemplateColumns: '68px minmax(0, 1fr) 44px', gap: 8, alignItems: 'center', padding: '5px 0', borderBottom: '1px solid #F3F4F6' },
          },
          h('span', { style: S.tiny }, `${date.getMonth() + 1}/${date.getDate()} ${clock(item.start)}`),
          h('div', { style: { minWidth: 0 } },
            h('div', { style: S.title }, appDisplayName(item)),
            h('div', { style: S.url }, segmentSecondary(item)),
          ),
          h('span', { style: { ...S.mono, textAlign: 'right' } }, compactDuration(item.durationMs)),
          );
        }));
      return h('div', { style: S.card },
        h('div', { style: { ...S.row, justifyContent: 'space-between' } },
          h('span', { style: { fontSize: 12, fontWeight: 600 } }, title),
          h('span', { style: S.tiny }, `${countText}${shown > 5 ? ' · 可上下滚动' : ''}`),
        ),
        rows,
      );
    }

    function extractProposalsFromRaw(text) {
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

    function aiStateFromJob(job) {
      const reply = cleanAIReply(job.reply);
      const proposals = Array.isArray(job.proposals) && job.proposals.length > 0
        ? job.proposals
        : extractProposalsFromRaw(job.reply);
      const messages = Array.isArray(job.messages) && job.messages.length > 0
        ? job.messages
        : (reply ? [{ role: 'assistant', content: reply }] : []);
      return {
        busy: false,
        jobId: job.id,
        watch: false,
        history: messages,
        proposals,
        usage: job.usage ?? null,
        cost: Number(job.cost) || 0,
        error: job.status === 'error' ? (job.error || 'AI 生成失败') : null,
        applied: job.applied && typeof job.applied === 'object' ? job.applied : {},
        dismissed: job.dismissed && typeof job.dismissed === 'object' ? job.dismissed : {},
      };
    }

    function AIView({ today }) {
      const [period, setPeriod] = useState('week');
      const [anchor, setAnchor] = useState(today);
      const [summary, setSummary] = useState(null);
      const [loading, setLoading] = useState(false);
      const [error, setError] = useState(null);
      const [saved, setSaved] = useState('');
      const [question, setQuestion] = useState('');
      const [ai, setAi] = useState({ busy: false, jobId: null, watch: false, history: [], proposals: [], usage: null, cost: 0, error: null });
      const [applied, setApplied] = useState({});
      const [dismissed, setDismissed] = useState({});
      const [suppressed, setSuppressed] = useState({});

      const loadSummary = useCallback(async () => {
        setLoading(true);
        try {
          const payload = await api(`/api/summary?period=${period}&anchor=${anchor}`);
          if (payload.ok === false) throw new Error(payload.error ?? 'summary_failed');
          setSummary(payload);
          setError(null);
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        } finally {
          setLoading(false);
        }
      }, [period, anchor]);

      useEffect(() => { loadSummary(); }, [loadSummary]);

      useEffect(() => {
        let alive = true;
        api('/api/ai/proposals/suppressed').then((payload) => {
          if (alive) setSuppressed(payload.suppressed ?? {});
        }).catch(() => {});
        return () => { alive = false; };
      }, []);

      const suppressProposal = async (identity, state) => {
        setSuppressed((current) => ({
          ...current,
          [identity]: { state, count: (current[identity]?.count ?? 0) + 1 },
        }));
        try {
          const payload = await api('/api/ai/proposals/suppress', {
            method: 'POST',
            body: JSON.stringify({ identity, state }),
          });
          setSuppressed(payload.suppressed ?? {});
        } catch {
          // the local suppression is still kept for this page
        }
      };

      const restoreJob = async (job) => {
        const state = aiStateFromJob(job);
        setAi({
          busy: false,
          jobId: state.jobId,
          watch: false,
          history: state.history,
          proposals: state.proposals,
          usage: state.usage,
          cost: state.cost,
          error: state.error,
        });
        setApplied(state.applied);
        setDismissed(state.dismissed);

        for (let index = 0; index < state.proposals.length; index += 1) {
          const proposal = state.proposals[index];
          if (state.applied[index] === 'done') {
            void suppressProposal(proposalIdentity(proposal), 'applied');
          } else if (state.dismissed[index]) {
            void suppressProposal(proposalIdentity(proposal), 'dismissed');
          }
        }

        const ruleProposals = state.proposals
          .map((proposal, index) => ({ proposal, index }))
          .filter((entry) => entry.proposal.kind === 'rule');
        if (ruleProposals.length === 0) return;
        try {
          const payload = await api('/api/rules');
          const rules = payload.rules ?? [];
          const next = { ...state.applied };
          let changed = false;
          for (const { proposal, index } of ruleProposals) {
            const exists = rules.some((rule) => rule.type === proposal.type
              && rule.pattern === proposal.pattern
              && rule.category === proposal.category);
            if (exists) {
              next[index] = 'done';
              changed = true;
              void suppressProposal(proposalIdentity(proposal), 'applied');
            }
          }
          if (!changed) return;
          setApplied(next);
          await api(`/api/ai/jobs/${encodeURIComponent(job.id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ applied: next }),
          }).catch(() => {});
        } catch {
          // rule reconciliation is best-effort
        }
      };

      const loadLatestJob = useCallback(async () => {
        try {
          const payload = await api(`/api/ai/jobs/latest?period=${period}&anchor=${anchor}`);
          const job = payload.job;
          if (!job) return;
          if (job.status === 'running') {
            setAi({
              busy: true,
              jobId: job.id,
              watch: true,
              history: Array.isArray(job.messages) ? job.messages : [],
              proposals: Array.isArray(job.proposals) ? job.proposals : [],
              usage: job.usage ?? null,
              cost: Number(job.cost) || 0,
              error: null,
            });
            setApplied(job.applied && typeof job.applied === 'object' ? job.applied : {});
            setDismissed(job.dismissed && typeof job.dismissed === 'object' ? job.dismissed : {});
          } else {
            await restoreJob(job);
          }
        } catch {
          // a missing job is not an error
        }
      }, [period, anchor]);

      useEffect(() => { loadLatestJob(); }, [loadLatestJob]);

      useEffect(() => {
        const jobId = ai.watch ? ai.jobId : null;
        if (!jobId) return undefined;
        let alive = true;
        const tick = async () => {
          try {
            const payload = await api(`/api/ai/jobs/${encodeURIComponent(jobId)}`);
            if (!alive) return;
            if (payload.job.status === 'running') return;
            await restoreJob(payload.job);
          } catch (cause) {
            if (!alive) return;
            setAi((current) => ({
              ...current,
              busy: false,
              watch: false,
              error: cause instanceof Error ? cause.message : String(cause),
            }));
          }
        };
        const timer = setInterval(tick, 1800);
        tick();
        return () => {
          alive = false;
          clearInterval(timer);
        };
      }, [ai.watch, ai.jobId]);

      const persistJob = async (patch) => {
        const jobId = ai.jobId;
        if (!jobId) return;
        try {
          await api(`/api/ai/jobs/${encodeURIComponent(jobId)}`, {
            method: 'PATCH',
            body: JSON.stringify(patch),
          });
        } catch {
          // the result is still in memory if persistence fails
        }
      };

      const resetAI = () => {
        setAi({ busy: false, jobId: null, watch: false, history: [], proposals: [], usage: null, cost: 0, error: null });
        setApplied({});
        setDismissed({});
      };

      const changePeriod = (next) => {
        setPeriod(next);
        setAnchor(today);
        setSaved('');
        resetAI();
      };

      const shift = (direction) => {
        if (summary === null) return;
        const date = new Date(summary.rangeStart);
        let next;
        if (period === 'week') next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 7 * direction);
        else if (period === 'month') next = new Date(date.getFullYear(), date.getMonth() + direction, 1);
        else next = new Date(date.getFullYear() + direction, 0, 1);
        setAnchor(localDateString(next));
        setSaved('');
        resetAI();
      };

      const generate = async () => {
        setAi({ busy: true, jobId: null, watch: false, history: [], proposals: [], usage: null, cost: 0, error: null });
        setApplied({});
        setDismissed({});
        setSaved('');
        try {
          const payload = await api('/api/ai/jobs', {
            method: 'POST',
            body: JSON.stringify({ period, anchor }),
          });
          setAi((current) => ({ ...current, busy: true, jobId: payload.job.id, watch: true }));
        } catch (cause) {
          setAi((current) => ({
            ...current,
            busy: false,
            error: cause instanceof Error ? cause.message : String(cause),
          }));
        }
      };

      const send = async () => {
        const message = question.trim();
        if (message === '' || ai.busy) return;
        const prior = ai.history;
        setQuestion('');
        setAi((current) => ({
          ...current,
          busy: true,
          error: null,
          history: [...current.history, { role: 'user', content: message }],
        }));
        try {
          const payload = await api('/api/ai/chat', {
            method: 'POST',
            body: JSON.stringify({ period, anchor, message, history: prior }),
          });
          const nextHistory = [
            ...prior,
            { role: 'user', content: message },
            { role: 'assistant', content: cleanAIReply(payload.reply) },
          ];
          setAi((current) => ({
            ...current,
            busy: false,
            watch: false,
            history: nextHistory,
            proposals: payload.proposals ?? [],
            usage: payload.usage ?? null,
            cost: payload.cost ?? 0,
            error: null,
          }));
          setApplied({});
          setDismissed({});
          void persistJob({
            messages: nextHistory,
            proposals: payload.proposals ?? [],
            applied: {},
            dismissed: {},
            usage: payload.usage ?? null,
            cost: payload.cost ?? 0,
          });
        } catch (cause) {
          setAi((current) => ({
            ...current,
            busy: false,
            error: cause instanceof Error ? cause.message : String(cause),
          }));
        }
      };

      const applyProposal = async (proposal, index) => {
        setApplied((current) => ({ ...current, [index]: 'busy' }));
        const markApplied = (extra = {}) => {
          const next = { ...applied, [index]: 'done' };
          setApplied(next);
          setAi((current) => ({ ...current, error: null }));
          void suppressProposal(proposalIdentity(proposal), 'applied');
          void persistJob({ applied: next, ...extra });
        };
        try {
          if (proposal.kind === 'rule') {
            await api('/api/rules', {
              method: 'POST',
              body: JSON.stringify({
                type: proposal.type,
                pattern: proposal.pattern,
                category: proposal.category,
                priority: 80,
              }),
            });
            markApplied();
            setSaved('规则已添加，之后的新记录会按新规则分类');
            return;
          }
          const patch = proposal.kind === 'goal'
            ? { [proposal.key]: proposal.value }
            : proposal.kind === 'sleep'
              ? { sleepStart: proposal.value }
              : { focus: proposal.value };
          await api('/api/standards', { method: 'PUT', body: JSON.stringify(patch) });
          markApplied();
          setSaved('标准已更新');
        } catch (cause) {
          const message = cause instanceof Error ? cause.message : String(cause);
          if (proposal.kind === 'rule' && message === 'rule_exists') {
            try {
              const payload = await api('/api/rules');
              const existing = (payload.rules ?? []).find((rule) => rule.type === proposal.type && rule.pattern === proposal.pattern);
              if (existing !== undefined && existing.category === proposal.category) {
                markApplied();
                setSaved('规则已经存在，已标记为应用');
                return;
              }
              if (existing !== undefined) {
                setApplied((current) => ({ ...current, [index]: 'error' }));
                setAi((current) => ({
                  ...current,
                  error: `已有同条件规则，但类别是「${CATEGORY_LABELS[existing.category] ?? existing.category}」；请到规则页修改。`,
                }));
                return;
              }
            } catch {
              // fall through to the generic error
            }
          }
          setApplied((current) => ({ ...current, [index]: 'error' }));
          setAi((current) => ({ ...current, error: message }));
        }
      };

      const dismissProposal = (index) => {
        const next = { ...dismissed, [index]: true };
        setDismissed(next);
        setAi((current) => ({ ...current, error: null }));
        const proposal = ai.proposals[index];
        if (proposal !== undefined) void suppressProposal(proposalIdentity(proposal), 'dismissed');
        void persistJob({ dismissed: next });
      };

      const canNext = summary !== null && !summary.isCurrent;
      const empty = ai.history.length === 0 && !ai.busy;
      return h('div', { style: { width: '100%', maxWidth: 1080, margin: '0 auto', height: 'calc(100vh - 210px)', minHeight: 460, display: 'flex', flexDirection: 'column' } },
        h('div', { style: { ...S.row, justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap', marginTop: 10 } },
          h('div', null,
            h('h2', { style: { margin: 0, fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em' } }, 'AI 分析'),
            h('div', { style: { ...S.tiny, marginTop: 4, fontSize: 12 } }, '只发送聚合统计 + 应用名，不发标题、URL、正文。'),
            summary ? h('div', { style: { ...S.tiny, marginTop: 3, fontSize: 12 } }, `并集 ${duration(summary.unionMs)} · 学习 ${duration(summary.categoryMs.study ?? 0)} · 工作 ${duration(summary.categoryMs.work ?? 0)}`) : null,
          ),
          h('div', { style: { display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' } },
            h('div', { style: { display: 'flex', gap: 4, padding: 3, background: '#F3F4F6', borderRadius: 9 } },
              [['week', '周'], ['month', '月'], ['year', '年']].map(([id, label]) => h('button', {
                key: id,
                type: 'button',
                style: { ...(period === id ? S.tabActive : S.tab), fontSize: 12 },
                onClick: () => changePeriod(id),
              }, label))),
            h('button', { type: 'button', style: S.button, disabled: summary === null || loading, onClick: () => shift(-1) }, '‹'),
            h('span', { style: { fontSize: 12, fontWeight: 600, minWidth: 150, textAlign: 'center' } }, summary?.label ?? '读取中…'),
            h('button', { type: 'button', style: S.button, disabled: !canNext || loading, onClick: () => shift(1) }, '›'),
            h('button', { type: 'button', style: S.button, disabled: summary?.isCurrent === true || loading, onClick: () => { setAnchor(today); setSaved(''); resetAI(); } }, '本期'),
            h('button', { type: 'button', style: { ...S.primary, fontSize: 13, padding: '7px 14px' }, disabled: ai.busy, onClick: generate }, ai.busy ? '分析中…' : (ai.history.length > 0 ? '重新分析' : '生成分析')),
          ),
        ),
        error !== null ? h('div', { style: { ...S.error, marginTop: 10 } }, error) : null,
        h('div', { style: { ...S.card, marginTop: 12, padding: '22px 24px', flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' } },
          h('div', { style: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', paddingRight: 6 } },
          ai.error ? h('div', { style: { ...S.error, fontSize: 12, marginBottom: 12 } }, ai.error) : null,
          empty
            ? h('div', { style: { padding: '34px 8px', textAlign: 'center' } },
              h('div', { style: { fontSize: 38, lineHeight: 1, color: '#2563EB' } }, '✦'),
              h('div', { style: { fontSize: 18, fontWeight: 600, marginTop: 10 } }, '还没有分析'),
              h('div', { style: { fontSize: 14, color: '#6B7280', marginTop: 6, lineHeight: 1.7 } }, '点右上角「生成分析」，我会根据这个周期的聚合数据给出趋势、问题和可执行的调整建议。'),
              h('div', { style: { ...S.row, justifyContent: 'center', gap: 6, marginTop: 16, flexWrap: 'wrap' } },
                ['为什么娱乐偏多？', '学习时间怎么安排？', '这周最大的问题是什么？'].map((text) => h('button', {
                  key: text,
                  type: 'button',
                  style: { ...S.button, fontSize: 12 },
                  onClick: () => { setQuestion(text); },
                }, text))),
            )
            : h('div', { style: { display: 'flex', flexDirection: 'column', gap: 18 } },
              ai.history.map((entry, index) => {
                const user = entry.role === 'user';
                return h('div', {
                  key: index,
                  style: {
                    alignSelf: user ? 'flex-end' : 'stretch',
                    maxWidth: user ? '78%' : '100%',
                    padding: user ? '10px 14px' : '0',
                    borderRadius: 10,
                    background: user ? '#EFF6FF' : 'transparent',
                    border: user ? '1px solid #DBEAFE' : 'none',
                  },
                },
                h('div', { style: { fontSize: 11, color: user ? '#2563EB' : '#94A3B8', marginBottom: 4, fontWeight: 600 } }, user ? '你' : '分析'),
                h('div', { style: { fontSize: 15, lineHeight: 1.9, color: '#1F2329', whiteSpace: 'pre-wrap' } }, plainAIText(entry.content)),
                );
              }),
              ai.busy ? h('div', { style: { fontSize: 13, color: '#2563EB' } }, '后台生成中，完成后会自动更新；可以先切到别的页面。') : null,
              ai.proposals.length > 0
                ? h('div', { style: { borderTop: '1px solid #EEF1F5', paddingTop: 14 } },
                  h('div', { style: { fontSize: 13, fontWeight: 600, marginBottom: 8 } }, '建议调整'),
                  ai.proposals.map((proposal, index) => {
                    const identity = proposalIdentity(proposal);
                    if (suppressed[identity] !== undefined || dismissed[index] || applied[index] === 'done') return null;
                    return h('div', {
                      key: `${identity}-${index}`,
                      style: { border: '1px solid #E5E7EB', borderRadius: 9, padding: '12px 14px', marginTop: 8, background: '#FFFFFF' },
                    },
                    h('div', { style: { fontSize: 14, fontWeight: 600 } }, proposalText(proposal)),
                    proposal.reason ? h('div', { style: { fontSize: 12, color: '#6B7280', marginTop: 3, lineHeight: 1.6 } }, proposal.reason) : null,
                    h('div', { style: { ...S.row, marginTop: 8 } },
                      h('button', {
                        type: 'button',
                        style: { ...S.primary, fontSize: 12 },
                        disabled: ai.busy || applied[index] === 'busy',
                        onClick: () => applyProposal(proposal, index),
                      }, applied[index] === 'busy' ? '应用中…' : '应用'),
                      h('button', { type: 'button', style: { ...S.button, fontSize: 12 }, onClick: () => dismissProposal(index) }, '忽略'),
                    ));
                  }),
                )
                : null,
            ),
          ),
          h('div', { style: { flex: '0 0 auto', display: 'flex', gap: 8, marginTop: 16, alignItems: 'flex-end' } },
            h('textarea', {
              rows: 2,
              style: { ...S.input, flex: 1, fontSize: 14, lineHeight: 1.6, padding: '10px 12px', resize: 'vertical', minHeight: 48 },
              placeholder: '继续追问，例如：为什么这周娱乐这么多？',
              value: question,
              disabled: ai.busy,
              onChange: (event) => setQuestion(event.target.value),
              onKeyDown: (event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  send();
                }
              },
            }),
            h('button', { type: 'button', style: { ...S.primary, fontSize: 14, padding: '11px 20px' }, disabled: ai.busy || question.trim() === '', onClick: send }, '发送'),
          ),
          saved ? h('div', { style: { ...S.tiny, color: '#047857', marginTop: 8, fontSize: 12 } }, saved) : null,
          ai.usage ? h('div', { style: { ...S.tiny, marginTop: 8, fontSize: 11 } },
            `本次输入 ${formatTokens(ai.usage.inputTokens)} / 输出 ${formatTokens(ai.usage.outputTokens)} tokens · 估算 ${formatCost(ai.cost)}`) : null,
        ),
      );
    }

    function SummaryView({ today }) {
      const [period, setPeriod] = useState('week');
      const [anchor, setAnchor] = useState(today);
      const [summary, setSummary] = useState(null);
      const [draft, setDraft] = useState(null);
      const [error, setError] = useState(null);
      const [loading, setLoading] = useState(false);
      const [saved, setSaved] = useState('');
      const [question, setQuestion] = useState('');
      const [ai, setAi] = useState({ busy: false, jobId: null, watch: false, history: [], proposals: [], usage: null, cost: 0, error: null });
      const [applied, setApplied] = useState({});
      const [dismissed, setDismissed] = useState({});
      const [suppressed, setSuppressed] = useState({});

      useEffect(() => {
        let alive = true;
        api('/api/ai/proposals/suppressed').then((payload) => {
          if (alive) setSuppressed(payload.suppressed ?? {});
        }).catch(() => {});
        return () => { alive = false; };
      }, []);

      const suppressProposal = async (identity, state) => {
        setSuppressed((current) => ({
          ...current,
          [identity]: { state, count: (current[identity]?.count ?? 0) + 1 },
        }));
        try {
          const payload = await api('/api/ai/proposals/suppress', {
            method: 'POST',
            body: JSON.stringify({ identity, state }),
          });
          setSuppressed(payload.suppressed ?? {});
        } catch {
          // the local suppression is still kept for this page
        }
      };

      const load = useCallback(async () => {
        setLoading(true);
        try {
          const payload = await api(`/api/summary?period=${period}&anchor=${anchor}`);
          if (payload.ok === false) throw new Error(payload.error ?? 'summary_failed');
          setSummary(payload);
          setDraft(payload.standards ?? null);
          setError(null);
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        } finally {
          setLoading(false);
        }
      }, [period, anchor]);

      useEffect(() => { load(); }, [load]);

      const restoreJob = async (job) => {
        const state = aiStateFromJob(job);
        setAi({
          busy: false,
          jobId: state.jobId,
          watch: false,
          history: state.history,
          proposals: state.proposals,
          usage: state.usage,
          cost: state.cost,
          error: state.error,
        });
        setApplied(state.applied);
        setDismissed(state.dismissed);

        for (let index = 0; index < state.proposals.length; index += 1) {
          const proposal = state.proposals[index];
          if (state.applied[index] === 'done') {
            void suppressProposal(proposalIdentity(proposal), 'applied');
          } else if (state.dismissed[index]) {
            void suppressProposal(proposalIdentity(proposal), 'dismissed');
          }
        }

        const ruleProposals = state.proposals
          .map((proposal, index) => ({ proposal, index }))
          .filter((entry) => entry.proposal.kind === 'rule');
        if (ruleProposals.length === 0) return;
        try {
          const payload = await api('/api/rules');
          const rules = payload.rules ?? [];
          const next = { ...state.applied };
          let changed = false;
          for (const { proposal, index } of ruleProposals) {
            const exists = rules.some((rule) => rule.type === proposal.type
              && rule.pattern === proposal.pattern
              && rule.category === proposal.category);
            if (exists) {
              next[index] = 'done';
              changed = true;
              void suppressProposal(proposalIdentity(proposal), 'applied');
            }
          }
          if (!changed) return;
          setApplied(next);
          await api(`/api/ai/jobs/${encodeURIComponent(job.id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ applied: next }),
          }).catch(() => {});
        } catch {
          // rule reconciliation is best-effort
        }
      };

      const loadLatestJob = useCallback(async () => {
        try {
          const payload = await api(`/api/ai/jobs/latest?period=${period}&anchor=${anchor}`);
          const job = payload.job;
          if (!job) return;
          if (job.status === 'running') {
            setAi({
              busy: true,
              jobId: job.id,
              watch: true,
              history: Array.isArray(job.messages) ? job.messages : [],
              proposals: Array.isArray(job.proposals) ? job.proposals : [],
              usage: job.usage ?? null,
              cost: Number(job.cost) || 0,
              error: null,
            });
            setApplied(job.applied && typeof job.applied === 'object' ? job.applied : {});
            setDismissed(job.dismissed && typeof job.dismissed === 'object' ? job.dismissed : {});
          } else {
            restoreJob(job);
          }
        } catch {
          // a missing job is not an error
        }
      }, [period, anchor]);

      useEffect(() => { loadLatestJob(); }, [loadLatestJob]);

      useEffect(() => {
        const jobId = ai.watch ? ai.jobId : null;
        if (!jobId) return undefined;
        let alive = true;
        const tick = async () => {
          try {
            const payload = await api(`/api/ai/jobs/${encodeURIComponent(jobId)}`);
            if (!alive) return;
            if (payload.job.status === 'running') return;
            restoreJob(payload.job);
          } catch (cause) {
            if (!alive) return;
            setAi((current) => ({
              ...current,
              busy: false,
              watch: false,
              error: cause instanceof Error ? cause.message : String(cause),
            }));
          }
        };
        const timer = setInterval(tick, 1800);
        tick();
        return () => {
          alive = false;
          clearInterval(timer);
        };
      }, [ai.watch, ai.jobId]);

      const persistJob = async (patch) => {
        const jobId = ai.jobId;
        if (!jobId) return;
        try {
          await api(`/api/ai/jobs/${encodeURIComponent(jobId)}`, {
            method: 'PATCH',
            body: JSON.stringify(patch),
          });
        } catch {
          // the result is still in memory if persistence fails
        }
      };

      const resetAI = () => {
        setAi({ busy: false, jobId: null, watch: false, history: [], proposals: [], usage: null, cost: 0, error: null });
        setApplied({});
        setDismissed({});
      };

      const changePeriod = (next) => {
        setPeriod(next);
        setAnchor(today);
        setSaved('');
        resetAI();
      };

      const shift = (direction) => {
        if (summary === null) return;
        const date = new Date(summary.rangeStart);
        let next;
        if (period === 'week') next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 7 * direction);
        else if (period === 'month') next = new Date(date.getFullYear(), date.getMonth() + direction, 1);
        else next = new Date(date.getFullYear() + direction, 0, 1);
        setAnchor(localDateString(next));
        setSaved('');
        resetAI();
      };

      const generate = async () => {
        setAi({ busy: true, jobId: null, watch: false, history: [], proposals: [], usage: null, cost: 0, error: null });
        setApplied({});
        setDismissed({});
        try {
          const payload = await api('/api/ai/jobs', {
            method: 'POST',
            body: JSON.stringify({ period, anchor }),
          });
          setAi((current) => ({ ...current, busy: true, jobId: payload.job.id, watch: true }));
        } catch (cause) {
          setAi((current) => ({
            ...current,
            busy: false,
            error: cause instanceof Error ? cause.message : String(cause),
          }));
        }
      };

      const send = async () => {
        const message = question.trim();
        if (message === '' || ai.busy) return;
        const prior = ai.history;
        setQuestion('');
        setAi((current) => ({
          ...current,
          busy: true,
          error: null,
          history: [...current.history, { role: 'user', content: message }],
        }));
        try {
          const payload = await api('/api/ai/chat', {
            method: 'POST',
            body: JSON.stringify({ period, anchor, message, history: prior }),
          });
          const nextHistory = [
            ...prior,
            { role: 'user', content: message },
            { role: 'assistant', content: cleanAIReply(payload.reply) },
          ];
          setAi((current) => ({
            ...current,
            busy: false,
            watch: false,
            history: nextHistory,
            proposals: payload.proposals ?? [],
            usage: payload.usage ?? null,
            cost: payload.cost ?? 0,
            error: null,
          }));
          setApplied({});
          setDismissed({});
          void persistJob({
            messages: nextHistory,
            proposals: payload.proposals ?? [],
            applied: {},
            dismissed: {},
            usage: payload.usage ?? null,
            cost: payload.cost ?? 0,
          });
        } catch (cause) {
          setAi((current) => ({
            ...current,
            busy: false,
            error: cause instanceof Error ? cause.message : String(cause),
          }));
        }
      };

      const saveDraft = async () => {
        if (draft === null) return;
        try {
          await api('/api/standards', { method: 'PUT', body: JSON.stringify(draft) });
          setSaved('标准已保存');
          await load();
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        }
      };

      const applyProposal = async (proposal, index) => {
        setApplied((current) => ({ ...current, [index]: 'busy' }));
        const markApplied = (extra = {}) => {
          const next = { ...applied, [index]: 'done' };
          setApplied(next);
          setAi((current) => ({ ...current, error: null }));
          void suppressProposal(proposalIdentity(proposal), 'applied');
          void persistJob({ applied: next, ...extra });
        };
        try {
          if (proposal.kind === 'rule') {
            await api('/api/rules', {
              method: 'POST',
              body: JSON.stringify({
                type: proposal.type,
                pattern: proposal.pattern,
                category: proposal.category,
                priority: 80,
              }),
            });
            markApplied();
            setSaved('规则已添加，之后的新记录会按新规则分类');
            return;
          }
          const patch = proposal.kind === 'goal'
            ? { [proposal.key]: proposal.value }
            : proposal.kind === 'sleep'
              ? { sleepStart: proposal.value }
              : { focus: proposal.value };
          await api('/api/standards', { method: 'PUT', body: JSON.stringify(patch) });
          await load();
          markApplied();
          setSaved('标准已更新');
        } catch (cause) {
          const message = cause instanceof Error ? cause.message : String(cause);
          if (proposal.kind === 'rule' && message === 'rule_exists') {
            try {
              const payload = await api('/api/rules');
              const existing = (payload.rules ?? []).find((rule) => rule.type === proposal.type && rule.pattern === proposal.pattern);
              if (existing !== undefined && existing.category === proposal.category) {
                markApplied();
                setSaved('规则已经存在，已标记为应用');
                return;
              }
              if (existing !== undefined) {
                setApplied((current) => ({ ...current, [index]: 'error' }));
                setAi((current) => ({
                  ...current,
                  error: `已有同条件规则，但类别是「${CATEGORY_LABELS[existing.category] ?? existing.category}」；请到规则页修改。`,
                }));
                return;
              }
            } catch {
              // fall through to the generic error
            }
          }
          setApplied((current) => ({ ...current, [index]: 'error' }));
          setAi((current) => ({
            ...current,
            error: message,
          }));
        }
      };

      const dismissProposal = (index) => {
        const next = { ...dismissed, [index]: true };
        setDismissed(next);
        setAi((current) => ({ ...current, error: null }));
        const proposal = ai.proposals[index];
        if (proposal !== undefined) void suppressProposal(proposalIdentity(proposal), 'dismissed');
        void persistJob({ dismissed: next });
      };

      const editDraft = (key, value) => {
        setDraft((current) => (current === null ? current : { ...current, [key]: value }));
      };

      const canNext = summary !== null && !summary.isCurrent;
      return h('div', { style: { marginTop: 10 } },
        h('div', { style: { ...S.row, justifyContent: 'space-between', alignItems: 'center' } },
          h('div', { style: { display: 'flex', gap: 4, padding: 3, background: '#F3F4F6', borderRadius: 9 } },
            [['week', '周'], ['month', '月'], ['year', '年']].map(([id, label]) => h('button', {
              key: id,
              type: 'button',
              style: period === id ? S.tabActive : S.tab,
              onClick: () => changePeriod(id),
            }, label))),
          h('div', { style: { ...S.row, gap: 4 } },
            h('button', { type: 'button', style: S.button, disabled: summary === null || loading, onClick: () => shift(-1) }, '‹'),
            h('span', { style: { fontSize: 12, fontWeight: 600, minWidth: 158, textAlign: 'center' } }, summary?.label ?? '读取中…'),
            h('button', { type: 'button', style: S.button, disabled: !canNext || loading, onClick: () => shift(1) }, '›'),
            h('button', { type: 'button', style: S.button, disabled: summary?.isCurrent === true || loading, onClick: () => { setAnchor(today); setSaved(''); resetAI(); } }, '回到本期'),
          ),
        ),
        error !== null ? h('div', { style: { ...S.error, marginTop: 10 } }, error) : null,
        summary === null
          ? h('div', { style: { ...S.tiny, marginTop: 20 } }, '正在计算这个周期…')
          : h('div', null,
            h('div', { style: S.stats },
              h(Stat, { label: '总记录', value: duration(summary.unionMs), sub: `设备时长 ${duration(summary.totalDeviceMs)} · 并行 ${duration(summary.parallelMs)}` }),
              h(Stat, { label: '日均', value: duration(summary.dailyAvgMs), sub: `活跃 ${summary.activeDays} 天 · 统计 ${summary.elapsedDays} 天` }),
              h(Stat, { label: '学习', value: duration(summary.categoryMs.study ?? 0), sub: `日均 ${duration(summary.goals.study.avgMs)} · 目标 ${summary.standards.studyMinutes} 分/天`, color: '#7C3AED' }),
              h(Stat, { label: '工作', value: duration(summary.categoryMs.work ?? 0), sub: `日均 ${duration(summary.goals.work.avgMs)} · 目标 ${summary.standards.workMinutes} 分/天`, color: '#2563EB' }),
              h(Stat, { label: '娱乐', value: duration(summary.categoryMs.entertainment ?? 0), sub: `日均 ${duration(summary.goals.entertainment.avgMs)} · 上限 ${summary.standards.entertainmentMaxMinutes} 分/天`, color: summary.goals.entertainment.over ? '#B91C1C' : '#B45309' }),
            ),
            h('div', { style: { ...S.tiny, marginTop: 6 } }, '总记录按墙钟并集去重；设备时长含并行，可超过 24h/天。分类按类别去重，跨类别同时重叠的部分会分别计入。'),
            h('div', { style: { ...S.body, alignItems: 'flex-start' } },
              h('div', { style: { flex: '1 1 620px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 } },
                h('div', { style: S.card },
                  h('div', { style: { ...S.row, justifyContent: 'space-between' } },
                    h('span', { style: { fontSize: 13, fontWeight: 600 } }, period === 'year' ? '每月趋势' : '每日趋势'),
                    h('span', { style: S.tiny }, '按类别堆叠'),
                  ),
                  h(SummaryTrend, { buckets: summary.buckets, period }),
                  h('div', { style: S.legend },
                    ['work', 'study', 'entertainment', 'life', 'uncategorized'].map((category) => h('span', {
                      key: category,
                      style: S.legendItem,
                    }, h('span', { style: { ...S.dot, background: CATEGORY_COLORS[category] } }), CATEGORY_LABELS[category]))),
                ),
                h('div', { style: { display: 'flex', gap: 12, flexWrap: 'wrap' } },
                  h('div', { style: { flex: '1 1 280px', minWidth: 0 } }, h(SummaryDetails, { title: '学习明细', items: summary.topStudy, total: summary.studyCount })),
                  h('div', { style: { flex: '1 1 280px', minWidth: 0 } }, h(SummaryDetails, { title: '工作明细', items: summary.topWork, total: summary.workCount })),
                ),
                h('div', { style: S.card },
                  h('div', { style: { ...S.row, justifyContent: 'space-between' } },
                    h('span', { style: { fontSize: 13, fontWeight: 600 } }, '类别分布'),
                    h('span', { style: S.tiny }, `环比 ${summary.compare.label}`),
                  ),
                  h('div', { style: { ...S.row, padding: '6px 0 0', ...S.tiny } },
                    h('span', { style: { width: 58 } }, '类别'),
                    h('span', { style: { flex: 1 } }, '占比（类别去重）'),
                    h('span', { style: { width: 54, textAlign: 'right' } }, '本期'),
                    h('span', { style: { width: 64, textAlign: 'right' } }, '环比'),
                  ),
                  h(SummaryCategoryRows, { summary }),
                ),
                h('div', { style: S.card },
                  h('div', { style: { ...S.row, justifyContent: 'space-between' } },
                    h('span', { style: { fontSize: 13, fontWeight: 600 } }, '应用排行'),
                    h('span', { style: S.tiny }, `共 ${summary.apps.length} 个应用`),
                  ),
                  h(SummaryApps, { apps: summary.apps }),
                ),
              ),
              h('div', { style: { width: 340, flex: '0 0 340px', display: 'flex', flexDirection: 'column', gap: 12 } },
                h('div', { style: S.card },
                  h('div', { style: { ...S.row, justifyContent: 'space-between' } },
                    h('span', { style: { fontSize: 13, fontWeight: 600 } }, '目标与标准'),
                    h('span', { style: S.tiny }, '每天口径'),
                  ),
                  h(SummaryGoalBar, { label: '学习', value: summary.goals.study.avgMs, target: summary.goals.study.targetMs, percentValue: summary.goals.study.percent, color: '#7C3AED' }),
                  h(SummaryGoalBar, { label: '工作', value: summary.goals.work.avgMs, target: summary.goals.work.targetMs, percentValue: summary.goals.work.percent, color: '#2563EB' }),
                  h(SummaryGoalBar, { label: '娱乐上限', value: summary.goals.entertainment.avgMs, target: summary.goals.entertainment.maxMs, percentValue: summary.goals.entertainment.percent, color: '#F59E0B', over: summary.goals.entertainment.over }),
                  h('div', { style: { ...S.tiny, marginTop: 8 } }, `${summary.standards.sleepStart} 后活跃 ${duration(summary.lateMs)} · ${summary.lateDays} 天`),
                  draft === null ? null : h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 10 } },
                    h('label', { style: { ...S.tiny, display: 'flex', flexDirection: 'column', gap: 3 } },
                      '学习目标（分/天）',
                      h('input', { style: S.input, type: 'number', min: 0, max: 1440, step: 15, value: draft.studyMinutes, onChange: (event) => editDraft('studyMinutes', Number(event.target.value)) }),
                    ),
                    h('label', { style: { ...S.tiny, display: 'flex', flexDirection: 'column', gap: 3 } },
                      '工作目标（分/天）',
                      h('input', { style: S.input, type: 'number', min: 0, max: 1440, step: 15, value: draft.workMinutes, onChange: (event) => editDraft('workMinutes', Number(event.target.value)) }),
                    ),
                    h('label', { style: { ...S.tiny, display: 'flex', flexDirection: 'column', gap: 3 } },
                      '娱乐上限（分/天）',
                      h('input', { style: S.input, type: 'number', min: 0, max: 1440, step: 15, value: draft.entertainmentMaxMinutes, onChange: (event) => editDraft('entertainmentMaxMinutes', Number(event.target.value)) }),
                    ),
                    h('label', { style: { ...S.tiny, display: 'flex', flexDirection: 'column', gap: 3 } },
                      '作息起点',
                      h('input', { style: S.input, type: 'time', value: draft.sleepStart, onChange: (event) => editDraft('sleepStart', event.target.value) }),
                    ),
                  ),
                  draft === null ? null : h('div', { style: { ...S.row, marginTop: 8 } },
                    h('label', { style: { ...S.tiny, flex: 1, display: 'flex', flexDirection: 'column', gap: 3 } },
                      '评价倾向',
                      h('select', { style: S.input, value: draft.focus, onChange: (event) => editDraft('focus', event.target.value) },
                        Object.entries(FOCUS_LABELS).map(([value, label]) => h('option', { key: value, value }, label))),
                    ),
                    h('button', { type: 'button', style: { ...S.primary, alignSelf: 'flex-end' }, onClick: saveDraft, disabled: loading }, '保存标准'),
                  ),
                  saved ? h('div', { style: { ...S.tiny, color: '#047857', marginTop: 6 } }, saved) : null,
                ),
                h('div', { style: { ...S.card, order: -1, display: 'none' } },
                  h('div', { style: { ...S.row, justifyContent: 'space-between' } },
                    h('span', { style: { fontSize: 13, fontWeight: 600 } }, 'AI 分析'),
                    h('button', { type: 'button', style: S.primary, disabled: ai.busy, onClick: generate }, ai.busy ? '后台生成中…' : (ai.history.length > 0 ? '重新分析' : '生成分析')),
                  ),
                  h('div', { style: { ...S.tiny, marginTop: 5 } }, '只发送聚合统计 + 应用名，不发标题/URL。'),
                  ai.busy ? h('div', { style: { ...S.tiny, marginTop: 6, color: '#2563EB' } }, '已转到后台：可以先切走或关掉这个页面，完成后回来就能看到结果。') : null,
                  ai.error ? h('div', { style: { ...S.error, marginTop: 6, fontSize: 11 } }, ai.error) : null,
                  ai.history.length === 0
                    ? h('div', { style: { ...S.tiny, marginTop: 9 } }, ai.busy ? '后台生成中，完成后会自动出现在这里。' : '点「生成分析」，或直接追问：为什么这周娱乐这么多？')
                    : h('div', {
                      style: { display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 290, overflow: 'auto', marginTop: 8 },
                    },
                    ai.history.map((entry, index) => h('div', {
                      key: index,
                      style: {
                        alignSelf: entry.role === 'user' ? 'flex-end' : 'flex-start',
                        maxWidth: '94%',
                        padding: '6px 8px',
                        borderRadius: 8,
                        background: entry.role === 'user' ? '#EFF6FF' : '#F8FAFC',
                        border: '1px solid ' + (entry.role === 'user' ? '#DBEAFE' : '#EEF1F5'),
                        fontSize: 11,
                        lineHeight: 1.55,
                        whiteSpace: 'pre-wrap',
                      },
                    }, plainAIText(entry.content)))),
                  ai.proposals.map((proposal, index) => {
                    const identity = proposalIdentity(proposal);
                    if (suppressed[identity] !== undefined || dismissed[index] || applied[index] === 'done') return null;
                    return h('div', {
                      key: `${identity}-${index}`,
                      style: {
                        border: '1px solid #E5E7EB',
                        borderRadius: 8,
                        padding: '7px 8px',
                        marginTop: 6,
                        background: '#FFFFFF',
                      },
                    },
                    h('div', { style: { fontSize: 11, fontWeight: 600 } }, proposalText(proposal)),
                    proposal.reason ? h('div', { style: { ...S.tiny, marginTop: 2 } }, proposal.reason) : null,
                    h('div', { style: { ...S.row, marginTop: 5 } },
                      h('button', {
                        type: 'button',
                        style: S.primary,
                        disabled: ai.busy || applied[index] === 'busy',
                        onClick: () => applyProposal(proposal, index),
                      }, applied[index] === 'busy' ? '应用中…' : '应用'),
                      h('button', {
                        type: 'button',
                        style: S.button,
                        onClick: () => dismissProposal(index),
                      }, '忽略'),
                    ));
                  }),
                  h('div', { style: { ...S.row, marginTop: 8 } },
                    h('input', {
                      style: { ...S.input, flex: 1, minWidth: 0 },
                      placeholder: '追问，如：B站数学视频怎么算？',
                      value: question,
                      disabled: ai.busy,
                      onChange: (event) => setQuestion(event.target.value),
                      onKeyDown: (event) => {
                        if (event.key === 'Enter' && !event.shiftKey) {
                          event.preventDefault();
                          send();
                        }
                      },
                    }),
                    h('button', { type: 'button', style: S.primary, disabled: ai.busy || question.trim() === '', onClick: send }, '发送'),
                  ),
                  ai.usage ? h('div', { style: { ...S.tiny, marginTop: 6 } },
                    `本次输入 ${formatTokens(ai.usage.inputTokens)} / 输出 ${formatTokens(ai.usage.outputTokens)} · 估算 ${formatCost(ai.cost)}`) : null,
                ),
              ),
            ),
          ),
      );
    }

    function TodayView({ data, settings, now, onReclassify, onAI, busy }) {
      const [deviceId, setDeviceId] = useState('pc');
      const devices = data.devices ?? [];
      const selectedDevice = devices.find((device) => device.id === deviceId) ?? devices[0]
        ?? { id: 'pc', name: 'PC', ms: 0, connected: 1 };
      const selectedId = selectedDevice.id;
      const deviceLabel = selectedDevice.name || DEVICE_LABELS[selectedId] || selectedId;
      const segments = useMemo(
        () => data.segments.filter((segment) => segment.deviceId === selectedId),
        [data.segments, selectedId],
      );
      const deviceMs = data.deviceMs?.[selectedId] ?? selectedDevice.ms ?? 0;
      const categoryMs = data.categoryByDevice?.[selectedId] ?? {};
      const browserMs = useMemo(
        () => segments.filter((segment) => segment.source === 'browser').reduce((sum, segment) => sum + segment.durationMs, 0),
        [segments],
      );
      const studyMs = categoryMs.study ?? 0;
      const studySegments = useMemo(
        () => segments
          .filter((segment) => segment.category === 'study')
          .sort((a, b) => b.durationMs - a.durationMs)
          .slice(0, 3),
        [segments],
      );
      return h('div', null,
        h('div', { style: { display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' } },
          devices.map((device) => {
            const active = device.id === selectedId;
            return h('button', {
              key: device.id,
              type: 'button',
              onClick: () => setDeviceId(device.id),
              style: {
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: 1,
                padding: '6px 11px',
                borderRadius: 8,
                cursor: 'pointer',
                border: '1px solid ' + (active ? '#BFDBFE' : '#E5E7EB'),
                background: active ? '#EFF6FF' : '#FFFFFF',
              },
            },
            h('span', { style: { fontSize: 11, fontWeight: 600, color: active ? '#2563EB' : '#1F2329' } }, device.name || DEVICE_LABELS[device.id] || device.id),
            h('span', { style: { fontSize: 9, color: '#6B7280' } }, device.connected ? duration(device.ms) : '未连接'),
            );
          }),
        ),
        h('div', { style: { marginTop: 10 } },
          h('div', { style: { ...S.card, padding: '16px 18px' } },
            h('div', { style: { ...S.row, justifyContent: 'space-between', alignItems: 'flex-start' } },
              h('div', { style: { display: 'flex', flexDirection: 'column', gap: 2 } },
                h('span', { style: S.tiny }, `今天已记录 · ${deviceLabel}`),
                h('span', { style: S.total }, duration(deviceMs)),
                h('span', { style: S.tiny }, `占全天 ${percent(deviceMs, data.dayMs)} · ${segments.length} 段`),
                h('span', { style: { ...S.tiny, marginTop: 2 } }, `全局：并集 ${duration(data.unionMs)} · 并行 ${duration(data.parallelMs)} · 未记录 ${duration(data.untrackedMs)}`),
              ),
              h('div', { style: { ...S.row, gap: 6 } },
                h('span', { style: S.tiny }, '数据来源'),
                h('span', { style: { ...S.tiny, color: '#2563EB' } }, `浏览器 ${duration(browserMs)}`),
              ),
            ),
            h('div', { style: { marginTop: 12 } }, h(Timeline, { segments, dayStart: data.dayStart, dayEnd: data.dayEnd, now })),
            h(CategoryLegend, { categoryMs }),
          ),
        ),
        h('div', { style: S.body },
          h('div', { style: { ...S.detail, ...S.card } },
            h('div', { style: { ...S.row, justifyContent: 'space-between' } },
              h('span', { style: { fontSize: 13, fontWeight: 600 } }, `时间线明细 · ${deviceLabel}`),
              h('span', { style: S.tiny }, `共 ${segments.length} 段`),
            ),
            h('div', { style: { ...S.row, padding: '6px 2px', ...S.tiny } },
              h('span', { style: { width: 110 } }, '时间'),
              h('span', { style: { width: 92 } }, '应用'),
              h('span', { style: { flex: 1 } }, '窗口标题 / 页面'),
              h('span', { style: { width: 168, textAlign: 'right' } }, '类别'),
            ),
            segments.length === 0
              ? h('div', { style: { ...S.tiny, padding: '16px 0' } }, selectedDevice.connected ? '这个设备今天还没有记录。' : '这个设备还没有配对或同步。')
              : h(SegmentList, { segments, settings, onReclassify, onAI, busy }),
          ),
          h('div', { style: S.rail },
            h('div', { style: S.card },
              h('div', { style: { ...S.row, justifyContent: 'space-between' } },
                h('span', { style: { fontSize: 12, fontWeight: 600 } }, `学习 · ${deviceLabel}`),
                h('span', { style: S.tiny }, `${studySegments.length} 段`),
              ),
              h('div', { style: { fontSize: 24, fontWeight: 600, marginTop: 2, fontVariantNumeric: 'tabular-nums' } }, duration(studyMs)),
              h('div', { style: S.tiny }, `占该设备 ${percent(studyMs, deviceMs)}`),
              studySegments.length === 0
                ? h('div', { style: { ...S.tiny, marginTop: 6 } }, '今天还没有学习记录；可以把段改到「学习」，或加一条学习规则。')
                : studySegments.map((segment) => h('div', {
                  key: segment.id,
                  style: { ...S.row, justifyContent: 'space-between', gap: 6, marginTop: 6 },
                },
                h('span', { style: { ...S.dot, background: CATEGORY_COLORS.study } }),
                h('span', { title: segment.app, style: { ...S.tiny, ...S.title, flex: 1 } }, appDisplayName(segment)),
                h('span', { style: { ...S.mono, color: '#6B7280', flex: '0 0 auto' } }, duration(segment.durationMs)),
                )),
            ),
            h('div', { style: S.card },
              h('div', { style: { ...S.row, justifyContent: 'space-between' } },
                h('span', { style: { fontSize: 12, fontWeight: 600 } }, `类别分布 · ${deviceLabel}`),
                h('span', { style: S.tiny }, '按设备'),
              ),
              h(CategoryBars, { categoryMs, dayMs: deviceMs }),
            ),
            h('div', { style: S.card },
              h('div', { style: { ...S.row, justifyContent: 'space-between' } },
                h('span', { style: { fontSize: 12, fontWeight: 600 } }, '设备'),
                h('span', { style: S.tiny }, '点击切换'),
              ),
              devices.map((device) => {
                const active = device.id === selectedId;
                return h('div', {
                  key: device.id,
                  onClick: () => setDeviceId(device.id),
                  style: {
                    ...S.row,
                    justifyContent: 'space-between',
                    marginTop: 5,
                    padding: '4px 6px',
                    borderRadius: 6,
                    cursor: 'pointer',
                    background: active ? '#F3F4F6' : 'transparent',
                  },
                },
                h('span', { style: { ...S.row, gap: 6 } },
                  h('span', { style: { ...S.dot, background: device.connected ? '#22C55E' : '#CBD5E1' } }),
                  h('span', { style: { fontSize: 11, fontWeight: active ? 600 : 400 } }, device.name || DEVICE_LABELS[device.id] || device.id),
                ),
                h('span', { style: { ...S.mono, color: '#374151' } }, device.connected ? duration(device.ms) : '未连接'),
                );
              }),
              h('div', { style: { ...S.tiny, marginTop: 8 } }, `并集 ${duration(data.unionMs)} · 并行 ${duration(data.parallelMs)}`),
            ),
          ),
        ),
      );
    }

    function DevicesView({ data, syncInfo, onNewCode, busy, onRenameDevice, onRemoveDevice, onRestoreDevice, onRefreshDevices }) {
      const now = Date.now();
      const [hovered, setHovered] = useState(null);
      const [editingId, setEditingId] = useState(null);
      const [editingName, setEditingName] = useState('');
      const [adding, setAdding] = useState(false);
      const activeDevices = data.devices ?? [];
      const archived = syncInfo?.archived ?? [];
      const lastSeenText = (id) => {
        const ms = syncInfo?.devices?.find((device) => device.id === id)?.last_seen_ms ?? 0;
        return ms > 0
          ? new Date(ms).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
          : '未同步';
      };
      const saveRename = async () => {
        const name = editingName.trim();
        if (editingId === null || name === '') return;
        await onRenameDevice(editingId, name);
        setEditingId(null);
        setEditingName('');
      };
      return h('div', null,
        h('div', { style: S.stats },
          h(Stat, { label: '设备时长（含并行）', value: duration(data.totalDeviceMs), sub: '单设备相加，可超过 24h/天' }),
          h(Stat, { label: '并集时长', value: duration(data.unionMs), sub: '至少一台设备在用', color: '#2563EB' }),
          h(Stat, { label: '并行时长', value: duration(data.parallelMs), sub: '多设备同时使用', color: '#1F2329' }),
          h(Stat, { label: '未记录', value: duration(data.untrackedMs), sub: '睡眠 / 关机', color: '#94A3B8' }),
        ),
        h('div', { style: { ...S.card, marginTop: 12 } },
          h('div', { style: { ...S.row, justifyContent: 'space-between' } },
            h('span', { style: { fontSize: 13, fontWeight: 600 } }, '连接手机 / 平板'),
            h('span', { style: S.tiny }, '同一 Wi-Fi'),
          ),
          h('div', { style: { ...S.row, marginTop: 8, alignItems: 'flex-end', gap: 18 } },
            h('div', null,
              h('div', { style: S.tiny }, '配对码'),
              h('div', { style: { fontSize: 26, fontWeight: 600, letterSpacing: 4, fontVariantNumeric: 'tabular-nums' } }, syncInfo?.code ?? '------'),
            ),
            h('div', { style: { flex: 1, minWidth: 0 } },
              h('div', { style: S.tiny }, '手机 App 填这个地址'),
              h('div', { style: { fontSize: 12, fontWeight: 600, wordBreak: 'break-all', marginTop: 2 } }, syncInfo?.urls?.[0] ?? '未找到局域网地址'),
              (syncInfo?.urls ?? []).length > 1
                ? h('div', { style: { ...S.tiny, marginTop: 2 } }, '其他地址是虚拟网卡，手机通常连不上，忽略。')
                : null,
            ),
            h('button', { type: 'button', style: S.button, disabled: busy, onClick: onNewCode }, '换一个'),
          ),
          h('div', { style: { ...S.tiny, marginTop: 6 } }, syncInfo?.urls?.[0]?.startsWith('http://100.')
            ? 'Tailscale 地址，手机在任何网络都能用；其他地址通常只在同一 Wi-Fi 下可用。'
            : '手机和 PC 连同一个 Wi-Fi；Windows 防火墙要放行 43111 端口。PC 换 Wi-Fi 后地址会变，手机里改地址后直接同步即可。'),
          h('div', { style: { ...S.row, marginTop: 10, gap: 8 } },
            h('a', {
              href: `${API}/api/android/apk`,
              download: 'TimeTrack-debug.apk',
              style: { ...S.primary, display: 'inline-block', textDecoration: 'none', fontSize: 12, padding: '7px 12px' },
            }, '下载 Android APK'),
            syncInfo?.urls?.[0]
              ? h('a', {
                href: `${syncInfo.urls[0]}/apk`,
                target: '_blank',
                rel: 'noreferrer',
                style: { ...S.button, display: 'inline-block', textDecoration: 'none', fontSize: 12, padding: '7px 12px' },
              }, '手机打开下载页')
              : null,
          ),
          h('div', { style: { ...S.tiny, marginTop: 5, lineHeight: 1.7 } },
            'APK 已内置在插件里，不用去 GitHub 下载。手机打开下载页，或手动访问：',
            h('div', { style: { ...S.mono, wordBreak: 'break-all', marginTop: 2 } }, syncInfo?.urls?.[0] ? `${syncInfo.urls[0]}/apk` : 'PC 地址未就绪'),
          ),
        ),
        h('div', { style: { ...S.card, marginTop: 12 } },
          h('div', { style: { ...S.row, justifyContent: 'space-between' } },
            h('div', null,
              h('span', { style: { fontSize: 13, fontWeight: 600 } }, '设备管理'),
              h('div', { style: S.tiny }, '改名、归档；归档只隐藏，不删除历史'),
            ),
            h('div', { style: { ...S.row, gap: 6 } },
              h('button', { type: 'button', style: S.button, disabled: busy, onClick: onRefreshDevices }, '刷新'),
              h('button', { type: 'button', style: S.button, disabled: busy, onClick: () => setAdding((value) => !value) }, adding ? '收起' : '添加设备'),
            ),
          ),
          adding
            ? h('div', { style: { ...S.tiny, marginTop: 8, padding: '8px 10px', background: '#F8FAFC', borderRadius: 8, lineHeight: 1.7 } },
              '在新手机/平板上安装时间统计 App，填上面的地址和配对码；配对成功后会自动出现在这里。')
            : null,
          h('div', { style: { marginTop: 8 } },
            activeDevices.map((device) => h('div', {
              key: device.id,
              style: { display: 'flex', alignItems: 'center', gap: 8, padding: '7px 0', borderBottom: '1px solid #F3F4F6', flexWrap: 'wrap' },
            },
            editingId === device.id
              ? h('div', { style: { ...S.row, gap: 6, flex: 1 } },
                h('input', {
                  style: { ...S.input, width: 180 },
                  value: editingName,
                  disabled: busy,
                  onChange: (event) => setEditingName(event.target.value),
                  onKeyDown: (event) => { if (event.key === 'Enter') void saveRename(); },
                }),
                h('button', { type: 'button', style: S.primary, disabled: busy || editingName.trim() === '', onClick: saveRename }, '保存'),
                h('button', { type: 'button', style: S.button, onClick: () => { setEditingId(null); setEditingName(''); } }, '取消'),
              )
              : h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 } },
                h('span', { style: { ...S.dot, background: device.connected ? '#22C55E' : '#CBD5E1' } }),
                h('span', { style: { fontSize: 12, fontWeight: 600, ...S.title } }, device.name || DEVICE_LABELS[device.id] || device.id),
                h('span', { style: { ...S.tiny, flex: '0 1 auto', ...S.title } }, `${device.platform || '未知平台'} · ${lastSeenText(device.id)}`),
              ),
            h('div', { style: { ...S.row, gap: 6 } },
              h('button', { type: 'button', style: S.button, disabled: busy, onClick: () => { setEditingId(device.id); setEditingName(device.name); } }, '改名'),
              device.id === 'pc'
                ? null
                : h('button', { type: 'button', style: S.button, disabled: busy, onClick: () => { if (window.confirm(`归档「${device.name}」？历史记录会保留。`)) void onRemoveDevice(device.id); } }, '归档'),
            ))),
          ),
          archived.length > 0
            ? h('div', { style: { marginTop: 10 } },
              h('div', { style: { ...S.tiny, fontWeight: 600 } }, '已归档'),
              archived.map((device) => h('div', {
                key: device.id,
                style: { display: 'flex', alignItems: 'center', gap: 8, padding: '5px 0', opacity: 0.75 },
              },
              h('span', { style: { ...S.tiny, flex: 1 } }, `${device.name} · ${device.platform || '未知平台'}`),
              h('button', { type: 'button', style: S.button, disabled: busy, onClick: () => onRestoreDevice(device.id) }, '恢复'))),
            )
            : null,
        ),
        h('div', { style: { ...S.card, marginTop: 12 } },
          h('div', { style: { ...S.row, justifyContent: 'space-between' } },
            h('span', { style: { fontSize: 13, fontWeight: 600 } }, '24 小时设备轨'),
            h('span', { style: S.tiny }, '每台设备独立记录，不选主设备'),
          ),
          (data.devices ?? []).map((device) => {
            const segments = data.segments.filter((segment) => segment.deviceId === device.id);
            return h('div', { key: device.id, style: S.laneRow },
              h('div', { style: S.laneLabel },
                h('span', { style: { fontSize: 11, fontWeight: 500 } }, device.name || DEVICE_LABELS[device.id] || device.id),
                h('span', { style: { ...S.tiny, fontSize: 9 } }, device.ms > 0 ? duration(device.ms) : device.connected ? '暂无记录' : '未连接'),
              ),
              h('div', { style: S.laneTrack },
                segments.map((segment) => h('div', {
                  key: segment.id,
                  title: `${range(segment)} ${appDisplayName(segment)} ${segmentSecondary(segment)}`,
                  onMouseEnter: () => setHovered(segment),
                  onMouseLeave: () => setHovered(null),
                  style: {
                    position: 'absolute',
                    left: `${Math.min(((segment.start - data.dayStart) / data.dayMs) * 100, 99.9)}%`,
                    width: `${Math.max(((segment.end - segment.start) / data.dayMs) * 100, 0.08)}%`,
                    minWidth: 2,
                    top: 0,
                    bottom: 0,
                    background: CATEGORY_COLORS[segment.category] ?? '#94A3B8',
                    opacity: segment.category === 'sleep' ? 0.55 : 1,
                    outline: hovered?.id === segment.id ? '2px solid #111827' : 'none',
                    outlineOffset: -1,
                    filter: hovered?.id === segment.id ? 'brightness(1.15)' : 'none',
                    zIndex: hovered?.id === segment.id ? 4 : 1,
                    cursor: 'pointer',
                    transition: 'filter 100ms ease, outline 100ms ease',
                  },
                }, h('span', { style: { position: 'absolute', left: -2, right: -2, top: -2, bottom: -2 } }))),
                segments.length === 0 ? h('span', { style: S.empty }, device.connected ? '暂无记录' : '未连接') : null,
              ),
            );
          }),
          h('div', { style: { ...S.laneRow, marginTop: 10 } },
            h('div', { style: S.laneLabel },
              h('span', { style: { fontSize: 10, color: '#1F2329', fontWeight: 600 } }, '并行'),
              h('span', { style: { fontSize: 9, color: '#1F2329' } }, duration(data.parallelMs)),
            ),
            h('div', { style: { ...S.laneTrack, height: 14 } },
              data.parallelMs > 0 && (data.parallelIntervals ?? []).length > 0
                ? (data.parallelIntervals ?? []).map(([start, end], index) => h('div', {
                  key: index,
                  style: {
                    position: 'absolute',
                    left: `${((start - data.dayStart) / data.dayMs) * 100}%`,
                    width: `${Math.max(((end - start) / data.dayMs) * 100, 0.1)}%`,
                    minWidth: 2,
                    top: 0,
                    bottom: 0,
                    background: '#F59E0B',
                  },
                }))
                : null,
            ),
          ),
          h('div', { style: { ...S.ticks, marginTop: 4, marginLeft: 82 } },
            [0, 3, 6, 9, 12, 15, 18, 21, 24].map((hour) => h('span', { key: hour, style: { ...S.tick, left: `${(hour / 24) * 100}%` } }, `${String(hour).padStart(2, '0')}:00`)),
          ),
        ),
        h(HoverDetail, { segment: hovered, hint: '把鼠标移到设备轨的时间块上查看详情' }),
        h('div', { style: { ...S.card, marginTop: 12 } },
          h('div', { style: { ...S.row, justifyContent: 'space-between' } },
            h('span', { style: { fontSize: 13, fontWeight: 600 } }, '分类 × 设备'),
            h('span', { style: S.tiny }, '设备时长之和，可超过 24h'),
          ),
          h('div', { style: { display: 'grid', gridTemplateColumns: `1fr repeat(${Math.max(activeDevices.length, 1)}, 84px) 84px`, gap: 8, padding: '7px 2px', borderBottom: '1px solid #E5E7EB', ...S.tiny } },
            h('span', null, '类别'),
            ...activeDevices.map((device) => h('span', { key: device.id, style: { textAlign: 'right' } }, device.name || DEVICE_LABELS[device.id] || device.id)),
            h('span', { style: { textAlign: 'right' } }, '设备合计'),
          ),
          Object.keys(CATEGORY_LABELS).map((category) => {
            const values = activeDevices.map((device) => data.categoryByDevice?.[device.id]?.[category] ?? 0);
            const total = values.reduce((sum, value) => sum + value, 0);
            if (total === 0) return null;
            return h('div', { key: category, style: { display: 'grid', gridTemplateColumns: `1fr repeat(${Math.max(activeDevices.length, 1)}, 84px) 84px`, gap: 8, padding: '5px 2px', borderBottom: '1px solid #F3F4F6', ...S.tiny } },
              h('span', { style: { color: '#374151' } }, CATEGORY_LABELS[category]),
              ...values.map((value, index) => h('span', { key: index, style: { textAlign: 'right', color: '#6B7280' } }, duration(value))),
              h('span', { style: { textAlign: 'right', color: '#1F2329', fontWeight: 600 } }, duration(total)),
            );
          }),
          h('div', { style: { ...S.tiny, marginTop: 8 } }, '并集口径：至少一台设备在用；新设备配对后会自动出现在这里。'),
        ),
      );
    }

    function SettingsView({ settings, rules, stats, busy, onMode, onLlm, onParticipation, onAddRule, onDeleteRule, onToggleRule, onClassifyPending, result }) {
      const [adding, setAdding] = useState(false);
      const [type, setType] = useState('app');
      const [pattern, setPattern] = useState('');
      const [category, setCategory] = useState('work');
      const enabled = settings?.classifyMode !== 'rules';
      const periodLabel = stats?.pricing?.period === 'peak' ? '高峰' : '空闲';
      return h('div', { style: S.body },
        h('div', { style: { ...S.detail, display: 'flex', flexDirection: 'column', gap: 12 } },
          h('div', { style: S.card },
            h('div', { style: { ...S.row, justifyContent: 'space-between' } },
              h('span', { style: { fontSize: 13, fontWeight: 600 } }, '分类方式'),
              h('span', { style: S.tiny }, '修改后立即生效'),
            ),
            MODES.map(([id, title, desc]) => h('button', {
              key: id,
              type: 'button',
              disabled: busy || (id !== 'rules' && !settings?.modelAvailable),
              onClick: () => onMode(id),
              style: {
                width: '100%',
                textAlign: 'left',
                border: '1px solid ' + (settings?.classifyMode === id ? '#BFDBFE' : 'transparent'),
                background: settings?.classifyMode === id ? '#F8FAFC' : 'transparent',
                borderRadius: 8,
                padding: '8px 9px',
                marginTop: 5,
                display: 'flex',
                gap: 9,
                alignItems: 'center',
                cursor: 'pointer',
                opacity: id !== 'rules' && !settings?.modelAvailable ? 0.45 : 1,
              },
            },
            h('span', { style: { width: 16, height: 16, borderRadius: 8, border: '1.5px solid ' + (settings?.classifyMode === id ? '#3B82F6' : '#CBD5E1'), display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' } },
              settings?.classifyMode === id ? h('span', { style: { width: 8, height: 8, borderRadius: 4, background: '#3B82F6' } }) : null,
            ),
            h('span', { style: { display: 'flex', flexDirection: 'column', gap: 1 } },
              h('span', { style: { fontSize: 12, fontWeight: 600, color: '#1F2329' } }, title),
              h('span', { style: { fontSize: 10, color: '#6B7280' } }, desc),
            ))),
          ),
          h('div', { style: S.card },
            h('div', { style: { ...S.row, justifyContent: 'space-between' } },
              h('div', { style: { display: 'flex', flexDirection: 'column', gap: 1 } },
                h('span', { style: { fontSize: 12, fontWeight: 600 } }, '模型分类'),
                h('span', { style: S.tiny }, settings?.llmEnabled ? '已开启 · 只处理未分类/低置信度' : '当前关闭 · 只使用本地规则'),
              ),
              h('span', {
                role: 'switch',
                'aria-checked': enabled,
                style: settings?.llmEnabled ? S.switchOn : S.switch,
                onClick: () => !busy && onLlm(!settings?.llmEnabled),
              }, h('span', { style: settings?.llmEnabled ? S.knobOn : S.knob })),
            ),
            h('div', { style: { ...S.tiny, marginTop: 7 } }, settings?.modelAvailable ? '开启后只对未分类/低置信度的段调用，按标题哈希缓存，同一内容不重复发送。' : '当前 DSH 没有可用的模型路由，分类方式只能使用本地规则。'),
            h('div', { style: { ...S.tiny, marginTop: 6, padding: '6px 8px', background: '#F8FAFC', borderRadius: 6 } }, '发送：应用名 + 标题 + 去参数 URL；不发正文、历史库、截图。'),
            settings?.llmEnabled
              ? h('div', { style: { marginTop: 9 } },
                h('div', { style: S.tiny }, '模型参与度'),
                h('select', {
                  style: { ...S.input, width: '100%', marginTop: 3 },
                  value: settings?.modelParticipation ?? 'balanced',
                  disabled: busy,
                  onChange: (event) => onParticipation(event.target.value),
                }, PARTICIPATION.map(([value, label, desc]) => h('option', { key: value, value }, `${label} · ${desc}`))),
                h('div', { style: { ...S.tiny, marginTop: 3 } }, '平衡：应用级规则（如 WPS）也交模型复核，模型置信度足够才覆盖；积极：所有新段都复核，费用更高。'),
              )
              : null,
          ),
          h('div', { style: S.card },
            h('div', { style: { ...S.row, justifyContent: 'space-between' } },
              h('span', { style: { fontSize: 13, fontWeight: 600 } }, '分类规则'),
              h('button', { type: 'button', style: S.button, onClick: () => setAdding((value) => !value) }, adding ? '取消' : '新增规则'),
            ),
            adding ? h('div', { style: { ...S.row, marginTop: 8 } },
              h('select', { style: S.input, value: type, onChange: (event) => setType(event.target.value) },
                Object.entries(RULE_TYPES).map(([key, label]) => h('option', { key, value: key }, label))),
              h('input', { style: { ...S.input, flex: 1, minWidth: 140 }, placeholder: type === 'title' || type === 'url' ? '正则，如 考研|高数' : '应用名或域名', value: pattern, onChange: (event) => setPattern(event.target.value) }),
              h('select', { style: S.input, value: category, onChange: (event) => setCategory(event.target.value) },
                Object.keys(CATEGORY_LABELS).map((key) => h('option', { key, value: key }, CATEGORY_LABELS[key]))),
              h('button', { type: 'button', style: S.primary, disabled: busy || pattern.trim() === '', onClick: () => { onAddRule({ type, pattern: pattern.trim(), category }); setPattern(''); setAdding(false); } }, '添加'),
            ) : null,
            h('div', { style: { ...S.row, padding: '7px 2px', borderBottom: '1px solid #E5E7EB', ...S.tiny } },
              h('span', { style: { width: 44 } }, '类型'),
              h('span', { style: { flex: 1 } }, '条件'),
              h('span', { style: { width: 64, textAlign: 'right' } }, '类别'),
              h('span', { style: { width: 88, textAlign: 'right' } }, '操作'),
            ),
            rules.length === 0 ? h('div', { style: { ...S.tiny, marginTop: 8 } }, '还没有规则。') : rules.map((rule) => h('div', { key: rule.id, style: S.ruleRow },
              h('span', { style: S.tiny }, RULE_TYPES[rule.type] ?? rule.type),
              h('span', { style: { ...S.title, fontSize: 11 } }, rule.pattern),
              h('span', { style: { textAlign: 'right' } }, h(CategoryChip, { category: rule.category })),
              h('span', { style: { display: 'flex', gap: 4, justifyContent: 'flex-end' } },
                h('button', { type: 'button', style: S.button, disabled: busy, onClick: () => onToggleRule(rule.id, rule.enabled === 0) }, rule.enabled ? '停用' : '启用'),
                h('button', { type: 'button', style: S.button, disabled: busy, onClick: () => onDeleteRule(rule.id) }, '删除'),
              ),
            )),
          ),
        ),
        h('div', { style: S.rail },
          settings?.llmEnabled
            ? h('div', { style: S.card },
              h('div', { style: { ...S.row, justifyContent: 'space-between' } },
                h('span', { style: { fontSize: 12, fontWeight: 600 } }, '模型用量'),
                h('span', { style: S.tiny }, '今日'),
              ),
              h('div', { style: { fontSize: 28, fontWeight: 600 } }, formatCost(stats?.today?.cost)),
              h('div', { style: S.tiny }, `${stats?.today?.calls ?? 0} 次调用 · 输入 ${formatTokens(stats?.today?.totalInputTokens)} · 输出 ${formatTokens(stats?.today?.outputTokens)} tokens`),
              stats?.last
                ? h('div', { style: { ...S.tiny, marginTop: 4 } }, `最近一次：${formatCost(stats.last.cost)} · 输入 ${formatTokens(stats.last.totalInputTokens)} · 输出 ${formatTokens(stats.last.outputTokens)} tokens`)
                : null,
              h('div', { style: { ...S.tiny, marginTop: 6 } }, `按 ${stats?.pricing?.model ?? 'deepseek-flash'} 官方${periodLabel}价估算；以账号实际扣费为准。`),
              h('div', { style: { ...S.tiny, marginTop: 2 } }, '不含法定节假日；缓存命中按更低单价计。'),
              stats?.lastError ? h('div', { style: { ...S.error, marginTop: 6, fontSize: 10 } }, stats.lastError) : null,
            )
            : null,
          h('div', { style: S.card },
            h('span', { style: { fontSize: 12, fontWeight: 600 } }, '隐私边界'),
            ['只发应用名、标题、去参数 URL', '不发正文、历史库、截图', '结果缓存在本地，可随时关闭', '关闭后完全离线，只用规则'].map((text) => h('div', { key: text, style: { ...S.tiny, marginTop: 6 } }, `✓ ${text}`)),
          ),
          h('div', { style: S.card },
            h('span', { style: { fontSize: 12, fontWeight: 600 } }, '待整理'),
            h('div', { style: { ...S.tiny, marginTop: 6 } }, result ?? '把未分类的段交给模型先判断，再人工确认。'),
            h('button', { type: 'button', style: { ...S.primary, marginTop: 8 }, disabled: busy || !settings?.llmEnabled || !settings?.modelAvailable, onClick: onClassifyPending }, busy ? '处理中…' : 'AI 整理未分类'),
          ),
        ),
      );
    }

    function App() {
      const today = useMemo(() => localDateString(), []);
      const [view, setView] = useState('today');
      const [data, setData] = useState(null);
      const [settings, setSettings] = useState(null);
      const [rules, setRules] = useState([]);
      const [stats, setStats] = useState(null);
      const [syncInfo, setSyncInfo] = useState(null);
      const [error, setError] = useState(null);
      const [busy, setBusy] = useState(false);
      const [result, setResult] = useState(null);
      const now = Date.now();

      const loadDay = useCallback(async () => {
        try {
          const payload = await api(`/api/day?date=${today}`);
          setData(payload);
          setError(null);
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        }
      }, [today]);

      const loadSettings = useCallback(async () => {
        try {
          setSettings(await api('/api/settings'));
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        }
      }, []);

      const loadRules = useCallback(async () => {
        try {
          const payload = await api('/api/rules');
          setRules(payload.rules ?? []);
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        }
      }, []);

      const loadStats = useCallback(async () => {
        try {
          setStats(await api('/api/model/stats'));
        } catch {
          // stats are optional
        }
      }, []);

      const loadSyncInfo = useCallback(async () => {
        try {
          setSyncInfo(await api('/api/sync/info'));
        } catch {
          // pairing is optional
        }
      }, []);

      useEffect(() => {
        let alive = true;
        const tick = () => {
          if (!alive) return;
          if (document.visibilityState === 'hidden') return;
          if (view !== 'today') return;
          void loadDay();
        };
        tick();
        const timer = setInterval(tick, 15000);
        const onVisibility = () => {
          if (document.visibilityState === 'visible' && view === 'today') void loadDay();
        };
        document.addEventListener('visibilitychange', onVisibility);
        return () => {
          alive = false;
          clearInterval(timer);
          document.removeEventListener('visibilitychange', onVisibility);
        };
      }, [loadDay, view]);

      useEffect(() => { loadSettings(); }, [loadSettings]);
      useEffect(() => { loadSyncInfo(); }, [loadSyncInfo]);
      useEffect(() => {
        if (view === 'devices') loadSyncInfo();
      }, [view, loadSyncInfo]);
      useEffect(() => {
        if (view === 'settings') {
          loadRules();
          loadStats();
        }
      }, [view, loadRules, loadStats]);

      const reclassify = useCallback(async (id, category) => {
        setBusy(true);
        try {
          await api(`/api/segments/${encodeURIComponent(id)}/category`, { method: 'POST', body: JSON.stringify({ category }) });
          await loadDay();
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        } finally {
          setBusy(false);
        }
      }, [loadDay]);

      const aiSegment = useCallback(async (id) => {
        setBusy(true);
        setResult(null);
        try {
          const payload = await api(`/api/classify/segment/${encodeURIComponent(id)}`, { method: 'POST' });
          setResult(payload.updated
            ? `已把该段改为 ${CATEGORY_LABELS[payload.result?.category] ?? payload.result?.category}`
            : `模型判断为未分类${payload.result?.reason ? `（${payload.result.reason}）` : ''}`);
          await loadDay();
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        } finally {
          setBusy(false);
        }
      }, [loadDay]);

      const saveMode = useCallback(async (mode) => {
        setBusy(true);
        try {
          setSettings(await api('/api/settings', { method: 'PUT', body: JSON.stringify({ classifyMode: mode }) }));
          await loadDay();
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        } finally {
          setBusy(false);
        }
      }, [loadDay]);

      const saveLlm = useCallback(async (enabled) => {
        setBusy(true);
        try {
          setSettings(await api('/api/settings', { method: 'PUT', body: JSON.stringify({ llmEnabled: enabled, classifyMode: enabled ? 'hybrid' : 'rules' }) }));
          await loadDay();
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        } finally {
          setBusy(false);
        }
      }, [loadDay]);

      const saveParticipation = useCallback(async (value) => {
        setBusy(true);
        try {
          setSettings(await api('/api/settings', { method: 'PUT', body: JSON.stringify({ modelParticipation: value }) }));
          await loadDay();
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        } finally {
          setBusy(false);
        }
      }, [loadDay]);

      const addRule = useCallback(async (rule) => {
        setBusy(true);
        try {
          const payload = await api('/api/rules', { method: 'POST', body: JSON.stringify(rule) });
          setRules(payload.rules ?? []);
          await loadDay();
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        } finally {
          setBusy(false);
        }
      }, [loadDay]);

      const deleteRule = useCallback(async (id) => {
        setBusy(true);
        try {
          const payload = await api(`/api/rules/${encodeURIComponent(id)}`, { method: 'DELETE' });
          setRules(payload.rules ?? []);
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        } finally {
          setBusy(false);
        }
      }, []);

      const toggleRule = useCallback(async (id, enabled) => {
        setBusy(true);
        try {
          const payload = await api(`/api/rules/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ enabled }) });
          setRules(payload.rules ?? []);
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        } finally {
          setBusy(false);
        }
      }, []);

      const classifyPending = useCallback(async () => {
        setBusy(true);
        setResult(null);
        try {
          const payload = await api('/api/classify/pending', { method: 'POST', body: JSON.stringify({ date: today }) });
          setResult(`已处理 ${payload.updated} 段，失败 ${payload.failed} 段`);
          await loadDay();
          await loadStats();
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        } finally {
          setBusy(false);
        }
      }, [today, loadDay, loadStats]);

      const newSyncCode = useCallback(async () => {
        setBusy(true);
        try {
          setSyncInfo(await api('/api/sync/code', { method: 'POST' }));
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        } finally {
          setBusy(false);
        }
      }, []);

      const refreshDevices = useCallback(async () => {
        setBusy(true);
        try {
          await Promise.all([loadSyncInfo(), loadDay()]);
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        } finally {
          setBusy(false);
        }
      }, [loadSyncInfo, loadDay]);

      const renameDevice = useCallback(async (id, name) => {
        setBusy(true);
        try {
          await api(`/api/devices/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ name }),
          });
          await refreshDevices();
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        } finally {
          setBusy(false);
        }
      }, [refreshDevices]);

      const removeDevice = useCallback(async (id) => {
        setBusy(true);
        try {
          await api(`/api/devices/${encodeURIComponent(id)}`, { method: 'DELETE' });
          await refreshDevices();
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        } finally {
          setBusy(false);
        }
      }, [refreshDevices]);

      const restoreDevice = useCallback(async (id) => {
        setBusy(true);
        try {
          await api(`/api/devices/${encodeURIComponent(id)}/restore`, { method: 'POST' });
          await refreshDevices();
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        } finally {
          setBusy(false);
        }
      }, [refreshDevices]);

      const healthy = data?.collector?.healthy === true && data?.collector?.state !== 'error';
      return h('div', { style: S.page },
        h('div', { style: S.header },
          h('h1', { style: S.h1 }, '时间统计'),
          h('span', { style: S.tiny }, `${today} 周日`),
          h('span', { style: { ...S.tiny, color: healthy ? '#15803D' : '#B91C1C' } }, healthy ? '● 采集中' : '● 采集异常'),
          h('button', { type: 'button', style: { ...S.button, marginLeft: 'auto' }, onClick: loadDay, disabled: busy }, busy ? '处理中…' : '刷新'),
        ),
        h('div', { style: S.tabs },
          [['today', '今天'], ['summary', '总结'], ['ai', 'AI 分析'], ['devices', '多设备'], ['settings', '规则与模型']].map(([id, label]) => h('button', {
            key: id, type: 'button', style: view === id ? S.tabActive : S.tab, onClick: () => setView(id),
          }, label)),
        ),
        error !== null ? h('div', { style: { ...S.error, marginTop: 10 } }, error) : null,
        view === 'today' && data === null ? h('div', { style: { ...S.tiny, marginTop: 20 } }, '正在读取今天的时间线…') : null,
        data !== null && view === 'today' ? h(TodayView, { data, settings, now, onReclassify: reclassify, onAI: aiSegment, busy }) : null,
        view === 'summary' ? h(SummaryView, { today }) : null,
        view === 'ai' ? h(AIView, { today }) : null,
        data !== null && view === 'devices' ? h(DevicesView, {
          data, syncInfo, onNewCode: newSyncCode, busy,
          onRenameDevice: renameDevice, onRemoveDevice: removeDevice, onRestoreDevice: restoreDevice,
          onRefreshDevices: refreshDevices,
        }) : null,
        view === 'settings' ? h(SettingsView, {
          settings, rules, stats, busy, result,
          onMode: saveMode, onLlm: saveLlm, onParticipation: saveParticipation, onAddRule: addRule, onDeleteRule: deleteRule,
          onToggleRule: toggleRule, onClassifyPending: classifyPending,
        }) : null,
      );
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'timetrack: dictionaries');
        const t = ctx.locale.bind(NS);
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 30,
          locale: NS,
          label: () => t('panel'),
        }, Icon));
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
        }, App));
      },
    };
  },
});
