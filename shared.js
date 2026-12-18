// SPDX-License-Identifier: GPL-3.0-only
// 网页里、插件面板和收藏库页面都要用的：把标记和图钉并成一份清单，导出成图文、网页、文本。
'use strict';

globalThis.ACF_SHARED = (() => {
  const T = (...args) => globalThis.ACF_I18N.t(...args);
  const MARK_COLORS = [
    ['red', '红色'],
    ['orange', '橙色'],
    ['green', '绿色'],
    ['blue', '蓝色'],
    ['purple', '紫色'],
  ];
  const COLOR_HEX = { red: '#e5484d', orange: '#f59e0b', green: '#30a46c', blue: '#3b82f6', purple: '#8e4ec6' };
  const KIND_NAMES = { code: '代码块', table: '表格', quote: '引用', math: '公式', file: '文件', media: '图片', card: '写作块', list: '清单' };
  const NEW_CHAT = /^\/(app|new|chat)?\/?$/; // 新对话还没有自己的网址，不记

  // ---------------------------------------------------------------- 清单

  // 板块标记的 key 是 `轮次|#板块`，图钉是 `轮次|~#板块` 或 `轮次|~标签-摘要`
  const turnKeyOfMark = (key) => {
    const at = key.lastIndexOf('|#');
    return at < 0 ? key : key.slice(0, at);
  };
  const turnKeyOfPin = (key) => key.slice(0, key.lastIndexOf('|~'));
  const kindOfBlock = (id) => KIND_NAMES[id.replace(/\d+$/, '')] || '板块';
  function kindOfPin(key) {
    const rest = key.slice(key.lastIndexOf('|~') + 2);
    if (rest.startsWith('@')) return '选段';
    if (rest.startsWith('#')) return kindOfBlock(rest.slice(1));
    const tag = rest.slice(0, rest.indexOf('-'));
    return tag === 'li' ? '列表项' : tag === 'x' ? '来源' : /^h\d$/.test(tag) ? '标题' : '段落';
  }

  // 存下的图钉副本里，清单要用的几项（不含正文和图片）
  const infoOf = (snap) => ({
    s: snap.s || String(snap.md || '').slice(0, 80),
    c: snap.c || '',
    u: snap.u || '',
    k: snap.k || '',
    o: snap.o,
    p: snap.p,
    q: snap.q || '',
  });

  // 图钉钉着一张菜单纸：提问清单的图标（提问旁的按钮、面板、收藏里都用它）
  const PAPERPIN = '<svg viewBox="0 0 16 16" aria-hidden="true"><g transform="rotate(-6 8 8)"><rect x="3.5" y="3.2" width="9" height="10.6" rx="1.3"/><path d="M5.8 7.4h4.4M5.8 10h3"/></g><circle cx="4.8" cy="3.2" r="1.5" fill="currentColor" stroke="none"/></svg>';

  // 提问清单在收藏里的样子：每个分点一行，做完的划掉
  const todoNumbers = (card) => {
    const rows = (card.items || []).filter((i) => !i.head);
    return [rows.filter((i) => i.d).length, rows.length];
  };
  function todoSnap(card) {
    const rows = card.items || [];
    const h = rows
      .map((i) =>
        i.head
          ? `<li style="color:#888;white-space:pre-wrap">${escapeHTML(i.t)}</li>`
          : `<li style="margin:2px 0;white-space:pre-wrap">${i.d ? '☑' : '☐'} <span${i.d ? ' style="color:#888;text-decoration:line-through"' : ''}>${escapeHTML(i.t)}</span></li>`
      )
      .join('');
    let md = rows.map((i) => (i.head ? i.t : `- [${i.d ? 'x' : ' '}] ${String(i.t).replace(/\n/g, '\n  ')}`)).join('\n');
    const note = String(card.note || '').trim();
    if (note) md += `\n\n${note}`;
    const tail = note ? `<div style="margin-top:6px;padding-top:6px;border-top:1px solid rgba(128,128,128,.3);color:#888;white-space:pre-wrap">${escapeHTML(note)}</div>` : '';
    return { h: `<ul style="list-style:none;margin:0;padding:0">${h}</ul>${tail}`, md };
  }

  // marks: id -> 颜色；notes: id -> 标记记录；pins: id -> { t, n }；infos: id -> infoOf()；todos: id -> 提问清单。id 是网站名 + key。
  // keepNew：还没有网址的新对话也算（只给这个对话自己的页面用）。
  // 同一个板块既标了色又钉了图钉，合成一条。
  function buildItems(marks, notes, pins, infos, keepNew, todos) {
    const items = new Map();
    const make = (id) => {
      const slash = id.indexOf('/');
      const host = id.slice(0, slash);
      const key = id.slice(slash);
      return { id, host, key, path: key.split('|')[0], color: '', pinned: false, markKey: '', pinKey: '', name: '', title: '', url: '', time: 0, text: '', prompt: '' };
    };
    for (const [id, color] of marks) {
      const item = make(id);
      const note = notes.get(id);
      const block = item.key.lastIndexOf('|#') < 0 ? '' : item.key.slice(item.key.lastIndexOf('|#') + 2);
      Object.assign(item, {
        color,
        markKey: item.key,
        turnKey: turnKeyOfMark(item.key),
        kind: block ? note?.k || kindOfBlock(block) : '问答',
        title: note?.c || '',
        url: note?.u || '',
        time: note?.t || 0,
        order: note?.o,
        place: note?.p,
        text: note?.s || '',
        prompt: block ? '' : note?.s || '',
      });
      items.set(id, item);
    }
    for (const [pinId, pin] of pins) {
      const item = make(pinId);
      const info = infos.get(pinId) || {};
      const markId = pinId.replace('|~#', '|#');
      const same = markId !== pinId && items.get(markId);
      const target = same || item;
      if (!same) {
        Object.assign(item, {
          turnKey: turnKeyOfPin(item.key),
          kind: info.k || kindOfPin(item.key),
          title: info.c || '',
          url: info.u || '',
          time: pin.t || 0,
          text: info.s || '',
        });
        items.set(pinId, item);
      }
      Object.assign(target, { pinned: true, pinKey: item.key, pinId, name: pin.n || '', order: info.o ?? target.order, place: info.p ?? target.place });
      target.markId = same ? markId : target.markId;
      target.title ||= info.c || '';
      target.url ||= info.u || '';
      target.prompt ||= info.q || '';
      target.time = Math.max(target.time, pin.t || 0);
    }
    // 提问清单自成一条（和同一轮的标色、图钉并列，id 加个前缀免得撞上）
    for (const [id, card] of todos || []) {
      const item = make(id);
      const [done, total] = todoNumbers(card);
      const first = String(card.text || '').split('\n').map((l) => l.trim()).find(Boolean) || '';
      Object.assign(item, {
        id: `todo:${id}`,
        todo: true,
        todoId: id,
        turnKey: item.key,
        kind: '提问清单',
        title: card.c || '',
        url: card.u || '',
        time: card.t || 0,
        order: card.o,
        place: -1,
        text: `${first.slice(0, 60)}${first.length > 60 ? '…' : ''}${total ? ` · ${done}/${total}` : ''}`,
        snap: todoSnap(card),
      });
      items.set(item.id, item);
    }
    for (const item of items.values()) {
      if (item.color) item.markId ||= item.id;
      item.url ||= `https://${item.host}${item.path}`;
    }
    return [...items.values()].filter((item) => keepNew || !NEW_CHAT.test(item.path));
  }

  // 把本机存储整份读成清单，带上内容副本（插件面板、收藏库用）
  function readItems(all) {
    const maps = new Map(['mark', 'note', 'pin', 'snap', 'pinsnap', 'todo'].map((kind) => [kind, new Map()]));
    for (const [name, value] of Object.entries(all)) {
      const at = name.indexOf(':');
      maps.get(name.slice(0, at))?.set(name.slice(at + 1), value);
    }
    const pins = new Map([...maps.get('pin')].map(([id, v]) => [id, typeof v === 'object' && v ? v : { t: v }]));
    const infos = new Map([...maps.get('pinsnap')].map(([id, v]) => [id, infoOf(v)]));
    const todos = new Map([...maps.get('todo')].filter(([, v]) => v && Array.isArray(v.items)));
    return buildItems(maps.get('mark'), maps.get('note'), pins, infos, false, todos).map((item) => {
      if (item.todo) return item;
      const snap = maps.get('snap').get(item.markId) || maps.get('pinsnap').get(item.pinId);
      item.prompt ||= snap?.q || '';
      item.text ||= item.prompt;
      return { ...item, snap };
    });
  }

  // 副本是插件自己清洗过才存的，放进插件页面或导出前这里再挡一道
  function safeHTML(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('script, style, iframe, frame, object, embed, link, meta, base, form, input, button, textarea, select').forEach((node) => node.remove());
    for (const node of doc.body.querySelectorAll('*')) {
      for (const { name, value } of [...node.attributes]) {
        if (/^on/i.test(name) || (/^(href|src|xlink:href)$/i.test(name) && /^\s*javascript:/i.test(value))) node.removeAttribute(name);
      }
    }
    return doc.body.innerHTML;
  }

  function safeSnap(item) {
    const { snap } = item;
    if (snap?.h) snap.h = safeHTML(snap.h);
    if (snap?.p && typeof snap.p === 'string') snap.p = safeHTML(snap.p);
    return item;
  }

  // ---------------------------------------------------------------- 导出

  const escapeHTML = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const RULE = '<hr style="border:0;border-top:1px solid #e3e3e8;margin:0 0 28px">';

  // 还原代码的语法高亮
  function colorCode(content) {
    const doc = document.implementation.createHTMLDocument('');
    doc.body.innerHTML = content;
    doc.querySelectorAll('pre[data-bg]').forEach((pre) => {
      if (pre.dataset.bg) pre.style.background = pre.dataset.bg;
      pre.style.color = pre.dataset.fg;
      pre.querySelectorAll('[data-c]').forEach((span) => (span.style.color = span.dataset.c));
    });
    return doc.body.innerHTML;
  }

  // 只钉了图钉的内容单独成段，不带提问
  function exportSection(item, n, colored) {
    const { snap } = item;
    const meta = [item.name, T(item.kind), item.title, item.host].filter(Boolean).map(escapeHTML).join(' · ');
    const link = item.url ? T(' · <a href="{0}">原对话</a>', escapeHTML(item.url)) : '';
    let body = `<p style="color:#888">${T('（内容还没载入过，打开原对话一次即可）')}</p>`;
    if (snap) {
      const content = colored ? colorCode(snap.h) : snap.h;
      const prompt = item.color ? (item.kind === '问答' && snap.p) || escapeHTML(snap.q || '') : '';
      const ask = prompt ? `<div style="margin:8px 0;padding:8px 14px;border-radius:10px;background:#eef2fb;color:#1d1d1f">${prompt}</div>` : '';
      body = `${ask}<div>${content}</div>`;
    }
    const dot = item.color ? `<span style="color:${COLOR_HEX[item.color]}">●</span> ` : '';
    const pin = item.pinned ? '📌 ' : '';
    return `<section style="margin:0 0 28px"><h2 style="font-size:15px;margin:0 0 6px">${pin}${dot}${n}. <span style="font-weight:400;color:#666">${meta}${link}</span></h2>${body}</section>`;
  }

  function webPage(heading, body) {
    return `<!doctype html>
<html lang="${globalThis.ACF_I18N.htmlLang()}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: https:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>${escapeHTML(heading)}</title>
<style>
body{max-width:820px;margin:0 auto;padding:32px 20px;font:15px/1.7 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#1d1d1f;background:#fff}
h1{font-size:22px}img{max-width:100%}a{color:#2563eb}
header{display:flex;justify-content:space-between;align-items:center;gap:12px}
header button{font:13px system-ui;padding:6px 14px;border:1px solid #c8c8cc;border-radius:8px;background:#fff;cursor:pointer}
table{display:block;overflow-x:auto}
@media print{header button{display:none}pre,table,img{break-inside:avoid}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body>
<header><h1>${escapeHTML(heading)}</h1><button onclick="print()">${T('打印 / 存 PDF')}</button></header>
${body}
</body></html>`;
  }

  function exportHTML(items, heading, file) {
    const sections = items.map((item, i) => exportSection(item, i + 1, file)).join(RULE);
    if (!file) return `<h1>${escapeHTML(heading)}</h1>${sections}`;
    return webPage(heading, sections);
  }

  function exportText(items, heading) {
    const parts = items.map((item, i) => {
      const color = T(MARK_COLORS.find(([value]) => value === item.color)?.[1] || '');
      const meta = [item.pinned && T('图钉'), color, item.name, T(item.kind), item.title].filter(Boolean).join(' · ');
      const { snap } = item;
      let body = T('{0}\n\n（内容还没载入过）', item.text);
      if (snap) body = item.color && snap.q ? T('**提问**\n\n{0}\n\n{1}', snap.q, snap.md) : snap.md;
      return `## ${i + 1}${T('（{0}）', meta)}\n\n${body}`;
    });
    return `# ${heading}\n\n${parts.join('\n\n---\n\n')}\n`;
  }

  // 复制要在点击的当下调用：内容现读现拼，先把“承诺”交给剪贴板，免得点击的授权过期
  function copyRich(loaded, html, text) {
    const blob = (type, build) => loaded.then((list) => new Blob([build(list)], { type }));
    return navigator.clipboard.write([new ClipboardItem({ 'text/html': blob('text/html', html), 'text/plain': blob('text/plain', text) })]);
  }

  function saveFile(html, what) {
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    const link = document.createElement('a');
    const day = new Date();
    const stamp = [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
    link.href = url;
    link.download = T('长话短收 {0} {1}.html', what, stamp);
    document.documentElement.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  // ---------------------------------------------------------------- 导出按钮：一个图标，点开选怎么导出

  const EXPORT_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 10V2M5 5l3-3 3 3M5 7.5H3.5v6h9v-6H11"/></svg>';
  let openedExport = null;

  function closeExport() {
    if (!openedExport) return;
    const [trigger, menu] = openedExport;
    openedExport = null;
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
  }

  function exportMenu(onCopy, onSave) {
    const button = (className, onClick) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = className;
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick();
      });
      return btn;
    };
    const wrap = document.createElement('span');
    wrap.className = 'acf-export';
    const menu = document.createElement('span');
    menu.className = 'acf-export-menu';
    menu.setAttribute('role', 'menu');
    menu.hidden = true;
    const trigger = button('acf-export-btn', () => {
      const open = menu.hidden;
      closeExport();
      if (!open) return;
      menu.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      openedExport = [trigger, menu];
    });
    trigger.innerHTML = EXPORT_ICON;
    trigger.title = T('导出');
    trigger.setAttribute('aria-label', T('导出'));
    trigger.setAttribute('aria-haspopup', 'menu');
    trigger.setAttribute('aria-expanded', 'false');
    for (const [label, className, run] of [[T('复制图文'), 'acf-export-copy', onCopy], [T('下载网页'), 'acf-export-save', onSave]]) {
      const item = button(className, () => {
        closeExport();
        run();
      });
      item.textContent = label;
      item.setAttribute('role', 'menuitem');
      menu.append(item);
    }
    wrap.append(trigger, menu);
    return wrap;
  }

  // ---------------------------------------------------------------- 快捷键（在页面里响应，面板里点一下就能改）

  // 组合写成 "Alt+Shift+KeyK"：修饰键按 Ctrl、Alt、Shift、Meta 的顺序，最后是物理按键（不随输入法、⌥ 组合出的字符变）
  const SHORTCUT_NAMES = { 'prev-prompt': '上一提问', 'next-prompt': '下一提问', 'toggle-reply': '收起回复', 'chat-list': '对话列表' };
  const SHORTCUT_DEFAULTS = { 'prev-prompt': 'Alt+Shift+KeyK', 'next-prompt': 'Alt+Shift+KeyJ', 'toggle-reply': 'Alt+Shift+KeyH', 'chat-list': 'Alt+Shift+KeyL' };
  const MODIFIER_CODES = /^(Shift|Control|Alt|Meta|OS)(Left|Right)$/;
  const RESERVED = ['Ctrl+KeyZ', 'Meta+KeyZ', 'Ctrl+Shift+KeyZ', 'Meta+Shift+KeyZ', 'Ctrl+KeyY']; // 撤销、恢复

  const comboOf = (e) => {
    if (MODIFIER_CODES.test(e.code) || !e.code) return '';
    return [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Meta', e.code].filter(Boolean).join('+');
  };

  // 只有 Shift 不行：会和正常打字撞上
  const comboUsable = (combo) => /(^|\+)(Ctrl|Alt|Meta)\+/.test(combo);

  function comboLabel(combo, mac) {
    if (!combo) return T('未设置');
    const parts = combo.split('+');
    const code = parts.pop();
    const key = code.startsWith('Key') ? code.slice(3) : code.startsWith('Digit') ? code.slice(5) : ({ ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: T('空格'), Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\' }[code] || code.replace(/^Numpad/, T('小键盘 ')));
    if (!mac) return [...parts.map((p) => (p === 'Meta' ? 'Win' : p)), key].join('+');
    const symbol = { Ctrl: '⌃', Alt: '⌥', Shift: '⇧', Meta: '⌘' };
    return parts.map((p) => symbol[p]).join('') + key;
  }

  const shortcutsOf = (stored) => ({ ...SHORTCUT_DEFAULTS, ...Object.fromEntries(Object.entries(stored || {}).filter(([name, combo]) => name in SHORTCUT_DEFAULTS && typeof combo === 'string')) });

  // 点别处、按 Esc 收起菜单
  document.addEventListener(
    'pointerdown',
    (e) => openedExport && !openedExport[0].parentElement.contains(e.target) && closeExport(),
    true
  );
  document.addEventListener('keydown', (e) => e.key === 'Escape' && closeExport(), true);

  return {
    MARK_COLORS, COLOR_HEX, KIND_NAMES, NEW_CHAT,
    turnKeyOfMark, turnKeyOfPin, kindOfPin, infoOf, buildItems, readItems, safeSnap, todoSnap, todoNumbers, PAPERPIN,
    escapeHTML, colorCode, webPage, exportHTML, exportText, copyRich, saveFile, exportMenu, closeExport,
    SHORTCUT_NAMES, SHORTCUT_DEFAULTS, RESERVED, comboOf, comboUsable, comboLabel, shortcutsOf,
  };
})();
