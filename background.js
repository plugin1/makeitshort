// SPDX-License-Identifier: GPL-3.0-only
// 几件事：打开收藏库；
// 重置提醒（Codex、Claude，默认关闭，打开后才申请权限、才联网）；新版提醒（repo.js 填了仓库才会查）
'use strict';

importScripts('repo.js', 'i18n.js', 'i18n-en.js', 'i18n-zh-hant.js', 'i18n-ja.js');
const T = globalThis.ACF_I18N.t;

// ---------------------------------------------------------------- 收藏库

// 已经开着就切过去，不重复开
async function openLibrary() {
  const url = chrome.runtime.getURL('library.html');
  const open = (await chrome.runtime.getContexts?.({ contextTypes: ['TAB'] }))?.find((c) => c.documentUrl?.startsWith(url));
  if (!open) return void (await chrome.tabs.create({ url }));
  await chrome.tabs.update(open.tabId, { active: true });
  await chrome.windows.update(open.windowId, { focused: true });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== 'open-library') return;
  openLibrary().then(() => sendResponse(true));
  return true;
});

// ---------------------------------------------------------------- 新版提醒
// 只读一次 GitHub 上公开的版本号，不发送任何内容；一天最多一次。

const newer = (a, b) => {
  const x = String(a).split('.').map(Number);
  const y = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  }
  return false;
};

let checking = null;
function checkUpdate() {
  checking ||= (async () => {
    const repo = globalThis.ACF_REPO;
    if (!repo) return;
    const { settings, updateState = {} } = await chrome.storage.local.get(['settings', 'updateState']);
    if (settings?.update === false || Date.now() - (updateState.checkedAt || 0) < DAY) return;
    updateState.checkedAt = Date.now();
    try {
      const response = await fetch(`https://raw.githubusercontent.com/${repo}/main/manifest.json`, { cache: 'no-store', credentials: 'omit' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const { version } = await response.json();
      if (/^\d+(\.\d+){0,3}$/.test(version)) {
        // 每个新版本只插一次图钉
        if (newer(version, chrome.runtime.getManifest().version) && updateState.latest !== version) updateState.unseen = true;
        updateState.latest = version;
      }
    } catch {
      // 连不上就明天再说
    }
    await chrome.storage.local.set({ updateState });
    await paintIcon();
  })()
    .catch((error) => console.warn(error))
    .finally(() => (checking = null));
  return checking;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'update-check') {
    checkUpdate().then(() => sendResponse(true));
    return true;
  }
  if (message?.type !== 'update-seen') return;
  chrome.storage.local.get('updateState').then(async ({ updateState = {} }) => {
    await chrome.storage.local.set({ updateState: { ...updateState, unseen: false } });
    await paintIcon();
    sendResponse(true);
  });
  return true;
});

// ---------------------------------------------------------------- Codex 重置提醒

// 各平台的重置消息从第三方整理站读：只读它公开的记录，不带任何身份信息
const SOURCES = {
  codex: {
    name: 'Codex',
    api: 'https://codex-resets.com/api/v1/resets',
    origin: 'https://codex-resets.com/*',
    home: 'https://codex-resets.com/',
    events: (json) => (json.data || []).map((item) => ({ type: item.reset_type, at: Date.parse(item.announced_at), url: String(item.source?.url || '') })),
  },
  claude: {
    name: 'Claude',
    api: 'https://claudereset.org/api/v1/timeline.json',
    origin: 'https://claudereset.org/*',
    home: 'https://claudereset.org/',
    // 只有部分人受影响的（partial）不算
    events: (json) =>
      (Array.isArray(json) ? json : json.events || [])
        .filter((item) => !item.partial)
        .map((item) => ({ type: item.kind, at: Date.parse(item.ts || item.date), url: String(item.url || '') })),
  },
};
const TYPES = ['regular', 'banked'];
// Codex 沿用老的存法（prefs.regular / prefs.banked），其他平台放在 prefs[平台] 里
const keyOf = (platform, type) => (platform === 'codex' ? type : `${platform}:${type}`);
const wants = (prefs, platform, type) => Boolean(platform === 'codex' ? prefs[type] : prefs[platform]?.[type]);
const ALARM = 'codex-check';
const MINUTES = 30;
const DAY = 24 * 3600 * 1000;
const HOUR = 3600 * 1000;
const DEFAULT_LEADS = [72, 24]; // 到期前多少小时提醒；面板里可改
const titleOf = (platform, type) => (type === 'banked' ? T('{0} 官方发了重置券', SOURCES[platform].name) : T('{0} 官方重置了用量', SOURCES[platform].name));

// 有没看过的提醒时，图标右上角插一颗图钉；打开面板看过就拔掉
const PLAIN = { 16: 'icons/16.png', 32: 'icons/32.png', 48: 'icons/48.png' };
const PINNED = { 16: 'icons/16-pin.png', 32: 'icons/32-pin.png', 48: 'icons/48-pin.png' };

async function paintIcon() {
  await globalThis.ACF_I18N.load();
  const { codexUnseen, updateState } = await chrome.storage.local.get(['codexUnseen', 'updateState']);
  const update = Boolean(updateState?.unseen) && newer(updateState.latest, chrome.runtime.getManifest().version);
  await chrome.action.setIcon({ path: codexUnseen || update ? PINNED : PLAIN });
  const title = codexUnseen ? T('长话短收 · 有新提醒') : update ? T('长话短收 · 有新版本') : T('长话短收');
  await chrome.action.setTitle({ title });
}

async function markSeen() {
  await chrome.storage.local.remove('codexUnseen');
  await paintIcon();
}

const when = (ms) =>
  new Date(ms).toLocaleString(globalThis.ACF_I18N.locale(), { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

// codexPrefs 只由面板写，codexState 只在这里写
async function load() {
  await globalThis.ACF_I18N.load();
  const { codexPrefs, codexState } = await chrome.storage.local.get(['codexPrefs', 'codexState']);
  return {
    prefs: { regular: false, banked: false, claude: { regular: false, banked: false }, since: {}, coupons: [], leads: DEFAULT_LEADS, ...codexPrefs },
    state: { latest: {}, notified: {}, warned: {}, warnedH: {}, links: {}, ...codexState },
  };
}

async function notify(state, id, title, message, url) {
  state.links[id] = url;
  await chrome.notifications.create(id, { type: 'basic', iconUrl: chrome.runtime.getURL('icons/128.png'), title, message });
  await chrome.storage.local.set({ codexUnseen: true });
  await paintIcon();
}

async function checkResets(prefs, state) {
  let failed = '';
  for (const [platform, source] of Object.entries(SOURCES)) {
    if (!TYPES.some((type) => wants(prefs, platform, type))) continue;
    if (!(await chrome.permissions.contains({ origins: [source.origin] }))) continue;
    try {
      const response = await fetch(source.api, { cache: 'no-store', credentials: 'omit' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const events = source.events(await response.json());
      for (const type of TYPES) {
        const newest = events.filter((item) => item.type === type && Number.isFinite(item.at)).sort((a, b) => b.at - a.at)[0];
        if (!newest) continue;
        const key = keyOf(platform, type);
        // 第三方给的链接只认 X 原帖
        state.latest[key] = { at: newest.at, url: newest.url.startsWith('https://x.com/') ? newest.url : '' };
        // 打开开关之前的旧消息不提醒
        if (!wants(prefs, platform, type) || newest.at <= Math.max(prefs.since[key] || Date.now(), state.notified[key] || 0)) continue;
        state.notified[key] = newest.at;
        // 券的到期日按各自账号算（常见是到账后 30 天，也有 7 天的），公告时间不等于你的到期日
        const message = type === 'banked' ? T('{0} 公布。到期日按各自账号算，以“设置 → 用量”里显示的为准。点开看原帖。', when(newest.at)) : T('{0} 公布。点开看原帖。', when(newest.at));
        await notify(state, `${platform}:${type}`, titleOf(platform, type), message, state.latest[key].url || source.home);
      }
    } catch (error) {
      failed = String(error?.message || error);
    }
  }
  state.checkedAt = Date.now();
  state.error = failed;
}

const span = (hours) => (hours % 24 === 0 ? T('{0} 天', hours / 24) : T('{0} 小时', hours));

// 自己填的重置券：到期前按设定的时间点各提醒一次（默认 3 天、1 天）
async function checkCoupons(prefs, state) {
  const leads = (Array.isArray(prefs.leads) ? prefs.leads : DEFAULT_LEADS).filter((h) => h > 0);
  const ids = new Set(prefs.coupons.map((coupon) => coupon.id));
  for (const id of Object.keys(state.warned)) {
    // 旧版按“天”记的，换算成小时接着用
    if (ids.has(id) && state.warnedH[id] == null) state.warnedH[id] = state.warned[id] * 24;
    if (!ids.has(id)) delete state.warned[id];
  }
  for (const id of Object.keys(state.warnedH)) if (!ids.has(id)) delete state.warnedH[id];
  for (const coupon of prefs.coupons) {
    const left = coupon.expires - Date.now();
    const reached = left > 0 ? leads.filter((h) => left <= h * HOUR) : [];
    const stage = reached.length ? Math.min(...reached) : 0;
    if (!stage || (state.warnedH[coupon.id] ?? Infinity) <= stage) continue;
    state.warnedH[coupon.id] = stage;
    await notify(state, `codex:coupon:${coupon.id}`, T('你的 {0} 重置券快过期了', SOURCES[coupon.platform]?.name || SOURCES.codex.name), T('{0} 到期，不到 {1}了。', when(coupon.expires), span(stage)), '');
  }
}

async function update() {
  // 权限没批下来时这两个接口不存在
  if (!chrome.alarms || !chrome.notifications) return;
  const { prefs, state } = await load();
  const online = Object.keys(SOURCES).some((platform) => TYPES.some((type) => wants(prefs, platform, type)));
  if (!online && !prefs.coupons.some((coupon) => coupon.expires > Date.now())) {
    await chrome.alarms.clear(ALARM);
    return;
  }
  if (!(await chrome.alarms.get(ALARM))) await chrome.alarms.create(ALARM, { periodInMinutes: MINUTES });
  if (online) await checkResets(prefs, state);
  await checkCoupons(prefs, state);
  await chrome.storage.local.set({ codexState: state });
}

// 排队执行，免得同一条提醒两次
let queue = Promise.resolve();
const run = () => (queue = queue.then(update).catch((error) => console.warn(error)));

function onAlarm(alarm) {
  if (alarm.name === ALARM) run();
}

async function onNoticeClick(id) {
  const { state } = await load();
  if (state.links[id]) chrome.tabs.create({ url: state.links[id] });
  chrome.notifications.clear(id);
  await markSeen();
}

// 可选权限批下来以后这些事件才有，所以单独注册
function listen() {
  if (chrome.alarms && !chrome.alarms.onAlarm.hasListener(onAlarm)) chrome.alarms.onAlarm.addListener(onAlarm);
  if (chrome.notifications && !chrome.notifications.onClicked.hasListener(onNoticeClick)) {
    chrome.notifications.onClicked.addListener(onNoticeClick);
  }
}

listen();
chrome.permissions.onAdded.addListener(() => {
  listen();
  run();
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.codexPrefs) run();
});
chrome.runtime.onStartup.addListener(run);
chrome.runtime.onInstalled.addListener(run);
chrome.runtime.onStartup.addListener(checkUpdate);
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== 'codex-seen') return;
  markSeen().then(() => sendResponse(true));
  return true;
});
// 换上的图标浏览器重启后不保留，后台每次启动都按记录重画一次
paintIcon().catch((error) => console.warn(error));
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== 'codex-check') return;
  run().then(() => sendResponse(true));
  return true;
});
