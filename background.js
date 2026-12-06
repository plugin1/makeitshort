// SPDX-License-Identifier: GPL-3.0-only
// 几件事：把快捷键转给当前标签页（引导里要写按键时也由这里告诉）；打开收藏库；
// Codex 重置提醒（默认关闭，打开后才申请权限、才联网）；新版提醒（repo.js 填了仓库才会查）
'use strict';

importScripts('repo.js');

chrome.commands.onCommand.addListener((command, tab) => {
  if (tab?.id == null) return;
  // 当前标签页不是支持的网站时没人接收，忽略即可
  chrome.tabs.sendMessage(tab.id, { type: 'acf-command', command }, () => void chrome.runtime.lastError);
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== 'acf-commands') return;
  chrome.commands.getAll(sendResponse);
  return true;
});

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

const API = 'https://codex-resets.com/api/v1/resets';
const API_ORIGIN = 'https://codex-resets.com/*';
const ALARM = 'codex-check';
const MINUTES = 30;
const DAY = 24 * 3600 * 1000;
const TITLES = { regular: 'Codex 官方重置了用量', banked: 'Codex 官方发了重置券' };

// 有没看过的提醒时，图标右上角插一颗图钉；打开面板看过就拔掉
const PLAIN = { 16: 'icons/16.png', 32: 'icons/32.png', 48: 'icons/48.png' };
const PINNED = { 16: 'icons/16-pin.png', 32: 'icons/32-pin.png', 48: 'icons/48-pin.png' };

async function paintIcon() {
  const { codexUnseen, updateState } = await chrome.storage.local.get(['codexUnseen', 'updateState']);
  const update = Boolean(updateState?.unseen) && newer(updateState.latest, chrome.runtime.getManifest().version);
  await chrome.action.setIcon({ path: codexUnseen || update ? PINNED : PLAIN });
  const title = codexUnseen ? '长话短收 · Codex 有新提醒' : update ? '长话短收 · 有新版本' : '长话短收';
  await chrome.action.setTitle({ title });
}

async function markSeen() {
  await chrome.storage.local.remove('codexUnseen');
  await paintIcon();
}

const when = (ms) =>
  new Date(ms).toLocaleString('zh-CN', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

// codexPrefs 只由面板写，codexState 只在这里写
async function load() {
  const { codexPrefs, codexState } = await chrome.storage.local.get(['codexPrefs', 'codexState']);
  return {
    prefs: { regular: false, banked: false, since: {}, coupons: [], ...codexPrefs },
    state: { latest: {}, notified: {}, warned: {}, links: {}, ...codexState },
  };
}

async function notify(state, id, title, message, url) {
  state.links[id] = url;
  await chrome.notifications.create(id, { type: 'basic', iconUrl: chrome.runtime.getURL('icons/128.png'), title, message });
  await chrome.storage.local.set({ codexUnseen: true });
  await paintIcon();
}

async function checkResets(prefs, state) {
  try {
    const response = await fetch(API, { cache: 'no-store', credentials: 'omit' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const { data } = await response.json();
    for (const type of Object.keys(TITLES)) {
      const newest = data
        .filter((item) => item.reset_type === type && Date.parse(item.announced_at))
        .sort((a, b) => Date.parse(b.announced_at) - Date.parse(a.announced_at))[0];
      if (!newest) continue;
      const at = Date.parse(newest.announced_at);
      // 第三方给的链接只认 X 原帖
      const url = String(newest.source?.url || '');
      state.latest[type] = { at, url: url.startsWith('https://x.com/') ? url : '' };
      // 打开开关之前的旧消息不提醒
      if (!prefs[type] || at <= Math.max(prefs.since[type] || Date.now(), state.notified[type] || 0)) continue;
      state.notified[type] = at;
      await notify(state, `codex:${type}`, TITLES[type], `${when(at)} 公布。点开看原帖。`, state.latest[type].url || 'https://codex-resets.com/');
    }
    state.checkedAt = Date.now();
    state.error = '';
  } catch (error) {
    state.error = String(error?.message || error);
  }
}

// 自己填的重置券：到期前 3 天、1 天各提醒一次
async function checkCoupons(prefs, state) {
  const ids = new Set(prefs.coupons.map((coupon) => coupon.id));
  for (const id of Object.keys(state.warned)) if (!ids.has(id)) delete state.warned[id];
  for (const coupon of prefs.coupons) {
    const left = coupon.expires - Date.now();
    const stage = left <= 0 ? 0 : left <= DAY ? 1 : left <= 3 * DAY ? 3 : 0;
    if (!stage || (state.warned[coupon.id] ?? Infinity) <= stage) continue;
    state.warned[coupon.id] = stage;
    await notify(state, `codex:coupon:${coupon.id}`, '你的 Codex 重置券快过期了', `${when(coupon.expires)} 到期，不到 ${stage} 天了。`, '');
  }
}

async function update() {
  // 权限没批下来时这两个接口不存在
  if (!chrome.alarms || !chrome.notifications) return;
  const { prefs, state } = await load();
  const online = prefs.regular || prefs.banked;
  if (!online && !prefs.coupons.some((coupon) => coupon.expires > Date.now())) {
    await chrome.alarms.clear(ALARM);
    return;
  }
  if (!(await chrome.alarms.get(ALARM))) await chrome.alarms.create(ALARM, { periodInMinutes: MINUTES });
  if (online && (await chrome.permissions.contains({ origins: [API_ORIGIN] }))) await checkResets(prefs, state);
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
