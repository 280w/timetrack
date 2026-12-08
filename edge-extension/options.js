const DEFAULT_PORT = 43110;
const portInput = document.getElementById('port');
const status = document.getElementById('status');

chrome.storage.local.get({ port: DEFAULT_PORT }, (stored) => {
  portInput.value = Number(stored.port) || DEFAULT_PORT;
});

document.getElementById('save').addEventListener('click', async () => {
  const port = Number(portInput.value) || DEFAULT_PORT;
  await chrome.storage.local.set({ port });
  status.textContent = '正在测试…';
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/health`, { cache: 'no-store' });
    const payload = await response.json();
    status.textContent = payload.ok ? '连接成功，插件正在运行。' : '连接失败：插件未就绪。';
  } catch {
    status.textContent = '连接失败：请确认 DSH 桌面应用和时间统计插件正在运行。';
  }
});
