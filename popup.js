// SPDX-License-Identifier: GPL-3.0-only
'use strict';

const DEFAULTS = { rail: true, width: true, rowFold: true, dot: true, blocks: true, pin: true, stay: true, lead: true, remember: true, toc: true, update: true };
const API_ORIGIN = 'https://codex-resets.com/*';
const store = chrome.storage.local;
const $ = (id) => document.getElementById(id);
const boxes = [...document.querySelectorAll('input[data-key]')];
const status = $('status');
const report = $('report');

$('version').textContent = `v${chrome.runtime.getManifest().version}`;

$('open-library').addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: 'open-library' });
  window.close();
});

// ---------------------------------------------------------------- 新版提醒（repo.js 填了仓库才有）

const newer = (a, b) => {
  const x = String(a).split('.').map(Number);
  const y = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  }
  return false;
};

if (globalThis.ACF_REPO) {
  $('row-update').hidden = false;
  chrome.runtime.sendMessage({ type: 'update-check' }).then(async () => {
    const { updateState } = await store.get('updateState');
    if (!updateState?.latest || !newer(updateState.latest, chrome.runtime.getManifest().version)) return;
    $('update-version').textContent = updateState.latest;
    $('update-link').href = `https://github.com/${globalThis.ACF_REPO}`;
    $('update').hidden = false;
    if (updateState.unseen) chrome.runtime.sendMessage({ type: 'update-seen' });
  });
}

// ---------------------------------------------------------------- 标签页

const tabs = [...document.querySelectorAll('[role="tab"]')];
function showTab(name) {
  for (const tab of tabs) tab.setAttribute('aria-selected', String(tab.dataset.tab === name));
  for (const tab of tabs) $(`tab-${tab.dataset.tab}`).hidden = tab.dataset.tab !== name;
}
for (const tab of tabs) tab.addEventListener('click', () => showTab(tab.dataset.tab));

// ---------------------------------------------------------------- 全部对话：所有网站里钉住的和标了色的，点一条就过去

const S = globalThis.ACF_SHARED;
const PIN = '<svg viewBox="0 0 16 16" aria-hidden="true"><g transform="rotate(45 8 8)"><path d="M5.5 1.5h5M6.5 1.5V6L4.5 9.2h7L9.5 6V1.5"/><path d="M8 9.2V15"/></g></svg>';
const siteName = (host) => globalThis.ACF_SITES.find((s) => s.hosts.includes(host))?.name || host;
const passes = (item, f) => !f || (f === 'pin' ? item.pinned : item.color === f);
let saved = [];
let filter = ''; // 空 = 全部；'pin'；颜色名

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  if (tag === 'button') node.type = 'button';
  return node;
}

function pinMark() {
  const mark = el('span', 'pinmark');
  mark.innerHTML = PIN;
  return mark;
}

const listed = () => saved.filter((item) => passes(item, filter));

function renderSaved() {
  if (filter && !listed().length) filter = '';
  const counts = [['', '全部'], ['pin', '图钉'], ...S.MARK_COLORS]
    .map(([f, label]) => [f, label, saved.filter((item) => passes(item, f)).length])
    .filter(([f, , count]) => !f || count);
  $('chips').replaceChildren(
    ...(counts.length > 2 ? counts : []).map(([f, label, count]) => {
      const chip = el('button', 'chip');
      if (f === 'pin') chip.append(pinMark(), String(count));
      else if (f) {
        chip.dataset.color = f;
        chip.append(el('i', 'dot'), String(count));
      } else chip.append(`${label} ${count}`);
      chip.title = `${label} ${count}`;
      chip.setAttribute('aria-label', chip.title);
      chip.setAttribute('aria-pressed', String(filter === f));
      chip.addEventListener('click', () => {
        filter = f;
        $('saved-status').textContent = '';
        renderSaved();
      });
      return chip;
    })
  );
  $('items').replaceChildren(
    ...listed().map((item) => {
      const row = el('button');
      const mark = el('span', 'mark');
      if (item.color) {
        mark.dataset.color = item.color;
        mark.append(el('i', 'dot'));
      } else mark.append(pinMark());
      const text = el('span', 'text');
      if (item.color && item.pinned) text.append(pinMark());
      if (item.kind !== '问答') text.append(el('em', '', item.kind));
      text.append(item.name || item.text || '（打开对话后显示）');
      const title = item.title && item.title !== siteName(item.host) ? item.title : '';
      const where = el('span', 'where', [title, siteName(item.host)].filter(Boolean).join(' · '));
      row.append(mark, text, where);
      row.title = item.name || item.text;
      row.addEventListener('click', () => openSaved(item));
      return row;
    })
  );
  $('saved-empty').hidden = saved.length > 0;
  $('export').hidden = !saved.length;
}

// 眼前这一页就是那个对话就直接跳过去，否则新开一页，打开后接着跳
async function openSaved(item) {
  const key = item.markKey || item.pinKey;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const reply = await chrome.tabs.sendMessage(tab.id, { type: 'acf-jump', host: item.host, key });
    if (reply?.jumped) return window.close();
  } catch {
    // 当前不是对话页
  }
  const url = new URL(item.url);
  if (url.protocol !== 'https:' || url.hostname !== item.host) return;
  await store.set({ pendingJump: { host: item.host, key, t: Date.now() } });
  chrome.tabs.create({ url: url.href });
}

const HEADING = '全部收藏';
const exported = () => listed().map((item) => S.safeSnap({ ...item, text: item.name || item.text }));

function copySaved() {
  const list = exported();
  S.copyRich(Promise.resolve(list), (l) => S.exportHTML(l, HEADING, false), (l) => S.exportText(l, HEADING))
    .then(() => ($('saved-status').textContent = `已复制 ${list.length} 条`))
    .catch(() => ($('saved-status').textContent = '复制失败'));
}

function saveSaved() {
  const list = exported();
  S.saveFile(S.exportHTML(list, HEADING, true), '收藏');
  $('saved-status').textContent = `已下载 ${list.length} 条`;
}

$('export').append(S.exportMenu(copySaved, saveSaved));
store.get(null, (all) => {
  saved = S.readItems(all).sort((a, b) => b.time - a.time);
  renderSaved();
});

// ---------------------------------------------------------------- 功能开关

store.get('settings', ({ settings }) => {
  const current = { ...DEFAULTS, ...settings };
  for (const box of boxes) box.checked = current[box.dataset.key];
});

for (const box of boxes) {
  box.addEventListener('change', () => {
    store.set({ settings: Object.fromEntries(boxes.map((b) => [b.dataset.key, b.checked])) });
    if (box.dataset.key === 'remember' && !box.checked) {
      store.get(null, (all) => store.remove(Object.keys(all).filter((name) => name.startsWith('fold:'))));
    }
  });
}

$('diagnose').addEventListener('click', async () => {
  let text;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    ({ report: text } = await chrome.tabs.sendMessage(tab.id, { type: 'acf-diagnose' }));
  } catch {
    status.textContent = '请在 AI 对话页使用（更新后先刷新）';
    return;
  }
  report.value = text;
  report.hidden = false;
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = '已复制';
  } catch {
    report.select();
    status.textContent = '复制失败，请手动全选';
  }
});

// ---------------------------------------------------------------- 快捷操作

if (!/Mac/.test(navigator.userAgent)) {
  const names = { alt: 'Alt', undo: 'Ctrl+Z', redo: 'Ctrl+Shift+Z' };
  for (const [kind, name] of Object.entries(names)) {
    for (const key of document.querySelectorAll(`kbd.${kind}`)) key.textContent = name;
  }
}

const COMMANDS = { 'prev-prompt': '上一提问', 'next-prompt': '下一提问', 'toggle-reply': '收起回复' };

chrome.commands.getAll((list) => {
  $('shortcuts').replaceChildren(
    ...Object.entries(COMMANDS).map(([name, label]) => {
      const row = document.createElement('div');
      row.className = 'line';
      const what = document.createElement('span');
      what.textContent = label;
      const kbd = document.createElement('kbd');
      kbd.textContent = list.find((command) => command.name === name)?.shortcut || '未设置';
      row.append(what, kbd);
      return row;
    })
  );
});

$('edit-shortcuts').addEventListener('click', () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }));

$('replay-guide').addEventListener('click', async () => {
  await new Promise((done) => store.remove('guide', done));
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const reply = await chrome.tabs.sendMessage(tab.id, { type: 'acf-guide' });
    if (reply?.started) return window.close(); // 引导就在眼前这一页，面板让开
  } catch {
    // 当前不是对话页
  }
  $('guide-status').textContent = '打开 AI 对话页即可查看';
});

// ---------------------------------------------------------------- Codex 提醒

const codexBoxes = [...document.querySelectorAll('input[data-codex]')];
const codexStatus = $('codex-status');
let prefs = { regular: false, banked: false, since: {}, coupons: [] };
let state = {};

const when = (ms) =>
  new Date(ms).toLocaleString('zh-CN', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

const remaining = (ms) => {
  if (ms <= 0) return '已过期';
  if (ms >= 3 * 86400000) return `剩 ${Math.floor(ms / 86400000)} 天`;
  if (ms >= 86400000) return `剩 ${Math.floor(ms / 86400000)} 天 ${Math.floor((ms % 86400000) / 3600000)} 小时`;
  if (ms >= 3600000) return `剩 ${Math.floor(ms / 3600000)} 小时`;
  return '不到 1 小时';
};

const save = () => store.set({ codexPrefs: prefs });

// 必须在点击的当下直接调用，中间不能先等别的
const ask = (online) =>
  chrome.permissions.request({ permissions: ['alarms', 'notifications'], ...(online && { origins: [API_ORIGIN] }) });

function render() {
  for (const box of codexBoxes) box.checked = prefs[box.dataset.codex];
  const online = prefs.regular || prefs.banked;
  for (const type of ['regular', 'banked']) {
    const latest = state.latest?.[type];
    const cell = $(`latest-${type}`);
    const text = latest ? `上次 ${when(latest.at)}` : '';
    if (!latest?.url) {
      cell.textContent = text;
      continue;
    }
    // 时间本身就是原帖链接
    const link = document.createElement('a');
    link.href = latest.url;
    link.target = '_blank';
    link.rel = 'noreferrer';
    link.title = '查看原帖';
    link.textContent = text;
    cell.replaceChildren(link);
  }
  $('check').hidden = !online;
  $('checked').textContent = state.error
    ? '连接失败，稍后重试'
    : state.checkedAt
      ? `检查于 ${when(state.checkedAt)}`
      : online
        ? '等待检查'
        : '开启后每半小时检查';

  $('coupons').replaceChildren(
    ...prefs.coupons.map((coupon) => {
      const item = document.createElement('li');
      const text = document.createElement('span');
      text.textContent = `${when(coupon.expires)} 到期 · ${remaining(coupon.expires - Date.now())}`;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '删除';
      remove.addEventListener('click', () => {
        prefs.coupons = prefs.coupons.filter((other) => other.id !== coupon.id);
        save();
        render();
      });
      item.append(text, remove);
      return item;
    })
  );
}

for (const box of codexBoxes) {
  box.addEventListener('change', () => {
    const type = box.dataset.codex;
    prefs[type] = box.checked;
    prefs.since = { ...prefs.since, [type]: Date.now() };
    codexStatus.textContent = '';
    save();
    if (box.checked) {
      ask(true).then((granted) => {
        if (granted) return;
        prefs[type] = false;
        save();
        render();
        codexStatus.textContent = '未获授权';
      });
    }
    render();
  });
}

$('coupon-add').addEventListener('click', () => {
  const date = $('coupon-date').value;
  if (!date) return void (codexStatus.textContent = '请选择日期');
  const expires = new Date(`${date}T${$('coupon-time').value || '23:59'}`).getTime();
  if (!(expires > Date.now())) return void (codexStatus.textContent = '时间已过');
  prefs.coupons = [...prefs.coupons, { id: Date.now().toString(36), expires }].sort((a, b) => a.expires - b.expires);
  codexStatus.textContent = '';
  save();
  ask(false).then((granted) => {
    if (!granted) codexStatus.textContent = '已记录，未授权通知';
  });
  $('coupon-date').value = $('coupon-time').value = '';
  render();
});

$('check').addEventListener('click', async () => {
  $('checked').textContent = '检查中…';
  await chrome.runtime.sendMessage({ type: 'codex-check' });
  store.get('codexState', ({ codexState }) => {
    state = codexState || {};
    render();
  });
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes.codexState) return;
  state = changes.codexState.newValue || {};
  render();
});

store.get(['codexPrefs', 'codexState'], async ({ codexPrefs, codexState }) => {
  prefs = { ...prefs, ...codexPrefs };
  state = codexState || {};
  // 授权框被拒绝或关掉时面板可能已经合上了，这里把开关对回实际情况
  if (prefs.regular || prefs.banked) {
    const granted = await chrome.permissions.contains({ permissions: ['alarms', 'notifications'], origins: [API_ORIGIN] });
    if (!granted) {
      prefs.regular = prefs.banked = false;
      save();
    }
  }
  render();
  // 有没看过的提醒时直接打开这一页
  const { codexUnseen } = await store.get('codexUnseen');
  if (codexUnseen) {
    showTab('codex');
    chrome.runtime.sendMessage({ type: 'codex-seen' });
  }
});
