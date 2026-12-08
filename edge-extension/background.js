const DEFAULT_PORT = 43110;

async function port() {
  const stored = await chrome.storage.local.get({ port: DEFAULT_PORT });
  return Number(stored.port) || DEFAULT_PORT;
}

async function send(tab) {
  if (!tab || typeof tab.url !== 'string' || !/^https?:/i.test(tab.url)) return;
  try {
    const endpoint = `http://127.0.0.1:${await port()}/api/browser/active`;
    await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        url: tab.url,
        title: tab.title ?? '',
        tabId: tab.id,
        windowId: tab.windowId,
      }),
    });
  } catch {
    // The local tracker is not running; the next tab event retries.
  }
}

async function sendActive() {
  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (tabs[0]) await send(tabs[0]);
}

chrome.tabs.onActivated.addListener(({ tabId }) => {
  chrome.tabs.get(tabId).then(send).catch(() => {});
});

chrome.tabs.onUpdated.addListener((_tabId, change, tab) => {
  if (change.status === 'complete' || change.url || change.title) send(tab);
});

chrome.windows.onFocusChanged.addListener(() => {
  if (chrome.windows.WINDOW_ID_NONE) return;
  sendActive();
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create('timetrack-active', { periodInMinutes: 1 });
  sendActive();
});

chrome.runtime.onStartup.addListener(() => {
  chrome.alarms.create('timetrack-active', { periodInMinutes: 1 });
  sendActive();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'timetrack-active') sendActive();
});
