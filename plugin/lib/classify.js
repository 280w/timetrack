/**
 * Category classification: user/seed rules first, then app defaults and title heuristics.
 * Rule types: app (exact process name), domain (URL hostname contains), title (regex), url (regex).
 */

export const CATEGORIES = [
  'work', 'study', 'entertainment', 'life', 'sleep', 'away', 'uncategorized',
];

const STRONG = new Map([
  ['code', 'work'], ['code - insiders', 'work'], ['devenv', 'work'],
  ['idea64', 'work'], ['pycharm64', 'work'], ['webstorm64', 'work'],
  ['goland64', 'work'], ['clion64', 'work'], ['rider64', 'work'],
  ['sublime_text', 'work'], ['notepad++', 'work'], ['windowsterminal', 'work'],
  ['wt', 'work'], ['powershell', 'work'], ['pwsh', 'work'], ['cmd', 'work'],
  ['bash', 'work'], ['mintty', 'work'], ['git-bash', 'work'],
  ['postman', 'work'], ['navicat', 'work'], ['dbeaver', 'work'],
  ['winword', 'work'], ['excel', 'work'], ['powerpnt', 'work'], ['onenote', 'work'],
  ['wps', 'work'], ['et', 'work'], ['wpp', 'work'],
  ['obsidian', 'work'], ['typora', 'work'], ['notion', 'work'],
  ['figma', 'work'], ['photoshop', 'work'], ['illustrator', 'work'],
  ['blender', 'work'], ['unity', 'work'], ['unrealeditor', 'work'],
  ['docker desktop', 'work'], ['everything', 'work'], ['deepseek harness', 'work'],

  ['steam', 'entertainment'], ['epicgameslauncher', 'entertainment'],
  ['wegame', 'entertainment'], ['battle.net', 'entertainment'],
  ['potplayer', 'entertainment'], ['vlc', 'entertainment'], ['mpc-hc64', 'entertainment'],
  ['qqmusic', 'entertainment'], ['cloudmusic', 'entertainment'], ['spotify', 'entertainment'],
  ['netflix', 'entertainment'], ['mpv', 'entertainment'],

  ['explorer', 'life'], ['wechat', 'life'], ['weixin', 'life'], ['qq', 'life'],
  ['dingtalk', 'life'], ['feishu', 'life'], ['lark', 'life'], ['wxwork', 'life'],
  ['teams', 'life'], ['zoom', 'life'], ['aliwangwang', 'life'],
  ['taobao', 'life'], ['jd', 'life'], ['meituan', 'life'],
]);

const CONTENT = new Set(['msedge', 'chrome', 'firefox', 'brave', 'opera', 'vivaldi', 'bilibili', 'bilibili漫画']);

const TITLE_RULES = [
  { re: /(考研|高数|线代|概率论|英语|单词|背单词|课程|公开课|网课|教程|学习|论文|文献|题库|刷题|复习|笔记|讲座|知识区)/i, category: 'study', confidence: 0.6 },
  { re: /(bilibili|哔哩哔哩|b站|直播|鬼畜|番剧|游戏|电影|电视剧|综艺|音乐|娱乐|搞笑)/i, category: 'entertainment', confidence: 0.55 },
  { re: /(代码|编程|调试|终端|命令行|文档|会议|邮件|表格|报表|ppt|word|excel|项目|需求|设计稿|部署|服务器)/i, category: 'work', confidence: 0.55 },
  { re: /(淘宝|京东|美团|购物|外卖|微信|聊天|朋友圈|微博|知乎|贴吧)/i, category: 'life', confidence: 0.5 },
];

/**
 * @param {string} app executable name without extension
 * @param {string} title foreground window title or tab title
 * @param {string} url active browser URL, if known
 * @param {Array<{type: string, pattern: string, category: string, priority?: number}>} rules
 * @returns {{category: string, confidence: number, reason: string}}
 */
export function classify(app, title, url = '', rules = []) {
  for (const rule of rules) {
    if (matchRule(rule, app, title, url)) {
      return {
        category: rule.category,
        confidence: 0.85,
        reason: `rule:${rule.type}:${rule.pattern}`,
      };
    }
  }

  const appKey = String(app ?? '').toLowerCase();
  const text = String(title ?? '');

  if (STRONG.has(appKey)) {
    return { category: STRONG.get(appKey), confidence: 0.65, reason: 'app' };
  }

  const contentApp = CONTENT.has(appKey);
  for (const rule of TITLE_RULES) {
    if (rule.re.test(text)) {
      return { category: rule.category, confidence: rule.confidence, reason: contentApp ? 'title' : 'title-fallback' };
    }
  }

  if (appKey === 'bilibili' || appKey === 'bilibili漫画') {
    return { category: 'entertainment', confidence: 0.3, reason: 'app-default' };
  }
  return { category: 'uncategorized', confidence: 0, reason: 'default' };
}

/**
 * @param {{type: string, pattern: string}} rule
 * @param {string} app
 * @param {string} title
 * @param {string} url
 */
export function matchRule(rule, app, title, url = '') {
  const pattern = String(rule.pattern ?? '');
  if (pattern === '') return false;
  if (rule.type === 'app') {
    return String(app ?? '').toLowerCase() === pattern.toLowerCase();
  }
  if (rule.type === 'domain') {
    const host = hostnameOf(url);
    return host !== '' && host.toLowerCase().includes(pattern.toLowerCase());
  }
  if (rule.type === 'title') {
    try {
      return new RegExp(pattern, 'i').test(String(title ?? ''));
    } catch {
      return false;
    }
  }
  if (rule.type === 'url') {
    try {
      return new RegExp(pattern, 'i').test(String(url ?? ''));
    } catch {
      return false;
    }
  }
  return false;
}

function hostnameOf(url) {
  if (typeof url !== 'string' || url === '') return '';
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}
