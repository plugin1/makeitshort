// SPDX-License-Identifier: GPL-3.0-only
// 提问清单：把自己写的一大段提问“钉”成一张清单，对着原话逐条检查 AI 有没有都做到。
//
// 小面板其实是个小文字编辑器：
//   · 一条分点一行，点字就在原地打字（回车把这一行从光标处断开，行首退格并回上一行，粘贴多行自动分行）；
//   · 行首的方框才是划掉：实心 = 划掉了；整条变淡加删除线；
//   · 分点前面那句引导语是淡灰一行，没有方框，也能改；
//   · 一条细线下面是笔记，随手写的话，不用勾选；
//   · ⌘Z / Ctrl+Z 撤销、⇧⌘Z / Ctrl+Y 重做（整张清单的改动一起管，包括划掉、断行、合并）；
//   · 顶上：左边图钉（收藏开关）和标色圆点，中间三个灰点是拖动把手，右边“回到提问”和关闭；最下面只有“复制”（只带没划掉的分点，连开场白和笔记一起）；
//   · 默认宽度和提问气泡里的文字一样宽、字体也一样，换行就和网页里一致；高度跟内容走，最高一屏；
//     右边缘、下边缘、右下角都能拖着改大小（双击恢复默认），大小和位置记在 storage 里；
//   · 面板一次只管一条提问；左上角的图钉和提问旁的图标是同一个开关：实心 = 收藏着，点一下先问“确定取消收藏吗”，
//     确定后这条的面板就收起（有别的还收藏着的清单就换成它，没有就关掉），文字在这个页面里留着，再点提问旁的图标就回来；
//   · 所有提示都是小气泡（样子和插件面板里的一样），不弹新的板块。
//
// 面板放在 Shadow DOM 里：网页的样式碰不到它，网页里“找输入框”的脚本也看不到里面的文本框。
globalThis.ACF_I18N.ready(() => {
  'use strict';
  if (globalThis.ACF_TODO) return;

  const T = globalThis.ACF_I18N.t;
  const SPLIT = globalThis.ACF_SPLIT;
  const storage = globalThis.chrome?.storage?.local;
  const PREFIX = `todo:${location.hostname}`; // 存储名 = PREFIX + 轮次 key（key 以 / 开头）
  const POS_KEY = 'todoPanel';
  const WIDTH = 340; // 没有提问可参照时的宽度
  const MIN_W = 240; // 自己拖着改大小时的下限
  const MIN_H = 140;
  const CHROME = 60; // 文字列以外占的宽度：边框 2 + 列表内边距 20 + 行内边距 12 + 方框 16 + 间隔 10
  const MAX_ROWS = 200;
  const HOST = () => globalThis.ACF_HOST || {};

  const SVG = (inner, extra = '') => `<svg viewBox="0 0 16 16" aria-hidden="true" ${extra}>${inner}</svg>`;
  const ICON = {
    // 图钉钉着一张菜单纸（和回复上的图钉区分开）
    paperpin: globalThis.ACF_SHARED.PAPERPIN,
    check: SVG('<path d="M3.5 8.5l3 3 6-6.5"/>'),
    close: SVG('<path d="M4 4l8 8M12 4l-8 8"/>'),
    jump: SVG('<path d="M5 11l6-6M6.5 5H11v4.5"/>'),
    copy: SVG('<rect x="5.5" y="5.5" width="8" height="8" rx="1.8"/><path d="M10.5 3.6a1.6 1.6 0 00-1.6-1.6H4.1A1.6 1.6 0 002.5 3.6v4.8A1.6 1.6 0 004.1 10h1.4"/>'),
  };
  globalThis.ACF_TODO_ICON = ICON.paperpin;

  const cards = new Map(); // 轮次 key -> 清单数据
  const ghosts = new Map(); // 取消收藏的：面板里不再出现，文字只在这个页面里留着，再点提问旁的图标就恢复；换对话、刷新页面才真的没有
  const histories = new Map(); // 轮次 key -> 撤销用的快照 { stack: [{ s, f }], at, tag, time }
  let current = null; // 面板现在管的那条提问
  let pos = null; // { x, y, w?, h? } 面板位置和（自己调过的）大小
  let placed = false; // 这个页面里面板已经摆过了
  let userHid = false; // 点了面板右上角的 ×
  let lastPath = location.pathname;
  let bub = null; // 小气泡 { el, anchor, kind, above, timer }

  const host = document.createElement('div');
  host.id = 'acf-todo';
  host.hidden = true;
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${/* css */ `
    :host { all: initial; position: fixed; z-index: 42; width: ${WIDTH}px; max-width: calc(100vw - 16px); font: var(--fs, 13px)/var(--lh, 1.5) var(--ff, system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif); letter-spacing: var(--ls, normal); --bg: #fff; --fg: #1d1d1f; --cbg: #2b2b2e; --cfg: #f4f4f5; }
    :host([data-theme="dark"]) { --bg: #2b2b2e; --fg: #ececee; --cbg: #0e0e10; }
    :host([hidden]) { display: none; }
    * { box-sizing: border-box; }
    [hidden] { display: none !important; }
    .box { position: relative; display: flex; flex-direction: column; max-height: 100vh; border: 1px solid rgba(128, 128, 128, 0.35); border-radius: 12px; background: var(--bg); color: var(--fg); box-shadow: 0 8px 28px rgba(0, 0, 0, 0.22); overflow: hidden; }
    button { all: unset; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; color: inherit; cursor: pointer; }
    button:focus-visible { outline: 2px solid currentColor; outline-offset: -2px; }
    svg { fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
    .grip { position: relative; flex: none; display: flex; align-items: center; justify-content: center; gap: 4px; height: 28px; cursor: grab; touch-action: none; }
    .grip:active { cursor: grabbing; }
    .grip i { width: 4px; height: 4px; border-radius: 50%; background: rgba(128, 128, 128, 0.75); }
    .gb { position: absolute; top: 3px; width: 22px; height: 22px; border-radius: 6px; opacity: 0.55; }
    .gb:hover, .gb:focus-visible { opacity: 1; background: rgba(128, 128, 128, 0.18); }
    .gb svg { width: 14px; height: 14px; }
    .pin { left: 8px; opacity: 0.95; }
    .pin svg { width: 16px; height: 16px; }
    .pin rect { fill: currentColor; }
    .pin path { stroke: var(--bg); }
    .dot { left: 32px; opacity: 0.9; }
    .jump { right: 32px; }
    .jump svg { width: 13px; height: 13px; }
    .close { right: 8px; }
    .close svg { width: 11px; height: 11px; }
    .list { flex: 1; min-height: 0; overflow-y: auto; padding: 0 10px 8px; }
    ul { margin: 0; padding: 0; list-style: none; }
    .row { display: flex; align-items: flex-start; gap: 10px; padding: 7px 6px; border-radius: 8px; }
    .row + .row { border-top: 1px solid rgba(128, 128, 128, 0.16); border-top-left-radius: 0; border-top-right-radius: 0; }
    .row:focus-within { background: rgba(128, 128, 128, 0.1); }
    .row[data-head] { margin: 0 0 4px 22px; padding: 3px 6px 3px 8px; border: 0; border-left: 2px solid rgba(128, 128, 128, 0.45); border-radius: 0; opacity: 0.65; }
    .row[data-head]:focus-within { opacity: 1; }
    .row[data-head] + .row { border-top: 0; }
    .cb { flex: none; width: 16px; height: 16px; margin-top: calc((1lh - 16px) / 2); border: 1.5px solid rgba(128, 128, 128, 0.75); border-radius: 4px; }
    .cb svg { width: 12px; height: 12px; stroke-width: 2.2; stroke: var(--bg); opacity: 0; }
    .row[data-done] .cb { border-color: currentColor; background: currentColor; }
    .row[data-done] .cb svg { opacity: 1; }
    textarea { all: unset; box-sizing: border-box; display: block; flex: 1; min-width: 0; width: 100%; resize: none; overflow: hidden; white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; letter-spacing: inherit; color: inherit; cursor: text; user-select: text; }
    .row[data-done] textarea { opacity: 0.5; text-decoration: line-through; }
    .sep { height: 0; margin: 6px 6px 4px; border-top: 1px solid rgba(128, 128, 128, 0.28); }
    .note { padding: 4px 6px; min-height: 28px; opacity: 0.9; }
    .note::placeholder { color: inherit; opacity: 0.4; }
    .foot { position: relative; flex: none; display: flex; align-items: center; justify-content: flex-end; padding: 6px 14px 7px 8px; border-top: 1px solid rgba(128, 128, 128, 0.25); }
    .prog { position: absolute; left: 0; top: -1px; height: 2px; width: 0; background: currentColor; opacity: 0.55; transition: width 0.2s; }
    .foot[data-done] .prog { opacity: 0.95; }
    .ib { width: 26px; height: 26px; border-radius: 7px; opacity: 0.75; }
    .ib:hover, .ib:focus-visible { opacity: 1; background: rgba(128, 128, 128, 0.18); }
    .ib svg { width: 16px; height: 16px; }
    .dot::before { content: ""; width: 10px; height: 10px; border: 1.5px solid currentColor; border-radius: 50%; opacity: 0.45; }
    .dot:hover::before { border-color: #e5484d; opacity: 1; }
    .dot[data-mark]::before { width: 12px; height: 12px; border: 0; background: var(--m); opacity: 1; }
    .dot[data-mark="red"] { --m: #e5484d; } .dot[data-mark="orange"] { --m: #f59e0b; } .dot[data-mark="green"] { --m: #30a46c; }
    .dot[data-mark="blue"] { --m: #3b82f6; } .dot[data-mark="purple"] { --m: #8e4ec6; }
    .rz { position: absolute; z-index: 3; touch-action: none; }
    .rz.r { right: 0; top: 28px; bottom: 12px; width: 6px; cursor: ew-resize; }
    .rz.b { left: 12px; right: 12px; bottom: 0; height: 6px; cursor: ns-resize; }
    .rz.c { right: 0; bottom: 0; width: 12px; height: 12px; cursor: nwse-resize; }
    .bub { position: absolute; z-index: 4; display: flex; align-items: center; gap: 4px; padding: 3px 4px 3px 9px; border: 1px solid rgba(128, 128, 128, 0.35); border-radius: 9px; background: var(--bg); color: var(--fg); box-shadow: 0 6px 20px rgba(0, 0, 0, 0.22); white-space: nowrap; font: 12px/1.4 system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; letter-spacing: normal; }
    .bub::before { content: ""; position: absolute; left: var(--arrow, 14px); top: -5px; width: 8px; height: 8px; border: 1px solid rgba(128, 128, 128, 0.35); border-width: 1px 0 0 1px; background: var(--bg); transform: rotate(45deg); }
    .bub[data-above]::before { top: auto; bottom: -5px; transform: rotate(225deg); }
    .bub[role] { background: var(--cbg); color: var(--cfg); border-color: rgba(255, 255, 255, 0.16); }
    .bub[role]::before { background: var(--cbg); border-color: rgba(255, 255, 255, 0.16); }
    .bub:not([role]) { padding-right: 9px; cursor: pointer; }
    .bub .ib { width: 24px; height: 24px; opacity: 0.85; }
    .bub[role] .ib:hover, .bub[role] .ib:focus-visible { background: rgba(255, 255, 255, 0.16); }
    .bub .ib.go { color: #e5484d; opacity: 1; }
    .flash { animation: flash 1.1s ease-out; }
    @keyframes flash { 0% { background: rgba(128, 128, 128, 0.28); } 100% { background: transparent; } }
  `}</style>
    <div class="box">
      <div class="grip" part="grip"><button type="button" class="gb pin" aria-pressed="true">${ICON.paperpin}</button><button type="button" class="gb dot"></button><i></i><i></i><i></i><button type="button" class="gb jump">${ICON.jump}</button><button type="button" class="gb close">${ICON.close}</button></div>
      <div class="list"></div>
      <div class="foot"><div class="prog"></div><button type="button" class="ib copy">${ICON.copy}</button></div>
      <div class="rz r" data-edge="r"></div><div class="rz b" data-edge="b"></div><div class="rz c" data-edge="rb"></div>
    </div>`;
  const boxEl = root.querySelector('.box');
  const grip = root.querySelector('.grip');
  const listEl = root.querySelector('.list');
  const footEl = root.querySelector('.foot');
  const progEl = root.querySelector('.prog');
  const copyBtn = root.querySelector('.copy');
  const pinBtn = root.querySelector('.pin');
  const dotBtn = root.querySelector('.dot');
  const jumpBtn = root.querySelector('.jump');
  const closeBtn = root.querySelector('.close');
  grip.title = T('按住拖动');
  const label = (btn, text) => {
    btn.title = text;
    btn.setAttribute('aria-label', text);
  };
  label(jumpBtn, T('回到这条提问'));
  label(closeBtn, T('关闭面板'));
  label(copyBtn, T('复制没划掉的'));
  label(dotBtn, T('给这条问答标色'));
  label(pinBtn, T('取消收藏'));
  document.documentElement.append(host);

  // ------------------------------------------------------------ 工具

  const h = (tag, props, ...kids) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'html') node.innerHTML = v;
      else node.setAttribute(k, v === true ? '' : v);
    }
    node.append(...kids.filter((x) => x !== undefined && x !== null && x !== false));
    return node;
  };

  const nameOf = (key) => PREFIX + key;
  const inThisChat = (key) => key.startsWith(`${location.pathname}|`);
  const todos = (data) => data.items.filter((i) => !i.head);
  // 行首的“1.”“①”“- ”不放进编辑框（前面已经有方框了），但原样留在数据里，复制出去还是原来的编号
  const leadOf = (t) => {
    const m = String(t).match(SPLIT.MARK);
    if (!m) return '';
    return m[0] + String(t).slice(m[0].length).match(/^[ \t]*/)[0];
  };

  // 面板现在管哪一条：点过的那条；没点过（刚打开网页）就是这个对话里最近钉的、还没划完的
  function curKey() {
    const valid = (k) => k && inThisChat(k) && cards.has(k);
    if (valid(current)) return current;
    const open = [...cards].filter(([k, d]) => inThisChat(k) && d.state !== 'done').sort((a, b) => (b[1].t || 0) - (a[1].t || 0));
    current = open[0]?.[0] || null;
    return current;
  }

  function save(key) {
    try {
      const data = cards.get(key);
      if (data) storage?.set({ [nameOf(key)]: data });
      else storage?.remove(nameOf(key));
    } catch {
      // 扩展刚被重新加载、网页还没刷新
    }
  }
  // 打字时攒一下再存，别每敲一个字就写一次
  const dirty = new Set();
  let saveTimer = 0;
  function typed(key) {
    dirty.add(key);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 400);
  }
  function flush() {
    clearTimeout(saveTimer);
    if (!dirty.size) return;
    for (const key of dirty) save(key);
    dirty.clear();
    HOST().resync?.();
  }
  addEventListener('pagehide', flush);

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      root.append(area);
      area.select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch {
        // 没权限
      }
      area.remove();
      return ok;
    }
  }

  // 要带走的内容：没划掉的分点（连同它们前面的开场白），笔记接在后面
  function compose(data) {
    const out = [];
    let pending = [];
    let seen = false;
    let afterItem = false;
    let n = 0;
    for (const it of data.items) {
      const t = String(it.t).trim();
      if (!t) continue;
      if (it.head) {
        if (!seen) out.push(t);
        else {
          if (afterItem) pending = [];
          pending.push(t);
        }
        afterItem = false;
        continue;
      }
      seen = true;
      afterItem = true;
      if (it.d) continue;
      out.push(...pending, t);
      pending = [];
      n++;
    }
    const note = String(data.note || '').trim();
    const text = out.join('\n') + (note ? `\n\n${note}` : '');
    return { text, n };
  }

  // ------------------------------------------------------------ 撤销 / 重做
  // 整张清单（分点和笔记）每改一次存一份快照；连着打字合成一步。⌘Z / Ctrl+Z 撤销，⇧⌘Z / Ctrl+Y 重做。

  const MAX_HIST = 100;
  const isMac = /Mac/.test(navigator.userAgent);
  const snapOf = (data) => JSON.stringify({ items: data.items, note: data.note || '' });
  function history(key, data) {
    let hs = histories.get(key);
    if (!hs) {
      hs = { stack: [{ s: snapOf(data), f: null }], at: 0, tag: '', time: 0 };
      histories.set(key, hs);
    }
    return hs;
  }
  // 光标在哪一行、哪个位置（撤销回到这一步时，光标也回去）
  function focusInfo() {
    const el = root.activeElement;
    if (!el || el.tagName !== 'TEXTAREA' || !listEl.contains(el)) return null;
    if (el.classList.contains('note')) return { i: -1, p: el.selectionStart };
    return { i: [...listEl.querySelectorAll('li.row')].indexOf(el.closest('li')), p: el.selectionStart };
  }
  function record(key, data, tag = '') {
    const hs = history(key, data);
    const s = snapOf(data);
    if (hs.stack[hs.at].s === s) return;
    const now = performance.now();
    const entry = { s, f: focusInfo() };
    hs.stack.length = hs.at + 1;
    if (tag && tag === hs.tag && hs.at > 0 && now - hs.time < 1200) hs.stack[hs.at] = entry;
    else {
      hs.stack.push(entry);
      hs.at++;
    }
    hs.tag = tag;
    hs.time = now;
    if (hs.stack.length > MAX_HIST) {
      hs.stack.shift();
      hs.at--;
    }
  }
  function stepHistory(redo) {
    const key = curKey();
    const data = key && cards.get(key);
    if (!data) return;
    const hs = history(key, data);
    const to = hs.at + (redo ? 1 : -1);
    if (to < 0 || to >= hs.stack.length) return;
    hs.at = to;
    hs.tag = '';
    const { s, f } = hs.stack[to];
    const v = JSON.parse(s);
    data.items = v.items;
    if (v.note) data.note = v.note;
    else delete data.note;
    const top = listEl.scrollTop;
    renderBody(key, data);
    fitAll();
    listEl.scrollTop = top;
    typed(key);
    if (!f) return;
    if (f.i < 0) {
      const note = listEl.querySelector('.note');
      note.focus();
      note.setSelectionRange(f.p, f.p);
    } else {
      const li = listEl.querySelectorAll('li.row')[f.i];
      if (li) focusAt(li, Math.min(f.p, li.querySelector('textarea').value.length));
    }
  }
  function undoKeys(e) {
    if (e.isComposing || e.altKey || !(e.metaKey || e.ctrlKey)) return false;
    const k = e.key.toLowerCase();
    const redo = (k === 'z' && e.shiftKey) || (k === 'y' && e.ctrlKey && !e.metaKey && !e.shiftKey && !isMac);
    if (!redo && !(k === 'z' && !e.shiftKey)) return false;
    e.preventDefault();
    e.stopPropagation();
    stepHistory(redo);
    return true;
  }
  const noNativeUndo = (e) => {
    if (e.inputType !== 'historyUndo' && e.inputType !== 'historyRedo') return;
    e.preventDefault();
    stepHistory(e.inputType === 'historyRedo');
  };

  // ------------------------------------------------------------ 小气泡

  function closeBubble() {
    if (!bub) return;
    clearTimeout(bub.timer);
    bub.el.remove();
    bub.anchor?.removeAttribute('aria-expanded');
    bub = null;
  }
  function placeBubble() {
    if (!bub) return;
    const b = boxEl.getBoundingClientRect();
    const a = bub.anchor.getBoundingClientRect();
    const w = bub.el.offsetWidth;
    const hh = bub.el.offsetHeight;
    const left = Math.max(4, Math.min(a.left - b.left - 8, b.width - w - 4));
    bub.el.style.left = `${Math.round(left)}px`;
    bub.el.style.top = `${Math.round(bub.above ? a.top - b.top - hh - 8 : a.bottom - b.top + 8)}px`;
    bub.el.style.setProperty('--arrow', `${Math.round(Math.max(6, Math.min(w - 18, a.left - b.left + a.width / 2 - left - 4)))}px`);
  }
  // 小气泡：说一句话（自己消失），或者问一句（两个按钮）。样子和插件面板里的一样
  function openBubble({ kind, anchor, text, actions = [], above = false, auto = 0, key }) {
    closeBubble();
    if (host.hidden) return;
    const el = h('div', { class: 'bub', role: actions.length ? 'alertdialog' : false }, h('span', {}, text));
    if (above) el.setAttribute('data-above', '');
    const buttons = actions.map((a) => {
      const b = h('button', { type: 'button', class: `${a.text ? 'tb' : 'ib'}${a.cls ? ` ${a.cls}` : ''}`, title: a.title || false, 'aria-label': a.title || a.text, html: a.text ? false : a.icon }, a.text);
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        a.on();
      });
      return b;
    });
    el.append(...buttons);
    if (!actions.length) el.addEventListener('click', closeBubble);
    boxEl.append(el);
    bub = { el, anchor, kind, above, key };
    anchor.setAttribute('aria-expanded', 'true');
    placeBubble();
    if (auto) bub.timer = setTimeout(closeBubble, auto);
    return buttons;
  }
  const say = (anchor, text) => openBubble({ kind: 'say', anchor, text, above: true, auto: 2400 });

  // 点别处、按 Esc 就收；提问旁的图标自己管（再点一下 = 收）
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!bub) return;
      const path = e.composedPath();
      if (path.includes(bub.el) || path.includes(bub.anchor) || path.some((n) => n.classList?.contains?.('acf-todo'))) return;
      closeBubble();
    },
    true
  );
  document.addEventListener('keydown', (e) => e.key === 'Escape' && closeBubble(), true);

  // ------------------------------------------------------------ 画面

  const fit = (ta) => {
    if (!ta.isConnected || !host.offsetWidth) return;
    ta.style.height = '0';
    ta.style.height = `${ta.scrollHeight}px`;
  };
  const fitAll = () => listEl.querySelectorAll('textarea').forEach(fit);
  let fitW = 0;
  new ResizeObserver(() => {
    const w = listEl.clientWidth;
    if (w && w !== fitW) {
      fitW = w;
      fitAll();
    }
  }).observe(listEl);

  function syncState(data) {
    const all = todos(data);
    data.state = all.length && all.every((i) => i.d) ? 'done' : 'open';
    const done = all.filter((i) => i.d).length;
    progEl.style.width = `${all.length ? Math.round((done / all.length) * 100) : 0}%`;
    if (all.length && done === all.length) footEl.setAttribute('data-done', '');
    else footEl.removeAttribute('data-done');
  }

  const stopKeys = (e) => e.stopPropagation(); // 在面板里打字，网页的快捷键别跟着动

  function focusAt(li, at) {
    const ta = li.querySelector('textarea');
    ta.focus();
    const p = at === 'end' ? ta.value.length : at;
    ta.setSelectionRange(p, p);
  }

  // 一行：[方框] 文字。文字是个能直接改的文本框，改完自动存
  function makeRow(key, data, item) {
    const head = Boolean(item.head);
    const ld = leadOf(item.t);
    const li = h('li', { class: 'row', 'data-head': head, 'data-done': !head && item.d });
    const ta = h('textarea', { rows: '1', spellcheck: 'false', 'aria-label': T('分点') });
    ta.value = String(item.t).slice(ld.length);
    if (!head) {
      const cb = h('button', { type: 'button', class: 'cb', role: 'checkbox', 'aria-checked': String(Boolean(item.d)), 'aria-label': T('划掉'), html: ICON.check });
      cb.addEventListener('click', () => {
        item.d = !item.d;
        li.toggleAttribute('data-done', item.d);
        cb.setAttribute('aria-checked', String(item.d));
        syncState(data);
        record(key, data);
        save(key);
        HOST().resync?.();
      });
      li.append(cb);
    }
    li.append(ta);

    const sync = () => {
      item.t = ld + ta.value;
      fit(ta);
      typed(key);
      record(key, data, `type:${data.items.indexOf(item)}`);
    };
    const nextOf = (it) => ({ ...(it.head ? { head: true } : { d: false }) });
    const insertAfter = (from, fromLi, fresh) => {
      const i = data.items.indexOf(from);
      data.items.splice(i + 1, 0, fresh);
      const row = makeRow(key, data, fresh);
      fromLi.after(row);
      fit(row.querySelector('textarea'));
      return row;
    };

    ta.addEventListener('input', sync);
    ta.addEventListener('beforeinput', noNativeUndo);
    ta.addEventListener('keyup', stopKeys);
    ta.addEventListener('keypress', stopKeys);
    ta.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.isComposing || e.keyCode === 229) return; // 输入法选字的回车不算
      if (undoKeys(e)) return;
      const plain = !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey;
      const a = ta.selectionStart;
      const b = ta.selectionEnd;
      if (e.key === 'Enter' && plain) {
        e.preventDefault();
        if (data.items.length >= MAX_ROWS) return;
        const before = ta.value.slice(0, a).trimEnd();
        const after = ta.value.slice(b).trimStart();
        ta.value = before;
        item.t = ld + before;
        fit(ta);
        const row = insertAfter(item, li, { ...nextOf(item), t: after });
        syncState(data);
        typed(key);
        focusAt(row, 0);
        record(key, data);
      } else if (e.key === 'Backspace' && plain && a === 0 && b === 0) {
        const prev = li.previousElementSibling;
        const at = data.items.indexOf(item);
        if (!prev || at <= 0) return;
        e.preventDefault();
        const pta = prev.querySelector('textarea');
        const caret = pta.value.length;
        pta.value += ta.value;
        data.items[at - 1].t += ta.value;
        data.items.splice(at, 1);
        li.remove();
        fit(pta);
        syncState(data);
        typed(key);
        focusAt(prev, caret);
        record(key, data);
      } else if (e.key === 'Delete' && plain && a === ta.value.length && b === a) {
        const next = li.nextElementSibling;
        const at = data.items.indexOf(item);
        if (!next || at < 0 || !data.items[at + 1]) return;
        e.preventDefault();
        const nta = next.querySelector('textarea');
        const caret = ta.value.length;
        ta.value += nta.value;
        item.t = ld + ta.value;
        data.items.splice(at + 1, 1);
        next.remove();
        fit(ta);
        syncState(data);
        typed(key);
        focusAt(li, caret);
        record(key, data);
      } else if (e.key === 'ArrowUp' && plain && a === b && !ta.value.slice(0, a).includes('\n') && li.previousElementSibling) {
        e.preventDefault();
        focusAt(li.previousElementSibling, 'end');
      } else if (e.key === 'ArrowDown' && plain && a === b && !ta.value.slice(a).includes('\n') && li.nextElementSibling) {
        e.preventDefault();
        focusAt(li.nextElementSibling, 0);
      }
    });
    // 粘贴多行：每行一个分点
    ta.addEventListener('paste', (e) => {
      const lines = (e.clipboardData?.getData('text/plain') || '')
        .replace(/\r\n?/g, '\n')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      if (lines.length < 2) return;
      e.preventDefault();
      const room = Math.max(0, MAX_ROWS - data.items.length);
      const rest = lines.slice(1, 1 + room);
      const tail = ta.value.slice(ta.selectionEnd);
      ta.value = ta.value.slice(0, ta.selectionStart) + lines[0];
      item.t = ld + ta.value;
      fit(ta);
      let from = item;
      let fromLi = li;
      rest.forEach((line, k) => {
        const last = k === rest.length - 1;
        const fresh = { ...nextOf(item), t: line + (last ? tail : '') };
        fromLi = insertAfter(from, fromLi, fresh);
        from = fresh;
      });
      syncState(data);
      typed(key);
      if (fromLi !== li) focusAt(fromLi, rest[rest.length - 1].length);
      record(key, data);
    });
    // 空行：光标离开就收掉（至少留一条分点）
    ta.addEventListener('blur', () =>
      setTimeout(() => {
        const at = data.items.indexOf(item);
        if (!li.isConnected || at < 0 || ta.value.trim() || root.activeElement === ta) return;
        if (!head && todos(data).length < 2) return;
        li.remove();
        data.items.splice(at, 1);
        syncState(data);
        typed(key);
        record(key, data);
      }, 0)
    );
    return li;
  }

  function renderBody(key, data) {
    history(key, data); // 撤销的起点：画出来的这一刻
    dotBtn.dataset.acfKey = key;
    const mark = HOST().markOf?.(key);
    if (mark) dotBtn.setAttribute('data-mark', mark);
    else dotBtn.removeAttribute('data-mark');

    const ul = h('ul');
    for (const item of data.items) ul.append(makeRow(key, data, item));
    const note = h('textarea', { class: 'note', rows: '1', spellcheck: 'false', placeholder: T('笔记'), 'aria-label': T('笔记') });
    note.value = data.note || '';
    note.addEventListener('input', () => {
      if (note.value.trim()) data.note = note.value;
      else delete data.note;
      fit(note);
      typed(key);
      record(key, data, 'note');
    });
    note.addEventListener('beforeinput', noNativeUndo);
    note.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.isComposing) return;
      if (undoKeys(e)) return;
      if (e.key === 'Escape') closeBubble();
    });
    note.addEventListener('keyup', stopKeys);
    note.addEventListener('keypress', stopKeys);
    listEl.replaceChildren(ul, h('div', { class: 'sep' }), note);
    syncState(data); // 下面那条细线是进度
  }

  // 面板最高：一屏（上下各留 8px）
  function limitHeight() {
    boxEl.style.maxHeight = `${Math.max(MIN_H, innerHeight - 16)}px`;
  }

  let shown = null; // 面板上次画的是哪一条
  function render() {
    const key = curKey();
    const data = key && cards.get(key);
    const show = Boolean(data) && !userHid;
    if (bub && (!show || bub.key !== key)) closeBubble();
    const at = shown === key ? listEl.scrollTop : 0; // 换了一条就从头看
    if (host.hidden === show) host.hidden = !show;
    if (show) {
      host.setAttribute('data-theme', HOST().theme?.() || 'light');
      limitHeight();
      renderBody(key, data);
      if (!placed) placeInitial(key);
      else if (shown !== key) restyle(key);
      shown = key;
      fitAll();
      listEl.scrollTop = at;
      setPos(where().x, where().y);
    } else {
      shown = null;
      listEl.replaceChildren();
    }
  }

  // ------------------------------------------------------------ 位置和大小

  const where = () => {
    const r = host.getBoundingClientRect();
    return { x: r.left, y: r.top };
  };
  function setPos(x, y) {
    const w = host.offsetWidth || WIDTH;
    host.style.left = `${Math.round(Math.max(8, Math.min(x, innerWidth - w - 8)))}px`;
    // 整张面板都留在窗口里（底下的按钮不能被挤出屏幕）
    host.style.top = `${Math.round(Math.max(8, Math.min(y, innerHeight - Math.max(host.offsetHeight, 90) - 8)))}px`;
  }
  let anchor = null; // 刚点的那条提问的位置 { key, rect }，面板默认挨着它
  // 这条提问的气泡现在在屏幕上的位置和字体（还没渲染出来就退到刚点的那一次）
  const rectFor = (key) => (key && HOST().rectOf?.(key)) || (anchor?.key === key ? anchor.rect : null);
  // 默认：文字列和气泡里的文字一样宽、字体也一样，换行就和网页里一样
  const defaultWidth = (r) => Math.min(innerWidth - 16, r?.inner ? Math.max(MIN_W, Math.round(r.inner + CHROME)) : WIDTH);
  function applyFont(r) {
    const f = r?.font;
    const set = (name, value) => (value ? host.style.setProperty(name, value) : host.style.removeProperty(name));
    set('--fs', f?.size ? `${Math.max(12, Math.min(20, f.size))}px` : '');
    set('--lh', f?.line && f.line !== 'normal' ? f.line : '');
    set('--ff', f?.family);
    set('--ls', f?.spacing && f.spacing !== 'normal' ? f.spacing : '');
  }
  // 字体、宽、高：自己调过的用自己的，没调过的跟着这条提问的气泡走
  function restyle(key) {
    const r = rectFor(key);
    applyFont(r);
    host.style.width = `${pos?.w ? Math.min(pos.w, innerWidth - 16) : defaultWidth(r)}px`;
    boxEl.style.height = pos?.h ? `${Math.max(MIN_H, Math.min(pos.h, innerHeight - 16))}px` : '';
    return r;
  }
  function placeInitial(key) {
    const r = restyle(key);
    const w = host.offsetWidth || WIDTH;
    if (pos) {
      placed = true;
      return setPos(pos.x, pos.y);
    }
    if (r) {
      placed = true;
      // 提问右边放得下就挨着它；放不下就靠窗口右边（盖在上面，可以拖开）
      const x = r.right + 12 + w <= innerWidth - 8 ? r.right + 12 : innerWidth - w - 8;
      return setPos(x, r.top);
    }
    // 提问还没出现在页面上：先放右上角，出现后在下一次同步里靠过去
    setPos(innerWidth - w - 16, 80);
  }
  const persist = () => {
    try {
      storage?.set({ [POS_KEY]: pos });
    } catch {
      // 扩展刚被重新加载
    }
  };

  let drag = null;
  grip.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || e.button !== 0) return;
    e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    drag = { dx: e.clientX - where().x, dy: e.clientY - where().y };
  });
  grip.addEventListener('pointermove', (e) => {
    if (drag) setPos(e.clientX - drag.dx, e.clientY - drag.dy);
  });
  const endDrag = () => {
    if (!drag) return;
    drag = null;
    const { x, y } = where();
    pos = { ...pos, x: Math.round(x), y: Math.round(y) };
    persist();
  };
  grip.addEventListener('pointerup', endDrag);
  grip.addEventListener('pointercancel', endDrag);

  // 右边缘、下边缘、右下角：拖着改大小。最宽到窗口右边，最高一屏；双击恢复默认
  let sizing = null;
  for (const zone of root.querySelectorAll('.rz')) {
    zone.title = T('拖动改大小，双击恢复');
    zone.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      closeBubble();
      zone.setPointerCapture(e.pointerId);
      sizing = { edge: zone.dataset.edge, x: e.clientX, y: e.clientY, w: host.offsetWidth, h: boxEl.offsetHeight };
    });
    zone.addEventListener('pointermove', (e) => {
      if (!sizing) return;
      const at = where();
      if (sizing.edge.includes('r')) host.style.width = `${Math.round(Math.max(MIN_W, Math.min(sizing.w + e.clientX - sizing.x, innerWidth - 8 - at.x)))}px`;
      if (sizing.edge.includes('b')) boxEl.style.height = `${Math.round(Math.max(MIN_H, Math.min(sizing.h + e.clientY - sizing.y, innerHeight - 8 - at.y)))}px`;
    });
    const endSize = () => {
      if (!sizing) return;
      const { edge } = sizing;
      sizing = null;
      const { x, y } = where();
      pos = { ...pos, x: Math.round(x), y: Math.round(y) };
      if (edge.includes('r')) pos.w = host.offsetWidth;
      if (edge.includes('b')) pos.h = Math.round(boxEl.offsetHeight);
      persist();
    };
    zone.addEventListener('pointerup', endSize);
    zone.addEventListener('pointercancel', endSize);
    zone.addEventListener('dblclick', () => {
      closeBubble();
      if (pos) {
        delete pos.w;
        delete pos.h;
        persist();
      }
      restyle(curKey());
      fitAll();
      setPos(where().x, where().y);
    });
  }
  // 加了几行、字多了面板会变高：整张面板始终留在窗口里
  new ResizeObserver(() => {
    if (host.hidden || drag || sizing) return;
    setPos(where().x, where().y);
    placeBubble();
  }).observe(boxEl);
  addEventListener('resize', () => {
    if (host.hidden) return;
    limitHeight();
    if (!pos?.w) restyle(curKey()); // 窗口大小变了，气泡的宽度也会变
    setPos(where().x, where().y);
    placeBubble();
  });
  closeBtn.addEventListener('click', () => {
    flush();
    userHid = true;
    render();
  });
  jumpBtn.addEventListener('click', () => {
    const key = curKey();
    if (key) HOST().jumpTo?.(key);
  });
  pinBtn.addEventListener('click', () => {
    const key = curKey();
    if (key && cards.has(key)) askCancel(key);
  });
  dotBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    HOST().dotClick?.(dotBtn);
  });
  copyBtn.addEventListener('click', async () => {
    const data = cards.get(curKey());
    if (!data) return;
    const { text, n } = compose(data);
    if (!n) return say(copyBtn, T('都划完了'));
    say(copyBtn, (await copy(text)) ? T('已复制') : T('复制失败'));
  });
  // 焦点在方框、按钮上时也能撤销（在文本框里的由文本框自己接）
  boxEl.addEventListener('keydown', undoKeys);

  // ------------------------------------------------------------ 操作

  // 取消收藏前先问一句（和插件面板里取消图钉、标记时一样）
  function askCancel(key) {
    if (bub?.kind === 'cancel') return closeBubble();
    const [yes, no] = openBubble({
      kind: 'cancel',
      anchor: pinBtn,
      text: T('确定取消收藏吗？'),
      key,
      actions: [
        { icon: ICON.check, title: T('确定'), cls: 'go', on: () => (closeBubble(), removeCard(key)) },
        { icon: ICON.close, title: T('算了'), on: closeBubble },
      ],
    });
    no?.focus();
    return yes;
  }

  // 取消收藏：存储里和收藏库里都没了，这条的面板收起——本对话里还有别的收藏着的清单就换成它，没有就关掉；
  // 文字在这个页面里留着，再点提问旁的图标就回来
  function removeCard(key) {
    const data = cards.get(key);
    if (!data) return;
    flush();
    cards.delete(key);
    ghosts.set(key, data);
    save(key);
    const next = [...cards].filter(([k]) => inThisChat(k)).sort((a, b) => (b[1].t || 0) - (a[1].t || 0))[0];
    current = next ? next[0] : null;
    render();
    HOST().resync?.();
  }
  function restoreCard(key) {
    const data = ghosts.get(key);
    if (!data) return;
    ghosts.delete(key);
    cards.set(key, data);
    current = key;
    userHid = false;
    save(key);
    render();
    flash();
    HOST().resync?.();
  }

  function flash() {
    listEl.classList.remove('flash');
    void listEl.offsetWidth;
    listEl.classList.add('flash');
  }

  // 提问旁的按钮点了：还没有就新建，已经有了就把面板带到眼前（换成这一条）
  function pin({ key, text, rect }) {
    const body = String(text || '').trim().slice(0, 6000);
    if (!body) return;
    if (rect) {
      anchor = { key, rect };
      if (!pos) placed = false; // 没手动拖过，就跟着这一条提问走
    }
    if (ghosts.has(key) && !cards.has(key)) return restoreCard(key);
    if (!cards.has(key)) {
      let items = SPLIT.auto(body).map((i) => ({ ...i, d: false }));
      if (!items.length) items = [{ t: body, d: false }];
      if (!items.some((i) => !i.head)) items = items.map((i) => ({ t: i.t, d: false }));
      cards.set(key, {
        text: body,
        items,
        state: 'open',
        c: document.title.trim().slice(0, 80),
        u: location.origin + location.pathname + location.search,
        t: Date.now(),
        o: HOST().order?.(key) ?? -1,
      });
      save(key);
    }
    current = key;
    userHid = false;
    render();
    flash();
    HOST().resync?.();
  }

  // 网页那边每次同步后叫一下：换了对话要换内容，标色的圆点和主题色要跟着变
  function refresh() {
    if (location.pathname !== lastPath) {
      flush();
      lastPath = location.pathname;
      current = null;
      closeBubble();
      ghosts.clear();
      histories.clear();
      userHid = false;
      render();
      return;
    }
    if (host.hidden) return;
    if (!placed) placeInitial(curKey());
    host.setAttribute('data-theme', HOST().theme?.() || 'light');
    limitHeight();
    const mark = HOST().markOf?.(dotBtn.dataset.acfKey);
    if (mark) dotBtn.setAttribute('data-mark', mark);
    else dotBtn.removeAttribute('data-mark');
  }

  // ------------------------------------------------------------ 载入和同步

  storage?.get(null, (all = {}) => {
    for (const [name, value] of Object.entries(all)) {
      if (name.startsWith(`${PREFIX}/`) && value && Array.isArray(value.items)) cards.set(name.slice(PREFIX.length), value);
    }
    if (all[POS_KEY]) pos = all[POS_KEY];
    render();
    HOST().resync?.();
  });
  try {
    globalThis.chrome?.storage?.onChanged?.addListener((changes, area) => {
      if (area !== 'local') return;
      let touched = false;
      for (const [name, change] of Object.entries(changes)) {
        if (name === POS_KEY && change.newValue && !drag && !sizing) pos = change.newValue;
        if (!name.startsWith(`${PREFIX}/`)) continue;
        const key = name.slice(PREFIX.length);
        if (change.newValue && Array.isArray(change.newValue.items)) {
          // 自己刚存的、或者正在这张卡里打字时别处来的改动：不重画，免得光标跳掉
          if (JSON.stringify(change.newValue) === JSON.stringify(cards.get(key))) continue;
          if (key === curKey() && listEl.contains(root.activeElement)) continue;
          cards.set(key, change.newValue);
          ghosts.delete(key);
          histories.delete(key); // 别处改的，撤销从这里重新算
        } else if (cards.delete(key)) touched = true;
        else continue;
        touched = true;
      }
      if (touched) {
        render();
        HOST().resync?.();
      }
    });
  } catch {
    // 扩展刚被重新加载
  }

  // 收藏里点开：把面板带到眼前，换成这一条（这条提问在别的对话里就什么都不做）
  function show(key) {
    if (!cards.has(key) || !inThisChat(key)) return;
    current = key;
    userHid = false;
    render();
    flash();
  }

  // 提问旁的按钮点了：没钉过就钉上（面板出来，实心）；钉着、面板正管着这一条，就先问“确定取消吗”（同一个键加减，和圆点、图钉一样）；
  // 空心的再点回实心；钉着但面板关着、或者面板正管着别的提问，这一下只是把面板换成这一条
  function toggle(arg) {
    if (cards.has(arg.key) && !host.hidden && !userHid && curKey() === arg.key) {
      if (bub?.kind === 'cancel') closeBubble();
      else askCancel(arg.key);
    } else pin(arg);
  }

  globalThis.ACF_TODO = {
    pin,
    toggle,
    show,
    refresh,
    has: (key) => cards.has(key),
    count: () => cards.size,
    entries: () => new Map([...cards].map(([key, data]) => [location.hostname + key, data])),
  };
});
