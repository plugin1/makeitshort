// SPDX-License-Identifier: GPL-3.0-only
// 网页里、插件面板和收藏库页面都要用的：把标记和图钉并成一份清单，导出成图文、网页、文本。
'use strict';

globalThis.ACF_SHARED = (() => {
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

  // marks: id -> 颜色；notes: id -> 标记记录；pins: id -> { t, n }；infos: id -> infoOf()。id 是网站名 + key。
  // keepNew：还没有网址的新对话也算（只给这个对话自己的页面用）。
  // 同一个板块既标了色又钉了图钉，合成一条。
  function buildItems(marks, notes, pins, infos, keepNew) {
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
    for (const item of items.values()) {
      if (item.color) item.markId ||= item.id;
      item.url ||= `https://${item.host}${item.path}`;
    }
    return [...items.values()].filter((item) => keepNew || !NEW_CHAT.test(item.path));
  }

  // 把本机存储整份读成清单，带上内容副本（插件面板、收藏库用）
  function readItems(all) {
    const maps = new Map(['mark', 'note', 'pin', 'snap', 'pinsnap'].map((kind) => [kind, new Map()]));
    for (const [name, value] of Object.entries(all)) {
      const at = name.indexOf(':');
      maps.get(name.slice(0, at))?.set(name.slice(at + 1), value);
    }
    const pins = new Map([...maps.get('pin')].map(([id, v]) => [id, typeof v === 'object' && v ? v : { t: v }]));
    const infos = new Map([...maps.get('pinsnap')].map(([id, v]) => [id, infoOf(v)]));
    return buildItems(maps.get('mark'), maps.get('note'), pins, infos).map((item) => {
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
    const meta = [item.name, item.kind, item.title, item.host].filter(Boolean).map(escapeHTML).join(' · ');
    const link = item.url ? ` · <a href="${escapeHTML(item.url)}">原对话</a>` : '';
    let body = '<p style="color:#888">（内容还没载入过，打开原对话一次即可）</p>';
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
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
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
<header><h1>${escapeHTML(heading)}</h1><button onclick="print()">打印 / 存 PDF</button></header>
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
      const color = MARK_COLORS.find(([value]) => value === item.color)?.[1];
      const meta = [item.pinned && '图钉', color, item.name, item.kind, item.title].filter(Boolean).join(' · ');
      const { snap } = item;
      let body = `${item.text}\n\n（内容还没载入过）`;
      if (snap) body = item.color && snap.q ? `**提问**\n\n${snap.q}\n\n${snap.md}` : snap.md;
      return `## ${i + 1}（${meta}）\n\n${body}`;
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
    link.download = `长话短收 ${what} ${stamp}.html`;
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
    trigger.title = '导出';
    trigger.setAttribute('aria-label', '导出');
    trigger.setAttribute('aria-haspopup', 'menu');
    trigger.setAttribute('aria-expanded', 'false');
    for (const [label, className, run] of [['复制图文', 'acf-export-copy', onCopy], ['下载网页', 'acf-export-save', onSave]]) {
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

  // 点别处、按 Esc 收起菜单
  document.addEventListener(
    'pointerdown',
    (e) => openedExport && !openedExport[0].parentElement.contains(e.target) && closeExport(),
    true
  );
  document.addEventListener('keydown', (e) => e.key === 'Escape' && closeExport(), true);

  return {
    MARK_COLORS, COLOR_HEX, KIND_NAMES, NEW_CHAT,
    turnKeyOfMark, turnKeyOfPin, kindOfPin, infoOf, buildItems, readItems, safeSnap,
    escapeHTML, colorCode, webPage, exportHTML, exportText, copyRich, saveFile, exportMenu, closeExport,
  };
})();
