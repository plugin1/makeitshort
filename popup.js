// SPDX-License-Identifier: GPL-3.0-only
'use strict';

const DEFAULTS = { rail: true, width: true, rowFold: true, dot: true, blocks: true, pin: true, stay: true, lead: true, remember: true, toc: true, update: true, blank: true, side: 'right' };
const T = globalThis.ACF_I18N.t;
globalThis.ACF_I18N.translateDocument();
const store = chrome.storage.local;
const $ = (id) => document.getElementById(id);
const boxes = [...document.querySelectorAll('input[data-key]')];
const status = $('status');
const report = $('report');

$('version').textContent = `v${chrome.runtime.getManifest().version}`;
// 联系我：点小猫出一张名片（走 GitHub 的问题区：公开、不用留个人信息），名片下面是“复制 Bug 诊断信息”
const contactBtn = $('contact');
const contactPop = $('contact-pop');
if (globalThis.ACF_REPO) {
  const [owner, repo] = String(globalThis.ACF_REPO).split('/');
  $('contact-link').href = `https://github.com/${globalThis.ACF_REPO}/issues/new`;
  $('contact-star').href = `https://github.com/${globalThis.ACF_REPO}`;
  $('contact-owner').textContent = owner;
  $('contact-repo').textContent = repo;
  $('contact-card').hidden = false;
}
function openContact(open) {
  contactPop.hidden = !open;
  contactBtn.setAttribute('aria-expanded', String(open));
  if (!open) return;
  const b = contactBtn.getBoundingClientRect();
  const q = contactPop.getBoundingClientRect();
  contactPop.style.setProperty('--arrow', `${Math.max(10, b.left + b.width / 2 - q.left - 4)}px`);
}
contactBtn.addEventListener('click', () => openContact(contactPop.hidden));
document.addEventListener('click', (e) => !contactPop.hidden && !contactPop.contains(e.target) && !contactBtn.contains(e.target) && openContact(false), true);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !contactPop.hidden) {
    openContact(false);
    contactBtn.focus();
  }
});

// 提示条浮在面板底部，几秒后自己收走
for (const id of ['status', 'guide-status', 'saved-status', 'shortcut-status', 'codex-status']) {
  const node = $(id);
  let timer;
  new MutationObserver(() => {
    clearTimeout(timer);
    if (node.textContent) timer = setTimeout(() => node.replaceChildren(), id === 'saved-status' ? 8000 : 5000);
  }).observe(node, { childList: true, characterData: true, subtree: true });
}

// 图标都在 popup.html 顶部的精灵图里
const SVGNS = 'http://www.w3.org/2000/svg';
function icon(name) {
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVGNS, 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
}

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
const siteName = (host) => T(globalThis.ACF_SITES.find((s) => s.hosts.includes(host))?.name || host);
const passes = (item, f) => !f || (f === 'pin' ? item.pinned : f === 'todo' ? item.todo : item.color === f);
let saved = [];
let filter = ''; // 空 = 全部；'pin'；'todo'；颜色名

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  if (tag === 'button') node.type = 'button';
  return node;
}

function iconButton(name, title, className = '') {
  const button = el('button', `icon ${className}`.trim());
  button.title = title;
  button.setAttribute('aria-label', title);
  button.append(icon(name));
  return button;
}

function pinMark() {
  const mark = el('span', 'pinmark');
  mark.innerHTML = PIN;
  return mark;
}

function todoMark() {
  const mark = el('span', 'pinmark');
  mark.innerHTML = S.PAPERPIN;
  return mark;
}

const listed = () => saved.filter((item) => passes(item, filter));

// ---- 点行首的圆圈 / 图钉取消它；先冒个小气泡问一句，免得误触
let confirming = null; // { bubble, button }
function closeConfirm() {
  if (!confirming) return;
  confirming.button.setAttribute('aria-expanded', 'false');
  confirming.bubble.remove();
  confirming = null;
}

function cancelButton(item, kind) {
  const button = el('button');
  if (kind === 'mark') {
    button.dataset.color = item.color;
    button.append(el('i', 'dot'));
  } else if (kind === 'todo') button.append(todoMark());
  else button.append(pinMark());
  button.title = kind === 'mark' ? T('取消标记') : kind === 'todo' ? T('清掉这个清单') : T('取消图钉');
  button.setAttribute('aria-label', button.title);
  button.setAttribute('aria-expanded', 'false');
  button.addEventListener('click', (e) => {
    e.stopPropagation();
    const same = confirming?.button === button;
    closeConfirm();
    if (!same) askCancel(item, kind, button);
  });
  return button;
}

function askCancel(item, kind, button) {
  const bubble = el('div', 'confirm');
  bubble.setAttribute('role', 'alertdialog');
  const yes = iconButton('check', T('确定'), 'go');
  const no = iconButton('x', T('算了'));
  bubble.append(el('span', '', T('确定取消收藏吗？')), yes, no);
  yes.addEventListener('click', () => {
    closeConfirm();
    cancelSaved(item, kind);
  });
  no.addEventListener('click', closeConfirm);
  const host = $('tab-saved');
  host.append(bubble);
  button.setAttribute('aria-expanded', 'true');
  const at = button.getBoundingClientRect();
  const base = host.getBoundingClientRect();
  const room = document.documentElement.clientHeight - at.bottom;
  const above = room < bubble.offsetHeight + 12 && at.top > bubble.offsetHeight + 12;
  bubble.toggleAttribute('data-above', above);
  bubble.style.left = `${Math.max(4, Math.min(at.left - base.left - 8, base.width - bubble.offsetWidth - 4))}px`;
  bubble.style.top = `${(above ? at.top - bubble.offsetHeight - 6 : at.bottom + 6) - base.top}px`;
  bubble.style.setProperty('--arrow', `${Math.max(6, at.left - base.left + at.width / 2 - parseFloat(bubble.style.left) - 4)}px`);
  confirming = { bubble, button };
  no.focus();
}

// 只取消被点的那一种；同一条既标了色又钉了图钉时，另一种留着
async function cancelSaved(item, kind) {
  const names =
    kind === 'mark'
      ? ['mark:', 'note:', 'snap:', 'toc:'].map((p) => p + item.markId)
      : kind === 'todo'
        ? [`todo:${item.todoId}`]
        : ['pin:', 'pinsnap:'].map((p) => p + item.pinId);
  const before = await store.get(names);
  await store.remove(names);
  const status = $('saved-status');
  status.textContent = T('已取消收藏 · ');
  const undo = el('button', 'small', T('撤销'));
  undo.addEventListener('click', async () => {
    await store.set(before);
    status.textContent = '';
  });
  status.append(undo);
}

document.addEventListener('pointerdown', (e) => confirming && !confirming.bubble.contains(e.target) && !confirming.button.contains(e.target) && closeConfirm(), true);
document.addEventListener('keydown', (e) => e.key === 'Escape' && closeConfirm(), true);

function renderSaved() {
  if (filter && !listed().length) filter = '';
  const counts = [['', T('全部')], ['pin', T('图钉')], ['todo', T('提问清单')], ...S.MARK_COLORS.map(([v, l]) => [v, T(l)])]
    .map(([f, label]) => [f, label, saved.filter((item) => passes(item, f)).length])
    .filter(([f, , count]) => !f || count);
  $('chips').replaceChildren(
    ...(counts.length > 2 ? counts : []).map(([f, label, count]) => {
      const chip = el('button', 'chip');
      if (f === 'pin') chip.append(pinMark(), String(count));
      else if (f === 'todo') chip.append(todoMark(), String(count));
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
  closeConfirm();
  $('items').replaceChildren(
    ...listed().map((item) => {
      const row = el('div', 'item');
      const marks = el('span', 'marks');
      if (item.color) marks.append(cancelButton(item, 'mark'));
      if (item.pinned) marks.append(cancelButton(item, 'pin'));
      if (item.todo) marks.append(cancelButton(item, 'todo'));
      const open = el('button', 'open');
      const text = el('span', 'text');
      if (item.kind !== '问答') text.append(el('em', '', T(item.kind)));
      text.append(item.name || item.text || T('（打开对话后显示）'));
      const title = item.title && item.title !== siteName(item.host) ? item.title : '';
      const where = el('span', 'where', [title, siteName(item.host)].filter(Boolean).join(' · '));
      open.append(text, where);
      open.title = item.name || item.text;
      open.addEventListener('click', () => openSaved(item));
      row.append(marks, open);
      return row;
    })
  );
  $('saved-empty').hidden = saved.length > 0;
  $('export').hidden = !saved.length;
}

// 眼前这一页就是那个对话就直接跳过去，否则新开一页，打开后接着跳
async function openSaved(item) {
  const key = item.markKey || item.pinKey || item.turnKey;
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

const HEADING = T('全部收藏');
const exported = () => listed().map((item) => S.safeSnap({ ...item, text: item.name || item.text }));

function copySaved() {
  const list = exported();
  S.copyRich(Promise.resolve(list), (l) => S.exportHTML(l, HEADING, false), (l) => S.exportText(l, HEADING))
    .then(() => ($('saved-status').textContent = T('已复制 {0} 条', list.length)))
    .catch(() => ($('saved-status').textContent = T('复制失败')));
}

function saveSaved() {
  const list = exported();
  S.saveFile(S.exportHTML(list, HEADING, true), T('收藏'));
  $('saved-status').textContent = T('已下载 {0} 条', list.length);
}

$('export').append(S.exportMenu(copySaved, saveSaved));
function reloadSaved() {
  store.get(null, (all) => {
    saved = S.readItems(all).sort((a, b) => b.time - a.time);
    renderSaved();
  });
}
reloadSaved();
// 在面板里取消后、或别的页面里标了新的，清单跟着变
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && Object.keys(changes).some((name) => /^(mark|pin|note|pinsnap|todo):/.test(name))) reloadSaved();
});

// ---------------------------------------------------------------- 功能开关

// 语言：改完面板自己立刻重画；对话页面刷新后生效
const langBox = $('lang');
for (const [value, label] of globalThis.ACF_I18N.LANGS) langBox.append(new Option(value === 'auto' ? T(label) : label, value));
langBox.value = globalThis.ACF_I18N.pref();
langBox.addEventListener('change', async () => {
  globalThis.ACF_I18N.setPref(langBox.value);
  await store.set({ lang: langBox.value });
  location.reload();
});
store.get('lang', ({ lang }) => {
  // 存储里的选择和这页读到的不一致（清过数据等）：按存储为准重画一次
  if ((lang || 'auto') !== globalThis.ACF_I18N.pref()) {
    globalThis.ACF_I18N.setPref(lang);
    location.reload();
  }
});

let current = { ...DEFAULTS };
const sides = [...document.querySelectorAll('button[data-side]')];
const paintSides = () => sides.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.side === current.side)));
store.get('settings', ({ settings }) => {
  current = { ...DEFAULTS, ...settings };
  for (const box of boxes) box.checked = current[box.dataset.key];
  paintSides();
});

for (const b of sides) {
  b.addEventListener('click', () => {
    current.side = b.dataset.side;
    paintSides();
    store.set({ settings: current });
  });
}

for (const box of boxes) {
  box.addEventListener('change', () => {
    current[box.dataset.key] = box.checked;
    store.set({ settings: current });
    if (box.dataset.key === 'remember' && !box.checked) {
      store.get(null, (all) => store.remove(Object.keys(all).filter((name) => name.startsWith('fold:') || name === 'recents')));
    }
  });
}

$('diagnose').addEventListener('click', async () => {
  openContact(false);
  let text;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    ({ report: text } = await chrome.tabs.sendMessage(tab.id, { type: 'acf-diagnose' }));
  } catch {
    status.textContent = T('请在 AI 对话页使用（更新后先刷新）');
    return;
  }
  report.value = text;
  report.hidden = false;
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = T('已复制');
  } catch {
    report.select();
    status.textContent = T('复制失败，请手动全选');
  }
});

// ---------------------------------------------------------------- 快捷操作

if (!/Mac/.test(navigator.userAgent)) {
  const names = { alt: 'Alt', undo: 'Ctrl+Z', redo: 'Ctrl+Shift+Z' };
  for (const [kind, name] of Object.entries(names)) {
    for (const key of document.querySelectorAll(`kbd.${kind}`)) key.textContent = name;
  }
}

// 快捷键在网页里响应；点一下组合，按下新的就改好了（Chrome 不让插件改它自己的快捷键页，所以直接在这里改）
const isMac = /Mac/.test(navigator.userAgent);
$('blank-menu').textContent = `${isMac ? '⌘' : 'Ctrl'} + ${T('右键')}`;
if (!isMac) for (const row of document.querySelectorAll('[data-cmdkey]')) row.title = row.title.replace(/⌘/g, 'Ctrl');
const shortcutStatus = $('shortcut-status');
let shortcuts = { ...S.SHORTCUT_DEFAULTS };
let recording = null; // 正在录哪个命令

function renderShortcuts() {
  $('shortcuts').replaceChildren(
    ...Object.entries(S.SHORTCUT_NAMES).map(([name, label]) => {
      const row = el('div', 'line');
      const combo = el('button', 'combo', S.comboLabel(shortcuts[name], isMac));
      combo.dataset.cmd = name;
      combo.title = T('点一下，再按新的快捷键');
      combo.addEventListener('click', () => record(name, combo));
      const wrap = el('span', 'combo-wrap');
      if (shortcuts[name] !== S.SHORTCUT_DEFAULTS[name]) {
        const reset = el('button', 'reset', '↺');
        reset.title = T('恢复默认 {0}', S.comboLabel(S.SHORTCUT_DEFAULTS[name], isMac));
        reset.addEventListener('click', () => saveShortcut(name, S.SHORTCUT_DEFAULTS[name]));
        wrap.append(reset);
      }
      wrap.append(combo);
      row.append(el('span', '', T(label)), wrap);
      return row;
    })
  );
}

function saveShortcut(name, combo) {
  shortcuts = { ...shortcuts, [name]: combo };
  shortcutStatus.textContent = '';
  store.set({ shortcuts });
  renderShortcuts();
}

function stopRecording() {
  if (!recording) return;
  document.removeEventListener('keydown', recording.onKey, true);
  recording.combo.removeAttribute('data-recording');
  recording = null;
  renderShortcuts();
}

function record(name, combo) {
  const same = recording?.name === name;
  stopRecording();
  if (same) return;
  shortcutStatus.textContent = '';
  combo = $('shortcuts').querySelector(`[data-cmd="${name}"]`);
  combo.dataset.recording = '';
  combo.textContent = T('按下新的组合…');
  const onKey = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') return stopRecording();
    const next = S.comboOf(e);
    if (!next) return; // 只按了修饰键，等后面那个键
    if (!S.comboUsable(next)) {
      shortcutStatus.textContent = T('要带上 {0} 其中之一', isMac ? '⌃ ⌥ ⌘' : 'Ctrl / Alt / Win');
      return;
    }
    if (S.RESERVED.includes(next)) {
      shortcutStatus.textContent = T('这个组合是撤销 / 恢复');
      return;
    }
    const clash = Object.keys(shortcuts).find((other) => other !== name && shortcuts[other] === next);
    if (clash) {
      shortcutStatus.textContent = T('和「{0}」重复了', T(S.SHORTCUT_NAMES[clash]));
      return;
    }
    stopRecording();
    saveShortcut(name, next);
  };
  recording = { name, combo, onKey };
  document.addEventListener('keydown', onKey, true);
}

document.addEventListener('pointerdown', (e) => recording && !e.target.closest?.('.combo') && stopRecording(), true);
store.get('shortcuts', (all) => {
  shortcuts = S.shortcutsOf(all.shortcuts);
  renderShortcuts();
});

$('replay-guide').addEventListener('click', async () => {
  await new Promise((done) => store.remove('guide', done));
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const reply = await chrome.tabs.sendMessage(tab.id, { type: 'acf-guide' });
    if (reply?.started) return window.close(); // 引导就在眼前这一页，面板让开
  } catch {
    // 当前不是对话页
  }
  $('guide-status').textContent = T('打开 AI 对话页即可查看');
});

// ---------------------------------------------------------------- 重置提醒（Codex、Claude）

const PLATFORMS = { codex: { name: 'Codex', origin: 'https://codex-resets.com/*' }, claude: { name: 'Claude', origin: 'https://claudereset.org/*' } };
const TYPES = ['regular', 'banked'];
const codexBoxes = [...document.querySelectorAll('input[data-codex]')];
const codexStatus = $('codex-status');
let prefs = { regular: false, banked: false, claude: { regular: false, banked: false }, since: {}, coupons: [], leads: [72, 24] };
const spanText = (hours) => (hours % 24 === 0 ? T('{0} 天', hours / 24) : T('{0} 小时', hours));
let state = {};

// 开关的键：Codex 沿用老的 'regular' / 'banked'，别的平台写成 '平台:类型'
const split = (key) => (key.includes(':') ? key.split(':') : ['codex', key]);
const keyOf = (platform, type) => (platform === 'codex' ? type : `${platform}:${type}`);
const isOn = (platform, type) => Boolean(platform === 'codex' ? prefs[type] : prefs[platform]?.[type]);
function setOn(platform, type, value) {
  if (platform === 'codex') prefs[type] = value;
  else prefs[platform] = { ...prefs[platform], [type]: value };
}
const anyOn = (platform) => TYPES.some((type) => isOn(platform, type));

const locale = () => globalThis.ACF_I18N.locale();
const when = (ms) => new Date(ms).toLocaleString(locale(), { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const short = (ms) => new Date(ms).toLocaleString(locale(), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

const remaining = (ms) => {
  if (ms <= 0) return T('已过期');
  if (ms >= 3 * 86400000) return T('剩 {0} 天', Math.floor(ms / 86400000));
  if (ms >= 86400000) return T('剩 {0} 天 {1} 小时', Math.floor(ms / 86400000), Math.floor((ms % 86400000) / 3600000));
  if (ms >= 3600000) return T('剩 {0} 小时', Math.floor(ms / 3600000));
  return T('不到 1 小时');
};

const save = () => store.set({ codexPrefs: prefs });

// 必须在点击的当下直接调用，中间不能先等别的
const ask = (platform) =>
  chrome.permissions.request({ permissions: ['alarms', 'notifications'], ...(platform && { origins: [PLATFORMS[platform].origin] }) });

// 到期前几小时提醒：常用的几档直接勾，也能自己加
const PRESETS = [168, 72, 24, 12, 3, 1];
const MAX_LEADS = 5;
const leadsBox = (() => {
  const wrap = el('span', 'drop');
  wrap.id = 'leads';
  const button = el('button', 'dropbtn');
  button.id = 'lead-btn';
  button.setAttribute('aria-haspopup', 'true');
  button.setAttribute('aria-expanded', 'false');
  button.append(el('span'), icon('down'));
  const menu = el('div', 'menu');
  menu.id = 'lead-menu';
  menu.hidden = true;
  const custom = el('div', 'add');
  custom.id = 'lead-form';
  const num = el('input');
  num.type = 'number';
  Object.assign(num, { id: 'lead-num', min: 1, max: 999, value: 1 });
  num.setAttribute('aria-label', T('提前多久'));
  const unit = el('select');
  unit.id = 'lead-unit';
  unit.setAttribute('aria-label', T('单位'));
  unit.append(new Option(T('天'), '24'), new Option(T('小时'), '1'));
  const add = iconButton('plus', T('再加一个提醒时间'));
  add.id = 'lead-add';
  custom.append(num, unit, add);
  menu.append(el('div', 'opts'), el('hr'), custom);
  wrap.append(button, menu);
  const [before, after = ''] = T('到期前 {0} 提醒').split('{0}');
  $('lead-sentence').replaceChildren(before, wrap, after);
  return wrap;
})();
const leadMenu = $('lead-menu');
const leadButton = $('lead-btn');

function openLeadMenu(open) {
  leadMenu.hidden = !open;
  leadButton.setAttribute('aria-expanded', String(open));
  if (!open) return;
  $('lead-tip').classList.add('open');
  // 下面放不下就向上展开
  leadMenu.classList.remove('up');
  const room = document.body.getBoundingClientRect().bottom - leadButton.getBoundingClientRect().bottom;
  leadMenu.classList.toggle('up', room < leadMenu.offsetHeight + 8);
}
leadButton.addEventListener('click', () => openLeadMenu(leadMenu.hidden));

function renderLeads() {
  const leads = [...new Set(prefs.leads)].sort((a, b) => b - a);
  leadButton.firstChild.textContent = leads.length ? leads.map(spanText).join(' · ') : T('不提醒');
  const hours = [...new Set([...PRESETS, ...leads])].sort((a, b) => b - a);
  leadMenu.firstChild.replaceChildren(
    ...hours.map((h) => {
      const row = el('label', 'opt');
      const box = el('input');
      box.type = 'checkbox';
      box.dataset.lead = String(h);
      box.checked = leads.includes(h);
      box.addEventListener('change', () => {
        if (box.checked && leads.length >= MAX_LEADS) {
          box.checked = false;
          codexStatus.textContent = T('最多 {0} 个提醒时间', MAX_LEADS);
          return;
        }
        prefs.leads = box.checked ? [...leads, h] : leads.filter((x) => x !== h);
        save();
        renderLeads();
      });
      row.append(box, spanText(h));
      return row;
    })
  );
}

function render() {
  for (const box of codexBoxes) {
    const [platform, type] = split(box.dataset.codex);
    box.checked = isOn(platform, type);
    box.title = `${PLATFORMS[platform].name} · ${T(type === 'banked' ? '官方发券提醒' : '官方重置提醒')}`;
  }
  const online = Object.keys(PLATFORMS).some(anyOn);
  for (const platform of Object.keys(PLATFORMS)) {
    for (const type of TYPES) {
      const key = keyOf(platform, type);
      const latest = state.latest?.[key];
      const cell = $(`latest-${key.replace(':', '-')}`);
      const text = latest ? T('上次 {0}', short(latest.at)) : '';
      if (!latest?.url) {
        cell.textContent = text;
        cell.title = latest ? T('上次 {0}', when(latest.at)) : '';
        continue;
      }
      // 时间本身就是原帖链接
      const link = document.createElement('a');
      link.href = latest.url;
      link.target = '_blank';
      link.rel = 'noreferrer';
      link.title = `${T('上次 {0}', when(latest.at))} · ${T('查看原帖')}`;
      link.textContent = text;
      cell.replaceChildren(link);
    }
  }
  $('check').hidden = !online;
  $('checked').textContent = state.error
    ? T('连接失败，稍后重试')
    : state.checkedAt
      ? T('检查于 {0}', short(state.checkedAt))
      : online
        ? T('等待检查')
        : T('开启后每半小时检查');
  renderLeads();

  const coupons = [...prefs.coupons].sort((x, y) => x.expires - y.expires);
  $('coupons-empty').hidden = coupons.length > 0;
  $('coupons').replaceChildren(
    ...coupons.map((coupon) => {
      const item = document.createElement('li');
      const platform = el('span', 'chip-p', PLATFORMS[coupon.platform]?.name || PLATFORMS.codex.name);
      const text = el('span', 'what', T('{0} 到期 · {1}', when(coupon.expires), remaining(coupon.expires - Date.now())));
      text.title = text.textContent;
      const remove = iconButton('x', T('删除'));
      remove.addEventListener('click', () => {
        prefs.coupons = prefs.coupons.filter((other) => other.id !== coupon.id);
        save();
        render();
      });
      item.append(platform, text, remove);
      return item;
    })
  );
}

for (const box of codexBoxes) {
  box.addEventListener('change', () => {
    const key = box.dataset.codex;
    const [platform, type] = split(key);
    setOn(platform, type, box.checked);
    prefs.since = { ...prefs.since, [key]: Date.now() };
    codexStatus.textContent = '';
    save();
    if (box.checked) {
      ask(platform).then((granted) => {
        if (granted) return;
        setOn(platform, type, false);
        save();
        render();
        codexStatus.textContent = T('未获授权');
      });
    }
    render();
  });
}

// ---- 添加重置券：点加号冒出一个小气泡，选平台、日期、时间，再点对勾
let couponPlatform = 'codex';
const platformButtons = [...document.querySelectorAll('#coupon-platform button')];
function paintPlatform() {
  for (const b of platformButtons) b.setAttribute('aria-pressed', String(b.dataset.platform === couponPlatform));
}
for (const b of platformButtons) {
  b.addEventListener('click', () => {
    couponPlatform = b.dataset.platform;
    paintPlatform();
  });
}

function openCouponForm(open) {
  $('coupon-form').hidden = !open;
  $('coupon-new').setAttribute('aria-expanded', String(open));
  codexStatus.textContent = '';
  if (!open) return;
  // 默认选正在关注的那个平台
  couponPlatform = ['codex', 'claude'].find(anyOn) || 'codex';
  paintPlatform();
  $('coupon-date').focus();
}
$('coupon-new').addEventListener('click', () => openCouponForm($('coupon-form').hidden));

$('coupon-add').addEventListener('click', () => {
  const date = $('coupon-date').value;
  if (!date) return void (codexStatus.textContent = T('请选择日期'));
  const expires = new Date(`${date}T${$('coupon-time').value || '23:59'}`).getTime();
  if (!(expires > Date.now())) return void (codexStatus.textContent = T('时间已过'));
  prefs.coupons = [...prefs.coupons, { id: Date.now().toString(36), expires, platform: couponPlatform }].sort((a, b) => a.expires - b.expires);
  codexStatus.textContent = '';
  save();
  ask().then((granted) => {
    if (!granted) codexStatus.textContent = T('已记录，未授权通知');
  });
  $('coupon-date').value = $('coupon-time').value = '';
  openCouponForm(false);
  render();
});

$('lead-add').addEventListener('click', () => {
  const hours = Math.round(Number($('lead-num').value) * Number($('lead-unit').value));
  if (!(hours >= 1 && hours <= 999 * 24)) return void (codexStatus.textContent = T('请填一个正数'));
  if (prefs.leads.includes(hours)) return void (codexStatus.textContent = T('已经有这个时间了'));
  if (prefs.leads.length >= MAX_LEADS) return void (codexStatus.textContent = T('最多 {0} 个提醒时间', MAX_LEADS));
  codexStatus.textContent = '';
  prefs.leads = [...prefs.leads, hours];
  save();
  renderLeads();
});

// 点别处、按 Esc：收起小气泡和下拉
document.addEventListener(
  'pointerdown',
  (e) => {
    if (!$('coupon-form').hidden && !$('coupon-form').contains(e.target) && !$('coupon-new').contains(e.target)) openCouponForm(false);
    if (!leadMenu.hidden && !leadMenu.contains(e.target) && !leadButton.contains(e.target)) openLeadMenu(false);
  },
  true
);
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  openCouponForm(false);
  openLeadMenu(false);
});

$('check').addEventListener('click', async () => {
  $('checked').textContent = T('检查中…');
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
  prefs = { ...prefs, ...codexPrefs, claude: { regular: false, banked: false, ...codexPrefs?.claude } };
  state = codexState || {};
  // 授权框被拒绝或关掉时面板可能已经合上了，这里把开关对回实际情况
  for (const [platform, { origin }] of Object.entries(PLATFORMS)) {
    if (!anyOn(platform)) continue;
    if (await chrome.permissions.contains({ permissions: ['alarms', 'notifications'], origins: [origin] })) continue;
    for (const type of TYPES) setOn(platform, type, false);
    save();
  }
  render();
  // 有没看过的提醒时直接打开这一页
  const { codexUnseen } = await store.get('codexUnseen');
  if (codexUnseen) {
    showTab('codex');
    chrome.runtime.sendMessage({ type: 'codex-seen' });
  }
});

// ---------------------------------------------------------------- ⓘ 说明气泡：悬停就出现，点一下可以钉住

for (const tip of document.querySelectorAll('.tip')) {
  tip.querySelector('button').addEventListener('click', () => tip.classList.toggle('open'));
}
document.addEventListener('pointerdown', (e) => {
  for (const tip of document.querySelectorAll('.tip.open')) if (!tip.contains(e.target)) tip.classList.remove('open');
});
