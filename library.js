// SPDX-License-Identifier: GPL-3.0-only
// 收藏库：所有网站、所有对话里钉住的和标了色的内容。只读写本机存储，不联网。
'use strict';

const S = globalThis.ACF_SHARED;
const store = chrome.storage.local;
const $ = (id) => document.getElementById(id);
const PIN = '<svg viewBox="0 0 16 16" aria-hidden="true"><g transform="rotate(45 8 8)"><path d="M5.5 1.5h5M6.5 1.5V6L4.5 9.2h7L9.5 6V1.5"/><path d="M8 9.2V15"/></g></svg>';

let items = [];
let shown = [];
let filter = ''; // 空 = 全部；'pin'；'todo'；颜色名
let site = '';
const opened = new Set(); // 展开着的卡片

const T = globalThis.ACF_I18N.t;
globalThis.ACF_I18N.translateDocument();
const siteName = (host) => T(globalThis.ACF_SITES.find((s) => s.hosts.includes(host))?.name || host);
const passes = (item, f) => !f || (f === 'pin' ? item.pinned : f === 'todo' ? item.todo : item.color === f);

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

function todoMark() {
  const mark = el('span', 'pinmark');
  mark.innerHTML = S.PAPERPIN;
  return mark;
}

async function load() {
  items = S.readItems(await store.get(null)).map(S.safeSnap);
  render();
}

// 按对话分组，对话里按提问分组；最近动过的对话在最前
function grouped(list) {
  const chats = new Map();
  for (const item of list) {
    const chatId = item.host + item.path;
    let chat = chats.get(chatId);
    if (!chat) chats.set(chatId, (chat = { host: item.host, url: item.url, title: '', time: 0, turns: new Map() }));
    chat.title ||= item.title && item.title !== siteName(item.host) ? item.title : '';
    chat.time = Math.max(chat.time, item.time);
    let turn = chat.turns.get(item.turnKey);
    if (!turn) chat.turns.set(item.turnKey, (turn = { prompt: '', order: Infinity, time: Infinity, items: [] }));
    turn.prompt ||= item.prompt;
    if (Number.isInteger(item.order) && item.order >= 0) turn.order = Math.min(turn.order, item.order);
    turn.time = Math.min(turn.time, item.time || Infinity);
    turn.items.push(item);
  }
  const by = (a, b) => (a === b ? 0 : a < b ? -1 : 1);
  return [...chats.values()]
    .sort((a, b) => b.time - a.time)
    .map((chat) => ({
      ...chat,
      turns: [...chat.turns.values()]
        .sort((a, b) => by(a.order, b.order) || by(a.time, b.time))
        .map((turn) => ({
          ...turn,
          items: turn.items.sort((a, b) => by(a.kind !== '问答', b.kind !== '问答') || by(a.place ?? Infinity, b.place ?? Infinity) || by(a.time, b.time)),
        })),
    }));
}

const query = () => $('search').value.trim().toLowerCase();

function matches(item, q) {
  return !q || [item.name, item.title, item.prompt, item.text, item.snap?.md].some((v) => String(v || '').toLowerCase().includes(q));
}

function renderChips(base) {
  const chips = [['', T('全部')], ['pin', T('图钉')], ['todo', T('提问清单')], ...S.MARK_COLORS.map(([v, l]) => [v, T(l)])].filter(([f]) => !f || f === filter || base.some((i) => passes(i, f)));
  $('chips').replaceChildren(
    ...chips.map(([f, label]) => {
      const chip = el('button', 'chip', `${label} ${base.filter((i) => passes(i, f)).length}`);
      chip.dataset.filter = f;
      chip.setAttribute('aria-pressed', String(filter === f));
      if (f === 'pin') chip.prepend(pinMark());
      else if (f === 'todo') chip.prepend(todoMark());
      else if (f) {
        chip.dataset.color = f;
        chip.prepend(el('i', 'dot'));
      }
      chip.addEventListener('click', () => {
        filter = f;
        render();
      });
      return chip;
    })
  );
}

function renderSites() {
  const hosts = [...new Set(items.map((i) => siteName(i.host)))].sort();
  if (!hosts.includes(site)) site = '';
  $('site').hidden = hosts.length < 2;
  $('site').replaceChildren(...[['', T('全部网站')], ...hosts.map((h) => [h, h])].map(([value, label]) => new Option(label, value)));
  $('site').value = site;
}

function card(item) {
  const box = el('article');
  box.dataset.id = item.id;
  const bar = el('div', 'bar');
  if (item.pinned) bar.append(pinMark());
  if (item.todo) bar.append(todoMark());
  if (item.color) {
    const dot = el('i', 'dot');
    box.dataset.color = item.color;
    bar.append(dot);
  }
  bar.append(el('span', 'kind', T(item.kind)));
  if (item.name) bar.append(el('strong', '', item.name));
  bar.append(el('span', 'grow'));
  for (const [label, className, act] of [[T('回到原文'), 'back', openOriginal], [T('复制'), 'copy-one', (i) => copy([i])], [T('移除'), 'remove', remove]]) {
    const button = el('button', className, label);
    button.addEventListener('click', () => act(item));
    bar.append(button);
  }
  const content = el('div', 'content');
  const inner = el('div');
  if (item.snap) inner.innerHTML = S.colorCode(item.snap.h);
  else inner.append(el('p', 'missing', T('还没载入过，点“回到原文”看一次就有了')));
  for (const link of inner.querySelectorAll('a[href]')) {
    link.target = '_blank';
    link.rel = 'noreferrer';
  }
  content.append(inner);
  const more = el('button', 'more');
  more.hidden = true;
  const label = () => (more.textContent = opened.has(item.id) ? T('收起') : T('展开'));
  more.addEventListener('click', () => {
    if (opened.has(item.id)) opened.delete(item.id);
    else opened.add(item.id);
    box.toggleAttribute('data-open', opened.has(item.id));
    label();
  });
  box.toggleAttribute('data-open', opened.has(item.id));
  label();
  // 图片载入后高度会变，随时量
  new ResizeObserver(() => {
    const long = inner.offsetHeight > 350;
    box.toggleAttribute('data-long', long);
    more.hidden = !long;
  }).observe(inner);
  box.append(bar, content, more);
  return box;
}

function render() {
  renderSites();
  const q = query();
  const base = items.filter((i) => (!site || siteName(i.host) === site) && matches(i, q));
  renderChips(base);
  const chats = grouped(base.filter((i) => passes(i, filter)));
  shown = chats.flatMap((chat) => chat.turns.flatMap((turn) => turn.items.map((i) => ({ ...i, title: chat.title }))));
  $('list').replaceChildren(
    ...chats.map((chat) => {
      const section = el('section', 'chat');
      const heading = el('h2');
      const link = el('a', '', chat.title || T('未命名对话'));
      link.href = chat.url;
      link.target = '_blank';
      link.rel = 'noreferrer';
      heading.append(link, el('span', '', siteName(chat.host)));
      // 只导出这一个对话
      const list = chat.turns.flatMap((turn) => turn.items.map((i) => ({ ...i, title: chat.title })));
      const tools = S.exportMenu(() => copy(list), () => save(list));
      tools.classList.add('chat-tools');
      heading.append(tools);
      section.append(heading);
      for (const turn of chat.turns) {
        if (turn.prompt) section.append(el('p', 'ask', turn.prompt));
        section.append(...turn.items.map(card));
      }
      return section;
    })
  );
  $('empty').hidden = shown.length > 0;
  $('empty').textContent = items.length ? T('没有符合的内容') : T('还没有收藏。在对话里点图钉或圆圈，这里就有了。');
  $('export').hidden = !shown.length;
}

// ---------------------------------------------------------------- 动作

let toastTimer = 0;
function toast(text, undo) {
  const box = $('toast');
  box.querySelector('span').textContent = text;
  const button = box.querySelector('button');
  button.hidden = !undo;
  button.onclick = () => {
    box.hidden = true;
    undo();
  };
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (box.hidden = true), undo ? 8000 : 1600);
}

function openOriginal(item) {
  const url = new URL(item.url);
  if (url.protocol !== 'https:' || url.hostname !== item.host) return;
  // 打开后接着跳到那一条
  store.set({ pendingJump: { host: item.host, key: item.markKey || item.pinKey || item.turnKey, t: Date.now() } });
  chrome.tabs.create({ url: url.href });
}

const headingOf = (list) => (list.every((i) => i.host + i.path === list[0].host + list[0].path) && list[0].title) || T('收藏');
const exported = (list) => list.map((i) => ({ ...i, text: i.name || i.text }));

function copy(list) {
  const out = exported(list);
  const heading = headingOf(out);
  S.copyRich(Promise.resolve(out), (l) => S.exportHTML(l, heading, false), (l) => S.exportText(l, heading))
    .then(() => toast(T('已复制 {0} 条', out.length)))
    .catch(() => toast(T('复制失败')));
}

async function remove(item) {
  const names = [
    ...(item.markId ? ['mark:', 'note:', 'snap:', 'toc:'].map((p) => p + item.markId) : []),
    ...(item.pinId ? ['pin:', 'pinsnap:'].map((p) => p + item.pinId) : []),
    ...(item.todoId ? [`todo:${item.todoId}`] : []),
  ];
  const saved = await store.get(names);
  await store.remove(names);
  toast(T('已移除'), () => store.set(saved));
}

function save(list) {
  const out = exported(list);
  S.saveFile(S.exportHTML(out, headingOf(out), true), T('收藏'));
  toast(T('已下载 {0} 条', out.length));
}

$('export').append(S.exportMenu(() => copy(shown), () => save(shown)));
$('search').addEventListener('input', render);
$('site').addEventListener('change', () => {
  site = $('site').value;
  render();
});

let reload = 0;
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !Object.keys(changes).some((name) => /^(mark|note|snap|pin|pinsnap|todo):/.test(name))) return;
  clearTimeout(reload);
  reload = setTimeout(load, 200);
});

load();

// 在面板里换了语言：这一页跟着重画
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.lang && (changes.lang.newValue || 'auto') !== globalThis.ACF_I18N.pref()) {
    globalThis.ACF_I18N.setPref(changes.lang.newValue);
    location.reload();
  }
});
