// SPDX-License-Identifier: GPL-3.0-only
globalThis.ACF_I18N.ready(() => {
  'use strict';
  const T = globalThis.ACF_I18N.t;

  const site = globalThis.ACF_SITES.find((s) => s.hosts.includes(location.hostname));
  if (!site) return;

  const BTN_SIZE = 26;
  const DOT_SIZE = 22;
  const TODO_GAP = 6; // 清单按钮和提问右缘的间距
  const PILL_HEIGHT = 22;
  const LEAD_LINE = 20; // 回复开头的行高
  const LEAD_MIN = 96; // 左边空位窄过这个就不写回复开头
  const PILL_FULL = T('回复已收起 · 点击展开');
  const PILL_SHORT = T('已收起');
  const SHARED = globalThis.ACF_SHARED;
  const { MARK_COLORS, KIND_NAMES, NEW_CHAT, colorCode, webPage, exportHTML, exportText, copyRich, saveFile, exportMenu, closeExport } = SHARED;
  const STORE_PREFIX = `mark:${location.hostname}`;
  const BTN_GAP = 6;
  const FOLLOW_SIZE = 26; // 跟着走的对勾和标点的边长，和 content.css 里的 #acf-follow、.acf-fdot 一致
  const FOLLOW_GAP = 4;
  const TOP_OFFSET = 72; // 跳转后提问距离顶部的距离，避开网站顶栏
  const COMPOSER = 'textarea, [contenteditable="true"]';
  const SKIP_TEXT = [
    'button, svg, style, script, textarea, [aria-hidden="true"]',
    '.sr-only, .cdk-visually-hidden, .visually-hidden',
    site.skip,
  ].filter(Boolean).join(', ');
  const WIDTH_KEY = `width:${location.hostname}`;
  const MIN_WIDTH = 420; // 拖动时对话栏最窄
  const THINKING = /^(思考了|思考用时|思考用時|思考时间|思考時間|已思考|已深度思考|Thought for|Reasoned for|Thought about)/i;
  const HIDDEN_TEXT = '.sr-only, .cdk-visually-hidden, .visually-hidden, style, script';
  const OURS = '.acf-btn, .acf-rowfold, .acf-resize, #acf-all, #acf-only, #acf-load, #acf-pinview, .acf-gutter, .acf-pin, .acf-span, #acf-follow, .acf-fdot, #acf-guide, #acf-guide-ring, .acf-bar, #acf-rail, #acf-card, #acf-palette, #acf-toc, #acf-shelf, #acf-name, #acf-todo';
  const NOTE_PREFIX = 'note:';
  const GUIDE_KEY = 'guide'; // 看过引导就记一下
  const SNAP_PREFIX = 'snap:'; // 标记过的内容存一份（导出用）
  const PIN_PREFIX = `pin:${location.hostname}`;
  const TOC_PREFIX = `toc:${location.hostname}`; // 固定在右上角的目录
  const PINNABLE = 'p, li, h1, h2, h3, h4, h5, h6, dt, dd'; // 能钉图钉的正文
  const PINSNAP_PREFIX = 'pinsnap:'; // 钉住的内容存一份（只看图钉、导出用）
  const SETTINGS_KEY = 'settings';
  const FOLD_PREFIX = `fold:${location.hostname}`;
  const MAX_FOLD_CHATS = 200; // 记住收起状态的对话数上限（所有网站合计）
  const MAX_FOLDS_PER_CHAT = 500;
  // 回复里的“板块”：正文以外、可以单独收起、标色、保留的东西。[类型, 选择器]
  const BLOCKS = [
    ['code', 'pre'],
    ['table', 'table'],
    ['quote', 'blockquote'],
    ['math', '.katex-display, mjx-container[display="true"], math[display="block"]'],
    ['file', 'a[download], a[href^="sandbox:"], [data-testid*="file-attachment"], [class*="file-tile"]'],
    ['media', 'img, canvas, video, audio, iframe, svg'],
  ];
  const BLOCK_ANY = BLOCKS.map((b) => b[1]).join(', ');
  // 写作框等“卡片”没有固定标签：先认这些名字，认不出再按外形判断
  const CARD_HINT = '[data-writing-block], [data-testid*="writing-block"], [class*="writing-block"], [class*="writingBlock"], [class*="WritingBlock"]';
  const LONG_BLOCK = 160; // 多高才给收起的 v
  const BLOCK_TAG = /^(P|DIV|LI|UL|OL|H[1-6]|PRE|BLOCKQUOTE|TR|TD|TH|TABLE|SECTION|ARTICLE|BR)$/;
  const CHECKBOX = 'input[type="checkbox"], [role="checkbox"]';
  const SOURCE_BADGE = '[data-d-component="badge"], [data-d-component="favicon"]';
  const isChecked = (el) => Boolean(el.checked) || el.getAttribute('aria-checked') === 'true' || el.dataset.state === 'checked';

  // 弹出面板里的开关
  const SHORTCUTS_KEY = 'shortcuts';
  let shortcuts = { ...SHARED.SHORTCUT_DEFAULTS }; // 命令名 -> "Alt+Shift+KeyK"，面板里可改
  const settings = { rail: true, width: true, rowFold: true, dot: true, blocks: true, pin: true, stay: true, lead: true, remember: true, toc: true, blank: true, side: 'right' };
  // 按键放哪一侧：right（默认）时板块旁的按键在正文右边、刻度条在右、目录在左；left 时反过来。提问行的按键始终在提问左边
  const onRight = () => settings.side !== 'left';
  const foldedBlocks = new Set(); // `轮次 key|类型序号` 或 `轮次 key|prompt`
  const snapSigs = new Map(); // 网站名 + 标记 key -> 已存内容的指纹
  let blockCache = new Map(); // 轮次 key -> 板块列表，每次同步清一遍
  // 长对话不能每次都从头认：页面自己变化引起的同步里，离屏幕远、内容没动过的轮次沿用上次认出的板块
  const blockMemo = new WeakMap(); // 提问元素 -> { key, replies, blocks, scopes }
  const changedNodes = new Set(); // 上次同步以来页面上变过的节点
  let reuse = false;
  const pins = new Set(); // 钉住的东西：段落是 `轮次 key|~标签-摘要`，板块是 `轮次 key|~#类型序号`，选段是 `轮次 key|~@头..尾`
  let pinCache = new Map(); // 轮次 key -> 页面上钉住的段落和板块
  let pinTurns = null; // 钉过段落的轮次 key
  const collapsed = new Set(); // 已收起的轮次 key
  const replyMemory = new Map(); // 回复 id 的摘要 -> 轮次 key，提问被虚拟列表卸载时用
  const allMarks = new Map(); // `网站名 + 轮次 key` -> 颜色（所有网站，清单用）
  const notes = new Map(); // 同样的 id -> { s: 提问开头, c: 对话标题, u: 网址, t: 标记时间 }
  const pinData = new Map(); // `网站名 + 图钉 key` -> { t: 钉的时间, n: 当小标题的那几个字 }（所有网站）
  const pinInfo = new Map(); // 同样的 id -> 副本里清单要用的几项
  const controls = new WeakMap(); // 提问元素 -> { fold, dot, pill }
  const marks = new Map(); // 轮次 key -> 标记颜色（保存在浏览器本地）
  const knownMedia = new WeakSet(); // 已认定属于回复的图片等
  const belowKeys = new Set(); // 提示放不下、需要单独占一行的轮次
  const promptRowOffset = new Map(); // 轮次 key -> 提问图标行相对气泡底部的位置
  const bubbles = new WeakMap(); // 提问元素 -> 气泡元素

  const placed = new WeakMap(); // 提问元素 -> { sig, rowFold, lifted }：上次摆放的结果
  let resting = new Set(); // 本轮不用重新摆放的轮次（离屏幕远、且没变化）
  let foldedAt = null; // 点过“全部收起”：{ path, known: 点击时已有的、以及之后处理过的旧提问 }
  let loading = false; // 正在自动翻页载入全部提问
  let stopLoading = false;
  let completePath = null; // 已经完整载入过的对话
  let turns = []; // 当前页面上已渲染的轮次
  let entries = []; // 导航条上的轮次（虚拟列表下会多于已渲染的）
  let currentKey = null;
  let pinnedKey = null; // 点击跳转后保持高亮，直到用户自己滚动
  let scroller = null;
  let lastPath = location.pathname;
  let pathChangedAt = 0;
  let lastMounted = new Set();
  let seekToken = 0;

  // ---------------------------------------------------------------- 基础工具

  const follows = (node, ref) =>
    Boolean(ref.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING);

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function setAttr(el, name, value) {
    if (el.getAttribute(name) !== value) el.setAttribute(name, value);
  }

  function setStyle(el, name, value) {
    if (el.style[name] !== value) el.style[name] = value;
  }

  function outermost(selector) {
    // 按页面先后排着，套在里面的紧跟在外层后面：跟上一个留下的比就够了
    let last = null;
    return [...document.querySelectorAll(selector)].filter((el) => {
      if (last?.contains(el)) return false;
      last = el;
      return true;
    });
  }

  function textOf(root, limit) {
    let out = '';
    const walk = (node) => {
      if (out.length > limit * 2) return;
      if (node.nodeType === Node.TEXT_NODE) {
        out += node.nodeValue;
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      if (node !== root && node.matches(SKIP_TEXT)) return;
      const block = BLOCK_TAG.test(node.tagName);
      if (block) out += ' ';
      node.childNodes.forEach(walk);
      if (block) out += ' ';
    };
    walk(root);
    return out.replace(/\s+/g, ' ').trim().slice(0, limit);
  }

  function hash(str) {
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }

  function idOf(el) {
    for (const [selector, attr] of site.ids || []) {
      const node = el.closest(selector) || el.querySelector(selector);
      if (node) return node.getAttribute(attr);
    }
    return null;
  }

  const replyIdOf = (el) => {
    const id = idOf(el);
    return id == null ? null : `${location.pathname}|${id}`;
  };

  // ---------------------------------------------------------------- 读取对话

  function readTurns() {
    const users = outermost(site.user).filter((el) => el.getClientRects().length > 0);
    const assistants = outermost(site.assistant).filter(
      (el) => !el.closest(site.user) && !el.querySelector(site.user)
    );
    const seen = new Map();
    const list = users.map((el) => {
      const text = textOf(el, 160);
      const id = idOf(el);
      const digest = hash(text.slice(0, 100));
      let slot;
      if (id != null) {
        slot = `i${id}`;
      } else {
        const n = seen.get(digest) || 0;
        seen.set(digest, n + 1);
        slot = `n${n}`;
      }
      return { el, id, text, key: `${location.pathname}|${slot}|${digest}`, replies: [] };
    });

    const orphans = []; // 前面没有任何已渲染提问的回复
    let i = -1;
    for (const reply of assistants) {
      while (i + 1 < list.length && follows(reply, list[i + 1].el)) i++;
      if (i >= 0) list[i].replies.push(reply);
      else orphans.push(reply);
    }
    addMediaReplies(list);
    addThinkingReplies(list);
    return { list, orphans, hasMessages: users.length + assistants.length > 0 };
  }

  // 提问按页面先后排着：node 排在第几条提问后面（-1 是在第一条之前）
  function turnBefore(list, node) {
    let low = 0;
    let high = list.length - 1;
    let at = -1;
    while (low <= high) {
      const mid = (low + high) >> 1;
      if (follows(node, list[mid].el)) {
        at = mid;
        low = mid + 1;
      } else high = mid - 1;
    }
    return at;
  }

  // 生成的图片等回复，页面上往往没有常规的“AI 消息”标记。
  // 兜底：两条提问之间的大图 / 画布 / 视频也算作回复。
  function addMediaReplies(list) {
    if (!list.length) return;
    const area = findScroller(list[0].el);
    // 只在聊天区域里找，避免把侧边栏、预览面板里的图片当成回复
    const root = area === document.scrollingElement ? list[0].el.closest('main, [role="main"]') : area;
    if (!root) return;
    for (const media of root.querySelectorAll('img, canvas, video, iframe')) {
      const i = turnBefore(list, media);
      if (i < 0) continue;
      const turn = list[i];
      if (turn.el.contains(media) || turn.replies.some((r) => r.contains(media))) continue;
      if (media.closest('form, nav, aside, header, footer, .acf-btn, [data-message-author-role="user"], [data-turn="user"]')) continue;
      if (media.closest(site.user)) continue;
      if (!knownMedia.has(media)) {
        const rect = media.getBoundingClientRect();
        if (rect.width < 96 || rect.height < 96) continue; // 头像、图标
        if (inComposer(media, turn.el)) continue;
        const next = list[i + 1];
        if (next && rowOf(next.el, turn.el).contains(media)) continue; // 下一条提问带的附件
        knownMedia.add(media);
      }
      turn.replies.push(media);
      turn.hasMedia = true;
    }
  }

  // “思考了 28s”这类按钮有时不在回复的标记范围里，按文字认出来
  function addThinkingReplies(list) {
    if (!list.length) return;
    const area = findScroller(list[0].el);
    const root = area === document.scrollingElement ? list[0].el.closest('main, [role="main"]') : area;
    if (!root) return;
    for (const node of root.querySelectorAll('button, [role="button"], summary')) {
      const label = node.textContent.trim();
      if (label.length > 40 || !THINKING.test(label)) continue;
      if (node.closest(`form, nav, aside, header, footer, ${OURS}`) || node.closest(site.user)) continue;
      const i = turnBefore(list, node);
      if (i < 0) continue;
      const turn = list[i];
      if (turn.el.contains(node) || turn.replies.some((r) => r.contains(node))) continue;
      turn.replies.push(node);
    }
  }

  // el 往上走，直到再往上就会把 other 也包进来
  function rowOf(el, other) {
    let node = el;
    while (node.parentElement && !node.parentElement.contains(other)) node = node.parentElement;
    return node;
  }

  function inComposer(node, userEl) {
    for (let p = node.parentElement, n = 0; p && n < 6; p = p.parentElement, n++) {
      if (p.contains(userEl)) return false;
      if (p.querySelector(COMPOSER)) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- 收起回复

  // 从回复元素向上扩大范围，把复制/点赞按钮、思考过程等一起收起，
  // 但绝不越过含有提问、输入框或滚动条的容器。
  function replyBlock(reply) {
    let node = reply;
    for (;;) {
      const p = node.parentElement;
      if (!p || p === document.body || p === document.documentElement || p.tagName === 'MAIN') break;
      if (turns.some((t) => p.contains(t.el))) break;
      if (/(auto|scroll)/.test(getComputedStyle(p).overflowY)) break;
      if ([...p.querySelectorAll(COMPOSER)].some((c) => !reply.contains(c))) break;
      node = p;
    }
    return node;
  }

  // 文档顺序里夹在 a 和 b 之间的元素（取最大的整块）
  function between(a, b) {
    if (a.contains(b) || b.contains(a)) return [];
    const out = [];
    let top = a;
    while (top.parentElement && !top.parentElement.contains(b)) {
      for (let s = top.nextElementSibling; s; s = s.nextElementSibling) out.push(s);
      top = top.parentElement;
    }
    const tail = [];
    let node = b;
    while (node.parentElement !== top.parentElement) {
      for (let s = node.previousElementSibling; s; s = s.previousElementSibling) tail.unshift(s);
      node = node.parentElement;
    }
    for (let s = top.nextElementSibling; s && s !== node; s = s.nextElementSibling) out.push(s);
    return out.concat(tail);
  }

  // 元素里看得见的内容在水平方向占的范围
  function contentBox(el) {
    let left = Infinity;
    let right = -Infinity;
    let hasText = false;
    const add = (r) => {
      if (r.width < 2 || r.height < 2) return;
      left = Math.min(left, r.left);
      right = Math.max(right, r.right);
    };
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.nodeValue.trim() || node.parentElement.closest(HIDDEN_TEXT)) continue;
      hasText = true;
      lineRects(node).forEach(add);
    }
    const media = 'button, [role="button"], img, svg, canvas, video, input';
    if (el.matches(media)) add(el.getBoundingClientRect());
    el.querySelectorAll(media).forEach((m) => add(m.getBoundingClientRect()));
    return right > left ? { left, right, hasText } : null;
  }

  function canHide(el) {
    if (el.matches(`${OURS}, script, style, form, ${site.user}`)) return false;
    if (el.querySelector(`${COMPOSER}, ${site.user}`) || el.matches(COMPOSER)) return false;
    return true;
  }

  // 夹在提问和回复之间、但属于回复的东西（思考过程、搜索状态等）。
  // 提问自己的图标行、时间、附件要留着。
  function extrasBefore(turn, block) {
    const bubble = findBubble(turn.el).getBoundingClientRect();
    const columnLeft = block.getBoundingClientRect().left;
    const promptOnLeft = bubble.left - columnLeft < 16;
    return between(turn.el, block).filter((el) => {
      if (!canHide(el)) return false;
      if (el.matches('[data-acf-collapsed], [data-acf-prose], [data-acf-bare]')) return true;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.position === 'absolute' || cs.position === 'fixed') return false;
      const box = contentBox(el);
      if (!box) return false;
      if (promptOnLeft) return box.hasText;
      return !(box.right >= bubble.right - 40 && box.left > columnLeft + 40);
    });
  }

  // 收成 0 高度的元素如果在带间距的 flex / grid 里，把它多占的那条间距也抵掉
  function cancelGap(el, mode) {
    let gap = 0;
    if (mode === 'rest' && el.previousElementSibling && el.parentElement) {
      const cs = getComputedStyle(el.parentElement);
      const stacked = /grid/.test(cs.display) || (/flex/.test(cs.display) && /column/.test(cs.flexDirection));
      if (stacked) gap = parseFloat(cs.rowGap) || 0;
    }
    if (gap) el.style.setProperty('--acf-gap', `${-gap}px`);
    else el.style.removeProperty('--acf-gap');
  }

  function applyCollapse(orphans) {
    const targets = new Map(); // 元素 -> 'first' | 'below'（下方留一行放提示）| 'rest'
    // 有图钉的回复不整条压扁，只藏没钉住的部分
    const hide = new Set();
    const bare = new Set();
    const numbered = new Set();
    const roomy = new Set(); // 提示放不下提问旁边时，在它上面留一行
    for (const turn of turns) {
      turn.block = null;
      turn.lastBlock = null;
      turn.kept = null;
      if (!collapsed.has(turn.key)) continue;
      const blocks = [];
      for (const reply of turn.replies) {
        blocks.push(replyBlock(reply));
        const id = replyIdOf(reply);
        if (id) replyMemory.set(hash(id), turn.key);
      }
      // 去掉重复的和被别的区块包住的
      const outer = [...new Set(blocks)]
        .filter((b) => !blocks.some((o) => o !== b && o.contains(b)))
        .sort((a, b) => (follows(a, b) ? 1 : -1));
      const all = [];
      outer.forEach((block, n) => {
        if (n === 0) all.push(...extrasBefore(turn, block));
        else all.push(...between(outer[n - 1], block).filter(canHide));
        all.push(block);
      });
      const keep = keptElements(turn);
      if (keep.size) {
        keepOnly(all, keep, hide, bare, numbered);
        turn.kept = all.find((el) => !hide.has(el)) || null;
        if (turn.kept && belowKeys.has(turn.key)) roomy.add(turn.kept);
        continue;
      }
      all.forEach((el, n) => {
        const first = belowKeys.has(turn.key) ? 'below' : 'first';
        targets.set(el, n === 0 ? first : 'rest');
      });
      turn.block = all[0] || null;
      turn.lastBlock = all[all.length - 1] || null;
    }
    for (const reply of orphans) {
      const id = replyIdOf(reply);
      const key = id && replyMemory.get(hash(id));
      if (!key || !collapsed.has(key)) continue;
      const keep = keptElements({ key, replies: [reply] });
      if (keep.size) keepOnly([reply], keep, hide, bare, numbered);
      else targets.set(reply, 'first');
    }
    applyKept(hide, bare, numbered, roomy);

    document.querySelectorAll('[data-acf-collapsed]').forEach((el) => {
      if (targets.has(el)) return;
      el.removeAttribute('data-acf-collapsed');
      el.removeAttribute('data-acf-block');
      el.style.removeProperty('--acf-gap');
    });
    targets.forEach((mode, el) => {
      if (!el.hasAttribute('data-acf-collapsed')) {
        const display = getComputedStyle(el).display;
        if (display === 'inline' || display === 'contents') el.setAttribute('data-acf-block', '');
      }
      setAttr(el, 'data-acf-collapsed', mode);
      cancelGap(el, mode);
    });
  }

  // ---------------------------------------------------------------- 撤销 / 恢复（⌘Z、⇧⌘Z）
  // 只记插件自己做的事：收起展开、彩色标记、图钉、栏宽。

  const MAX_UNDO = 50;
  const undoStack = []; // { path, undo, redo }
  const redoStack = [];

  function remember(undo, redo) {
    undoStack.push({ path: location.pathname, undo, redo });
    if (undoStack.length > MAX_UNDO) undoStack.shift();
    redoStack.length = 0;
  }

  // 收起类操作：记下前后两组收起状态的差别
  function recordFolds(change) {
    const before = { c: new Set(collapsed), f: new Set(foldedBlocks), a: foldedAt };
    change();
    const diff = (a, b) => [...a].filter((x) => !b.has(x));
    const c = [diff(collapsed, before.c), diff(before.c, collapsed)]; // [多出来的, 少掉的]
    const f = [diff(foldedBlocks, before.f), diff(before.f, foldedBlocks)];
    const a = [before.a, foldedAt];
    if (![...c, ...f].some((list) => list.length)) return;
    const put = (set, add, remove) => {
      remove.forEach((key) => set.delete(key));
      add.forEach((key) => set.add(key));
    };
    const apply = (back) =>
      keepInView(readingTurn(), () => {
        put(collapsed, c[back ? 1 : 0], c[back ? 0 : 1]);
        put(foldedBlocks, f[back ? 1 : 0], f[back ? 0 : 1]);
        foldedAt = a[back ? 0 : 1];
        for (const key of c[back ? 0 : 1]) {
          belowKeys.delete(key);
          replyMemory.forEach((k, id) => k === key && replyMemory.delete(id));
        }
      });
    remember(() => apply(true), () => apply(false));
  }

  function readingTurn() {
    const view = viewport();
    const line = view.top + view.height * 0.35;
    return [...turns].reverse().find((t) => t.el.getBoundingClientRect().top <= line) || turns[0];
  }

  const toast = document.createElement('div');
  toast.id = 'acf-toast';
  toast.hidden = true;
  toast.setAttribute('role', 'status');
  document.documentElement.append(toast);
  let toastTimer = 0;
  function say(text, ms = 1200) {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast.hidden = true), ms);
  }

  // 不跟网页抢 ⌘Z：能打字的地方（输入框、写作框、代码编辑区、画布）一律归网页；
  // 网页自己接了这次按键也归网页。其余时候才撤插件的操作。
  const EDITABLE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]';
  const typing = (e) =>
    e.composedPath().some((node) => node instanceof Element && (node.isContentEditable || node.matches(EDITABLE)));

  const isMac = /Mac/.test(navigator.userAgent);
  // 冒泡阶段最后才轮到这里，网页的处理先走
  addEventListener('keydown', (e) => {
    const mod = isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
    if (!mod || e.altKey || e.isComposing || e.defaultPrevented || typing(e)) return;
    const key = e.key.toLowerCase();
    const redo = (key === 'z' && e.shiftKey) || (!isMac && key === 'y' && !e.shiftKey);
    if (!redo && !(key === 'z' && !e.shiftKey)) return;
    const from = redo ? redoStack : undoStack;
    const at = from.findLastIndex((step) => step.path === location.pathname);
    if (at < 0) return;
    e.preventDefault();
    const [step] = from.splice(at, 1);
    closePalette();
    if (redo) step.redo();
    else step.undo();
    (redo ? undoStack : redoStack).push(step);
    say(redo ? T('已恢复') : T('已撤销'));
  });

  function toggle(key) {
    recordFolds(() => flipReply(key));
  }

  function flipReply(key) {
    const turn = turns.find((t) => t.key === key);
    const before = turn && turn.el.getBoundingClientRect().top;
    if (collapsed.has(key)) {
      collapsed.delete(key);
      belowKeys.delete(key);
      replyMemory.forEach((k, id) => k === key && replyMemory.delete(id));
    } else {
      collapsed.add(key);
    }
    sync();
    saveFolds();
    // 保持提问停在原来的屏幕位置，避免页面跳动
    if (turn && turn.el.isConnected) {
      const delta = turn.el.getBoundingClientRect().top - before;
      if (Math.abs(delta) > 1) findScroller(turn.el).scrollTop += delta;
    }
  }

  // ---------------------------------------------------------------- 全部收起 / 展开

  // 长对话只渲染屏幕附近的消息，收起后空出的位置会补出没加载过的旧回复。
  // 只收起排在“点击时已有的提问”之前的那些：新发的消息永远排在后面，不会被收起。
  function foldOlder() {
    if (!foldedAt) return;
    if (foldedAt.path !== location.pathname) {
      foldedAt = null;
      return;
    }
    let last = turns.length - 1;
    while (last >= 0 && !foldedAt.known.has(turns[last].key)) last--;
    let added = false;
    for (let i = 0; i < last; i++) {
      const turn = turns[i];
      if (foldedAt.known.has(turn.key) || !turn.replies.length) continue;
      foldedAt.known.add(turn.key);
      collapsed.add(turn.key);
      added = true;
    }
    // 等这一轮收起处理完（回复编号记下来了）再保存
    if (added) queueMicrotask(saveFolds);
  }

  const allFolded = () => {
    const foldable = turns.filter((t) => t.replies.length);
    return foldable.length > 0 && foldable.every((t) => collapsed.has(t.key));
  };

  function toggleAll() {
    recordFolds(flipAll);
  }

  function flipAll() {
    // 记下正在看的那条提问，收放之后让它留在眼前
    const view = viewport();
    const line = view.top + view.height * 0.35;
    const anchor =
      [...turns].reverse().find((t) => t.el.getBoundingClientRect().top <= line) || turns[0];
    const before = anchor && anchor.el.getBoundingClientRect().top;

    if (allFolded()) {
      foldedAt = null;
      const prefix = `${location.pathname}|`;
      for (const key of collapsed) if (key.startsWith(prefix)) collapsed.delete(key);
      belowKeys.clear();
      replyMemory.forEach((key, digest) => key.startsWith(prefix) && replyMemory.delete(digest));
    } else {
      // 点击这一刻已经有的回复（包括加载过、暂时没渲染的）
      for (const entry of entries) if (entry.hasReply) collapsed.add(entry.key);
      for (const turn of turns) if (turn.replies.length) collapsed.add(turn.key);
      if (site.virtual) {
        const known = new Set([...entries, ...turns].map((t) => t.key));
        foldedAt = { path: location.pathname, known };
      }
    }
    sync();
    saveFolds();

    if (anchor && anchor.el.isConnected) {
      const target = Math.min(Math.max(before, view.top + TOP_OFFSET), view.top + view.height - 160);
      const delta = anchor.el.getBoundingClientRect().top - target;
      if (Math.abs(delta) > 1) findScroller(anchor.el).scrollTop += delta;
    }
  }

  // ---------------------------------------------------------------- 记住收起状态
  // 只存消息编号和摘要，不存对话文字。每个对话一条：{ t: 时间, k: [[轮次, 回复摘要…]] }

  function saveFolds() {
    const path = location.pathname;
    if (!settings.remember || NEW_CHAT.test(path)) return;
    const prefix = `${path}|`;
    const replies = new Map();
    replyMemory.forEach((key, digest) => {
      if (!replies.has(key)) replies.set(key, []);
      replies.get(key).push(digest);
    });
    const k = [...collapsed]
      .filter((key) => key.startsWith(prefix))
      .slice(-MAX_FOLDS_PER_CHAT)
      .map((key) => [key.slice(prefix.length), ...(replies.get(key) || [])]);
    const b = [...foldedBlocks]
      .filter((key) => key.startsWith(prefix))
      .slice(-MAX_FOLDS_PER_CHAT)
      .map((key) => key.slice(prefix.length));
    try {
      if (k.length || b.length) storage?.set({ [FOLD_PREFIX + path]: { t: Date.now(), k, b } });
      else storage?.remove(FOLD_PREFIX + path);
    } catch {
      // 扩展刚被重新加载、网页还没刷新
    }
  }

  function useSaved(path, value) {
    const prefix = `${path}|`;
    for (const key of collapsed) if (key.startsWith(prefix)) collapsed.delete(key);
    for (const [slot, ...replies] of value?.k || []) {
      const key = prefix + slot;
      collapsed.add(key);
      for (const digest of replies) replyMemory.set(digest, key);
    }
    for (const key of foldedBlocks) if (key.startsWith(prefix)) foldedBlocks.delete(key);
    for (const suffix of value?.b || []) foldedBlocks.add(prefix + suffix);
  }

  function restoreFolds(all) {
    const chats = Object.entries(all).filter(([name, v]) => name.startsWith('fold:') && Array.isArray(v?.k));
    if (chats.length > MAX_FOLD_CHATS) {
      chats.sort((a, b) => b[1].t - a[1].t);
      storage.remove(chats.splice(MAX_FOLD_CHATS).map(([name]) => name));
    }
    if (!settings.remember) return;
    for (const [name, value] of chats) {
      if (name.startsWith(`${FOLD_PREFIX}/`)) useSaved(name.slice(FOLD_PREFIX.length), value);
    }
  }

  // 长对话里离屏幕很远、状态也没变的轮次，按钮沿用上次的位置，省掉大部分计算
  function findResting() {
    resting = new Set();
    for (const turn of turns) {
      const r = turn.el.getBoundingClientRect();
      const sig = [
        turn.key, collapsed.has(turn.key), marks.get(turn.key), turn.replies.length, hasBlocks(turn), pinnedIn(turn).length, settings.pin,
        Math.round(r.width), Math.round(r.height), Math.round(r.left), settings.lead,
      ].join('|');
      let state = placed.get(turn.el);
      if (!state) placed.set(turn.el, (state = {}));
      const far = r.bottom < -innerHeight || r.top > innerHeight * 2;
      if (far && state.sig === sig && controls.get(turn.el)?.dot.isConnected) resting.add(turn);
      state.sig = sig;
    }
  }

  // ---------------------------------------------------------------- 提问左侧的按钮

  function isPainted(el) {
    const bg = getComputedStyle(el).backgroundColor;
    return bg !== 'transparent' && bg !== 'rgba(0, 0, 0, 0)' && !/\/\s*0\)$/.test(bg);
  }

  function findBubble(el) {
    const cached = bubbles.get(el);
    if (cached && cached.isConnected && (el.contains(cached) || cached.contains(el))) return cached;
    let found = null;
    // 写成数组时按顺序一个个试
    for (const selector of [].concat(site.bubble || [])) {
      found = el.matches(selector) ? el : el.querySelector(selector) || el.closest(selector);
      if (found) break;
    }
    if (!found) {
      const queue = [el];
      for (let i = 0; i < queue.length && i < 60 && !found; i++) {
        const node = queue[i];
        if (/^(BUTTON|PRE|CODE|IMG|svg)$/.test(node.tagName)) continue;
        const rect = node.getBoundingClientRect();
        if (rect.width > 24 && rect.height >= 24 && node.textContent.trim() && isPainted(node)) {
          found = node;
        }
        queue.push(...node.children);
      }
    }
    if (!found) {
      const height = el.getBoundingClientRect().height;
      for (let p = el.parentElement, n = 0; p && n < 3; p = p.parentElement, n++) {
        if (p.querySelector(site.assistant)) break;
        if (isPainted(p) && p.getBoundingClientRect().height < height + 80) {
          found = p;
          break;
        }
      }
    }
    if (found) bubbles.set(el, found);
    return found || el;
  }

  let boxStyles = new WeakMap(); // 每次同步重算：挂按钮时一路往上查，别反复读样式
  function boxStyle(el) {
    let info = boxStyles.get(el);
    if (info) return info;
    const cs = getComputedStyle(el);
    const mask = cs.maskImage || cs.webkitMaskImage;
    boxStyles.set(el, (info = {
      contents: cs.display === 'contents',
      scrolls: /(auto|scroll)/.test(cs.overflowY),
      clips:
        cs.overflowX !== 'visible' ||
        cs.overflowY !== 'visible' ||
        /paint|strict|content/.test(cs.contain) ||
        cs.contentVisibility === 'auto' ||
        Boolean(mask && mask !== 'none'),
    }));
    return info;
  }

  // 选一个不会把按钮和提示裁掉的父级来挂它们。裁剪的那层可能隔了好几级，所以一直查到滚动区域为止
  function findHost(bubble, needLeft, needBottom, needRight = 0) {
    let host = null;
    let last = bubble.parentElement;
    for (let p = last; p && p !== document.documentElement; p = p.parentElement) {
      const { contents, scrolls, clips } = boxStyle(p);
      if (contents) continue;
      last = p;
      host ||= p;
      // 滚动区域本身不算裁剪：按钮要留在里面跟着滚
      if (p === scroller || (scrolls && p.scrollHeight > p.clientHeight + 4)) break;
      if (!clips) continue;
      const rect = p.getBoundingClientRect();
      if (needLeft < rect.left || needBottom > rect.bottom || (needRight && needRight > rect.right)) host = null; // 挂到它外面去
    }
    return host || last;
  }

  function createButton(className, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = className;
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick(btn);
    });
    return btn;
  }

  function createControls() {
    const fold = createButton('acf-btn acf-fold', (b) => toggle(b.dataset.acfKey));
    fold.innerHTML =
      '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 6l4.5 4.5L12.5 6"/></svg>';
    const dot = createButton('acf-btn acf-dot', (b) => onDotClick(b));
    const pill = createButton('acf-btn acf-pill', (b) => toggle(b.dataset.acfKey));
    pill.setAttribute('aria-label', T('展开回复'));
    // 图钉钉着一张菜单纸：把这条提问钉成清单，对着原话检查回答
    const todo = createButton('acf-btn acf-todo', (b) => pinTodo(b.dataset.acfKey));
    todo.innerHTML = globalThis.ACF_TODO_ICON || '';
    return { fold, dot, pill, todo };
  }

  // 提问清单：每条有文字的提问旁都有这个按钮（和圆点一样），点了这条才进清单；没钉过也不占任何存储
  const promptTextOf = (bubble) => (bubble.innerText || bubble.textContent || '').replace(/\r/g, '').trim();
  function worthTodo(turn, bubble) {
    if (!globalThis.ACF_TODO || !globalThis.ACF_SPLIT) return false;
    // 输入框、正在编辑的提问：能打字的地方不出这个按钮
    if (bubble.closest(COMPOSER) || bubble.querySelector(COMPOSER) || turn.el.querySelector(COMPOSER)) return false;
    // 只给你自己发的提问：回复里的东西（“写作”之类的卡片、代码块、表格）不出，哪怕网站给它们打了提问的标记
    if (turn.el.closest(site.assistant) || turn.el.querySelector(site.assistant)) return false;
    if (targets.some((t) => !t.prompt && t.el.isConnected && (t.el.contains(bubble) || bubble.contains(t.el)))) return false;
    if (globalThis.ACF_TODO.has(turn.key)) return true;
    return /\S/.test(bubble.textContent || ''); // 只有图片、文件的提问没有话可钉
  }
  function pinTodo(key) {
    const turn = turns.find((t) => t.key === key);
    if (!turn || !globalThis.ACF_TODO) return;
    if (orphaned()) return sayStale();
    const bubble = findBubble(turn.el);
    globalThis.ACF_TODO.toggle({ key, text: promptTextOf(bubble), rect: bubbleBox(turn, bubble) });
  }
  // 提问气泡的位置；按钮放在右边时，右缘算到按钮外面，面板就不会盖住它
  function bubbleBox(turn, bubble) {
    const r = bubble.getBoundingClientRect();
    const btn = controls.get(turn.el)?.todo;
    let right = r.right;
    if (btn?.isConnected) {
      const t = btn.getBoundingClientRect();
      if (t.left >= r.right - 1) right = Math.max(right, t.right);
    }
    // inner：气泡里文字实际排版的宽度（去掉内边距）；font：气泡里文字的字体，面板照着用，换行才和网页里一样
    const cs = getComputedStyle(bubble);
    const px = (v) => parseFloat(v) || 0;
    const inner = Math.max(0, r.width - px(cs.paddingLeft) - px(cs.paddingRight) - px(cs.borderLeftWidth) - px(cs.borderRightWidth));
    const font = { size: px(cs.fontSize), line: cs.lineHeight, family: cs.fontFamily, spacing: cs.letterSpacing };
    return { left: r.left, right, top: r.top, width: r.width, inner, font };
  }

  // 把元素放到指定的屏幕坐标（换算成相对父级的位置）
  function placeAt(el, host, x, y) {
    if (el.parentElement !== host) host.appendChild(el);
    if (getComputedStyle(host).position === 'static') host.setAttribute('data-acf-host', '');
    const h = host.getBoundingClientRect();
    setStyle(el, 'left', `${Math.round(x - h.left - host.clientLeft + host.scrollLeft)}px`);
    setStyle(el, 'top', `${Math.round(y - h.top - host.clientTop + host.scrollTop)}px`);
  }

  const range = document.createRange();

  function visibleTextNodes(root) {
    const nodes = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.nodeValue.trim()) continue;
      const skipped = node.parentElement.closest(SKIP_TEXT);
      if (skipped && skipped !== root && root.contains(skipped)) continue;
      nodes.push(node);
    }
    return nodes;
  }

  const lineRects = (node) => {
    range.selectNodeContents(node);
    return [...range.getClientRects()].filter((r) => r.width > 4 && r.height > 8);
  };

  // 提问最后一行文字的垂直中心
  function lastLineCenter(bubble) {
    const box = bubble.getBoundingClientRect();
    const nodes = visibleTextNodes(bubble);
    for (let i = nodes.length - 1; i >= 0; i--) {
      const rects = lineRects(nodes[i]);
      if (!rects.length) continue;
      const last = rects[rects.length - 1];
      return Math.min((last.top + last.bottom) / 2, box.bottom - PILL_HEIGHT / 2);
    }
    return box.bottom - Math.min(box.height / 2, 22);
  }

  // 提问超过一行（或带大图）就能折叠。按气泡大小记住结果，不用每次重量
  const lineCache = new WeakMap();
  function multiLine(bubble) {
    const box = bubble.getBoundingClientRect();
    if (box.height < 38) return false;
    const size = `${Math.round(box.width)}x${Math.round(box.height)}`;
    const cached = lineCache.get(bubble);
    if (cached?.size === size) return cached.multi;
    let multi = [...bubble.querySelectorAll('img, video, canvas')].some((el) => el.getBoundingClientRect().height > 40);
    let first = null;
    for (const node of multi ? [] : visibleTextNodes(bubble)) {
      for (const r of lineRects(node)) {
        const center = (r.top + r.bottom) / 2;
        first ??= center;
        if (Math.abs(center - first) > r.height * 0.7) multi = true;
      }
      if (multi) break;
    }
    lineCache.set(bubble, { size, multi });
    return multi;
  }

  // 折起来只留第一行：量出第一行到哪里为止
  function clampPrompt(bubble, on) {
    if (bubble.hasAttribute('data-acf-clamp') === on) return;
    if (!on) {
      bubble.removeAttribute('data-acf-clamp');
      bubble.removeAttribute('data-acf-rel');
      bubble.style.removeProperty('--acf-clamp-h');
      bubble.style.removeProperty('--acf-clamp-b');
      return;
    }
    const box = bubble.getBoundingClientRect();
    const style = getComputedStyle(bubble);
    const px = (value) => parseFloat(value) || 0;
    const top = px(style.borderTopWidth) + px(style.paddingTop);
    const bottom = px(style.borderBottomWidth) + px(style.paddingBottom);
    let end = top + 48; // 只有图片时
    for (const node of visibleTextNodes(bubble)) {
      const [r] = lineRects(node);
      if (!r) continue;
      const line = px(getComputedStyle(node.parentElement).lineHeight) || r.height * 1.25;
      end = Math.min(r.bottom - box.top + Math.max(0, (line - r.height) / 2), top + line * 2.5);
      break;
    }
    bubble.style.setProperty('--acf-clamp-h', `${Math.ceil(end + bottom)}px`);
    bubble.style.setProperty('--acf-clamp-b', `${bottom}px`);
    if (style.position === 'static') bubble.setAttribute('data-acf-rel', '');
    bubble.setAttribute('data-acf-clamp', '');
  }

  // 回复正文那一栏的左边界
  function replyLeft(turn) {
    let min = Infinity;
    let seen = 0;
    for (const reply of turn.replies) {
      if (knownMedia.has(reply)) {
        min = Math.min(min, reply.getBoundingClientRect().left);
        continue;
      }
      for (const node of visibleTextNodes(reply)) {
        for (const r of lineRects(node)) {
          min = Math.min(min, r.left);
          seen++;
        }
        if (seen > 30) break;
      }
    }
    const box = turn.block && turn.block.getBoundingClientRect();
    if (!Number.isFinite(min)) return box ? box.left + parseFloat(getComputedStyle(turn.block).paddingLeft) : 0;
    return box ? Math.max(min, box.left) : min;
  }

  const pillWidths = {};
  function pillWidth(pill, text) {
    if (!pillWidths[text]) {
      showPill(pill, text, null);
      pillWidths[text] = pill.offsetWidth;
    }
    return pillWidths[text];
  }

  const setText = (el, text) => {
    if (el.textContent !== text) el.textContent = text;
  };

  // 回复正文开头（不带思考过程、按钮上的字）
  function previewOf(turn) {
    let out = '';
    const walk = (node) => {
      if (out.length > 320) return;
      if (node.nodeType === Node.TEXT_NODE) {
        out += node.nodeValue;
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      if (node.matches(`${SKIP_TEXT}, [role="button"], summary, ${OURS}`)) return;
      const block = BLOCK_TAG.test(node.tagName);
      if (block) out += ' ';
      node.childNodes.forEach(walk);
      if (block) out += ' ';
    };
    for (const reply of turn.replies) {
      if (knownMedia.has(reply)) continue;
      walk(reply);
      out += ' ';
    }
    const text = out.replace(/\s+/g, ' ').trim();
    if (text) return text.slice(0, 160);
    const pictured = turn.hasMedia || turn.replies.some((r) => r.matches('img, video, canvas') || r.querySelector('img, video, canvas'));
    return pictured ? T('（图片回复）') : '';
  }

  // lead 非空表示显示的是回复开头：占满 width，最多 lines 行，超出用省略号
  function showPill(pill, text, lead) {
    pill.classList.toggle('acf-preview', Boolean(lead));
    setStyle(pill, 'width', lead ? `${Math.floor(lead.width)}px` : '');
    setStyle(pill, 'webkitLineClamp', lead && lead.lines > 1 ? String(lead.lines) : '');
    if (lead && lead.lines > 1) setAttr(pill, 'data-lines', String(lead.lines));
    else pill.removeAttribute('data-lines');
    setText(pill, text);
  }

  // 提问有两三行时，回复开头也能用两三行：底边和提问最后一行齐平，不高过气泡
  function leadLines(b, bottom) {
    return Math.max(1, Math.min(3, Math.floor((bottom - b.top - 4) / LEAD_LINE)));
  }

  function placePill(turn, pill, bubble, b, dotX, buttonTop, buttonX) {
    const center = lastLineCenter(bubble);
    const top = center - PILL_HEIGHT / 2;
    const left = Math.max(4, replyLeft(turn));
    // 和按钮同一行时要让开按钮，否则只要让开气泡
    const sameRow = top < buttonTop + BTN_SIZE && top + PILL_HEIGHT > buttonTop;
    const folder = !sameRow && settings.blocks && (foldedBlocks.has(`${turn.key}|prompt`) || multiLine(bubble));
    const limit = (sameRow ? Math.min(dotX, buttonX) : folder ? b.left - 28 : b.left) - 6;

    const host = findHost(bubble, left, top + PILL_HEIGHT);
    if (pill.parentElement !== host) host.appendChild(pill);

    const preview = settings.lead ? previewOf(turn) : '';
    // 左边空位写回复开头，右缘一直到提问旁的圆点：和提问合起来正好一整行
    const room = Math.min(dotX, buttonX) - 6 - left;
    if (preview && room >= LEAD_MIN) {
      const bottom = center + PILL_HEIGHT / 2;
      const lines = leadLines(b, bottom);
      showPill(pill, preview, { width: room + 4, lines }); // 样式里向左多出 4px 作悬停底色
      unstack(turn);
      placeAt(pill, host, left, lines > 1 ? center + LEAD_LINE / 2 - pill.offsetHeight : top);
      return;
    }

    let text = PILL_FULL;
    let fits = left + pillWidth(pill, text) <= limit;
    if (!fits) {
      text = PILL_SHORT;
      fits = left + pillWidth(pill, text) <= limit;
    }
    showPill(pill, fits ? text : PILL_FULL, null);

    if (fits) {
      unstack(turn);
      placeAt(pill, host, left, top);
      return;
    }
    // 提问太宽，旁边放不下：在下面单独占一行
    belowKeys.add(turn.key);
    let y = b.bottom + 4;
    if (turn.block) {
      setAttr(turn.block, 'data-acf-collapsed', 'below');
      const box = turn.block.getBoundingClientRect();
      y = box.top + 5;
      if (preview) showPill(pill, preview, { width: box.right - left, lines: 1 });
    } else if (turn.kept) {
      setAttr(turn.kept, 'data-acf-room', '');
      y = turn.kept.getBoundingClientRect().top + 4;
    }
    placeAt(pill, findHost(bubble, left, y + PILL_HEIGHT), left, y);
  }

  // 之前单独占过一行的，现在放得下了就把那一行收回去
  function unstack(turn) {
    if (!belowKeys.delete(turn.key)) return;
    if (turn.block) setAttr(turn.block, 'data-acf-collapsed', 'first');
    turn.kept?.removeAttribute('data-acf-room');
  }

  function placeButtons() {
    const live = new Set();
    const rightLimit = viewRight(viewport());
    for (const turn of turns) {
      let set = controls.get(turn.el);
      if (!set) {
        set = createControls();
        controls.set(turn.el, set);
      }
      const { fold, dot, pill, todo } = set;
      if (resting.has(turn)) {
        for (const el of [fold, dot, pill, todo]) if (el?.isConnected) live.add(el);
        continue;
      }
      const isCollapsed = collapsed.has(turn.key);
      const canFold = turn.replies.length > 0 || isCollapsed;
      const bubble = findBubble(turn.el);
      const b = bubble.getBoundingClientRect();
      let x = b.left - BTN_SIZE - BTN_GAP;
      if (x < 4) x = b.left + 2;
      const y = b.top + Math.max(0, (Math.min(b.height, 44) - BTN_SIZE) / 2);
      const dotX = Math.max(2, canFold ? x - DOT_SIZE : b.left - DOT_SIZE - BTN_GAP);
      const host = findHost(bubble, dotX, y + BTN_SIZE);

      const color = marks.get(turn.key);
      setAttr(dot, 'data-acf-key', turn.key);
      if (color) setAttr(dot, 'data-mark', color);
      else dot.removeAttribute('data-mark');
      const hint = color ? T('连点换色，隔会儿点取消') : T('标红');
      setAttr(dot, 'title', hint);
      setAttr(dot, 'aria-label', hint);
      placeAt(dot, host, dotX, y + (BTN_SIZE - DOT_SIZE) / 2);
      live.add(dot);

      let leftmost = dotX; // 提问左边这一排按键最靠左的位置，收起后的开头预览要让开
      if (settings.todo !== false && todo && worthTodo(turn, bubble)) {
        // 清单按钮优先放在提问右边（顺手）；右边没位置（提问贴着滚动区右缘）就退回圆点左边
        let todoX = b.right + TODO_GAP;
        if (todoX + DOT_SIZE > rightLimit - 2) {
          todoX = dotX - DOT_SIZE - 2;
          if (todoX < 2) todoX = -1; // 两边都放不下，这一条先不出按钮
          else leftmost = todoX;
        }
        if (todoX >= 0) {
          const on = globalThis.ACF_TODO.has(turn.key);
          setAttr(todo, 'data-acf-key', turn.key);
          setAttr(todo, 'data-on', String(on));
          setAttr(todo, 'data-theme', isDarkTheme(bubble) ? 'dark' : 'light');
          const label = on ? T('取消这条提问的清单') : T('钉成清单，对着原话检查');
          setAttr(todo, 'title', label);
          setAttr(todo, 'aria-label', label);
          placeAt(todo, findHost(bubble, todoX, y + BTN_SIZE, todoX + DOT_SIZE), todoX, y + (BTN_SIZE - DOT_SIZE) / 2);
          live.add(todo);
        }
      }

      if (canFold) {
        setAttr(fold, 'data-acf-key', turn.key);
        setAttr(fold, 'aria-expanded', String(!isCollapsed));
        setAttr(fold, 'aria-label', isCollapsed ? T('展开回复') : T('收起回复'));
        setAttr(fold, 'title', isCollapsed ? T('展开回复') : T('收起回复'));
        placeAt(fold, host, x, y);
        live.add(fold);
      }
      if (isCollapsed) {
        setAttr(pill, 'data-acf-key', turn.key);
        placePill(turn, pill, bubble, b, leftmost, y, canFold ? x : dotX);
        live.add(pill);
      }
      resizeObserver.observe(bubble);
    }
    document.querySelectorAll('.acf-btn').forEach((btn) => {
      if (!live.has(btn)) btn.remove();
    });
  }

  // ---------------------------------------------------------------- 回复图标行末尾的收起按钮

  const ACTIONS = 'button, [role="button"]';
  const IN_CONTENT = 'pre, code, table, .markdown, [class*="markdown"]';

  // buttons 按文档顺序排列；返回每条提问之后第一个按钮的下标
  function buttonStarts(buttons) {
    const starts = [];
    for (let i = 0, j = 0; i < turns.length; i++) {
      while (j < buttons.length && !follows(buttons[j], turns[i].el) && !turns[i].el.contains(buttons[j])) j++;
      starts.push(j);
    }
    return starts;
  }

  // button 所在的那一排小图标：返回 { node: 直接装着它们的元素, items }
  function iconRow(button, turn) {
    let node = button.parentElement;
    for (let n = 0; node && n < 3; n++, node = node.parentElement) {
      if (node.contains(turn.el) || node.querySelector(COMPOSER)) return null;
      const items = [...node.querySelectorAll(ACTIONS)].filter(
        (b) => !b.matches('.acf-rowfold') && b.getClientRects().length
      );
      if (items.length < 2) continue;
      const tops = items.map((b) => b.getBoundingClientRect().top);
      const oneLine = Math.max(...tops) - Math.min(...tops) < 12;
      const small = items.every((b) => b.getBoundingClientRect().height <= 48);
      const floating = [node, node.parentElement].some((e) => e && getComputedStyle(e).position === 'absolute');
      return oneLine && small && !floating ? { node, items } : null;
    }
    return null;
  }

  // 这条回复末尾的图标行（代码块、表格里的按钮不算）
  function replyIconRow(turn, next, buttons, from, to) {
    const reply = turn.replies[0];
    const nextRow = next && rowOf(next.el, turn.el);
    for (let j = to - 1; j >= from; j--) {
      const b = buttons[j];
      if (!(reply.contains(b) || follows(b, reply)) || turn.el.contains(b)) continue;
      if (nextRow && (nextRow.contains(b) || follows(b, nextRow))) continue;
      if (b.closest(`form, nav, aside, header, footer, ${site.user}`)) continue;
      // 正文里的按钮不算。有的网站给整个对话区也起了带 markdown 的类名，那种不能算正文
      const content = b.closest(IN_CONTENT);
      if (content && !content.contains(turn.el)) continue;
      if (scroller !== document.scrollingElement && !scroller.contains(b)) continue;
      if (!b.getClientRects().length || inComposer(b, turn.el)) continue;
      const row = iconRow(b, turn);
      if (row) return row;
    }
    return null;
  }

  function createRowFold() {
    const btn = createButton('acf-rowfold', (b) => {
      const key = b.dataset.acfKey;
      const folding = !collapsed.has(key);
      const before = b.getBoundingClientRect().top;
      toggle(key);
      if (!folding || !b.isConnected) return;
      const area = findScroller(b);
      if (b.closest('[data-acf-collapsed]')) {
        // 按钮跟着回复一起收掉了：保证提问还在眼前
        const turn = turns.find((t) => t.key === key);
        if (turn && turn.el.getBoundingClientRect().top < viewport().top) scrollToTurn(turn.el);
      } else {
        // 在回复末尾点收起时，让按钮停在鼠标下面，提问就回到眼前了
        area.scrollTop += b.getBoundingClientRect().top - before;
      }
    });
    btn.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path/></svg>';
    return btn;
  }

  function placeRowButtons() {
    if (!settings.rowFold) {
      document.querySelectorAll('.acf-rowfold').forEach((btn) => btn.remove());
      return;
    }
    const live = new Set();
    const buttons = [...document.querySelectorAll(ACTIONS)].filter((b) => !b.closest(OURS));
    const starts = buttonStarts(buttons);
    turns.forEach((turn, i) => {
      if (!turn.replies.length) return;
      const state = placed.get(turn.el);
      if (resting.has(turn) && state.rowFold?.isConnected) {
        live.add(state.rowFold);
        return;
      }
      const row = replyIconRow(turn, turns[i + 1], buttons, starts[i], starts[i + 1] ?? buttons.length);
      if (!row) return;
      const last = row.items[row.items.length - 1];
      let slot = last;
      while (slot.parentElement !== row.node) slot = slot.parentElement;
      let btn = row.node.querySelector(':scope > .acf-rowfold');
      if (!btn) btn = createRowFold();
      if (btn.previousElementSibling !== slot) slot.after(btn);

      const isCollapsed = collapsed.has(turn.key);
      const label = isCollapsed ? T('展开回复') : T('收起这条回复');
      setAttr(btn, 'data-acf-key', turn.key);
      setAttr(btn, 'aria-expanded', String(!isCollapsed));
      setAttr(btn, 'aria-label', label);
      setAttr(btn, 'title', label);
      setAttr(btn.querySelector('path'), 'd', isCollapsed ? 'M4 6l4 4 4-4' : 'M4 10l4-4 4 4');
      // 大小和颜色跟旁边的图标一致
      const size = Math.round(Math.min(40, Math.max(24, last.offsetHeight || 32)));
      setStyle(btn, 'width', `${size}px`);
      setStyle(btn, 'height', `${size}px`);
      setStyle(btn, 'color', getComputedStyle(last).color);
      live.add(btn);
      state.rowFold = btn;
    });
    document.querySelectorAll('.acf-rowfold').forEach((btn) => {
      if (!live.has(btn)) btn.remove();
    });
  }

  // ---------------------------------------------------------------- 回复的图标行

  // 有些网站把回复的“复制 / 点赞”那行放在回复区块外面，收起后它会单独占一块。
  // 把这行上移，和提问自己的图标行放在同一高度。
  const centerY = (el) => {
    const r = el.getBoundingClientRect();
    return r.top + r.height / 2;
  };

  const clipsContent = (el) => {
    const cs = getComputedStyle(el);
    return (
      cs.overflowY !== 'visible' ||
      /paint|strict|content/.test(cs.contain) ||
      cs.contentVisibility === 'auto'
    );
  };

  // 从按钮往上找到整行（仍然很矮、且不包住提问和回复区块的最外层元素）
  function actionRow(button, turn) {
    const limit = Math.max(button.getBoundingClientRect().height + 28, 64);
    const allowed = (el) =>
      el && !el.contains(turn.el) && !el.contains(turn.lastBlock) && !el.querySelector(COMPOSER);
    let row = button;
    while (allowed(row.parentElement)) {
      const p = row.parentElement;
      const height = p.getBoundingClientRect().height;
      if (height > limit && !p.hasAttribute('data-acf-lift')) break;
      row = p;
    }
    // 外层会裁剪内容的话，要连外层一起移动，否则图标会被切掉
    for (let p = row.parentElement; allowed(p); p = p.parentElement) {
      if (clipsContent(p)) row = p;
    }
    return row;
  }

  function moveRow(row, button, target) {
    for (let pass = 0; pass < 2; pass++) {
      const delta = target - centerY(button);
      if (Math.abs(delta) < 1) break;
      const current = row.hasAttribute('data-acf-lift')
        ? parseFloat(row.style.getPropertyValue('--acf-lift'))
        : parseFloat(getComputedStyle(row).marginTop);
      row.style.setProperty('--acf-lift', `${Math.round((current || 0) + delta)}px`);
      row.setAttribute('data-acf-lift', '');
    }
  }

  // 返回和图标行重叠的内容里最靠下的底边；没有重叠返回 0
  function collisions(turn, next, row, rowButtons, buttons) {
    const mine = rowButtons.map((b) => b.getBoundingClientRect());
    const others = buttons.filter((b) => !row.contains(b) && !b.contains(row)).map((b) => b.getBoundingClientRect());
    const set = controls.get(turn.el);
    if (set) {
      for (const el of [set.pill, set.fold, set.dot]) {
        if (el.isConnected) others.push(el.getBoundingClientRect());
      }
    }
    for (const el of [turn.el, next && next.el]) {
      if (el) visibleTextNodes(el).forEach((node) => others.push(...lineRects(node)));
    }
    let bottom = 0;
    for (const o of others) {
      const overlaps = mine.some(
        (m) => m.left < o.right - 1 && m.right > o.left + 1 && m.top < o.bottom - 1 && m.bottom > o.top + 1
      );
      if (overlaps) bottom = Math.max(bottom, o.bottom);
    }
    return bottom;
  }

  function placeActionRows() {
    const lifted = new Set();
    const buttons = [...document.querySelectorAll('button, [role="button"]')].filter(
      (b) =>
        !b.closest(`${OURS}, form, [data-acf-collapsed]`) && b.getClientRects().length
    );
    const starts = buttonStarts(buttons);
    turns.forEach((turn, i) => {
      if (!collapsed.has(turn.key) || !turn.lastBlock || belowKeys.has(turn.key)) return;
      const state = placed.get(turn.el);
      if (resting.has(turn) && state.lifted?.isConnected && state.lifted.hasAttribute('data-acf-lift')) {
        lifted.add(state.lifted);
        return;
      }
      const block = turn.lastBlock;
      const next = turns[i + 1];
      const nextRow = next && rowOf(next.el, turn.el);
      const blockBottom = block.getBoundingClientRect().bottom;
      const own = buttons.slice(Math.max(0, starts[i] - 12), starts[i + 2] ?? buttons.length);
      const first = own.find((b) => {
        if (!follows(b, block) || block.contains(b) || turn.el.contains(b)) return false;
        if (nextRow && (nextRow.contains(b) || follows(b, nextRow))) return false;
        const gap = b.getBoundingClientRect().top - blockBottom;
        return gap > -200 && gap < 90; // 必须紧跟在收起的回复后面
      });
      if (!first) return;
      const row = actionRow(first, turn);
      const rowButtons = own.filter((b) => row.contains(b));
      if (rowButtons.length < 2) return;

      const bubble = findBubble(turn.el);
      const bubbleBottom = bubble.getBoundingClientRect().bottom;
      const promptButtons = own.filter((b) => {
        if (!(turn.el.contains(b) || follows(b, turn.el)) || !follows(block, b) || block.contains(b)) return false;
        const top = b.getBoundingClientRect().top;
        return top >= bubbleBottom - 6 && top < bubbleBottom + 80;
      });
      if (promptButtons.length) {
        promptRowOffset.set(turn.key, centerY(promptButtons[0]) - bubbleBottom);
      }
      const height = first.getBoundingClientRect().height;
      let target = bubbleBottom + (promptRowOffset.get(turn.key) ?? 6 + height / 2);
      // 窗口太窄、两排图标会撞上时，放到提问图标行的下面
      const extra = row.querySelector('.acf-rowfold');
      if (extra) rowButtons.push(extra);
      const replyRight = Math.max(...rowButtons.map((b) => b.getBoundingClientRect().right));
      const promptLeft = Math.min(...promptButtons.map((b) => b.getBoundingClientRect().left));
      if (promptButtons.length && replyRight > promptLeft - 8) target += height + 4;

      moveRow(row, first, target);
      // 万一和别的文字、按钮撞上：先试着放到它们下面，还撞就不移了
      const near = buttons.slice(starts[i], starts[i + 2] ?? buttons.length);
      let hit = collisions(turn, next, row, rowButtons, near);
      if (hit) {
        moveRow(row, first, hit + height / 2 + 2);
        hit = collisions(turn, next, row, rowButtons, near);
        if (hit) return;
      }
      // 提问区域是定位元素，会盖住上移的图标行，需要把图标行抬到它上面
      if (getComputedStyle(row).position === 'static') row.setAttribute('data-acf-raise', '');
      lifted.add(row);
      state.lifted = row;
    });
    document.querySelectorAll('[data-acf-lift]').forEach((el) => {
      if (lifted.has(el)) return;
      el.removeAttribute('data-acf-lift');
      el.removeAttribute('data-acf-raise');
      el.style.removeProperty('--acf-lift');
    });
  }

  // ---------------------------------------------------------------- 对话宽度
  // 找出把对话限制在中间一栏的元素（居中、且有最大宽度），拖动分隔线时改它。

  let widthPref = null; // { w: 栏宽, s: 栏中心相对页面中心的偏移 }
  let columnEl = null; // 分隔线贴着的那个栏
  let drag = null;
  const columnInfo = new WeakMap(); // 元素 -> 原本的栏宽
  let notColumn = new WeakSet();

  // 父级可放内容的区域
  function roomOf(el) {
    const p = el.parentElement;
    const cs = getComputedStyle(p);
    const padLeft = parseFloat(cs.paddingLeft) || 0;
    const padRight = parseFloat(cs.paddingRight) || 0;
    return {
      left: p.getBoundingClientRect().left + p.clientLeft + padLeft,
      width: p.clientWidth - padLeft - padRight,
    };
  }

  function nativeColumnWidth(el) {
    if (columnInfo.has(el)) return columnInfo.get(el);
    if (notColumn.has(el)) return 0;
    const rect = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (!rect.width || !el.parentElement || cs.display === 'contents' || cs.display === 'inline') return 0;
    const room = roomOf(el);
    const gapLeft = rect.left - room.left;
    const gapRight = room.left + room.width - rect.right;
    const limit = /([\d.]+)px/.exec(cs.maxWidth);
    const capped = cs.maxWidth !== 'none' && !/^100(%|vw)$/.test(cs.maxWidth);
    const max = limit ? parseFloat(limit[1]) : Infinity;
    const ok =
      rect.width >= 320 &&
      Math.abs(gapLeft - gapRight) <= 8 &&
      !/absolute|fixed/.test(cs.position) &&
      ((capped && (!limit || max <= 1600)) || rect.width < room.width - 40);
    if (!ok) {
      notColumn.add(el);
      return 0;
    }
    const width = Number.isFinite(max) && max >= 320 ? max : rect.width;
    columnInfo.set(el, width);
    return width;
  }

  // anchor 往上的所有限宽元素，从里到外
  function columnChain(anchor, own = false) {
    const chain = [];
    for (let el = anchor.parentElement; el && el !== document.body; el = el.parentElement) {
      if (el === scroller || el === document.documentElement || el.tagName === 'MAIN') break;
      const width = nativeColumnWidth(el);
      if (width) chain.push({ el, width });
    }
    // Gemini：外层全是整屏宽，每个提问、段落、列表自己居中限宽——这时锚点自己就是那一栏
    if (own && !chain.length && anchor !== scroller && anchor !== document.body) {
      const width = nativeColumnWidth(anchor);
      if (width) chain.push({ el: anchor, width });
    }
    return chain;
  }

  // 一条链里真正决定宽度的那个：和最窄值差不多的最外层
  function mainColumn(chain) {
    const narrowest = Math.min(...chain.map((c) => c.width));
    return [...chain].reverse().find((c) => c.width <= narrowest + 80);
  }

  const lastComposer = () =>
    [...document.querySelectorAll(COMPOSER)].filter((el) => el.getClientRects().length).pop();

  function findColumns() {
    const chains = [];
    let column = null;
    for (const turn of turns) {
      const anchors = [turn.el];
      for (const reply of turn.replies) {
        if (!knownMedia.has(reply)) anchors.push(reply.querySelector('p, li, pre, h1, h2, h3, h4, table') || reply);
      }
      for (const anchor of anchors) {
        const chain = columnChain(anchor, true);
        if (!chain.length) continue;
        chains.push(chain);
        column ||= mainColumn(chain);
      }
    }
    // 输入框跟着一起变宽，但只认和对话栏宽度接近的
    const composer = column && lastComposer();
    if (composer) {
      const chain = columnChain(composer).filter((c) => Math.abs(c.width - column.width) <= 120);
      if (chain.length) chains.push(chain);
    }
    return { chains, column: column && column.el };
  }

  function applyWidth() {
    const { chains, column } = findColumns();
    columnEl = column;
    const roles = new Map();
    const pref = settings.width ? widthPref : null;
    if (pref) {
      for (const chain of chains) {
        const main = mainColumn(chain).el;
        for (const { el } of chain) if (el !== main && !roles.has(el)) roles.set(el, 'fill');
        roles.set(main, 'main');
      }
      // 每个段落自己限宽的网站：同一个父级下宽度一样的兄弟（别的段落、列表、代码块）一起调
      for (const [el, role] of [...roles]) {
        if (role !== 'main' || !el.parentElement) continue;
        const width = nativeColumnWidth(el);
        for (const sib of el.parentElement.children) {
          if (sib === el || roles.has(sib) || sib.matches(OURS)) continue;
          const w = nativeColumnWidth(sib);
          if (w && Math.abs(w - width) <= 2) roles.set(sib, 'main');
        }
      }
      for (const [el, role] of roles) {
        if (role !== 'main') continue;
        for (let p = el.parentElement; p; p = p.parentElement) {
          if (roles.get(p) === 'main') {
            roles.set(el, 'fill');
            break;
          }
        }
      }
    }
    document.querySelectorAll('[data-acf-col]').forEach((el) => {
      if (roles.has(el)) return;
      el.removeAttribute('data-acf-col');
      el.style.removeProperty('--acf-width');
      el.style.removeProperty('--acf-shift');
    });
    for (const [el, role] of roles) {
      setAttr(el, 'data-acf-col', role);
      if (role !== 'main') continue;
      el.style.setProperty('--acf-width', `${pref.w}px`);
      el.style.setProperty('--acf-shift', `${pref.s}px`);
    }
  }

  const handles = ['left', 'right'].map((side) => {
    const handle = document.createElement('div');
    handle.className = 'acf-resize';
    handle.dataset.side = side;
    handle.hidden = true;
    handle.title = T(isMac ? '拖动\n按住⌥再拖：两边一起调\n双击：还原' : '拖动\n按住 Alt 再拖：两边一起调\n双击：还原');
    handle.setAttribute('role', 'separator');
    handle.setAttribute('aria-orientation', 'vertical');
    handle.setAttribute('aria-label', T('调整对话宽度'));
    document.documentElement.append(handle);

    handle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !columnEl) return;
      e.preventDefault();
      document.activeElement?.blur?.();
      const room = roomOf(columnEl);
      const rect = columnEl.getBoundingClientRect();
      drag = {
        side,
        x: e.clientX,
        left: rect.left - room.left,
        right: rect.right - room.left,
        room: room.width,
        moved: false,
      };
      handle.setPointerCapture(e.pointerId);
      handle.setAttribute('data-dragging', '');
    });
    handle.addEventListener('pointermove', (e) => {
      if (!drag || drag.side !== side) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < 3) return;
      drag.moved = true;
      resizeColumn(dx, e.altKey);
    });
    const finish = () => {
      if (!drag || drag.side !== side) return;
      const { moved, before } = drag;
      drag = null;
      handle.removeAttribute('data-dragging');
      if (moved) {
        saveWidth();
        rememberWidth(before, widthPref);
      }
      sync();
    };
    handle.addEventListener('pointerup', finish);
    handle.addEventListener('pointercancel', finish);
    handle.addEventListener('lostpointercapture', finish);
    handle.addEventListener('dblclick', () => {
      if (!widthPref) return;
      rememberWidth(widthPref, null);
      setWidth(null);
    });
    // 分隔线上滚轮照样能滚对话
    handle.addEventListener(
      'wheel',
      (e) => {
        if (scroller && scroller !== document.scrollingElement) scroller.scrollBy(0, e.deltaY);
      },
      { passive: true }
    );
    return handle;
  });

  function resizeColumn(dx, both) {
    const { side, room } = drag;
    let { left, right } = drag;
    const min = Math.min(MIN_WIDTH, right - left, room);
    const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));
    if (both) {
      // 以中间为准：两边移动同样的距离
      const grow = clamp(side === 'right' ? dx : -dx, (min - (right - left)) / 2, Math.min(left, room - right));
      left -= grow;
      right += grow;
    } else if (side === 'right') {
      right = clamp(right + dx, left + min, room);
    } else {
      left = clamp(left + dx, 0, right - min);
    }
    widthPref = { w: Math.round(right - left), s: Math.round((left + right - room) / 2) };
    applyWidth();
    placeHandles();
    schedule();
  }

  function setWidth(pref) {
    widthPref = pref;
    notColumn = new WeakSet();
    saveWidth();
    sync();
  }

  function rememberWidth(before, after) {
    remember(() => setWidth(before), () => setWidth(after));
  }

  function saveWidth() {
    try {
      if (widthPref) storage?.set({ [WIDTH_KEY]: widthPref });
      else storage?.remove(WIDTH_KEY);
    } catch {
      // 扩展刚被重新加载、网页还没刷新
    }
  }

  function placeHandles() {
    const show = Boolean(settings.width && columnEl && columnEl.isConnected && turns.length);
    for (const handle of handles) if (handle.hidden === show) handle.hidden = !show;
    if (!show) return;
    resizeObserver.observe(columnEl);
    const rect = columnEl.getBoundingClientRect();
    const view = viewport();
    const area = scroller && scroller !== document.scrollingElement ? scroller : document.documentElement;
    const areaLeft = area === document.documentElement ? 0 : view.left;
    const areaRight = areaLeft + area.clientWidth;
    const composer = lastComposer();
    let bottom = Math.min(view.bottom, innerHeight);
    const composerTop = composer ? composer.getBoundingClientRect().top : 0;
    if (composerTop > view.top + 200 && composerTop < bottom) bottom = composerTop - 24;
    const top = Math.max(view.top, 0) + 56; // 避开顶栏
    const theme = isDarkTheme(columnEl) ? 'dark' : 'light';
    for (const handle of handles) {
      const x = handle.dataset.side === 'left' ? rect.left - 12 : rect.right;
      setStyle(handle, 'left', `${Math.round(Math.max(areaLeft, Math.min(x, areaRight - 12)))}px`);
      setStyle(handle, 'top', `${Math.round(top)}px`);
      setStyle(handle, 'height', `${Math.max(0, Math.round(bottom - top))}px`);
      setAttr(handle, 'data-theme', theme);
    }
  }

  // ---------------------------------------------------------------- 彩色标记

  const palette = document.createElement('div');
  palette.id = 'acf-palette';
  palette.hidden = true;
  palette.setAttribute('role', 'menu');
  for (const [value, label] of [...MARK_COLORS.map(([v, l]) => [v, T(l)]), ['', T('取消标记')]]) {
    const swatch = document.createElement('button');
    swatch.type = 'button';
    swatch.setAttribute('role', 'menuitem');
    swatch.setAttribute('aria-label', label);
    swatch.title = label;
    swatch.dataset.color = value;
    if (!value) swatch.textContent = '✕';
    palette.append(swatch);
  }
  let paletteKey = null;
  let paletteAnchor = null; // 打开面板时的圆点和它的位置

  const RECOLOR_MS = 3000;
  const touched = new Map(); // 标记 key -> 上次点它的时间

  function onDotClick(dot) {
    const key = dot.dataset.acfKey;
    if (!palette.hidden && paletteKey === key) return closePalette();
    const recent = performance.now() - (touched.get(key) ?? -Infinity) < RECOLOR_MS;
    if (marks.has(key) && recent) {
      touched.set(key, performance.now());
      return openPalette(dot);
    }
    closePalette();
    if (marks.has(key)) {
      touched.delete(key);
      return changeMark(key, '');
    }
    touched.set(key, performance.now());
    changeMark(key, 'red');
  }

  // 用户改标记：可撤销。取消标记会删掉存下的内容，撤销时放回去
  function changeMark(key, color) {
    const before = marks.get(key) || '';
    if (before === color) return;
    if (orphaned()) return sayStale();
    const id = location.hostname + key;
    const note = notes.get(id);
    const saved = !color && storage?.get(SNAP_PREFIX + id);
    const outline = !color && shelf.get(key);
    setMark(key, color);
    const back = async () => {
      const snap = saved && (await saved)?.[SNAP_PREFIX + id];
      if (before && !color) {
        if (outline) {
          shelf.set(key, outline);
          storage?.set({ [TOC_PREFIX + key]: outline });
        }
        if (note) {
          notes.set(id, note);
          storage?.set({ [NOTE_PREFIX + id]: note });
        }
        if (snap) {
          snapSigs.set(id, snap.sig);
          storage?.set({ [SNAP_PREFIX + id]: snap });
        }
      }
      setMark(key, before);
    };
    remember(back, () => setMark(key, color));
  }

  function openPalette(dot) {
    const key = dot.dataset.acfKey;
    if (!palette.hidden && paletteKey === key) return closePalette();
    paletteKey = key;
    paletteAnchor = { el: dot, top: dot.getBoundingClientRect().top };
    palette.hidden = false;
    palette.setAttribute('data-theme', rail.getAttribute('data-theme') || (isDarkTheme(dot.parentElement) ? 'dark' : 'light'));
    const d = dot.getBoundingClientRect();
    const left = d.left + d.width / 2 - palette.offsetWidth / 2;
    const above = d.top - palette.offsetHeight - 6;
    palette.style.left = `${Math.round(Math.max(8, Math.min(left, innerWidth - palette.offsetWidth - 8)))}px`;
    palette.style.top = `${Math.round(above > 8 ? above : d.bottom + 6)}px`;
  }

  function closePalette() {
    if (!palette.hidden) palette.hidden = true;
  }

  // 页面滚走了才关闭面板
  function closePaletteIfMoved() {
    if (palette.hidden || !paletteAnchor) return;
    const { el, top } = paletteAnchor;
    if (!el.isConnected || Math.abs(el.getBoundingClientRect().top - top) > 4) closePalette();
  }

  const storage = globalThis.chrome?.storage?.local;
  // 扩展被重新加载或更新后，旧页面里的脚本还在，但什么都存不进去了
  const bootId = globalThis.chrome?.runtime?.id;
  const orphaned = () => Boolean(bootId) && !globalThis.chrome?.runtime?.id;
  const sayStale = () => say(T('请刷新后再试'), 3200);

  function setMark(key, color) {
    const id = location.hostname + key;
    if (color) {
      marks.set(key, color);
      allMarks.set(id, color);
    } else {
      marks.delete(key);
      allMarks.delete(id);
      notes.delete(id);
      snapSigs.delete(id);
      shelf.delete(key);
    }
    try {
      if (color) storage?.set({ [STORE_PREFIX + key]: color });
      else storage?.remove([STORE_PREFIX + key, NOTE_PREFIX + id, SNAP_PREFIX + id, TOC_PREFIX + key]);
    } catch {
      // 扩展刚被重新加载、网页还没刷新时会走到这里
    }
    sync();
  }

  // 标记的 key：整条问答是轮次 key；单个板块是 `轮次 key|#类型序号`
  const turnKeyOf = (key) => {
    const at = key.lastIndexOf('|#');
    return at < 0 ? key : key.slice(0, at);
  };
  const blockIdOf = (key) => {
    const at = key.lastIndexOf('|#');
    return at < 0 ? '' : key.slice(at + 2);
  };

  // 页面上现在看得到的、标记过的东西
  function mountedMarks() {
    const out = [];
    const withBlocks = new Set([...marks.keys()].filter(blockIdOf).map(turnKeyOf));
    for (const turn of turns) {
      if (marks.has(turn.key)) out.push({ key: turn.key, turn });
      if (!withBlocks.has(turn.key)) continue;
      for (const block of blocksOf(turn)) {
        const key = `${turn.key}|#${block.id}`;
        if (marks.has(key)) out.push({ key, turn, block });
      }
    }
    return out;
  }

  function blockSummary(block) {
    if (block.lead) return `${textOf(block.lead, 40)} ${textOf(block.el, 80)}`.slice(0, 80);
    const el = block.inner;
    const media = el.matches('img, svg, canvas, video') ? el : null;
    const text = media ? media.getAttribute('alt') || '' : textOf(block.el, 80);
    return text.trim().slice(0, 80) || block.label;
  }

  // 清单要能认出每一条：只给标记过的东西记开头几十个字和对话标题，取消标记就删掉
  let noteTimer = 0;
  function recordNotes() {
    const marked = mountedMarks();
    if (!marked.length) return;
    // 刚切换对话时网页标题可能还是上一个对话的，稍等再记
    const wait = 2000 - (Date.now() - pathChangedAt);
    if (wait > 0) {
      noteTimer ||= setTimeout(() => {
        noteTimer = 0;
        schedule();
      }, wait);
      return;
    }
    const title = document.title.trim().slice(0, 80);
    const generic = !title || title === site.name;
    for (const { key, turn, block } of marked) {
      const id = location.hostname + key;
      const old = notes.get(id);
      const better = old && !generic && (!old.c || old.c === site.name);
      if (old && !better) continue;
      const note = {
        s: block ? blockSummary(block) : (turn.text || T('（图片或附件）')).slice(0, 80),
        c: title,
        u: location.origin + location.pathname + location.search,
        t: old?.t || Date.now(),
        o: indexOfKey(turn.key), // 对话里的第几问，收藏库按它排
        ...(block && { k: block.label, p: placeOf(turn, block.el) }),
      };
      notes.set(id, note);
      try {
        storage?.set({ [NOTE_PREFIX + id]: note });
      } catch {
        // 扩展刚被重新加载、网页还没刷新
      }
    }
  }

  palette.addEventListener('click', (e) => {
    const swatch = e.target.closest('button');
    if (!swatch) return;
    e.stopPropagation();
    const { color } = swatch.dataset;
    if (color) touched.set(paletteKey, performance.now());
    else touched.delete(paletteKey);
    changeMark(paletteKey, color);
    closePalette();
  });
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (palette.contains(e.target) || (e.target instanceof Element && e.target.closest('.acf-dot, .acf-gdot, .acf-shelf-dot, .acf-fdot'))) return;
      // 清单面板（影子 DOM）里的标色圆点：事件到这里已经被改成面板本身，要看真正点到的是谁
      if (e.target?.id === 'acf-todo' && e.composedPath?.()[0]?.closest?.('.dot')) return;
      closePalette();
    },
    true
  );
  document.addEventListener('keydown', (e) => e.key === 'Escape' && closePalette(), true);

  function applySettings(value) {
    Object.assign(settings, value);
    document.documentElement.toggleAttribute('data-acf-nodot', !settings.dot);
    document.documentElement.setAttribute('data-acf-side', onRight() ? 'right' : 'left');
    if (!settings.dot) closePalette();
    if (!settings.stay) releaseHold();
  }

  // 旧版本的图钉只存了时间
  const pinValue = (value) => (typeof value === 'object' && value ? value : { t: value });

  // 缺网址的是旧版本存的副本，指纹留空，下次看到时重存一份
  function notePinSnap(id, value) {
    if (!value) {
      pinSigs.delete(id);
      pinInfo.delete(id);
      return;
    }
    pinSigs.set(id, value.u ? value.sig : null);
    pinInfo.set(id, SHARED.infoOf(value));
  }

  function loadStored() {
    storage?.get(null, (all = {}) => {
      applySettings(all[SETTINGS_KEY]);
      shortcuts = SHARED.shortcutsOf(all[SHORTCUTS_KEY]);
      for (const [name, value] of Object.entries(all)) {
        if (name.startsWith(STORE_PREFIX + '/')) marks.set(name.slice(STORE_PREFIX.length), value);
        if (name.startsWith('mark:')) allMarks.set(name.slice(5), value);
        if (name.startsWith(NOTE_PREFIX)) notes.set(name.slice(NOTE_PREFIX.length), value);
        if (name.startsWith(SNAP_PREFIX)) snapSigs.set(name.slice(SNAP_PREFIX.length), value?.sig);
        if (name.startsWith(`${PIN_PREFIX}/`)) pins.add(name.slice(PIN_PREFIX.length));
        if (name.startsWith(`${TOC_PREFIX}/`)) {
          const key = name.slice(TOC_PREFIX.length);
          // 小标题只跟着标记走：没有标记的记录清掉
          if (all[STORE_PREFIX + key]) shelf.set(key, value);
          else storage.remove(name);
        }
        if (name.startsWith('pin:')) pinData.set(name.slice(4), pinValue(value));
        if (name.startsWith(PINSNAP_PREFIX)) notePinSnap(name.slice(PINSNAP_PREFIX.length), value);
      }
      widthPref = all[WIDTH_KEY] || null;
      guideSeen = Boolean(all[GUIDE_KEY]);
      restoreFolds(all);
      sync();
      takePendingJump(all.pendingJump);
    });
    globalThis.chrome?.storage?.onChanged?.addListener((changes, areaName) => {
      if (areaName !== 'local') return;
      for (const [name, change] of Object.entries(changes)) {
        if (name === SETTINGS_KEY) {
          const remembered = settings.remember;
          applySettings(change.newValue);
          if (settings.remember && !remembered) saveFolds();
        }
        if (name === SHORTCUTS_KEY) shortcuts = SHARED.shortcutsOf(change.newValue);
        if (name === WIDTH_KEY && !drag) widthPref = change.newValue || null;
        // 在别的页面看完了，或在面板里点了“重看引导”
        if (name === GUIDE_KEY) {
          guideSeen = Boolean(change.newValue);
          removeGuide();
        }
        // 正在看的这个对话不动，免得画面自己跳
        if (settings.remember && name.startsWith(`${FOLD_PREFIX}/`)) {
          const path = name.slice(FOLD_PREFIX.length);
          if (path !== location.pathname) useSaved(path, change.newValue);
        }
        if (name.startsWith('mark:')) {
          if (change.newValue) allMarks.set(name.slice(5), change.newValue);
          else allMarks.delete(name.slice(5));
        }
        if (name.startsWith(NOTE_PREFIX)) {
          if (change.newValue) notes.set(name.slice(NOTE_PREFIX.length), change.newValue);
          else notes.delete(name.slice(NOTE_PREFIX.length));
        }
        if (name.startsWith(SNAP_PREFIX)) {
          if (change.newValue) snapSigs.set(name.slice(SNAP_PREFIX.length), change.newValue.sig);
          else snapSigs.delete(name.slice(SNAP_PREFIX.length));
        }
        if (name.startsWith(PINSNAP_PREFIX)) notePinSnap(name.slice(PINSNAP_PREFIX.length), change.newValue);
        if (name.startsWith('pin:')) {
          if (change.newValue) pinData.set(name.slice(4), pinValue(change.newValue));
          else pinData.delete(name.slice(4));
        }
        if (name.startsWith(`${PIN_PREFIX}/`)) {
          if (change.newValue) pins.add(name.slice(PIN_PREFIX.length));
          else pins.delete(name.slice(PIN_PREFIX.length));
        }
        if (name.startsWith(`${TOC_PREFIX}/`)) {
          if (change.newValue) shelf.set(name.slice(TOC_PREFIX.length), change.newValue);
          else shelf.delete(name.slice(TOC_PREFIX.length));
        }
        if (!name.startsWith(STORE_PREFIX + '/')) continue;
        const key = name.slice(STORE_PREFIX.length);
        if (change.newValue) marks.set(key, change.newValue);
        else {
          // 在别处（收藏库、另一个标签页）取消了标记
          marks.delete(key);
          if (shelf.delete(key)) storage.remove(TOC_PREFIX + key);
        }
      }
      schedule();
    });
  }

  // ---------------------------------------------------------------- 滚动区域

  function findScroller(el) {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (p === document.documentElement) break;
      if (
        /(auto|scroll)/.test(getComputedStyle(p).overflowY) &&
        (p.scrollHeight > p.clientHeight + 4 || p.clientHeight > innerHeight * 0.5)
      ) {
        return p;
      }
    }
    return document.scrollingElement;
  }

  function viewport() {
    if (scroller && scroller !== document.scrollingElement) return scroller.getBoundingClientRect();
    const main = turns[0] && turns[0].el.closest('main, [role="main"]');
    const left = main ? main.getBoundingClientRect().left : 0;
    return { top: 0, bottom: innerHeight, height: innerHeight, left };
  }

  // 滚动区的右边（滚动条内侧）
  function viewRight(view) {
    const framed = scroller && scroller !== document.scrollingElement;
    return framed ? view.left + scroller.clientWidth : document.documentElement.clientWidth;
  }

  function atBottom() {
    if (getComputedStyle(scroller).flexDirection === 'column-reverse') return scroller.scrollTop >= -4;
    return scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <= 4;
  }

  const offsetOf = (el) => el.getBoundingClientRect().top - viewport().top + scroller.scrollTop;

  // ---------------------------------------------------------------- 左侧导航条

  const rail = document.createElement('nav');
  rail.id = 'acf-rail';
  rail.setAttribute('aria-label', T('对话导航'));
  rail.hidden = true;
  const card = document.createElement('div');
  card.id = 'acf-card';
  card.hidden = true;
  const cardTitle = document.createElement('div');
  cardTitle.className = 'acf-card-title';
  const cardBody = document.createElement('div');
  cardBody.className = 'acf-card-body';
  const cardTag = document.createElement('div');
  cardTag.className = 'acf-card-tag';
  cardTag.textContent = T('回复已收起');
  card.append(cardTitle, cardBody, cardTag);
  document.documentElement.append(rail, card);

  // 导航条上下的小按钮
  function railButton(id, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = id;
    btn.hidden = true;
    btn.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path/></svg>';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick();
    });
    document.documentElement.append(btn);
    return btn;
  }

  const allButton = railButton('acf-all', () => toggleAll());
  const onlyButton = railButton('acf-only', () => togglePinView());
  const loadButton = railButton('acf-load', () => {
    if (loading) stopLoading = true;
    else loadAll();
  });

  const FOLD_ICON = 'M4 1.5l4 3.5 4-3.5M4 14.5l4-3.5 4 3.5'; // 两个箭头相对，中间留开，缩小了不像叉
  const UNFOLD_ICON = 'M4 6l4-4 4 4M4 10l4 4 4-4'; // 两个箭头相背
  const LOAD_ICON = 'M3.5 2.5h9M8 14V5.5M4.5 9L8 5.5 11.5 9'; // 一直到顶

  function showRailButton(btn, show, label, icon, top, theme = rail.getAttribute('data-theme') || 'light') {
    if (btn.hidden === show) btn.hidden = !show;
    if (!show) return;
    setAttr(btn, 'aria-label', label);
    setAttr(btn, 'title', label);
    if (icon) setAttr(btn.querySelector('path'), 'd', icon);
    setAttr(btn, 'data-theme', theme);
    // 没有导航条时放在它本该在的位置
    const left = onRight()
      ? (rail.hidden ? viewRight(viewport()) - 8 - 30 : rail.getBoundingClientRect().right - 19)
      : rail.hidden ? Math.max(4, Math.round(viewport().left) + 8) + 6 : rail.getBoundingClientRect().left - 5;
    setStyle(btn, 'left', `${Math.round(left)}px`);
    setStyle(btn, 'top', `${Math.round(Math.max(8, top))}px`);
  }

  function renderRailButtons() {
    const show = !rail.hidden && turns.length > 0;
    const top = show ? rail.getBoundingClientRect().top : 0;
    const folded = show && allFolded();
    let y = top - 32; // 从导航条往上依次排
    const place = (btn, visible, label, icon) => {
      showRailButton(btn, visible, label, icon, y);
      if (visible) y -= 28;
    };
    const viewing = !pinView.hidden;
    const label = viewing ? T('退出只看图钉') : T('只看图钉');
    // 图钉在短线下面
    if (show) showRailButton(onlyButton, settings.pin, label, '', rail.getBoundingClientRect().bottom + 6);
    else {
      // 只有一轮对话时没有导航条：钉过东西才在原处放这个开关
      const area = viewport();
      const alone = settings.pin && turns.length > 0 && (viewing || pinsHere().length > 0);
      const theme = alone && isDarkTheme(turns[0].el.parentElement) ? 'dark' : 'light';
      showRailButton(onlyButton, alone, label, '', area.top + area.height / 2, theme);
    }
    setAttr(onlyButton, 'aria-pressed', String(viewing));
    place(allButton, show, folded ? T('展开全部回复') : T('收起全部回复'), folded ? UNFOLD_ICON : FOLD_ICON);
    setAttr(allButton, 'aria-pressed', String(folded));
    // 只渲染附近消息的网站，才需要“载入全部”
    const needLoad = Boolean(show && site.virtual && completePath !== location.pathname);
    place(loadButton, needLoad || loading, loading ? T('正在载入，点一下停止') : T('载入全部提问'), LOAD_ICON);
    loadButton.toggleAttribute('data-busy', loading);
  }

  // 一屏一屏地翻，让网站把消息渲染出来，导航条随之记下。返回是否翻到了头。
  async function sweep(area, direction, token, onGrow) {
    const signature = () => `${area.scrollHeight}|${turns[0]?.key}|${turns[turns.length - 1]?.key}`;
    for (let n = 0; n < 800 && token === seekToken && !stopLoading; n++) {
      const before = area.scrollTop;
      area.scrollBy({ top: direction * Math.max(200, area.clientHeight * 0.85), behavior: 'instant' });
      await sleep(110);
      sync();
      if (Math.abs(area.scrollTop - before) >= 2) continue;
      // 到头了：网站可能还要去取更早的消息，等一会儿
      const was = signature();
      let grew = false;
      for (let w = 0; w < 25 && !grew && token === seekToken && !stopLoading; w++) {
        await sleep(120);
        sync();
        grew = signature() !== was;
      }
      if (!grew) return token === seekToken && !stopLoading;
      onGrow?.();
    }
    return false;
  }

  async function loadAll() {
    if (!turns.length) return;
    const area = findScroller(turns[0].el);
    const token = ++seekToken;
    const path = location.pathname;
    loading = true;
    stopLoading = false;
    pinnedKey = null;

    // 记住现在看到哪里
    const reverse = getComputedStyle(area).flexDirection === 'column-reverse';
    const wasBottom = atBottom();
    const savedTop = area.scrollTop;
    const fromBottom = area.scrollHeight - area.scrollTop;
    const line = viewport().top + viewport().height * 0.35;
    const anchor = [...turns].reverse().find((t) => t.el.getBoundingClientRect().top <= line) || turns[0];
    const anchorTop = anchor.el.getBoundingClientRect().top;
    sync();

    let fetched = false;
    let complete = await sweep(area, -1, token, () => (fetched = true));
    // 中途从服务器取过旧消息的话，再从头到尾过一遍，免得中间有漏的
    if (complete && fetched) complete = await sweep(area, 1, token);

    loading = false;
    if (location.pathname !== path) return sync();
    if (complete) completePath = path;
    // 用户自己滚动或点了别处，就不要再把页面拽回去
    if (token !== seekToken && !stopLoading) return sync();

    const restore = ++seekToken;
    for (let n = 0; n < 3 && restore === seekToken; n++) {
      if (wasBottom) area.scrollTop = reverse ? 0 : area.scrollHeight;
      else if (n === 0) area.scrollTop = reverse ? savedTop : area.scrollHeight - fromBottom;
      await sleep(150);
      sync();
    }
    if (wasBottom || restore !== seekToken) return;
    let turn = turns.find((t) => t.key === anchor.key);
    if (!turn) {
      await jumpTo(anchor.key);
      pinnedKey = null;
      await sleep(600);
      turn = turns.find((t) => t.key === anchor.key);
    }
    if (turn) area.scrollTop += turn.el.getBoundingClientRect().top - anchorTop;
    sync();
  }

  const isBefore = (a, b) => {
    const x = Number(a.id);
    const y = Number(b.id);
    if (a.id != null && b.id != null && Number.isFinite(x) && Number.isFinite(y)) return x < y;
    return a.pos < b.pos;
  };

  const indexOfKey = (key) => entries.findIndex((e) => e.key === key);

  function updateEntries(hasMessages) {
    if (location.pathname !== lastPath) {
      lastPath = location.pathname;
      pathChangedAt = Date.now();
      entries = [];
      pinnedKey = currentKey = null;
      completePath = null;
    }
    const current = turns.map((t) => ({
      key: t.key,
      id: t.id,
      text: t.text || T('（图片或附件）'),
      reply:
        t.replies
          .filter((r) => !knownMedia.has(r))
          .map((r) => textOf(r, 200))
          .join(' ')
          .trim()
          .slice(0, 200) || (t.hasMedia ? T('（图片回复）') : ''),
      hasReply: t.replies.length > 0,
      pos: offsetOf(t.el),
    }));

    // 页面渲染了全部消息时，导航条就等于页面内容
    if (!site.virtual || !hasMessages) {
      entries = current;
      return;
    }

    // 虚拟列表：把每次看到的消息合并进来
    const mounted = new Set(current.map((c) => c.key));
    const swapped =
      Date.now() - pathChangedAt < 10000 &&
      lastMounted.size &&
      mounted.size &&
      ![...mounted].some((k) => lastMounted.has(k));
    if (swapped) entries = []; // 切换对话后旧内容刚被替换掉
    if (mounted.size) lastMounted = mounted;

    current.forEach((item, k) => {
      const i = indexOfKey(item.key);
      if (i >= 0) {
        entries[i] = {
          ...item,
          reply: item.reply || entries[i].reply,
          hasReply: item.hasReply || entries[i].hasReply,
        };
        return;
      }
      if (item.id != null) {
        const same = entries.findIndex((e) => e.id === item.id);
        if (same >= 0) entries.splice(same, 1); // 同一条消息被编辑过
      }
      const prev = k > 0 ? indexOfKey(current[k - 1].key) : -1;
      if (prev >= 0) {
        entries.splice(prev + 1, 0, item);
        return;
      }
      const next = current.slice(k + 1).map((c) => indexOfKey(c.key)).find((n) => n >= 0);
      if (next !== undefined) {
        entries.splice(next, 0, item);
        return;
      }
      const at = entries.findIndex((e) => isBefore(item, e));
      entries.splice(at < 0 ? entries.length : at, 0, item);
    });

    // 清理失效条目：屏幕范围内一定会渲染，范围内却没出现的就是已删除/旧分支
    const view = viewport();
    const visible = turns.filter((t) => {
      const r = t.el.getBoundingClientRect();
      return r.bottom > view.top && r.top < view.bottom;
    });
    if (visible.length) {
      const first = indexOfKey(visible[0].key);
      const last = indexOfKey(visible[visible.length - 1].key);
      entries = entries.filter((e, i) => i < first || i > last || mounted.has(e.key));
    }
    if (turns.length && atBottom()) {
      entries = entries.slice(0, indexOfKey(turns[turns.length - 1].key) + 1);
    }
  }

  function readingKey() {
    if (pinnedKey && indexOfKey(pinnedKey) >= 0) return pinnedKey;
    if (!turns.length) return currentKey;
    const view = viewport();
    const line = view.top + view.height * 0.35;
    let found = null;
    for (const t of turns) {
      if (t.el.isConnected && t.el.getBoundingClientRect().top <= line) found = t.key;
    }
    if (atBottom()) found = turns[turns.length - 1].key;
    return found || (entries[Math.max(0, indexOfKey(turns[0].key) - 1)] || turns[0]).key;
  }

  function updateCurrent() {
    if (rail.hidden) return;
    currentKey = readingKey();
    [...rail.children].forEach((tick) => {
      const on = tick.dataset.acfKey === currentKey;
      if (on === tick.classList.contains('acf-current')) return;
      tick.classList.toggle('acf-current', on);
      if (!on) return;
      // 轮次很多时，让当前刻度保持在导航条可见范围内
      const t = tick.offsetTop;
      if (t < rail.scrollTop || t + tick.offsetHeight > rail.scrollTop + rail.clientHeight) {
        rail.scrollTop = t - rail.clientHeight / 2;
      }
    });
  }

  let colorContext = null;
  function isDarkTheme(el) {
    // 文字是浅色，说明页面是深色主题
    colorContext ||= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    colorContext.clearRect(0, 0, 1, 1);
    colorContext.fillStyle = getComputedStyle(el).color;
    colorContext.fillRect(0, 0, 1, 1);
    const [r, g, b] = colorContext.getImageData(0, 0, 1, 1).data;
    return 0.299 * r + 0.587 * g + 0.114 * b > 140;
  }

  function renderRail() {
    const show = settings.rail && entries.length >= 2;
    if (rail.hidden === show) rail.hidden = !show;
    if (!show) {
      hideCard();
      return;
    }
    const signature = entries.map((e) => e.key).join('\n');
    if (rail.dataset.signature !== signature) {
      rail.dataset.signature = signature;
      hideCard();
      rail.replaceChildren(
        ...entries.map((entry) => {
          const tick = document.createElement('button');
          tick.type = 'button';
          tick.className = 'acf-tick';
          tick.dataset.acfKey = entry.key;
          return tick;
        })
      );
    }
    const blockColors = new Map();
    marks.forEach((color, key) => blockIdOf(key) && blockColors.set(turnKeyOf(key), color));
    entries.forEach((entry, i) => {
      const tick = rail.children[i];
      setAttr(tick, 'aria-label', entry.text);
      const color = marks.get(entry.key) || blockColors.get(entry.key);
      if (color) setAttr(tick, 'data-mark', color);
      else tick.removeAttribute('data-mark');
    });

    if (turns[0]) {
      const theme = isDarkTheme(turns[0].el.parentElement) ? 'dark' : 'light';
      setAttr(rail, 'data-theme', theme);
      setAttr(card, 'data-theme', theme);
    }
    const view = viewport();
    if (onRight()) {
      setStyle(rail, 'left', '');
      setStyle(rail, 'right', `${Math.max(4, Math.round(document.documentElement.clientWidth - viewRight(view)) + 8)}px`);
    } else {
      setStyle(rail, 'right', '');
      setStyle(rail, 'left', `${Math.max(4, Math.round(view.left) + 8)}px`);
    }
    setStyle(rail, 'top', `${Math.round(view.top + view.height / 2)}px`);
    setStyle(rail, 'maxHeight', `${Math.round(view.height * 0.7 - 64)}px`); // 下面给图钉留出位置
  }

  function magnify(index) {
    [...rail.children].forEach((tick, i) => {
      const d = Math.abs(i - index);
      if (index >= 0 && d <= 3) setAttr(tick, 'data-d', String(d));
      else tick.removeAttribute('data-d');
    });
  }

  function showCard(tick) {
    const index = [...rail.children].indexOf(tick);
    const entry = entries[index];
    if (!entry) return;
    magnify(index);
    cardTitle.textContent = entry.text;
    const color = marks.get(entry.key);
    if (color) card.setAttribute('data-mark', color);
    else card.removeAttribute('data-mark');
    cardBody.textContent = entry.reply || T('（暂无回复内容）');
    cardTag.hidden = !collapsed.has(entry.key);
    card.hidden = false;
    const t = tick.getBoundingClientRect();
    const top = t.top + t.height / 2 - card.offsetHeight / 2;
    const railBox = rail.getBoundingClientRect();
    card.style.left = `${Math.round(onRight() ? Math.max(8, railBox.left - card.offsetWidth - 8) : railBox.right + 8)}px`;
    card.style.top = `${Math.round(Math.max(8, Math.min(top, innerHeight - card.offsetHeight - 8)))}px`;
  }

  function hideCard() {
    if (!card.hidden) card.hidden = true;
    magnify(-1);
  }

  function scrollToTurn(el) {
    scroller = findScroller(el);
    const delta = el.getBoundingClientRect().top - viewport().top - TOP_OFFSET;
    scroller.scrollBy({ top: delta, behavior: 'smooth' });
  }

  async function jumpTo(key) {
    const token = ++seekToken;
    pinnedKey = key;
    updateCurrent();
    let turn = turns.find((t) => t.key === key);
    const entry = entries[indexOfKey(key)];
    if (!turn && entry && scroller) {
      // 目标还没渲染：先滚到上次记录的位置，再逐屏靠近
      scroller.scrollTop = entry.pos - TOP_OFFSET;
      let direction = -1;
      for (let n = 0; n < 400 && !turn; n++) {
        await sleep(120);
        if (token !== seekToken) return;
        sync();
        turn = turns.find((t) => t.key === key);
        if (turn) break;
        const target = indexOfKey(key);
        if (target < 0) return;
        if (turns.length) direction = target < indexOfKey(turns[0].key) ? -1 : 1;
        const before = scroller.scrollTop;
        const height = scroller.scrollHeight;
        scroller.scrollTop += direction * scroller.clientHeight * 0.8;
        if (scroller.scrollTop === before) {
          for (let w = 0; w < 25 && scroller.scrollHeight === height && token === seekToken; w++) await sleep(120);
          if (scroller.scrollHeight === height) break;
        }
      }
    }
    if (turn) scrollToTurn(turn.el);
  }

  rail.addEventListener('mouseover', (e) => {
    const tick = e.target.closest('.acf-tick');
    if (tick) showCard(tick);
  });
  rail.addEventListener('focusin', (e) => showCard(e.target));
  rail.addEventListener('mouseleave', hideCard);
  rail.addEventListener('focusout', hideCard);
  rail.addEventListener('scroll', () => (card.hidden = true));
  rail.addEventListener('click', (e) => {
    const tick = e.target.closest('.acf-tick');
    if (!tick) return;
    if (!pinView.hidden) {
      const row = [...pinView.querySelectorAll('.acf-pv-item')].find((el) => el.dataset.turn === tick.dataset.acfKey);
      if (row) return row.scrollIntoView({ block: 'start', behavior: 'smooth' });
      closePinView();
    }
    jumpTo(tick.dataset.acfKey);
  });

  // 用户自己滚动后，取消点击跳转时的固定高亮
  const unpin = (e) => {
    if (e.target instanceof Node && rail.contains(e.target)) return;
    // 按扩展快捷键时的修饰键不算“自己在操作页面”
    if (e.type === 'keydown' && (['Alt', 'Shift', 'Control', 'Meta'].includes(e.key) || Object.values(shortcuts).includes(SHARED.comboOf(e)))) return;
    pinnedKey = null;
    seekToken++;
  };
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach((type) =>
    document.addEventListener(type, unpin, { capture: true, passive: true })
  );

  // ---------------------------------------------------------------- 长内容单独折叠

  // 紧紧包着 el 的那层壳一起折，免得留下一个空框
  function wrapperOf(el, reply) {
    let node = el;
    while (node !== reply) {
      const p = node.parentElement;
      if (!p || p === reply || p.children.length !== 1) break;
      if ([...p.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.nodeValue.trim())) break;
      node = p;
    }
    return node;
  }

  const seeThrough = (color) => color === 'transparent' || color === 'rgba(0, 0, 0, 0)' || /\/\s*0\)$/.test(color);

  function backgroundBehind(el) {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const color = getComputedStyle(p).backgroundColor;
      if (!seeThrough(color)) return color;
    }
    return '';
  }

  // ChatGPT 写作框这类：圆角、有边框或底色、顶上带自己的按钮。认出一次就记在元素上，折起来后量不到大小也认得
  function isCard(el) {
    if (el.hasAttribute('data-acf-card')) return true;
    const named = el.matches(CARD_HINT);
    if (!named && !el.querySelector('button, [role="button"], [contenteditable]')) return false;
    // 思考过程的折叠框不算
    const first = el.querySelector('button, [role="button"], summary');
    if (first && THINKING.test(first.textContent.trim())) return false;
    const r = el.getBoundingClientRect();
    if (r.height < 100 || r.width < 240) return false;
    if (!named) {
      const style = getComputedStyle(el);
      if (parseFloat(style.borderTopLeftRadius) < 8) return false;
      const edged =
        (parseFloat(style.borderTopWidth) >= 0.5 && style.borderTopStyle !== 'none' && !seeThrough(style.borderTopColor)) ||
        style.boxShadow !== 'none' ||
        (!seeThrough(style.backgroundColor) && style.backgroundColor !== backgroundBehind(el));
      if (!edged) return false;
      const header = (b) => {
        const at = b.getBoundingClientRect();
        return at.height > 0 && at.top - r.top < 70;
      };
      if (!el.querySelector('[contenteditable]') && ![...el.querySelectorAll('button, [role="button"]')].some(header)) return false;
    }
    el.setAttribute('data-acf-card', '');
    return true;
  }

  // 图标、表情不算板块；套在按钮里的大图（生成的图片常这样）要算
  function isIcon(el) {
    if (!el.matches('img, svg')) return false;
    // 引用来源胶囊里的网站图标、行内的小表情
    if (el.closest(SOURCE_BADGE) || el.hasAttribute('data-acf-icon')) return true;
    const size = el.getBoundingClientRect();
    if (size.width && size.width <= 24 && size.height <= 24) {
      el.setAttribute('data-acf-icon', '');
      return true;
    }
    if (!el.closest('button, a, [aria-hidden="true"]')) return false;
    if (el.hasAttribute('data-acf-pic')) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 128 && !(el.naturalWidth >= 256)) return true;
    el.setAttribute('data-acf-pic', '');
    return false;
  }

  // 回复里能单独处理的内容，按类型编号。编号不看大小和是否可见，折起来以后也不变
  function findBlocks(turn, scopes) {
    const found = new Map(); // 元素 -> { kind, inner }
    const allowed = (el) => !el.closest(OURS) && !(site.skip && el.closest(site.skip));
    for (const reply of turn.replies) {
      if (reply.matches('button, [role="button"], summary')) continue;
      const matches = reply.matches(BLOCK_ANY) ? [reply] : [...reply.querySelectorAll(BLOCK_ANY)];
      for (const el of matches) {
        if (!allowed(el) || isIcon(el)) continue;
        const [kind] = BLOCKS.find(([, selector]) => el.matches(selector));
        found.set(el, { kind, inner: el });
      }
      // 卡片可能在回复标记的外面，所以在整块回复里找
      let scope = reply.matches('img, canvas, video, iframe') ? reply : replyBlock(reply);
      // 往外扩得太大、包进了别的回复时，只在自己里面找
      if ([...scope.querySelectorAll(site.assistant)].some((other) => !turn.replies.some((r) => r.contains(other)))) scope = reply;
      scopes.push(scope);
      for (const el of scope.querySelectorAll(`div, section, article, figure, ${CARD_HINT}`)) {
        if (el.contains(reply) || !allowed(el) || !isCard(el)) continue;
        if (el.querySelector(`${site.user}, textarea`)) continue;
        // 只是包着一段代码或一张表的壳，就按代码、表格算
        const only = el.querySelectorAll('pre, table');
        const main = only.length === 1 && only[0].textContent.length >= el.textContent.length * 0.6 ? only[0] : null;
        found.set(el, main ? { kind: main.tagName === 'PRE' ? 'code' : 'table', inner: main } : { kind: 'card', inner: el });
      }
    }
    const outer = [...found.keys()].filter((el) => {
      for (let p = el.parentElement; p; p = p.parentElement) if (found.has(p)) return false;
      return true;
    });
    outer.sort((a, b) => (follows(a, b) ? 1 : -1));
    const count = {};
    const blocks = outer.map((el) => {
      const { kind, inner } = found.get(el);
      count[kind] ||= 0;
      const home = turn.replies.find((r) => r.contains(el)) || el.parentElement;
      // 编号照旧按卡片算（已经存下的标记不丢），只是名字和行数按代码显示
      const editor = kind === 'card' && codeEditorOf(inner);
      return {
        id: `${kind}${count[kind]++}`,
        el: wrapperOf(el, home),
        inner: editor || inner,
        kind,
        label: KIND_NAMES[editor ? 'code' : kind],
        code: kind === 'code' || Boolean(editor),
      };
    });
    return blocks.concat(findLists(turn, outer));
  }

  // 清单（含勾选框清单）连同上面那句“xxx：”算一个板块。
  // 它和别的板块不一样：不吞掉里面的代码、表格，单条、单段照样能钉。
  function findLists(turn, taken) {
    const out = [];
    for (const reply of textReplies(turn)) {
      for (const list of reply.querySelectorAll('ul, ol')) {
        const above = list.parentElement.closest('li, ul, ol');
        if (above && reply.contains(above)) continue; // 套在里面的跟着外层
        if (list.closest(`${OURS}, nav`) || (site.skip && list.closest(site.skip))) continue;
        if (taken.some((el) => el.contains(list))) continue;
        const items = [...list.children].filter((c) => c.localName === 'li').length;
        if (!items || !list.textContent.trim() || unseen(list)) continue;
        const el = wrapperOf(list, reply);
        const lead = leadOf(el);
        if (items < 2 && !lead) continue;
        out.push({ id: `list${out.length}`, el, inner: list, kind: 'list', label: KIND_NAMES.list, lead, items });
      }
    }
    return out;
  }

  // 紧挨在清单上面、以冒号结尾或整行加粗的那一句
  function leadOf(el) {
    let above = el.previousElementSibling;
    while (above?.matches(OURS)) above = above.previousElementSibling;
    if (!above?.matches('p, h1, h2, h3, h4, h5, h6')) return null;
    const text = above.textContent.trim();
    return text && text.length <= 120 && (/[:：]$/.test(text) || boldLine(above)) ? above : null;
  }

  // el 是不是某个板块里面的东西（清单不算，里面的内容照常单独处理）
  const insideBlock = (blocks, el) => blocks.some((b) => b.kind !== 'list' && b.el.contains(el));

  // 屏幕附近的要看尺寸才认得准（图片刚载入、写作框刚撑开），每次重认
  const nearby = (turn) =>
    [turn.el, ...turn.replies].some((el) => {
      const r = el.getBoundingClientRect();
      return (r.width || r.height) && r.bottom > -innerHeight && r.top < innerHeight * 2;
    });

  const stillGood = (turn, old) =>
    old.key === turn.key &&
    old.replies.length === turn.replies.length &&
    old.replies.every((reply, i) => reply === turn.replies[i]) &&
    old.blocks.every((b) => b.el.isConnected && b.inner.isConnected && (!b.lead || b.lead.isConnected)) &&
    !nearby(turn);

  // 内容动过的轮次，上次认的作废
  function forgetTouched() {
    if (!changedNodes.size) return;
    // 一下变了太多（整页重画）就不逐个对了
    const all = changedNodes.size > 300;
    for (const turn of turns) {
      const memo = blockMemo.get(turn.el);
      if (memo && (all || [...changedNodes].some((node) => memo.scopes.some((scope) => scope.contains(node))))) blockMemo.delete(turn.el);
    }
    changedNodes.clear();
  }

  function blocksOf(turn) {
    let list = blockCache.get(turn.key);
    if (list) return list;
    const old = reuse && blockMemo.get(turn.el);
    if (old && stillGood(turn, old)) {
      list = old.blocks;
    } else {
      const scopes = [turn.el, ...turn.replies];
      list = findBlocks(turn, scopes);
      blockMemo.set(turn.el, { key: turn.key, replies: turn.replies.slice(), blocks: list, scopes });
    }
    blockCache.set(turn.key, list);
    return list;
  }

  const hasBlocks = (turn) => blocksOf(turn).length > 0;

  function resetCaches() {
    boxStyles = new WeakMap();
    blockCache = new Map();
    pinCache = new Map();
    pinTurns = null;
    tocCache = new Map();
  }

  // ---------------------------------------------------------------- 图钉：钉住的段落和板块，整条回复收起时也留着

  function unitText(el) {
    let out = '';
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.parentElement.closest(`${OURS}, ${HIDDEN_TEXT}`)) out += node.nodeValue;
    }
    return out.replace(/\s+/g, '');
  }

  // 单独占一行的引用来源小胶囊、链接这类：不在任何段落里，也要能钉（图钉 key 里记作 x）
  const LOOSE_MARK = 'a[href], img, [data-d-component="badge"]';
  const FLOWING = 'p, ul, ol, h1, h2, h3, h4, h5, h6, table, pre, blockquote';

  function looseLine(node, reply) {
    let el = node;
    for (; el && el !== reply; el = el.parentElement) {
      const parent = el.parentElement;
      if (!parent || parent.matches('[data-dil-response]')) break;
      if ([...parent.children].some((c) => c !== el && c.matches('p, ul, ol, h1, h2, h3, h4, h5, h6'))) break;
    }
    if (!el || el === reply || !reply.contains(el)) return null;
    if (el.matches(`${FLOWING}, ${PINNABLE}, ${OURS}, button, [role="button"]`)) return null;
    if (el.querySelector(`${FLOWING}, ${PINNABLE}, button, [role="button"]`)) return null;
    if (!el.matches(LOOSE_MARK) && !el.querySelector(LOOSE_MARK)) return null;
    return el.textContent.trim().length <= 160 ? el : null;
  }

  function looseLines(reply) {
    const out = new Set();
    for (const mark of reply.querySelectorAll(LOOSE_MARK)) {
      const text = mark.closest(PINNABLE);
      if (text && reply.contains(text)) continue;
      const el = looseLine(mark, reply);
      if (el) out.add(el);
    }
    return [...out];
  }

  const tagOf = (el) => (el.matches(PINNABLE) ? el.localName : 'x');
  const unitNodes = (reply) => [...reply.querySelectorAll(PINNABLE), ...looseLines(reply)];

  const unitElement = (node, reply) => {
    const el = node.closest(PINNABLE);
    if (!el || !reply.contains(el)) return looseLine(node, reply);
    const item = el.closest('li'); // 列表按条钉
    return item && reply.contains(item) ? item : el;
  };

  // 回复里的段落、标题、列表项能钉（板块里面的算板块的）
  function unitOf(turn, reply, node) {
    const el = unitElement(node, reply);
    if (!el || el.closest(OURS) || (site.skip && el.closest(site.skip))) return null;
    const blocks = blocksOf(turn);
    if (insideBlock(blocks, el)) return null;
    const tag = tagOf(el);
    if (tag === 'x' && blocks.some((b) => el.contains(b.el))) return null;
    const text = unitText(el);
    return text ? { el, turn, key: `${turn.key}|~${tag}-${hash(text)}` } : null;
  }

  const textReplies = (turn) => turn.replies.filter((r) => !r.matches('button, [role="button"], summary'));

  // ---------------------------------------------------------------- 选段图钉：选中一大段，整段钉住
  // key 是 `轮次 key|~@头..尾`，头尾是段落（标签-摘要）或板块（#类型序号）
  const RANGE = '|~@';
  const wholeBlock = (turn, el) => blocksOf(turn).find((b) => b.el === el && b.kind !== 'list');
  const tokenOf = (turn, el) => {
    const block = wholeBlock(turn, el);
    return block ? `#${block.id}` : `${tagOf(el)}-${hash(unitText(el))}`;
  };

  function elementOf(turn, token) {
    if (token.startsWith('#')) return blocksOf(turn).find((b) => b.id === token.slice(1))?.el || null;
    const tag = token.slice(0, token.indexOf('-'));
    if (tag !== 'x' && !PINNABLE.split(', ').includes(tag)) return null;
    for (const reply of textReplies(turn)) {
      for (const el of tag === 'x' ? looseLines(reply) : reply.querySelectorAll(tag)) {
        if (unitOf(turn, reply, el)?.el === el && tokenOf(turn, el) === token) return el;
      }
    }
    return null;
  }

  // 从 a 到 b 的全部内容（含两头）
  function spanOf(a, b) {
    if (a.contains(b)) return [a];
    if (b.contains(a)) return [b];
    return [a, ...between(a, b), b].filter((el) => !el.matches(`${OURS}, script, style`) && !(site.skip && el.matches(site.skip)));
  }

  const touches = (xs, ys) => xs.some((x) => ys.some((y) => x.contains(y) || y.contains(x)));

  function rangeUnit(turn, key) {
    const [head, tail] = key.slice(key.lastIndexOf(RANGE) + RANGE.length).split('..');
    const a = elementOf(turn, head);
    const b = a && elementOf(turn, tail);
    if (!b || (a !== b && !follows(b, a) && !a.contains(b))) return null;
    return { el: a, end: b, els: spanOf(a, b), turn, key, range: true };
  }

  // 一个图钉实际包住的元素
  const pinNodes = (unit) => unit.els || (unit.block ? blockNodes(unit.block) : [unit.el]);

  function pinnedIn(turn) {
    let list = pinCache.get(turn.key);
    if (list) return list;
    pinCache.set(turn.key, (list = []));
    pinTurns ||= new Set([...pins].map((key) => key.slice(0, key.lastIndexOf('|~'))));
    if (!settings.pin || !pinTurns.has(turn.key)) return list;
    for (const block of blocksOf(turn)) {
      const key = `${turn.key}|~#${block.id}`;
      if (pins.has(key)) list.push({ el: block.el, turn, key, block });
    }
    for (const reply of textReplies(turn)) {
      for (const el of unitNodes(reply)) {
        const unit = unitOf(turn, reply, el);
        if (unit?.el === el && pins.has(unit.key) && !list.some((u) => u.el === el)) list.push(unit);
      }
    }
    for (const key of pins) {
      if (!key.startsWith(`${turn.key}${RANGE}`)) continue;
      const unit = rangeUnit(turn, key);
      if (unit) list.push(unit);
    }
    return list;
  }

  // 收起时要留下的元素；钉住的板块若单独折着，留下它那一行
  function keptElements(turn) {
    const keep = new Set();
    for (const unit of pinnedIn(turn)) {
      for (const el of unit.els || [unit.el]) {
        keep.add(el);
        const before = el.previousElementSibling;
        if (el.hasAttribute('data-acf-fblock') && before?.matches('.acf-bar')) keep.add(before);
      }
      if (unit.block?.lead) keep.add(unit.block.lead);
    }
    return keep;
  }

  // 在 roots 里只露出 keep：其余藏起来；自己带文字的外层容器把字藏掉
  function keepOnly(roots, keep, hide, bare, numbered) {
    const holds = (el) => [...keep].some((k) => el.contains(k));
    const walk = (node) => {
      if (keep.has(node)) return;
      if (!holds(node)) return void hide.add(node);
      if ([...node.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.nodeValue.trim())) bare.add(node);
      for (const child of node.children) {
        if (!child.matches(OURS) || keep.has(child)) walk(child);
        else if (child.matches('.acf-bar')) hide.add(child);
      }
    };
    roots.forEach(walk);
    for (const el of keep) {
      // 前面的条目藏起来以后，有序列表会从 1 重新数，把原来的号写上
      if (el.localName !== 'li' || el.parentElement?.localName !== 'ol') continue;
      if (el.hasAttribute('value') && !el.hasAttribute('data-acf-num')) continue;
      const index = [...el.parentElement.children].filter((c) => c.localName === 'li').indexOf(el);
      setAttr(el, 'value', String(el.parentElement.start + index));
      setAttr(el, 'data-acf-num', '');
      numbered.add(el);
    }
  }

  function applyKept(hide, bare, numbered, roomy) {
    for (const el of bare) {
      for (const child of el.children) {
        if (child.hasAttribute('data-acf-kept') || hide.has(child)) continue;
        const style = getComputedStyle(child);
        child.style.setProperty('--acf-fs', style.fontSize);
        child.style.setProperty('--acf-lh', style.lineHeight);
        child.setAttribute('data-acf-kept', '');
      }
    }
    const reset = (name, set) =>
      document.querySelectorAll(`[${name}]`).forEach((el) => set.has(el) || el.removeAttribute(name));
    reset('data-acf-prose', hide);
    reset('data-acf-bare', bare);
    reset('data-acf-room', roomy);
    document.querySelectorAll('[data-acf-num]').forEach((el) => {
      if (numbered.has(el)) return;
      el.removeAttribute('data-acf-num');
      el.removeAttribute('value');
    });
    document.querySelectorAll('[data-acf-kept]').forEach((el) => {
      if (bare.has(el.parentElement)) return;
      el.removeAttribute('data-acf-kept');
      el.style.removeProperty('--acf-fs');
      el.style.removeProperty('--acf-lh');
    });
    hide.forEach((el) => setAttr(el, 'data-acf-prose', ''));
    bare.forEach((el) => setAttr(el, 'data-acf-bare', ''));
    roomy.forEach((el) => setAttr(el, 'data-acf-room', ''));
  }

  const PIN_ICON =
    '<svg viewBox="0 0 16 16" aria-hidden="true"><g transform="rotate(45 8 8)"><path d="M5.5 1.5h5M6.5 1.5V6L4.5 9.2h7L9.5 6V1.5"/><path d="M8 9.2V15"/></g></svg>';
  onlyButton.innerHTML = PIN_ICON;
  const pinButtons = new Map(); // key -> 按钮
  let hoverUnit = null;
  let hoverTimer = 0;

  // 图钉和正文栏左边对齐（列表项本身是缩进的）
  function columnLeft(el) {
    let left = el.getBoundingClientRect().left;
    for (let p = el.parentElement; p?.closest('ul, ol'); p = p.parentElement) {
      left = Math.min(left, p.getBoundingClientRect().left);
    }
    return left;
  }

  // 同样，正文栏的右边（右侧模式的图钉靠它对齐）
  function columnRight(el) {
    let right = el.getBoundingClientRect().right;
    for (let p = el.parentElement; p?.closest('ul, ol'); p = p.parentElement) {
      right = Math.max(right, p.getBoundingClientRect().right);
    }
    return right;
  }

  const pinName = (key) => pinData.get(location.hostname + key)?.n || '';

  const turnOfPin = (key) => turns.find((t) => key.startsWith(`${t.key}|~`));

  function togglePin(key) {
    if (orphaned()) return sayStale();
    const on = !pins.has(key);
    const name = pinName(key); // 取下时记着名字，撤销能一起放回
    // 钉整个清单时，里面单条的图钉并进来，免得“只看图钉”里出现两遍
    const turn = turnOfPin(key);
    const list = on && turn && blocksOf(turn).find((b) => b.kind === 'list' && key === `${turn.key}|~#${b.id}`);
    if (list) return replacePins(key, pinnedIn(turn).filter((u) => !u.block && !u.range && !pinName(u.key) && list.el.contains(u.el)).map((u) => u.key));
    setPin(key, on);
    remember(() => setPin(key, !on, name), () => setPin(key, on, name));
  }

  // 钉上 next，同时取下被它包进去的那些；撤销时原样放回
  function replacePins(next, gone) {
    const names = gone.map((key) => [key, pinName(key)]);
    const had = pins.has(next);
    const redo = () =>
      keepInView(turnOfPin(next), () => {
        for (const key of gone) writePin(key, false);
        writePin(next, true);
      });
    const undo = () =>
      keepInView(turnOfPin(next), () => {
        if (!had) writePin(next, false);
        for (const [key, name] of names) writePin(key, true, name);
      });
    redo();
    remember(undo, redo);
  }

  const setPin = (key, on, title) => keepInView(turnOfPin(key), () => writePin(key, on, title));

  function writePin(key, on, title) {
    const store = PIN_PREFIX + key;
    const id = location.hostname + key;
    const data = { t: pinData.get(id)?.t || Date.now(), ...(title && { n: title }) };
    if (on) {
      pins.add(key);
      pinData.set(id, data);
    } else {
      pins.delete(key);
      pinData.delete(id);
    }
    try {
      if (on) storage?.set({ [store]: data });
      else storage?.remove(store);
      keepPinSnap(key, on);
    } catch {
      // 扩展刚被重新加载、网页还没刷新
    }
  }

  // 取下时把内容副本删掉；手里留一份，撤销时放回去（那条消息可能已经不在页面上了）
  function keepPinSnap(key, on) {
    const id = location.hostname + key;
    const name = PINSNAP_PREFIX + id;
    if (on) {
      const saved = pinStash.get(key);
      if (!saved) return;
      notePinSnap(id, saved);
      storage?.set({ [name]: saved });
      return;
    }
    pinSigs.delete(id);
    storage?.get(name).then((all) => {
      if (pins.has(key)) return;
      if (all?.[name]) pinStash.set(key, all[name]);
      storage.remove(name);
    });
  }

  function placePins() {
    const wanted = [];
    if (settings.pin) {
      for (const turn of turns) wanted.push(...pinnedIn(turn).filter((u) => !u.block));
      // 悬停的那段已经被收起来了
      if (hoverUnit && getComputedStyle(hoverUnit.el).visibility === 'hidden') hoverUnit = null;
      // 引导讲到图钉时，让它露出来
      const shown = guide?.steps[guide.index][2] === firstParagraph ? firstUnit() : null;
      for (const unit of [hoverUnit, shown]) {
        if (unit?.el.isConnected && !wanted.some((u) => u.el === unit.el)) wanted.push(unit);
      }
    }
    const view = viewport();
    const floor = Math.min(view.top + view.height, composerFloor(view));
    const live = new Set();
    const right = onRight();
    const edgeRight = viewRight(view);
    const taken = new Set(); // 两个图钉落在同一处时，后一个往外挪（左侧模式往左，右侧模式往右）
    for (const unit of wanted) {
      if (!unit.el.isConnected) continue;
      let r = unit.el.getBoundingClientRect();
      if (unit.range) {
        const bottom = Math.max(r.bottom, ...unit.els.filter((el) => el.getClientRects().length).map((el) => el.getBoundingClientRect().bottom));
        r = { top: r.top, bottom, height: bottom - r.top };
      }
      if (r.height < 1 || r.bottom < view.top + TOP_OFFSET + 16 || r.top > floor - 26) continue;
      let button = pinButtons.get(unit.key);
      if (!button) {
        button = createButton('acf-pin', (b) => togglePin(b.dataset.acfKey));
        button.innerHTML = PIN_ICON;
        document.documentElement.append(button);
        pinButtons.set(unit.key, button);
      }
      live.add(unit.key);
      const on = pins.has(unit.key);
      const label = on ? T('取下图钉') : T('钉住：收起回复时保留');
      setAttr(button, 'data-acf-key', unit.key);
      setAttr(button, 'aria-pressed', String(on));
      setAttr(button, 'aria-label', label);
      setAttr(button, 'title', label);
      setAttr(button, 'data-theme', isDarkTheme(unit.el) ? 'dark' : 'light');
      // 和板块旁边的图钉同一列
      const edge = right
        ? unit.range ? Math.max(columnRight(unit.el), columnRight(unit.end)) : columnRight(unit.el)
        : unit.range ? Math.min(columnLeft(unit.el), columnLeft(unit.end)) : columnLeft(unit.el);
      let left = right ? Math.min(edgeRight - 24, edge + 5) : Math.max(2, edge - 27);
      let top = Math.max(r.top + (Math.min(r.height, 28) - 22) / 2, view.top + TOP_OFFSET);
      if (unit.range) top = Math.min(top, r.bottom - 22);
      while (taken.has(`${Math.round(left)},${Math.round(top)}`) && (right ? left < edgeRight - 50 : left > 26)) left += right ? 24 : -24;
      taken.add(`${Math.round(left)},${Math.round(top)}`);
      setStyle(button, 'left', `${Math.round(left)}px`);
      setStyle(button, 'top', `${Math.round(top)}px`);
      if (unit.range) placeSpan(unit, button, left + 10, top + 24, Math.min(r.bottom, floor));
    }
    for (const [key, button] of pinButtons) {
      if (live.has(key)) continue;
      button.remove();
      pinButtons.delete(key);
    }
    for (const [key, line] of spanLines) {
      if (live.has(key)) continue;
      line.remove();
      spanLines.delete(key);
    }
  }

  const spanLines = new Map(); // key -> 选段旁边的竖线
  function placeSpan(unit, button, left, top, bottom) {
    let line = spanLines.get(unit.key);
    if (!line) {
      spanLines.set(unit.key, (line = make('div', 'acf-span')));
      document.documentElement.append(line);
    }
    if (line.hidden !== bottom - top < 8) line.hidden = bottom - top < 8;
    setAttr(line, 'data-theme', button.dataset.theme);
    setStyle(line, 'left', `${Math.round(left)}px`);
    setStyle(line, 'top', `${Math.round(top)}px`);
    setStyle(line, 'height', `${Math.round(Math.max(0, bottom - top))}px`);
  }

  function keepHover() {
    clearTimeout(hoverTimer);
    hoverTimer = 0;
  }

  function setHover(unit) {
    keepHover();
    if (unit?.el === hoverUnit?.el) return;
    hoverUnit = unit;
    placePins();
  }

  document.addEventListener(
    'pointermove',
    (e) => {
      if (!settings.pin || e.pointerType === 'touch' || !(e.target instanceof Element)) return;
      if (e.target.closest('.acf-pin')) return keepHover();
      // 正往旁边的图钉挪的时候不换、不收
      if (hoverUnit?.el.isConnected) {
        const r = hoverUnit.el.getBoundingClientRect();
        const toward = onRight()
          ? e.clientX > r.right && e.clientX <= columnRight(hoverUnit.el) + 48
          : e.clientX < r.left && e.clientX >= columnLeft(hoverUnit.el) - 48;
        if (e.clientY >= r.top - 6 && e.clientY <= r.bottom + 6 && toward) return keepHover();
      }
      for (const turn of turns) {
        if (collapsed.has(turn.key)) continue;
        const reply = textReplies(turn).find((r) => r.contains(e.target));
        if (!reply) continue;
        const el = unitElement(e.target, reply);
        if (!el) break;
        if (hoverUnit && el === hoverUnit.el) return keepHover();
        const unit = unitOf(turn, reply, e.target);
        // 清单的引导句归清单管；选段里面的归整段管
        const taken = unit && !pins.has(unit.key) &&
          (blocksOf(turn).some((b) => b.lead === unit.el) || pinnedIn(turn).some((u) => u.range && u.els.some((el) => el.contains(unit.el))));
        return setHover(taken ? null : unit);
      }
      if (hoverUnit) hoverTimer ||= setTimeout(() => setHover(null), 300);
    },
    { capture: true, passive: true }
  );

  // 代码按行取字：有的网站一行是一个 div，直接取 textContent 会连成一行
  function codeLines(node, add) {
    let atStart = true;
    const put = (text, el) => {
      if (!text) return;
      add(text, el);
      atStart = text.endsWith('\n');
    };
    const walk = (parent) => {
      for (const child of parent.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) put(child.nodeValue, parent);
        if (child.nodeType !== Node.ELEMENT_NODE || child.matches(`button, ${OURS}`)) continue;
        if (child.tagName === 'BR') {
          put('\n', parent);
          continue;
        }
        const line = child.matches('.cm-line, div, li, tr');
        if (line && !atStart) put('\n', parent);
        walk(child);
        if (line && !atStart) put('\n', parent);
      }
    };
    walk(node);
  }

  const codeSource = (pre) => pre.querySelector('.cm-content') || pre.querySelector('code') || pre;

  // 有的网站（ChatGPT）代码框里没有 <pre>，是一个 CodeMirror 编辑器，外面顶着语言名和按钮
  function codeEditorOf(card) {
    if (card.matches('.cm-editor')) return card;
    const editors = card.querySelectorAll('.cm-editor');
    return editors.length === 1 && !card.querySelector('table, img:not(.cm-widgetBuffer), p, pre') ? editors[0] : null;
  }

  function codeLanguage(source, shell) {
    const named = source.dataset.language || String(source.className).match(/language-([\w+#-]+)/)?.[1];
    if (named || !shell) return named || '';
    const walker = document.createTreeWalker(shell, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.nodeValue.trim();
      if (!text || node.parentElement.closest(`button, .cm-editor, ${OURS}, ${HIDDEN_TEXT}`)) continue;
      return /^[A-Za-z][\w+#.-]{0,19}$/.test(text) ? text.toLowerCase() : '';
    }
    return '';
  }

  function codeText(pre) {
    let out = '';
    codeLines(codeSource(pre), (text) => (out += text));
    return out.replace(/\n+$/, '');
  }

  function barText({ kind, code, label, inner, items }) {
    let size = kind === 'list' ? T(' · {0} 项', items) : '';
    if (code) size = T(' · {0} 行', codeText(inner).split('\n').length);
    if (kind === 'table' && inner.rows) size = T(' · {0} 行', inner.rows.length);
    return T('▸ {0}{1} · 已折叠，点击展开', T(label), size);
  }

  // ChatGPT 的表格外面套着一个拉满整屏的壳，折叠条放进去也跟着拉满：收回到回复的正文栏里
  function fitBar(bar, block, turn) {
    const host = bar.parentElement;
    const reply = block.el.closest(site.assistant) || turn.replies.find((r) => r.contains(block.el));
    if (!host || !reply) return;
    const css = getComputedStyle(host);
    const outer = host.getBoundingClientRect();
    const from = outer.left + parseFloat(css.paddingLeft);
    const to = outer.right - parseFloat(css.paddingRight);
    let left = Infinity;
    let right = -Infinity;
    for (const el of reply.querySelectorAll('p, h1, h2, h3, h4, h5, h6, ul, ol')) {
      if (el.closest(`${OURS}, table, blockquote, [data-acf-card]`)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 160) continue;
      left = Math.min(left, r.left);
      right = Math.max(right, r.right);
    }
    if (!Number.isFinite(left)) ({ left, right } = reply.getBoundingClientRect());
    const start = Math.max(from, left);
    const width = Math.min(to, right) - start;
    const spills = (from < left - 2 || to > right + 2) && width >= 160;
    for (const [name, value] of [['margin-left', start - from], ['width', width]]) {
      if (spills) bar.style.setProperty(name, `${Math.round(value)}px`, 'important');
      else bar.style.removeProperty(name);
    }
  }

  function toggleBlock(key) {
    recordFolds(() => {
      if (foldedBlocks.has(key)) foldedBlocks.delete(key);
      else foldedBlocks.add(key);
      sync();
      saveFolds();
    });
  }

  function applyBlocks() {
    const hidden = new Set();
    const bars = new Set();
    const wanted = new Set(); // 有长内容被折起的轮次
    if (settings.blocks) for (const key of foldedBlocks) wanted.add(key.slice(0, key.lastIndexOf('|')));
    for (const turn of turns) {
      const bubble = findBubble(turn.el);
      clampPrompt(bubble, settings.blocks && foldedBlocks.has(`${turn.key}|prompt`));
      if (!wanted.has(turn.key)) continue;
      for (const block of blocksOf(turn)) {
        const key = `${turn.key}|${block.id}`;
        if (!foldedBlocks.has(key)) continue;
        let bar = block.el.previousElementSibling;
        if (!bar?.matches('.acf-bar') || bar.dataset.acfKey !== key) {
          bar = createButton('acf-bar', (b) => toggleBlock(b.dataset.acfKey));
          bar.dataset.acfKey = key;
          block.el.before(bar);
        }
        setText(bar, barText(block));
        setAttr(block.el, 'data-acf-fblock', '');
        hidden.add(block.el);
        bars.add(bar);
        fitBar(bar, block, turn);
      }
    }
    document.querySelectorAll('[data-acf-fblock]').forEach((el) => hidden.has(el) || el.removeAttribute('data-acf-fblock'));
    document.querySelectorAll('.acf-bar').forEach((el) => bars.has(el) || el.remove());
  }

  function keepInView(turn, change) {
    const before = turn?.el.isConnected && turn.el.getBoundingClientRect().top;
    change();
    sync();
    saveFolds();
    if (turn && turn.el.isConnected && before !== false) {
      const delta = turn.el.getBoundingClientRect().top - before;
      if (Math.abs(delta) > 1) findScroller(turn.el).scrollTop += delta;
    }
  }

  // 读回复时（长短都一样）：正文靠边的一侧（默认右边，比图钉再靠里一点，浮在文字上）跟着一个对勾，点它收起正在读的这条；
  // 旁边还有个标点，不用滚回去就能给这条问答标色。高度停在这条回复当前露出来的最后一行（回复末尾露出来前就是屏幕最下面一行）。
  // 左右跟着面板里的“按键位置”；图标和提问旁的收起按钮一样是 v（收起后那个会横倒）。对勾留给“提问清单”里的“全部完成”
  const follow = document.createElement('button');
  follow.type = 'button';
  follow.id = 'acf-follow';
  follow.hidden = true;
  follow.title = T('收起这条回复');
  follow.setAttribute('aria-label', T('收起这条回复'));
  follow.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 6l4.5 4.5L12.5 6"/></svg>';
  document.documentElement.append(follow);
  const followDot = createButton('acf-fdot', (b) => onDotClick(b));
  followDot.hidden = true;
  followDot.title = T('给这条问答标色');
  followDot.setAttribute('aria-label', followDot.title);
  document.documentElement.append(followDot);
  const textEdge = new WeakMap(); // 回复元素 -> { w, left, right } 正文实际的左右边，滚动时不用每帧重算
  let followed = null; // { key, reply }
  const replyOwners = new WeakMap(); // 回复元素 -> 轮次 key
  let loneReplies = []; // 提问已经被网站卸载的回复

  function readingReply(view) {
    const line = view.top + TOP_OFFSET;
    const floor = Math.min(view.top + view.height, composerFloor(view));
    // 屏幕上露出最多的那条回复就是正在读的；至少露出一截才跟（提问还在屏幕上、回复不足一屏也一样）
    let best = null;
    let most = 89;
    const consider = (key, reply) => {
      if (!reply.isConnected || collapsed.has(key)) return;
      const box = reply.getBoundingClientRect();
      const shown = Math.min(box.bottom, floor) - Math.max(box.top, line);
      if (shown > most) {
        most = shown;
        best = { key, reply };
      }
    };
    for (const turn of turns) for (const reply of turn.replies) consider(turn.key, reply);
    for (const reply of loneReplies) {
      const key = replyOwners.get(reply);
      if (key) consider(key, reply);
    }
    return best;
  }

  function placeFollow() {
    const view = viewport();
    followed = settings.rowFold && !loading && turns.length + loneReplies.length ? readingReply(view) : null;
    if (!followed) {
      if (!follow.hidden) follow.hidden = true;
      if (!followDot.hidden) followDot.hidden = true;
      return;
    }
    const turn = turns.find((t) => t.key === followed.key);
    const box = followed.reply.getBoundingClientRect();
    let edge = textEdge.get(followed.reply);
    // 表格比对话栏宽一点时（Gemini），键贴着栏的右边，别伸到表格外面去
    const colRight = columnEl && columnEl.isConnected ? Math.round(columnEl.getBoundingClientRect().right) : 0;
    if (!edge || edge.w !== Math.round(box.width) || edge.c !== colRight) {
      const right = turn ? contentRight(turn) : 0;
      edge = { w: Math.round(box.width), c: colRight, left: turn ? replyLeft(turn) : box.left, right: right || box.right };
      if (colRight && edge.right > colRight) edge.right = colRight;
      textEdge.set(followed.reply, edge);
    }
    const theme = rail.getAttribute('data-theme') || (isDarkTheme(followed.reply) ? 'dark' : 'light');
    // 提问已经被网站卸载时没法给它记标记，只留对勾
    const showDot = settings.dot && Boolean(turn);
    const gap = FOLLOW_GAP;
    const size = FOLLOW_SIZE;
    let tickLeft;
    let dotLeft;
    if (onRight()) {
      tickLeft = Math.min(edge.right, viewRight(view) - 8) - 2 - size;
      dotLeft = tickLeft - gap - size;
    } else {
      tickLeft = Math.max(edge.left, view.left + 8) + 2;
      dotLeft = tickLeft + size + gap;
    }
    // 回复末尾还没露出来时停在屏幕最下面一行，露出来了就停在回复的最后一行
    const floor = Math.min(view.top + view.height, composerFloor(view));
    const top = Math.max(Math.min(box.bottom, floor) - size - 10, view.top + TOP_OFFSET);
    if (follow.hidden) follow.hidden = false;
    setAttr(follow, 'data-theme', theme);
    setStyle(follow, 'left', `${Math.round(tickLeft)}px`);
    setStyle(follow, 'top', `${Math.round(top)}px`);
    if (followDot.hidden === showDot) followDot.hidden = !showDot;
    if (showDot) {
      const color = marks.get(followed.key);
      setAttr(followDot, 'data-theme', theme);
      setAttr(followDot, 'data-acf-key', followed.key);
      if (color) setAttr(followDot, 'data-mark', color);
      else followDot.removeAttribute('data-mark');
      setStyle(followDot, 'left', `${Math.round(dotLeft)}px`);
      setStyle(followDot, 'top', `${Math.round(top)}px`);
    }
  }

  follow.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!followed) return;
    const { key, reply } = followed;
    const turn = turns.find((t) => t.key === key);
    if (!turn) {
      // 提问不在页面上：先按回复编号收起，再翻回去找提问
      const id = replyIdOf(reply);
      recordFolds(() => {
        if (id) replyMemory.set(hash(id), key);
        collapsed.add(key);
        sync();
        saveFolds();
      });
      jumpTo(key);
      return;
    }
    toggle(key);
    // 提问带回眼前
    if (turn.el.isConnected) {
      findScroller(turn.el).scrollTop += turn.el.getBoundingClientRect().top - viewport().top - TOP_OFFSET;
    }
    placeFollow();
  });

  // ---------------------------------------------------------------- 板块左边的 v 和图钉

  let targets = []; // 同步时算好；滚动时只重新摆位置
  const gutters = new Map(); // key -> { box, fold, dot }

  function collectTargets() {
    const out = [];
    for (const turn of turns) {
      const bubble = findBubble(turn.el);
      if (!bubble.isConnected) continue;
      const promptKey = `${turn.key}|prompt`;
      if (settings.blocks && (foldedBlocks.has(promptKey) || multiLine(bubble))) {
        out.push({ key: promptKey, el: bubble, prompt: true, fold: true, folded: foldedBlocks.has(promptKey) });
      }
    }
    for (const turn of turns) {
      const folded = collapsed.has(turn.key);
      if (folded && !pinnedIn(turn).length) continue;
      const near = turn.replies.some((reply) => {
        const r = reply.getBoundingClientRect();
        return r.bottom > -innerHeight && r.top < innerHeight * 2;
      });
      if (!near) continue;
      for (const block of blocksOf(turn)) {
        const pinKey = `${turn.key}|~#${block.id}`;
        const pinned = pins.has(pinKey);
        if (collapsed.has(turn.key) && !pinned) continue;
        const key = `${turn.key}|${block.id}`;
        const folded = settings.blocks && foldedBlocks.has(key);
        const el = folded ? block.el.previousElementSibling : block.el;
        if (!el) continue;
        const list = block.kind === 'list';
        const lead = list ? block.lead : null;
        const r = contentRect({ el, lead });
        // 清单不论长短都能收，别的板块够高才给
        const fold = folded || (settings.blocks && (list || r.height >= LONG_BLOCK) && r.width >= 200);
        const pin = settings.pin && (pinned || folded || (r.height >= 36 && r.width >= 80));
        const body = folded || list || block.kind === 'card' ? null : block.inner;
        const mark = `${turn.key}|#${block.id}`;
        // 清单到处都是，没动过的清单平时不露按钮，鼠标停上去才出来
        const quiet = list && !folded && !pinned && !marks.has(mark);
        if (fold || pin || marks.has(mark)) out.push({ key, el, lead, body, fold, folded, mark, pin: pin && pinKey, pinned, list, quiet });
      }
    }
    targets = out;
    findDock();
  }

  // 底部的输入框连同它外面那一圈（工具栏、留白）
  let dock = [];
  function findDock() {
    dock = [];
    for (const box of document.querySelectorAll(COMPOSER)) {
      if (!box.getClientRects().length || box.closest(OURS) || !isPromptBox(box)) continue;
      if (turns.some((t) => t.el.contains(box))) continue; // 正在改旧提问的框
      let shell = box;
      for (let p = box.parentElement; p && p !== document.body; p = p.parentElement) {
        if (p.getBoundingClientRect().height > innerHeight * 0.4 || turns.some((t) => p.contains(t.el))) break;
        shell = p;
      }
      dock.push(shell);
    }
  }

  // 输入框的上沿；不在屏幕下半部的（新对话页面居中的、旁边面板里的）不算
  function composerFloor(view) {
    let floor = Infinity;
    for (const shell of dock) {
      const r = shell.getBoundingClientRect();
      if (r.width > 200 && r.top > view.top + view.height * 0.5) floor = Math.min(floor, r.top);
    }
    return floor;
  }

  function createGutter() {
    const box = make('div', 'acf-gutter');
    const fold = createButton('acf-gfold', (b) => foldFromGutter(b.dataset.acfKey));
    fold.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path/></svg>';
    const dot = createButton('acf-gdot', (b) => onDotClick(b));
    const pin = createButton('acf-gpin', (b) => togglePin(b.dataset.acfKey));
    pin.innerHTML = PIN_ICON;
    box.append(pin, dot, fold); // 竖排时从上到下是 v、圆圈、图钉
    document.documentElement.append(box);
    return { box, fold, dot, pin };
  }

  function foldFromGutter(key) {
    const target = targets.find((t) => t.key === key);
    if (!target) return;
    const { el, prompt } = target;
    toggleBlock(key);
    // 内容开头已经滚出屏幕时，把折起来的那一行带回眼前
    const bar = !prompt && el.previousElementSibling;
    const shown = bar && bar.matches('.acf-bar') ? bar : el;
    const offset = shown.getBoundingClientRect().top - viewport().top - TOP_OFFSET;
    if (shown.isConnected && offset < 0) findScroller(shown).scrollTop += offset;
  }

  // 板块实际占的位置。有的网站表格外面是个拉满整屏的壳（负外边距加内边距），左边要按里面的内容算
  function contentRect({ el, body, lead }) {
    let r = el.getBoundingClientRect();
    // 清单上面的引导句算在一起
    if (lead?.isConnected && lead.getClientRects().length) {
      const a = lead.getBoundingClientRect();
      const left = Math.min(a.left, r.left);
      const right = Math.max(a.right, r.right);
      const top = Math.min(a.top, r.top);
      const bottom = Math.max(a.bottom, r.bottom);
      r = { left, right, top, bottom, width: right - left, height: bottom - top };
    }
    if (!body || body === el || !body.isConnected) return r;
    const b = body.getBoundingClientRect();
    const left = b.width ? Math.max(r.left, b.left) : r.left;
    return { left, right: r.right, top: r.top, bottom: r.bottom, width: r.right - left, height: r.height };
  }

  const paddedRight = new WeakSet(); // 右侧模式里让出了右边空位的折叠条

  function placeGutters() {
    const view = viewport();
    const floor = Math.min(view.top + view.height, composerFloor(view));
    const live = new Set();
    const boxes = targets.filter((t) => t.el.isConnected).map((t) => ({ el: t.el, rect: contentRect(t) }));
    const edgeRight = viewRight(view);
    for (const target of targets) {
      if (!target.el.isConnected) continue;
      const r = contentRect(target);
      if (r.height < 1 || r.bottom < view.top + TOP_OFFSET || r.top > floor - 26) continue;
      const mir = onRight() && !target.prompt; // 提问气泡的折叠键和提问行的按钮同一列，不跟着换边
      let item = gutters.get(target.key);
      if (!item) gutters.set(target.key, (item = createGutter()));
      const { box, fold, dot, pin } = item;
      live.add(target.key);

      const color = target.mark && marks.get(target.mark);
      fold.hidden = !target.fold;
      dot.hidden = !(color && settings.dot); // 板块只用图钉收；圆圈只给以前标过色的，好取消
      pin.hidden = !target.pin;
      // 够高就上下排，矮的左右排。
      // 带引导句的清单例外：键并排放在引导句那一行，图钉和别的图钉同一列（下面每一行是单条图钉的位置）。
      // 旁边放不下、引导句滚出去了时，才退回竖排
      const buttons = [fold, dot, pin].filter((b) => !b.hidden).length;
      let leadLine = 0;
      let listRow = false;
      if (target.list && target.lead?.isConnected && (mir ? edgeRight - r.right : r.left - view.left) >= 26 * buttons + 4) {
        leadLine = Math.min(target.lead.getBoundingClientRect().height, 28);
        const at = r.top + (leadLine - 24) / 2;
        listRow = at >= view.top + TOP_OFFSET;
      }
      const crowded = Boolean(target.list) && !listRow && !target.folded;
      const stacked = !listRow && (r.height >= 26 * buttons + 4 || (crowded && r.height >= 40));
      if (!pin.hidden) {
        const label = target.pinned ? T('取下图钉') : T('钉住：收起回复时保留');
        setAttr(pin, 'data-acf-key', target.pin);
        setAttr(pin, 'aria-pressed', String(Boolean(target.pinned)));
        setAttr(pin, 'title', label);
        setAttr(pin, 'aria-label', label);
      }
      if (!fold.hidden) {
        const label = target.prompt ? (target.folded ? T('展开提问') : T('折叠提问')) : target.folded ? T('展开这段') : T('收起这段');
        setAttr(fold, 'data-acf-key', target.key);
        setAttr(fold, 'title', label);
        setAttr(fold, 'aria-label', label);
        setAttr(fold, 'aria-expanded', String(!target.folded));
        // 提问气泡的折叠换个图标，和“收起整条回复”的 v 区分开
        setAttr(fold.querySelector('path'), 'd', target.prompt ? (target.folded ? UNFOLD_ICON : FOLD_ICON) : 'M3.5 6l4.5 4.5L12.5 6');
        fold.toggleAttribute('data-prompt', Boolean(target.prompt));
      }
      if (!dot.hidden) {
        setAttr(dot, 'data-acf-key', target.mark);
        if (color) setAttr(dot, 'data-mark', color);
        else dot.removeAttribute('data-mark');
        const hint = T('连点换色，隔会儿点取消');
        setAttr(dot, 'title', hint);
        setAttr(dot, 'aria-label', hint);
      }
      box.toggleAttribute('data-row', !stacked);
      box.toggleAttribute('data-list', listRow);
      box.toggleAttribute('data-mirror', mir);

      // 尺寸要在露出来的时候量，记下来：藏着的时候量出来是 0，会一会儿显一会儿藏
      const shape = `${fold.hidden}${dot.hidden}${pin.hidden}${stacked}${document.documentElement.hasAttribute('data-acf-nodot')}`;
      if (item.shape !== shape || !item.size?.[0]) {
        if (box.hidden) box.hidden = false;
        item.shape = shape;
        item.size = [box.offsetWidth, box.offsetHeight];
      }
      const [w, h] = item.size;
      // 提问的折叠键固定在 v 下面，气泡折成一行后也还在原位
      const offset = target.prompt ? 36 : listRow ? (leadLine - h) / 2 : stacked ? 2 : Math.max(0, (r.height - h) / 2);
      const end = target.prompt ? Math.max(r.bottom, r.top + offset + h) : r.bottom;
      // 往下读时贴着屏幕上沿跟着走，到板块末尾为止
      let top = Math.max(r.top + offset, view.top + TOP_OFFSET);
      if (stacked) top = Math.min(top, end - h);
      // 旁边放不下，或者会盖到并排的另一块内容上，就放进自己的角上（左侧模式在左上角，右侧模式在右上角）
      let beside;
      let fits;
      if (mir) {
        beside = r.right + (crowded ? 28 : listRow ? 5 : 4);
        if (crowded && beside + w > edgeRight - 2) beside = r.right + 4;
        fits = beside + w <= edgeRight - 2;
      } else {
        const room = crowded ? r.left - 24 - w - 4 : -1;
        beside = room >= 4 ? room : r.left - w - (listRow ? 5 : 4);
        fits = beside >= 4;
      }
      const outside =
        fits &&
        !boxes.some(
          ({ el, rect }) =>
            el !== target.el && !el.contains(target.el) && !target.el.contains(el) &&
            rect.left < beside + w && rect.right > beside && rect.top < top + h && rect.bottom > top
        );
      const left = outside ? beside : mir ? r.right - w - 2 : r.left + 2;
      box.toggleAttribute('data-inside', !outside);
      // 按钮只能放进折叠条里时，把条上的字往里让开
      if (target.folded && !target.prompt) {
        const bar = target.el;
        if (!outside && mir) {
          bar.style.removeProperty('padding-left');
          bar.style.setProperty('padding-right', `${w + 8}px`, 'important');
          paddedRight.add(bar);
        } else {
          if (paddedRight.delete(bar)) bar.style.removeProperty('padding-right');
          if (outside) bar.style.removeProperty('padding-left');
          else bar.style.setProperty('padding-left', `${w + 8}px`, 'important');
        }
      }
      // 按钮在板块外面时，深浅色跟页面走（浅色页面上的深色代码框）
      setAttr(box, 'data-theme', isDarkTheme(outside ? target.el.parentElement : target.el) ? 'dark' : 'light');
      const out = top < view.top || top > floor - 22 || top + h > floor || top + h > end + 8 || (target.quiet && overList !== target.key);
      if (box.hidden !== out) box.hidden = out;
      setStyle(box, 'left', `${Math.round(left)}px`);
      setStyle(box, 'top', `${Math.round(top)}px`);
    }
    for (const [key, item] of gutters) {
      if (live.has(key)) continue;
      item.box.remove();
      gutters.delete(key);
    }
  }

  // 停在清单上（或它左边放按钮的那一条）时，露出清单的按钮
  let overList = '';
  let overTimer = 0;
  function setOver(key) {
    clearTimeout(overTimer);
    overTimer = 0;
    if (key === overList) return;
    overList = key;
    placeGutters();
  }
  document.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return;
      const hit = targets.find((t) => {
        if (!t.quiet || !t.el.isConnected) return false;
        const r = contentRect(t);
        const inY = e.clientY >= r.top - 4 && e.clientY <= r.bottom + 4;
        return inY && (onRight() ? e.clientX >= r.left && e.clientX <= r.right + 120 : e.clientX >= r.left - 120 && e.clientX <= r.right);
      });
      if (hit) return setOver(hit.key);
      if (e.target instanceof Element && e.target.closest('.acf-gutter, #acf-palette')) {
        clearTimeout(overTimer);
        overTimer = 0;
      } else if (overList) overTimer ||= setTimeout(() => setOver(''), 300);
    },
    { capture: true, passive: true }
  );

  // 点一下折起来的提问就展开
  document.addEventListener('click', (e) => {
    if (!(e.target instanceof Element) || e.target.closest('a, button') || String(getSelection())) return;
    const bubble = e.target.closest('[data-acf-clamp]');
    const turn = bubble && turns.find((t) => t.el.contains(bubble));
    if (turn) toggleBlock(`${turn.key}|prompt`);
  });

  // ---------------------------------------------------------------- 导出标记的问答（Markdown）

  function toMarkdown(root) {
    const code = []; // 代码块先拿出去，整理空行时不动它
    const inner = (node) => [...node.childNodes].map(walk).join('');
    const walk = (node) => {
      if (node.nodeType === Node.TEXT_NODE) return node.nodeValue.replace(/\s+/g, ' ');
      if (node.nodeType !== Node.ELEMENT_NODE) return '';
      if (node.matches(CHECKBOX)) return isChecked(node) ? '[x] ' : '[ ] ';
      if (node.matches(SOURCE_BADGE)) return node.textContent.trim() ? ` [${node.textContent.trim()}] ` : '';
      if (node.matches(`${HIDDEN_TEXT}, button, textarea, form, ${OURS}`)) return '';
      if (site.skip && node.matches(site.skip)) return '';
      if (node.matches('.katex, .katex-display')) {
        const tex = node.querySelector('annotation[encoding="application/x-tex"]')?.textContent.trim();
        if (tex) return node.matches('.katex-display') ? `\n\n$$${tex}$$\n\n` : `$${tex}$`;
      }
      const tag = node.tagName;
      const editor = node.matches('[data-acf-card], .cm-editor') && codeEditorOf(node);
      if (tag === 'PRE' || editor) {
        const block = editor || node;
        const text = codeText(block);
        const language = codeLanguage(codeSource(block), editor ? node : null);
        const fence = text.includes('```') ? '````' : '```';
        code.push(`${fence}${language}\n${text}\n${fence}`);
        return `\n\n\u0000${code.length - 1}\u0000\n\n`;
      }
      if (tag === 'CODE') return `\`${node.textContent}\``;
      if (/^H[1-6]$/.test(tag)) return `\n\n${'#'.repeat(Math.min(6, Number(tag[1]) + 2))} ${inner(node).trim()}\n\n`;
      if (tag === 'BR') return '\n';
      if (tag === 'HR') return '\n\n---\n\n';
      if (tag === 'IMG') return /^https?:/.test(node.src) ? `![${node.alt}](${node.src})` : T('（图片）');
      if (/^(CANVAS|VIDEO|IFRAME)$/.test(tag)) return T('（图表或视频）');
      if (tag.toLowerCase() === 'svg') return '';
      if (tag === 'UL' || tag === 'OL') {
        const items = [...node.children].map((li, i) => {
          const mark = tag === 'OL' ? `${(node.start || 1) + i}. ` : '- ';
          return mark + walk(li).trim().replace(/\n\s*\n/g, '\n').replace(/\n/g, '\n   ');
        });
        return `\n\n${items.join('\n')}\n\n`;
      }
      if (tag === 'TABLE') {
        const rows = [...node.rows].map((row) =>
          [...row.cells].map((cell) => inner(cell).trim().replace(/\s*\n\s*/g, ' ').replace(/\|/g, '\\|'))
        );
        if (!rows.length) return '';
        rows.splice(1, 0, rows[0].map(() => '---'));
        return `\n\n${rows.map((cells) => `| ${cells.join(' | ')} |`).join('\n')}\n\n`;
      }
      const text = inner(node);
      if ((tag === 'STRONG' || tag === 'B') && text.trim()) return `**${text.trim()}**`;
      if ((tag === 'EM' || tag === 'I') && text.trim()) return `*${text.trim()}*`;
      if (tag === 'A') return /^https?:/.test(node.href) && text.trim() ? `[${text.trim()}](${node.href})` : text;
      if (tag === 'BLOCKQUOTE') return `\n\n${text.trim().replace(/\n{3,}/g, '\n\n').replace(/^/gm, '> ')}\n\n`;
      if (/^(P|DIV|SECTION|ARTICLE|FIGURE|LI)$/.test(tag)) return `\n\n${text}\n\n`;
      return text;
    };
    return walk(root)
      .replace(/^[ \t]+$/gm, '')
      .replace(/^ (?=\S)/gm, '')
      .replace(/[ \t]+$/gm, '')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/\u0000(\d+)\u0000/g, (_, i) => code[i])
      .trim();
  }

  // ---------------------------------------------------------------- 标记内容存一份
  // 消息会被网站卸载，别的对话也打不开 DOM。所以标记时把内容（含图片）清洗后存进扩展本地存储，取消标记就删。

  const KEEP_TAGS = new Set(
    'P H1 H2 H3 H4 H5 H6 UL OL LI TABLE THEAD TBODY TFOOT TR TH TD CAPTION BLOCKQUOTE STRONG B EM I U S DEL SUP SUB CODE FIGURE FIGCAPTION'.split(' ')
  );
  // 样式直接写在标签上：粘贴到别的软件时，<style> 常被丢掉
  const TAG_STYLE = {
    TABLE: 'border-collapse:collapse;margin:10px 0',
    TH: 'border:1px solid #c8c8cc;padding:5px 10px;text-align:left',
    TD: 'border:1px solid #c8c8cc;padding:5px 10px;vertical-align:top',
    BLOCKQUOTE: 'margin:10px 0;padding:2px 14px;border-left:3px solid #c8c8cc;color:#555',
  };
  const PRE_STYLE =
    'font-family:Menlo,Consolas,monospace;font-size:13px;line-height:1.55;white-space:pre-wrap;word-break:break-word;' +
    'background:#f5f6f8;color:#1d1d1f;padding:12px 14px;border-radius:8px;margin:10px 0';
  const IMAGE_EDGE = 1400;

  const readDataURL = (blob) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

  function drawImage(source, width, height, type) {
    const scale = Math.min(1, IMAGE_EDGE / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d');
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    if (type === 'image/png') {
      const png = canvas.toDataURL('image/png');
      if (png.length < 900000) return png;
    }
    context.globalCompositeOperation = 'destination-over';
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.88);
  }

  // 图片转成内嵌数据；拿不到时保留原链接（可能会过期）
  async function imageData(img) {
    const src = img.currentSrc || img.src;
    if (!src) return null;
    if (src.startsWith('data:') && src.length < 900000) return src;
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error(String(response.status));
      const blob = await response.blob();
      if (!blob.type.startsWith('image/')) throw new Error(blob.type);
      if (blob.type === 'image/svg+xml' || (blob.type === 'image/gif' && blob.size < 1500000)) return await readDataURL(blob);
      const bitmap = await createImageBitmap(blob);
      return drawImage(bitmap, bitmap.width, bitmap.height, blob.type);
    } catch {
      try {
        return drawImage(img, img.naturalWidth, img.naturalHeight, 'image/png');
      } catch {
        return /^https:/.test(src) ? src : null;
      }
    }
  }

  function svgData(svg) {
    const r = svg.getBoundingClientRect();
    const copy = svg.cloneNode(true);
    copy.querySelectorAll('script').forEach((el) => el.remove());
    if (r.width) {
      copy.setAttribute('width', String(Math.round(r.width)));
      copy.setAttribute('height', String(Math.round(r.height)));
    }
    const color = getComputedStyle(svg).color;
    copy.style.color = color;
    const text = new XMLSerializer().serializeToString(copy);
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
  }

  // 只留排版需要的标签和属性
  async function cleanHTML(root) {
    const doc = document.implementation.createHTMLDocument('');
    const box = doc.createElement('div');
    const pending = [];
    const add = (out, tag, style) => {
      const el = doc.createElement(tag);
      if (style) el.setAttribute('style', style);
      out.append(el);
      return el;
    };
    const picture = (out, src, alt) => {
      const img = add(out, 'img', 'max-width:100%;height:auto;margin:6px 0');
      if (alt) img.setAttribute('alt', alt);
      if (src) img.setAttribute('src', src);
      return img;
    };
    const code = (node, out) => {
      const source = codeSource(node);
      const pre = add(out, 'pre', PRE_STYLE);
      const base = getComputedStyle(source).color;
      let paint = source;
      while (paint && seeThrough(getComputedStyle(paint).backgroundColor)) paint = paint.parentElement;
      // 网页文件里还原语法高亮用；复制到别处时不用（深色主题的浅色字贴到白底上会看不见）
      pre.setAttribute('data-bg', paint ? getComputedStyle(paint).backgroundColor : '');
      pre.setAttribute('data-fg', base);
      let last = null;
      codeLines(source, (text, el) => {
        const color = getComputedStyle(el).color;
        if (last && last.color === color) {
          last.span.textContent += text;
          return;
        }
        const span = add(pre, 'span');
        if (color !== base) span.setAttribute('data-c', color);
        span.textContent = text;
        last = { color, span };
      });
    };
    const walk = (node, out) => {
      if (node.nodeType === Node.TEXT_NODE) return void out.append(node.nodeValue);
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      if (node.matches(CHECKBOX)) return void out.append(isChecked(node) ? '☑ ' : '☐ ');
      if (node.matches(SOURCE_BADGE)) return void (node.textContent.trim() && out.append(` [${node.textContent.trim()}] `));
      if (node.matches(`${HIDDEN_TEXT}, textarea, input, select, form, noscript, ${OURS}`)) return;
      if (site.skip && node.matches(site.skip)) return;
      // 按钮不要，但生成的图片常包在按钮里
      if (node.matches('button, [role="button"]') && !node.querySelector('img[data-acf-pic], canvas')) {
        const big = [...node.querySelectorAll('img')].some((img) => img.naturalWidth >= 256);
        if (!big) return;
      }
      if (node.matches('.katex, .katex-display, mjx-container')) {
        const math = node.querySelector('math');
        if (math) {
          const copy = doc.importNode(math, true);
          copy.querySelectorAll('script, style, iframe, object, embed, link, meta, base, form').forEach((el) => el.remove());
          for (const el of [copy, ...copy.querySelectorAll('*')]) {
            for (const { name } of [...el.attributes]) if (/^on|href|style/i.test(name)) el.removeAttribute(name);
          }
          if (node.matches('.katex-display, mjx-container[display="true"]')) copy.setAttribute('display', 'block');
          return void out.append(copy);
        }
      }
      const tag = node.tagName;
      const editor = node.matches('[data-acf-card], .cm-editor') && codeEditorOf(node);
      if (tag === 'PRE' || editor) return code(editor || node, out);
      if (tag === 'BR') return void add(out, 'br');
      if (tag === 'HR') return void add(out, 'hr');
      if (tag === 'IMG') {
        const r = node.getBoundingClientRect();
        if (Math.max(r.width, node.naturalWidth) < 48 && Math.max(r.height, node.naturalHeight) < 48) return;
        const img = picture(out, '', node.getAttribute('alt'));
        pending.push(imageData(node).then((src) => (src ? img.setAttribute('src', src) : img.replaceWith(T('（图片）')))));
        return;
      }
      if (tag.toLowerCase() === 'svg') {
        if (node.getBoundingClientRect().width >= 64) picture(out, svgData(node), T('图表'));
        return;
      }
      if (tag === 'CANVAS') {
        try {
          picture(out, drawImage(node, node.width, node.height, 'image/png'), T('图表'));
        } catch {
          add(out, 'p').textContent = T('（图表）');
        }
        return;
      }
      if (/^(VIDEO|AUDIO|IFRAME)$/.test(tag)) return void (add(out, 'p').textContent = T('（视频或嵌入内容）'));
      let target = out;
      if (tag === 'A') {
        if (/^https?:/.test(node.href)) {
          target = add(out, 'a');
          target.setAttribute('href', node.href);
        }
      } else if (KEEP_TAGS.has(tag)) {
        const boxed = tag === 'LI' && node.querySelector(CHECKBOX);
        target = add(out, tag.toLowerCase(), boxed ? 'list-style:none' : TAG_STYLE[tag]);
        for (const name of ['colspan', 'rowspan', 'start']) {
          if (node.hasAttribute(name)) target.setAttribute(name, node.getAttribute(name));
        }
      } else if (!/^(SPAN|FONT|LABEL|MARK|SMALL|ABBR|TIME)$/.test(tag)) {
        target = add(out, 'div');
      }
      for (const child of node.childNodes) walk(child, target);
      if (target !== out && target.tagName === 'DIV' && !target.textContent.trim() && !target.querySelector('img, math, br, hr')) {
        // 图片还没取到时 img 已经在里面，这里删掉的是空壳
        target.remove();
      }
    };
    walk(root, box);
    await Promise.all(pending);
    return box.innerHTML;
  }

  const signatureOf = (nodes) =>
    nodes
      .map((n) => {
        const checked = [...n.querySelectorAll(CHECKBOX)].filter(isChecked).length;
        return `${n.textContent.length}.${n.querySelectorAll('img').length}.${n.matches('img') ? n.src.length : ''}${checked ? `.${checked}` : ''}`;
      })
      .join(',');

  const blockNodes = (block) => (block.lead ? [block.lead, block.el] : [block.el]);
  const contentNodes = ({ turn, block }) =>
    block ? blockNodes(block) : turn.replies.filter((r) => !r.matches('button, [role="button"], summary'));

  async function takeSnap(item) {
    const id = location.hostname + item.key;
    const nodes = contentNodes(item);
    if (!nodes.length) return;
    const sig = signatureOf(nodes);
    const bubble = findBubble(item.turn.el);
    const prompt = (bubble.innerText || bubble.textContent).trim();
    const md = nodes.map(toMarkdown).filter(Boolean).join('\n\n');
    snapSigs.set(id, sig);
    const parts = await Promise.all(nodes.map(cleanHTML));
    const snap = { sig, md, h: parts.join(''), q: prompt.slice(0, item.block ? 200 : 20000), t: Date.now() };
    if (!item.block) snap.p = await cleanHTML(item.turn.el);
    // 取图的时候可能已经取消标记了
    if (!allMarks.has(id)) return void snapSigs.delete(id);
    try {
      await storage?.set({ [SNAP_PREFIX + id]: snap });
    } catch {
      snapSigs.delete(id); // 存不下或扩展刚重新加载
    }
  }

  // 内容停止变化后再存，免得回复生成途中反复存
  const waitingSnaps = new Map(); // id -> { sig, timer }
  function recordSnaps() {
    for (const item of mountedMarks()) {
      const id = location.hostname + item.key;
      const nodes = contentNodes(item);
      if (!nodes.length) continue;
      const sig = signatureOf(nodes);
      const waiting = waitingSnaps.get(id);
      if (snapSigs.get(id) === sig || waiting?.sig === sig) continue;
      clearTimeout(waiting?.timer);
      const fresh = !snapSigs.has(id) && !waiting;
      const timer = setTimeout(() => {
        waitingSnaps.delete(id);
        const now = mountedMarks().find((m) => m.key === item.key);
        if (now) takeSnap(now);
      }, fresh ? 300 : 1500);
      waitingSnaps.set(id, { sig, timer });
    }
  }

  // ---------------------------------------------------------------- 导出

  // 把清单里每一条存下的内容读出来；页面上看得到的先按现状重存一遍
  async function loadSnaps(items) {
    for (const item of mountedMarks()) {
      const id = location.hostname + item.key;
      if (items.some((i) => i.markId === id) && snapSigs.get(id) !== signatureOf(contentNodes(item))) await takeSnap(item);
    }
    await refreshPinSnaps();
    const names = items.flatMap((i) => [i.markId && SNAP_PREFIX + i.markId, i.pinId && PINSNAP_PREFIX + i.pinId].filter(Boolean));
    const saved = (await storage?.get(names)) || {};
    return items.map((i) => ({ ...i, snap: i.todo ? i.snap : saved[SNAP_PREFIX + i.markId] || saved[PINSNAP_PREFIX + i.pinId] }));
  }

  // ---------------------------------------------------------------- 清单里的跳转

  const passes = (item, filter) => !filter || (filter === 'pin' ? item.pinned : filter === 'todo' ? item.todo : item.color === filter);

  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    if (tag === 'button') el.type = 'button';
    return el;
  }

  const pinMark = () => {
    const mark = make('span', 'acf-pinmark');
    mark.innerHTML = PIN_ICON;
    return mark;
  };

  // 收藏里点了提问清单：带到那条提问，面板也亮出来
  async function showTodo(turnKey, jump) {
    releaseHold();
    if (jump && indexOfKey(turnKey) >= 0) await jumpTo(turnKey);
    globalThis.ACF_TODO?.show(turnKey);
  }

  // 收藏库是插件自己的页面，网页里打不开，请后台开
  function openLibrary() {
    try {
      globalThis.chrome.runtime.sendMessage({ type: 'open-library' });
    } catch {
      say(T('请刷新后再试'));
    }
  }

  // 跳到提问之后，板块标记再往下对准那一块
  function revealBlock(key) {
    const id = blockIdOf(key);
    if (!id) return;
    const turnKey = turnKeyOf(key);
    if (collapsed.has(turnKey)) toggle(turnKey);
    const turn = turns.find((t) => t.key === turnKey);
    const block = turn && blocksOf(turn).find((b) => b.id === id);
    if (!block) return;
    const folded = foldedBlocks.has(`${turnKey}|${id}`);
    const shown = folded ? block.el.previousElementSibling || block.el : block.el;
    scrollToTurn(!folded && block.lead ? block.lead : shown);
    shown.setAttribute('data-acf-flash', '');
    setTimeout(() => shown.removeAttribute('data-acf-flash'), 1600);
  }

  async function goToMark(key) {
    const turnKey = turnKeyOf(key);
    if (indexOfKey(turnKey) < 0) return seekMark(key);
    await jumpTo(turnKey);
    if (turns.some((t) => t.key === turnKey)) revealBlock(key);
  }

  function takePendingJump(jump) {
    if (!jump || jump.host !== location.hostname || !jump.key.startsWith(`${location.pathname}|`)) return;
    if (Date.now() - jump.t > 60000) return;
    storage.remove('pendingJump');
    if (!jump.key.includes('|~')) return void seekMark(jump.key);
    seekMark(jump.key, SHARED.turnKeyOfPin(jump.key), () => revealPin(jump.key));
  }

  // 目标可能还没渲染（刚打开页面，或长对话只加载附近的消息）：等一等，再往上翻着找
  async function seekMark(mark, key = turnKeyOf(mark), reveal = () => revealBlock(mark)) {
    const token = ++seekToken;
    const find = () => turns.find((t) => t.key === key);
    const waiting = () => token === seekToken;
    for (let n = 0; n < 50 && waiting() && !find(); n++) {
      await sleep(200);
      sync();
      if (turns.length && n >= 5) break;
    }
    await sleep(600); // 网站打开对话后常会自己滚到底，等它滚完
    let turn = find();
    if (!turn && turns.length && site.virtual) {
      const area = findScroller(turns[0].el);
      for (let n = 0; n < 400 && waiting() && !turn; n++) {
        const before = area.scrollTop;
        area.scrollBy({ top: -area.clientHeight * 0.8, behavior: 'instant' });
        await sleep(130);
        sync();
        turn = find();
        if (turn || Math.abs(area.scrollTop - before) >= 2) continue;
        const height = area.scrollHeight;
        for (let w = 0; w < 25 && area.scrollHeight === height && waiting(); w++) await sleep(120);
        sync();
        turn = find();
        if (!turn && area.scrollHeight === height) break;
      }
    }
    if (!turn || !waiting()) return;
    pinnedKey = key;
    scrollToTurn(turn.el);
    updateCurrent();
    reveal();
  }

  // ---------------------------------------------------------------- 只看图钉：钉住的内容单独成页，不带提问
  // 用钉住时存下的副本来排版，长对话里没载入的部分也不会漏，也不动网页本身的内容。

  const pinSigs = new Map(); // 网站名 + 图钉 key -> 已存内容的指纹
  const pinStash = new Map(); // 图钉 key -> 刚取下的内容副本
  const pinWaiting = new Map(); // id -> { sig, timer }
  const pinTurnKey = (key) => key.slice(0, key.lastIndexOf('|~'));
  const pinsHere = () => [...pins].filter((key) => key.startsWith(`${location.pathname}|`));
  const pinnedUnits = () => turns.flatMap((turn) => pinnedIn(turn));

  // 一串元素存成图文和纯文本；单独的列表项补上外面的列表，序号照原样
  async function contentOf(nodes) {
    const groups = [];
    for (const el of nodes) {
      const list = el.localName === 'li' ? el.parentElement : null;
      const last = groups[groups.length - 1];
      if (list && last?.list === list) last.items.push(el);
      else groups.push({ list, items: [el] });
    }
    const parts = await Promise.all(
      groups.map(async ({ list, items }) => {
        const html = (await Promise.all(items.map(cleanHTML))).join('');
        const text = items.map(toMarkdown);
        if (!list) return { h: html, md: text.join('\n\n') };
        const number = list.localName === 'ol' ? list.start + [...list.children].filter((c) => c.localName === 'li').indexOf(items[0]) : 0;
        return {
          h: number ? `<ol start="${number}">${html}</ol>` : `<ul>${html}</ul>`,
          md: text.map((line, i) => `${number ? `${number + i}.` : '-'} ${line.replace(/\n/g, '\n   ')}`).join('\n'),
        };
      })
    );
    return { h: parts.map((p) => p.h).join(''), md: parts.map((p) => p.md).filter(Boolean).join('\n\n') };
  }

  // 回复里的一个元素排在这条提问的第几处
  function placeOf(turn, el) {
    const r = turn.replies.findIndex((reply) => reply.contains(el));
    return Math.max(0, r) * 100000 + (r < 0 ? 0 : [...turn.replies[r].querySelectorAll('*')].indexOf(el));
  }

  async function takePinSnap(unit) {
    const { turn, key, block, range } = unit;
    const nodes = pinNodes(unit);
    const el = nodes[0];
    const id = location.hostname + key;
    const sig = signatureOf(nodes);
    pinSigs.set(id, sig);
    const place = placeOf(turn, el);
    const order = indexOfKey(turn.key);
    const { h, md } = await contentOf(nodes);
    if (!pins.has(key)) return void pinSigs.delete(id); // 取图的时候已经取下了
    const prompt = (turn.text || T('（图片或附件）')).slice(0, 80);
    const snap = {
      sig, h, md, p: place, o: order, t: Date.now(),
      s: block ? blockSummary(block) : textOf(el, 80),
      c: chatTitle(),
      u: location.origin + location.pathname + location.search,
      q: prompt,
      k: block ? block.label : range ? '选段' : '',
    };
    pinInfo.set(id, SHARED.infoOf(snap));
    try {
      await storage?.set({ [PINSNAP_PREFIX + id]: snap });
    } catch {
      pinSigs.delete(id);
    }
  }

  // 网页标题还是网站名、或刚换对话时，不记
  function chatTitle() {
    const title = document.title.trim().slice(0, 80);
    return Date.now() - pathChangedAt < 2000 || title === site.name ? '' : title;
  }

  function recordPinSnaps() {
    for (const unit of pinnedUnits()) {
      const id = location.hostname + unit.key;
      const sig = signatureOf(pinNodes(unit));
      const waiting = pinWaiting.get(id);
      const untitled = pinInfo.get(id)?.c === '' && Boolean(chatTitle()); // 有标题了就补上
      if ((pinSigs.get(id) === sig && !untitled) || waiting?.sig === sig) continue;
      clearTimeout(waiting?.timer);
      const timer = setTimeout(
        () => {
          pinWaiting.delete(id);
          const now = pinnedUnits().find((u) => u.key === unit.key);
          if (now) takePinSnap(now);
        },
        !pinSigs.has(id) && !waiting ? 100 : 1500
      );
      pinWaiting.set(id, { sig, timer });
    }
  }

  // 本对话钉住的内容，按对话里的先后排
  // 页面上看得到的先按现状存一遍
  async function refreshPinSnaps() {
    for (const unit of pinnedUnits()) {
      const id = location.hostname + unit.key;
      if (pinSigs.get(id) !== signatureOf(pinNodes(unit))) await takePinSnap(unit);
    }
  }

  async function pinItems() {
    await refreshPinSnaps();
    const keys = pinsHere();
    const saved = (await storage?.get(keys.map((key) => PINSNAP_PREFIX + location.hostname + key))) || {};
    return keys
      .map((key) => {
        const snap = saved[PINSNAP_PREFIX + location.hostname + key];
        const turnKey = pinTurnKey(key);
        const at = indexOfKey(turnKey);
        return { key, turnKey, snap, order: at >= 0 ? at : (snap?.o ?? -1) };
      })
      .sort((a, b) => a.order - b.order || (a.snap?.p ?? 0) - (b.snap?.p ?? 0));
  }

  const pinView = make('div');
  pinView.id = 'acf-pinview';
  pinView.hidden = true;
  pinView.tabIndex = -1;
  pinView.setAttribute('role', 'region');
  pinView.setAttribute('aria-label', T('只看图钉'));
  document.documentElement.append(pinView);
  let pinViewPath = '';
  let pinViewSignature = '';
  let pinViewItems = [];
  let pinViewRound = 0;
  let pinViewNotice = '';

  function togglePinView() {
    if (!pinView.hidden) return closePinView();
    if (!pinsHere().length) return say(T('还没有钉住任何内容'));
    closePalette();
    hideCard();
    document.activeElement?.blur?.();
    pinViewPath = location.pathname;
    pinViewSignature = pinViewNotice = '';
    pinViewItems = [];
    pinView.replaceChildren();
    pinView.scrollTop = 0;
    pinView.hidden = false;
    document.documentElement.setAttribute('data-acf-pinview', '');
    sync();
    pinView.focus({ preventScroll: true });
  }

  function closePinView() {
    if (pinView.hidden) return;
    pinView.hidden = true;
    pinView.replaceChildren();
    document.documentElement.removeAttribute('data-acf-pinview');
    schedule();
  }

  // 盖住对话区，输入框和左边的导航条留在外面
  function placePinView() {
    const view = viewport();
    const element = scroller && scroller !== document.scrollingElement;
    const left = element ? view.left : view.left || 0;
    const width = element ? scroller.clientWidth : document.documentElement.clientWidth - left;
    const top = Math.max(view.top, 0);
    let bottom = Math.min(view.bottom, innerHeight);
    const composer = lastComposer();
    const composerTop = composer ? composer.getBoundingClientRect().top : 0;
    if (composerTop > top + 200 && composerTop < bottom) bottom = composerTop - 20;
    setStyle(pinView, 'left', `${Math.round(left)}px`);
    setStyle(pinView, 'top', `${Math.round(top)}px`);
    setStyle(pinView, 'width', `${Math.round(width)}px`);
    setStyle(pinView, 'height', `${Math.round(bottom - top)}px`);
    // 取对话区本身的底色，不是提问气泡的
    const area = element ? scroller : document.body;
    const around = area.firstElementChild || area;
    const dark = isDarkTheme(around);
    setAttr(pinView, 'data-theme', dark ? 'dark' : 'light');
    // 底色跟网页一致，正文宽度跟对话栏一致
    const background = backgroundBehind(around) || (dark ? '#212121' : '#fff');
    const column = Math.round((columnEl?.isConnected && columnEl.getBoundingClientRect().width) || 760);
    if (pinView.dataset.paint === `${background}|${column}`) return;
    pinView.dataset.paint = `${background}|${column}`;
    pinView.style.backgroundColor = background;
    pinView.style.setProperty('--acf-column', `${column}px`);
  }

  async function renderPinView() {
    if (pinView.hidden) return;
    if (location.pathname !== pinViewPath || !settings.pin) return closePinView();
    placePinView();
    const round = ++pinViewRound;
    const items = await pinItems();
    if (round !== pinViewRound || pinView.hidden) return;
    const signature = JSON.stringify([pinViewNotice, items.map((i) => [i.key, i.snap?.sig, pinName(i.key)])]);
    if (signature === pinViewSignature) return;
    pinViewSignature = signature;
    pinViewItems = items;
    const head = make('div', 'acf-pv-head');
    head.append(make('strong', '', T('只看图钉')), make('span', 'acf-pv-count', T('{0} 条', items.length)));
    const button = (label, className, onClick) => {
      const btn = createButton(className, onClick);
      btn.textContent = label;
      head.append(btn);
    };
    if (items.some((i) => i.snap)) head.append(exportMenu(copyPins, downloadPins));
    button(T('收藏库'), 'acf-pv-library', openLibrary);
    button(T('退出查看'), 'acf-pv-close', closePinView);
    const body = make('div', 'acf-pv-list');
    let last = null;
    for (const item of items) {
      const row = make('div', 'acf-pv-item');
      row.dataset.turn = item.turnKey;
      if (last !== null && item.turnKey !== last) row.setAttribute('data-next', '');
      last = item.turnKey;
      const tools = make('div', 'acf-pv-tools');
      const off = createButton('acf-pv-pin', () => togglePin(item.key));
      off.innerHTML = PIN_ICON;
      off.title = T('取下图钉');
      off.setAttribute('aria-label', T('取下图钉'));
      const back = createButton('acf-pv-back', () => goToPin(item.key));
      back.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11L11.5 4.5M6 4h6v6"/></svg>';
      back.title = T('回到原文');
      back.setAttribute('aria-label', T('回到原文'));
      tools.append(off, back);
      const content = make('div', 'acf-pv-body');
      if (item.snap) {
        content.innerHTML = colorCode(item.snap.h);
        for (const link of content.querySelectorAll('a[href]')) {
          link.target = '_blank';
          link.rel = 'noreferrer';
        }
      } else {
        content.append(make('p', 'acf-pv-missing', T('还没载入过，点左边箭头回到原文一次')));
      }
      if (pinName(item.key)) content.prepend(make('div', 'acf-pv-name', pinName(item.key)));
      row.append(tools, content);
      body.append(row);
    }
    if (!items.length) body.append(make('p', 'acf-pv-missing', T('还没有钉住任何内容')));
    const column = make('div', 'acf-pv-column');
    column.append(head);
    if (pinViewNotice) column.append(make('p', 'acf-pv-notice', pinViewNotice));
    column.append(body);
    const at = pinView.scrollTop;
    pinView.replaceChildren(column);
    pinView.scrollTop = at;
  }

  // 同一条回复里的紧挨着，不同回复之间画一道线
  function pinsHTML(items, colored) {
    return items
      .filter((i) => i.snap)
      .map((item, n, all) => {
        const rule = n && all[n - 1].turnKey !== item.turnKey ? '<hr style="border:0;border-top:1px solid #e3e3e8;margin:18px 0">' : '';
        const name = pinName(item.key) ? `<p><strong>${SHARED.escapeHTML(pinName(item.key))}</strong></p>` : '';
        return `${rule}<div>${name}${colored ? colorCode(item.snap.h) : item.snap.h}</div>`;
      })
      .join('');
  }

  const pinHeading = () => document.title.trim() || T('本对话图钉');

  function sayPins(notice) {
    pinViewNotice = notice;
    renderPinView();
  }

  function copyPins() {
    const items = pinViewItems;
    const blob = (type, text) => new Blob([text], { type });
    navigator.clipboard
      .write([
        new ClipboardItem({
          'text/html': blob('text/html', pinsHTML(items, false)),
          'text/plain': blob('text/plain', `${items.filter((i) => i.snap).map((i) => i.snap.md).join('\n\n')}\n`),
        }),
      ])
      .then(() => sayPins(T('已复制')))
      .catch(() => sayPins(T('复制失败')));
  }

  function downloadPins() {
    saveFile(webPage(pinHeading(), pinsHTML(pinViewItems, true)), T('图钉'));
    sayPins(T('已下载'));
  }

  // 滚到 el 并闪一下；折起来的板块指它那一行
  function flashAt(el, ...rest) {
    const visible = (node) => (node.hasAttribute('data-acf-fblock') && node.previousElementSibling) || node;
    scrollToTurn(visible(el));
    for (const shown of [el, ...rest].map(visible)) {
      shown.setAttribute('data-acf-flash', '');
      setTimeout(() => shown.removeAttribute('data-acf-flash'), 1600);
    }
  }

  function revealPin(key) {
    sync();
    const unit = pinnedUnits().find((u) => u.key === key);
    if (unit) flashAt(...pinNodes(unit));
  }

  async function goToPin(key) {
    closePinView();
    const turnKey = pinTurnKey(key);
    if (indexOfKey(turnKey) < 0) return seekMark(key, turnKey, () => revealPin(key));
    await jumpTo(turnKey);
    if (turns.some((t) => t.key === turnKey)) revealPin(key);
  }

  document.addEventListener('keydown', (e) => e.key === 'Escape' && closePinView(), true);

  // ---------------------------------------------------------------- 回复目录：长回复按小标题跳转
  // 小标题用回复自带的（标题，没有标题时用单独成行的粗体），加上自己钉的图钉。不另外起名。

  const toc = make('nav');
  toc.id = 'acf-toc';
  toc.hidden = true;
  toc.setAttribute('aria-label', T('回复目录'));
  document.documentElement.append(toc);
  const BOLD_LINE = 40; // 粗体单独成行、不超过这么长才算小标题
  let tocCache = new Map(); // 轮次 key -> 目录，每次同步重算
  let tocEntries = [];
  let tocSignature = '';

  function boldLine(el) {
    const text = el.textContent.trim();
    if (!text || text.length > BOLD_LINE) return '';
    const strong = el.querySelector(':scope > strong, :scope > b');
    if (!strong?.textContent.trim()) return '';
    // 粗体之外只许有序号和标点
    const rest = text.replace(strong.textContent.trim(), '').replace(/[\s\d一二三四五六七八九十第步、.．。:：()（）【】[\]-]/g, '');
    return rest ? '' : text;
  }

  // 只给屏幕阅读器念的标题（“ChatGPT 说：”这种）：页面上看不见
  function unseen(el) {
    if (el.closest(HIDDEN_TEXT)) return true;
    return [el, el.parentElement].some((node) => {
      const r = node.getBoundingClientRect();
      return node.getClientRects().length > 0 && r.width <= 2 && r.height <= 2;
    });
  }

  function outlineOf(turn) {
    let list = tocCache.get(turn.key);
    if (list) return list;
    tocCache.set(turn.key, (list = []));
    const blocks = blocksOf(turn);
    const outside = (el) => el.closest(OURS) || (site.skip && el.closest(site.skip)) || unseen(el) || insideBlock(blocks, el);
    const replies = textReplies(turn);
    const collect = (selector, read) => {
      for (const reply of replies) {
        for (const el of reply.querySelectorAll(selector)) {
          if (outside(el) || !el.textContent.trim()) continue;
          const found = read(el);
          if (found) list.push({ el, ...found });
        }
      }
    };
    collect('h1, h2, h3, h4, h5, h6', (el) => ({ title: textOf(el, 60), rank: Number(el.localName[1]) }));
    if (list.length < 2) {
      list.length = 0;
      collect('h1, h2, h3, h4, h5, h6, p', (el) => {
        if (el.localName !== 'p') return { title: textOf(el, 60), rank: 1 };
        const title = boldLine(el);
        return title && { title, rank: 2 };
      });
    }
    for (const unit of pinnedIn(turn)) {
      const name = pinName(unit.key);
      const same = list.find((e) => e.el === unit.el);
      // 钉内容不等于加小标题：只有起过名的才进目录，本来就是小标题的标个图钉
      if (same) {
        same.pinned = true;
        same.title = name || same.title;
      } else if (name) {
        list.push({ el: unit.el, pinned: true, title: name });
      }
    }
    list.sort((a, b) => (follows(a.el, b.el) ? 1 : -1));
    // 缩进：标题按级别，钉的东西缩在它前面那个标题下面
    const top = Math.min(...list.filter((e) => e.rank).map((e) => e.rank));
    let above = -1;
    for (const entry of list) {
      if (entry.rank) entry.level = above = Math.min(2, entry.rank - top);
      else entry.level = Math.min(2, above + 1);
    }
    return list;
  }

  // 正在读的那条回复；够长才给目录
  function longReplyTurn(view) {
    const line = view.top + view.height * 0.4;
    for (let i = turns.length - 1; i >= 0; i--) {
      const turn = turns[i];
      const boxes = textReplies(turn)
        .filter((r) => r.isConnected && r.getClientRects().length)
        .map((r) => r.getBoundingClientRect());
      if (!boxes.length) continue;
      const top = Math.min(...boxes.map((r) => r.top));
      if (top > line) continue;
      const bottom = Math.max(...boxes.map((r) => r.bottom));
      const long = bottom - top > view.height * 1.2 && bottom > view.top + TOP_OFFSET;
      return long && !collapsed.has(turn.key) ? turn : null;
    }
    return null;
  }

  // 回复正文实际到的右边界（回复的外框常常拉满整屏，不能拿来量）
  function contentRight(turn) {
    let edge = 0;
    for (const reply of textReplies(turn)) {
      for (const el of reply.querySelectorAll('p, li, pre, table, h1, h2, h3, h4, blockquote, .cm-editor')) {
        edge = Math.max(edge, el.getBoundingClientRect().right);
      }
    }
    return edge;
  }

  function renderToc() {
    const view = viewport();
    const turn = settings.toc && pinView.hidden && !loading ? longReplyTurn(view) : null;
    // 这条的小标题已经在右上角展开着，右侧短线就不用了
    const color = turn && marks.get(turn.key);
    const kept = color && settings.dot && passes({ color }, shelfFilter) && shelf.get(turn.key);
    const list = turn && !(kept && !kept.f) ? outlineOf(turn) : [];
    if (list.length < 2) {
      if (!toc.hidden) toc.hidden = true;
      tocEntries = [];
      return;
    }
    tocEntries = list;
    const signature = JSON.stringify([turn.key, settings.dot, color || '', list.map((e) => [e.title, e.level, e.pinned])]);
    if (signature !== tocSignature) {
      tocSignature = signature;
      const keep = createButton('acf-toc-keep', () => keepOutline(turn.key));
      keep.dataset.color = color || 'red';
      keep.append(make('i'));
      keep.title = color ? T('小标题放到右上角') : T('标红，连小标题放到右上角');
      keep.setAttribute('aria-label', keep.title);
      toc.replaceChildren(
        ...(settings.dot ? [keep] : []),
        ...list.map((entry, i) => {
          const item = createButton('acf-toc-item', () => {
            const target = tocEntries[i]?.el;
            if (!target?.isConnected) return;
            releaseHold();
            flashAt(target);
          });
          item.dataset.level = entry.level;
          item.setAttribute('aria-label', entry.title);
          if (entry.pinned) item.setAttribute('data-pinned', '');
          const label = make('span', '', entry.title);
          if (entry.pinned) label.prepend(pinMark());
          item.append(label, make('i'));
          return item;
        })
      );
    }
    if (toc.hidden) toc.hidden = false;
    setAttr(toc, 'data-theme', rail.getAttribute('data-theme') || (isDarkTheme(list[0].el) ? 'dark' : 'light'));
    const right = viewRight(view);
    // 刻度条在右边时，目录换到左边
    const atLeft = onRight();
    // 窄窗口里正文快顶到边上时，目录收窄贴边
    list.edgeRight ??= contentRight(turn);
    list.edgeLeft ??= replyLeft(turn);
    const tight = atLeft ? list.edgeLeft - view.left < 34 : right - Math.min(list.edgeRight, right) < 34;
    toc.toggleAttribute('data-tight', tight);
    if (atLeft) {
      setStyle(toc, 'right', '');
      setStyle(toc, 'left', `${Math.round(Math.max(0, view.left) + (tight ? 1 : 6))}px`);
    } else {
      setStyle(toc, 'left', '');
      setStyle(toc, 'right', `${Math.round(Math.max(0, document.documentElement.clientWidth - right) + (tight ? 1 : 6))}px`);
    }
    setStyle(toc, 'top', `${Math.round(view.top + view.height / 2)}px`);
    setStyle(toc, 'maxHeight', `${Math.round(view.height * 0.7)}px`);
    let current = 0;
    list.forEach((entry, i) => {
      if (entry.el.isConnected && entry.el.getBoundingClientRect().top <= view.top + TOP_OFFSET + 40) current = i;
    });
    toc.querySelectorAll('.acf-toc-item').forEach((item, i) => item.classList.toggle('acf-current', i === current));
  }

  // ---------------------------------------------------------------- 右上角：本对话的图钉和彩点
  // 一行一条，可按图钉、颜色筛选，可导出；从回复目录点圆点放上来的，下面带小标题。
  // 存着字，回复没载入时也能看、能点。

  const shelf = new Map(); // 带小标题的提问：轮次 key -> { t: 时间, q: 提问开头, h: [[标题, 缩进, 钉过]], f: 收起 }
  const shelfBox = make('div');
  shelfBox.id = 'acf-shelf';
  shelfBox.hidden = true;
  const shelfCard = make('div', 'acf-shelf-card');
  const shelfTop = make('div', 'acf-shelf-top');
  const shelfChips = make('div', 'acf-shelf-chips');
  const shelfList = make('div', 'acf-shelf-body');
  shelfTop.append(make('strong', '', T('本对话')), exportMenu(() => copyChat(), () => saveChat()));
  shelfCard.append(shelfTop, shelfChips, shelfList);
  shelfBox.append(shelfCard);
  document.documentElement.append(shelfBox);
  let shelfSignature = '';
  let shelfFilter = ''; // 空 = 全部；'pin' = 图钉；颜色名 = 那个颜色
  let shelfPath = '';
  let shelfItems = []; // 现在列着的，导出的就是这些

  const outlineData = (turn, old) => ({
    t: old?.t || Date.now(),
    q: (turn.text || T('（图片或附件）')).slice(0, 40),
    h: outlineOf(turn).map((e) => [e.title, e.level, e.pinned ? 1 : 0]),
    ...(old?.f && { f: 1 }),
  });

  function writeOutline(key, data) {
    if (data) shelf.set(key, data);
    else shelf.delete(key);
    try {
      if (data) storage?.set({ [TOC_PREFIX + key]: data });
      else storage?.remove(TOC_PREFIX + key);
    } catch {
      // 扩展刚被重新加载、网页还没刷新
    }
    renderShelf();
    renderToc();
  }

  // 回复目录里点“标红”：这条提问连小标题放到右上角。已经标过色的，颜色不变
  function keepOutline(key) {
    if (orphaned()) return sayStale();
    const turn = turns.find((t) => t.key === key);
    if (!turn) return;
    const marked = marks.has(key);
    const before = shelf.get(key) || null;
    const data = outlineData(turn, before);
    delete data.f;
    const apply = () => {
      writeOutline(key, data);
      if (!marks.has(key)) setMark(key, 'red');
      else sync();
    };
    shelfFilter = ''; // 免得刚放上去就被筛掉
    apply();
    remember(() => {
      if (!marked) setMark(key, '');
      writeOutline(key, before);
    }, apply);
  }

  // 点小标题（或提问）跳过去；提问没载入时先翻到它
  async function openOutline(key, index, title) {
    const reveal = () => {
      if (index === undefined) return;
      if (collapsed.has(key)) toggle(key);
      sync();
      const turn = turns.find((t) => t.key === key);
      const list = turn ? outlineOf(turn) : [];
      const entry = list[index]?.title === title ? list[index] : list.find((e) => e.title === title);
      if (entry) flashAt(entry.el);
    };
    releaseHold();
    if (indexOfKey(key) < 0) return seekMark(key, key, reveal);
    // 已经在页面上的小标题直接过去，不先绕到提问
    if (index === undefined || !turns.some((t) => t.key === key)) await jumpTo(key);
    if (turns.some((t) => t.key === key)) reveal();
  }

  // 本对话标过色、钉过图钉的内容，按对话里的先后排
  function chatItems() {
    if (!pinView.hidden || !turns.length) return [];
    const here = `${location.hostname}${location.pathname}|`;
    const only = (map, on) => new Map(on ? [...map].filter(([id]) => id.startsWith(here)) : []);
    const todos = only(globalThis.ACF_TODO?.entries() || new Map(), settings.todo !== false);
    const items = SHARED.buildItems(only(allMarks, settings.dot), notes, only(pinData, settings.pin), pinInfo, true, todos);
    for (const item of items) {
      const { turnKey } = item;
      const at = indexOfKey(turnKey);
      if (item.todo) {
        // 提问清单：排在它那条问答后面；字已经拼好了
        item.key = `todo:${turnKey}`;
        item.order = at >= 0 ? at : site.virtual ? (item.order ?? -1) : -1;
        item.place = -0.5;
        continue;
      }
      const turn = turns.find((t) => t.key === turnKey);
      const blockId = item.markKey && blockIdOf(item.markKey);
      item.key = item.markKey || item.pinKey;
      item.order = at >= 0 ? at : site.virtual ? (item.order ?? -1) : -1;
      if (item.markKey === turnKey) {
        item.place = -1; // 整条问答排在它里面的东西前面
        item.text = turn?.text || entries[at]?.text || item.text || shelf.get(turnKey)?.q || T('（这条提问还没载入）');
      } else {
        // 页面上有的，字和先后按现状算；没载入的用存下的
        const unit = turn && item.pinned ? pinnedIn(turn).find((u) => u.key === item.pinKey) : null;
        const block = unit?.block || (turn && blockId ? blocksOf(turn).find((b) => b.id === blockId) : null);
        const el = unit?.el || block?.el;
        if (block) item.kind = block.label;
        if (el) item.place = placeOf(turn, el);
        const fresh = block ? blockSummary(block) : el ? textOf(el, 80) : '';
        item.text = item.name || fresh || item.text || T('（还没载入）');
      }
      item.text = item.text.slice(0, 80);
    }
    return items
      .filter((item) => item.order >= 0 || site.virtual)
      .sort((a, b) => a.order - b.order || (a.place ?? 0) - (b.place ?? 0) || a.time - b.time);
  }

  function shelfEntry({ color, pinned, todo, markKey, pinKey, turnKey, key, kind, text }) {
    const whole = markKey === turnKey; // 整条问答
    const entry = make('section', 'acf-shelf-entry');
    entry.dataset.acfKey = key;
    const head = make('div', 'acf-shelf-head');
    // 行首：有颜色的是圆点（换色、取消），只钉住的是图钉（取下）
    const marker = createButton(color ? 'acf-shelf-dot' : 'acf-shelf-pin', () => (todo ? showTodo(turnKey) : color ? openPalette(marker) : togglePin(pinKey)));
    if (todo) {
      marker.innerHTML = SHARED.PAPERPIN;
      marker.title = T('打开这条提问的清单');
    } else if (color) {
      marker.dataset.acfKey = markKey;
      marker.dataset.color = color;
      marker.title = T('换颜色或取消标记');
    } else {
      marker.innerHTML = PIN_ICON;
      marker.title = T('取下图钉');
    }
    marker.setAttribute('aria-label', marker.title);
    const title = createButton('acf-shelf-title', () => {
      releaseHold();
      if (todo) showTodo(turnKey, true);
      else if (whole) openOutline(turnKey);
      else if (markKey) goToMark(markKey);
      else goToPin(pinKey);
    });
    if (color && pinned) title.append(pinMark());
    if (!whole) title.append(make('em', 'acf-shelf-kind', T(kind)));
    title.append(text);
    title.title = text;
    head.append(marker, title);
    entry.append(head);
    const data = whole && settings.toc && shelf.get(turnKey);
    if (!data) return entry;
    const fold = createButton('acf-shelf-fold', () => writeOutline(turnKey, { ...shelf.get(turnKey), f: shelf.get(turnKey).f ? 0 : 1 }));
    fold.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 6l4.5 4.5L12.5 6"/></svg>';
    fold.setAttribute('aria-expanded', String(!data.f));
    fold.title = data.f ? T('展开小标题') : T('收起小标题');
    fold.setAttribute('aria-label', fold.title);
    head.append(fold);
    if (data.f) return entry;
    const list = make('div', 'acf-shelf-list');
    data.h.forEach(([name, level, kept], i) => {
      const item = createButton('acf-shelf-item', () => openOutline(turnKey, i, name));
      item.dataset.level = level;
      item.title = name;
      const label = make('span', '', name);
      if (kept) label.prepend(pinMark());
      item.append(label);
      list.append(item);
    });
    entry.append(list);
    return entry;
  }

  function shelfChip(filter, count) {
    const name = filter === 'pin' ? T('图钉') : filter === 'todo' ? T('提问清单') : T(MARK_COLORS.find(([value]) => value === filter)?.[1] || '全部');
    const chip = createButton('acf-shelf-chip', () => {
      shelfFilter = filter;
      renderShelf();
      renderToc();
    });
    if (filter === 'pin') chip.append(pinMark(), String(count));
    else if (filter === 'todo') {
      const icon = make('span', 'acf-pinmark');
      icon.innerHTML = SHARED.PAPERPIN;
      chip.append(icon, String(count));
    } else if (filter) {
      chip.dataset.color = filter;
      chip.append(String(count));
    } else chip.append(T('全部 {0}', count));
    chip.title = `${name} ${count}`;
    chip.setAttribute('aria-label', chip.title);
    chip.setAttribute('aria-pressed', String(shelfFilter === filter));
    return chip;
  }

  // 导出现在列着的这些
  const chatHeading = () => document.title.trim() || T('本对话收藏');
  const missing = (loaded) => {
    const count = loaded.filter((item) => !item.snap).length;
    return count ? T('，{0} 条未载入', count) : '';
  };

  function copyChat() {
    if (orphaned()) return sayStale();
    const items = shelfItems;
    sync();
    const loaded = loadSnaps(items);
    copyRich(loaded, (list) => exportHTML(list, chatHeading(), false), (list) => exportText(list, chatHeading()))
      .then(async () => say(T('已复制{0}', missing(await loaded)), 2000))
      .catch(() => say(T('复制失败'), 2000));
  }

  async function saveChat() {
    if (orphaned()) return sayStale();
    const items = shelfItems;
    sync();
    const loaded = await loadSnaps(items);
    saveFile(exportHTML(loaded, chatHeading(), true), T('收藏'));
    say(T('已下载{0}', missing(loaded)), 2000);
  }

  function renderShelf() {
    if (shelfPath !== location.pathname) {
      shelfPath = location.pathname;
      shelfFilter = '';
    }
    const all = chatItems();
    if (shelfFilter && !all.some((item) => passes(item, shelfFilter))) shelfFilter = '';
    shelfItems = all.filter((item) => passes(item, shelfFilter));
    if (!all.length) {
      if (!shelfBox.hidden) {
        shelfBox.hidden = true;
        closeExport();
      }
      return;
    }
    // 回复在页面上时，小标题跟着它现在的样子走
    for (const { markKey, turnKey } of all) {
      const data = markKey === turnKey && shelf.get(turnKey);
      const turn = data && turns.find((t) => t.key === turnKey);
      if (!turn || !textReplies(turn).length) continue;
      const fresh = outlineData(turn, data);
      if (fresh.h.length < 2 || JSON.stringify(fresh.h) === JSON.stringify(data.h)) continue;
      shelf.set(turnKey, fresh);
      try {
        storage?.set({ [TOC_PREFIX + turnKey]: fresh });
      } catch {
        // 扩展刚被重新加载
      }
    }
    // 只有一类时不用筛选
    const counts = ['pin', 'todo', ...MARK_COLORS.map(([value]) => value)]
      .map((filter) => [filter, all.filter((item) => passes(item, filter)).length])
      .filter(([, count]) => count);
    const chips = counts.length > 1 ? [['', all.length], ...counts] : [];
    const signature = JSON.stringify([
      settings.toc, shelfFilter, chips,
      shelfItems.map((i) => [i.key, i.color, i.pinned, i.todo, i.kind, i.text, shelf.get(i.key)?.f, shelf.get(i.key)?.h]),
    ]);
    if (signature !== shelfSignature) {
      shelfSignature = signature;
      const at = shelfList.scrollTop;
      shelfChips.replaceChildren(...chips.map(([filter, count]) => shelfChip(filter, count)));
      shelfList.replaceChildren(...shelfItems.map(shelfEntry));
      shelfList.scrollTop = at;
    }
    if (shelfBox.hidden) shelfBox.hidden = false;
    const view = viewport();
    const framed = scroller && scroller !== document.scrollingElement;
    const right = framed ? view.left + scroller.clientWidth : document.documentElement.clientWidth;
    const near = turns.find((t) => t.el.getBoundingClientRect().bottom > view.top) || turns[turns.length - 1];
    const free = right - (contentRight(near) || right) - 44;
    setAttr(shelfBox, 'data-theme', rail.getAttribute('data-theme') || (isDarkTheme(near.el) ? 'dark' : 'light'));
    // 右边空位放不下时缩成一列图标，停上去才展开
    const compact = free < 140;
    if (shelfBox.hasAttribute('data-compact') !== compact) shelfBox.toggleAttribute('data-compact', compact);
    setStyle(shelfBox, 'width', compact ? '' : `${Math.round(Math.min(230, free))}px`);
    // 缩成图标时尽量贴边，少压到正文
    setStyle(shelfBox, 'right', `${Math.round(Math.max(0, document.documentElement.clientWidth - right) + (compact ? 6 : 36))}px`);
    setStyle(shelfBox, 'top', `${Math.round(view.top + 60)}px`);
    setStyle(shelfCard, 'maxHeight', `${Math.round(Math.max(100, Math.min(view.height - 60, composerFloor(view) - view.top - 60) - 12))}px`);
    markShelf();
  }

  // 正在读的那条在右上角也标出来
  function markShelf() {
    if (shelfBox.hidden) return;
    const view = viewport();
    const line = view.top + TOP_OFFSET + 40;
    const reading = readingKey();
    for (const entry of shelfList.children) {
      entry.classList.toggle('acf-current', entry.dataset.acfKey === reading);
      const items = entry.querySelectorAll('.acf-shelf-item');
      if (!items.length) continue;
      const turn = turns.find((t) => t.key === entry.dataset.acfKey);
      let current = -1;
      if (turn && textReplies(turn).some((r) => r.getBoundingClientRect().bottom > line)) {
        outlineOf(turn).forEach((heading, i) => {
          if (heading.el.isConnected && heading.el.getBoundingClientRect().top <= line) current = i;
        });
      }
      items.forEach((item, i) => item.classList.toggle('acf-current', i === current));
    }
  }

  // 选中回复里的文字：几个字可以钉成目录里的一条小标题（那一段同时被钉住）；选一大段就整段钉住
  const NAME_MAX = 40;
  const namer = createButton('', () => {
    if (naming?.text) namePin(naming.key, naming.text);
    else if (naming) pinSelection(naming);
    hideNamer();
  });
  namer.id = 'acf-name';
  namer.hidden = true;
  namer.innerHTML = `${PIN_ICON}<span></span>`;
  document.documentElement.append(namer);
  let naming = null; // { key, text } 或 { turnKey, first, last }

  function hideNamer() {
    naming = null;
    if (!namer.hidden) namer.hidden = true;
  }

  // 选区碰到了哪些段落和板块（按先后），只看一条回复
  function selectedUnits(range) {
    for (const turn of turns) {
      if (collapsed.has(turn.key)) continue;
      const found = [];
      for (const reply of textReplies(turn)) {
        if (!range.intersectsNode(reply)) continue;
        const walker = document.createTreeWalker(reply, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (!range.intersectsNode(node)) continue;
          const from = node === range.startContainer ? range.startOffset : 0;
          const to = node === range.endContainer ? range.endOffset : node.length;
          const parent = node.parentElement;
          if (!node.data.slice(from, to).trim() || parent.closest(`${OURS}, ${HIDDEN_TEXT}`) || (site.skip && parent.closest(site.skip))) continue;
          const block = blocksOf(turn).find((b) => b.kind !== 'list' && b.el.contains(parent));
          const el = block ? block.el : unitOf(turn, reply, parent)?.el;
          if (el && !found.includes(el)) found.push(el);
        }
      }
      if (found.length) return { turn, found };
    }
    return null;
  }

  function offerName() {
    const selection = getSelection();
    if (!settings.pin || !selection?.rangeCount || selection.isCollapsed || !pinView.hidden) return hideNamer();
    const raw = selection.toString().trim();
    if (raw.length < 2) return hideNamer();
    const range = selection.getRangeAt(0);
    const hit = selectedUnits(range);
    if (!hit) return hideNamer();
    const { turn, found } = hit;
    const first = found[0];
    const last = found[found.length - 1];
    const one = first === last || first.contains(last);
    if (one && wholeBlock(turn, first)) return hideNamer(); // 板块有自己的图钉
    if (one && raw.length <= NAME_MAX && !raw.includes('\n')) {
      naming = { key: `${turn.key}|~${tokenOf(turn, first)}`, text: raw.replace(/\s+/g, ' ') };
    } else {
      // 选中的已经全在钉住的内容里了
      const kept = pinnedIn(turn).flatMap(pinNodes);
      if (spanOf(first, last).every((el) => kept.some((k) => k.contains(el)))) return hideNamer();
      naming = { turnKey: turn.key, first, last };
    }
    const rects = range.getClientRects();
    const end = rects[rects.length - 1] || range.getBoundingClientRect();
    namer.querySelector('span').textContent = naming.text ? T('钉为小标题') : T('钉住所选');
    namer.hidden = false;
    setAttr(namer, 'data-theme', isDarkTheme(first) ? 'dark' : 'light');
    // 放在选区下面：网站自己的“引用提问”多半在上面
    setStyle(namer, 'left', `${Math.round(Math.max(8, Math.min(end.right - namer.offsetWidth / 2, innerWidth - namer.offsetWidth - 8)))}px`);
    setStyle(namer, 'top', `${Math.round(Math.max(8, Math.min(end.bottom + 8, innerHeight - namer.offsetHeight - 8)))}px`);
  }

  function pinSelection({ turnKey, first, last }) {
    if (orphaned()) return sayStale();
    const turn = turns.find((t) => t.key === turnKey);
    if (!turn || !first.isConnected || !last.isConnected) return;
    let a = first;
    let b = last;
    const gone = [];
    // 和已有的选段重叠就并成一段
    for (const unit of pinnedIn(turn)) {
      if (!unit.range || !touches(unit.els, spanOf(first, last))) continue;
      if (follows(a, unit.el)) a = unit.el;
      if (follows(unit.end, b)) b = unit.end;
      gone.push(unit.key);
    }
    const els = spanOf(a, b);
    // 里面没起名的单个图钉收进来
    for (const unit of pinnedIn(turn)) {
      if (!unit.range && !pinName(unit.key) && els.some((el) => el.contains(unit.el))) gone.push(unit.key);
    }
    const next = els.length === 1
      ? `${turn.key}|~${tokenOf(turn, els[0])}`
      : `${turn.key}${RANGE}${tokenOf(turn, a)}..${tokenOf(turn, b)}`;
    replacePins(next, gone.filter((key) => key !== next));
    getSelection()?.removeAllRanges();
    say(T('已钉住所选'));
  }

  function namePin(key, text) {
    if (orphaned()) return sayStale();
    const had = pins.has(key);
    const old = pinName(key);
    setPin(key, true, text);
    remember(() => (had ? setPin(key, true, old) : setPin(key, false)), () => setPin(key, true, text));
    getSelection()?.removeAllRanges();
    say(T('已钉为小标题'));
  }

  namer.addEventListener('pointerdown', (e) => e.preventDefault()); // 点按钮时不丢选区
  namer.addEventListener('mousedown', (e) => e.preventDefault());
  document.addEventListener('pointerup', (e) => !namer.contains(e.target) && setTimeout(offerName, 20), true);
  document.addEventListener('keyup', (e) => (e.shiftKey || e.key === 'Shift') && setTimeout(offerName, 20), true);
  document.addEventListener('selectionchange', () => naming && getSelection().isCollapsed && hideNamer());

  // 当小标题的那几个字垫个底色（不改动网页内容）
  let namedSignature = '';
  function markNames() {
    if (!globalThis.CSS?.highlights || !globalThis.Highlight) return;
    const ranges = [];
    for (const unit of pinnedUnits()) {
      const name = pinName(unit.key);
      if (!name || unit.block) continue;
      const walker = document.createTreeWalker(unit.el, NodeFilter.SHOW_TEXT);
      const nodes = [];
      let all = '';
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        nodes.push([node, all.length]);
        all += node.nodeValue;
      }
      const from = all.indexOf(name);
      if (from < 0) continue;
      const point = (at) => {
        const [node, base] = [...nodes].reverse().find(([, start]) => start <= at);
        return [node, at - base];
      };
      const range = new Range();
      range.setStart(...point(from));
      const [endNode, endOffset] = point(from + name.length - 1);
      range.setEnd(endNode, endOffset + 1);
      ranges.push(range);
    }
    const signature = ranges.map((r) => `${r.startOffset}-${r.endOffset}:${r.toString()}`).join('|');
    // 网站重画过的话旧的范围会失效，所以空范围也要重设
    const current = CSS.highlights.get('acf-name');
    if (signature === namedSignature && current && [...current].every((r) => !r.collapsed && r.startContainer.isConnected)) return;
    namedSignature = signature;
    if (ranges.length) CSS.highlights.set('acf-name', new Highlight(...ranges));
    else CSS.highlights.delete('acf-name');
  }

  // ---------------------------------------------------------------- 首次使用引导：在页面上直接指给人看

  const inView = (el) => {
    if (!el || el.hidden || !el.getClientRects().length) return false;
    const r = el.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth;
  };
  const firstInView = (selector) => [...document.querySelectorAll(selector)].find(inView);
  const firstUnit = () => {
    for (const turn of turns) {
      if (collapsed.has(turn.key)) continue;
      for (const reply of textReplies(turn)) {
        for (const el of reply.querySelectorAll('p, li')) {
          const unit = inView(el) && unitOf(turn, reply, el);
          if (unit) return unit;
        }
      }
    }
    return null;
  };
  const firstParagraph = () => firstUnit()?.el || null;
  // [标题, 说明, 要指的东西, 屏幕上没有时是否照样讲, 用哪个开关]
  const shortcutText = () =>
    [['prev-prompt', T('上一问')], ['next-prompt', T('下一问')], ['toggle-reply', T('收起')]]
      .filter(([name]) => shortcuts[name])
      .map(([name, label]) => `${SHARED.comboLabel(shortcuts[name], isMac)} ${label}`)
      .join(T('，'));
  const undoText = () => `${isMac ? T('⌘Z 撤销，⇧⌘Z 恢复') : T('Ctrl+Z 撤销，Ctrl+Shift+Z 恢复')}${T('；')}${shortcutText()}`;
  const GUIDE = [
    [T('收起回复'), T('点提问左边的 v；点留下的开头展开'), () => firstInView('.acf-fold')],
    [T('就地收起'), T('读到哪都能收：正文边上跟着你的 v（旁边的标点可直接给这条标色），或回复末尾的按钮'), () => (follow.hidden ? firstInView('.acf-rowfold') : follow), true, 'rowFold'],
    [T('单独收起'), T('代码、表格、清单：点旁边的 v 单独收起；多行提问也能折成一行'), () => firstInView('.acf-gutter') || firstInView('.acf-gfold[data-prompt]'), true, 'blocks'],
    [T('彩色标记'), T('点提问旁的圆圈标红；连点换色，隔会儿点取消'), () => firstInView('.acf-dot'), false, 'dot'],
    [T('图钉'), T('点内容旁边的图钉；收起回复后仍留着'), firstParagraph, true, 'pin'],
    [T('选字钉住'), T('选几个字钉为小标题；选一大段整段钉住'), () => null, true, 'pin'],
    [T('只看图钉'), T('点导航下方的图钉，钉住的内容单独成页'), () => (onlyButton.hidden ? null : onlyButton), false, 'pin'],
    [T('本对话清单'), T('圆圈和图钉都列在右上角；可筛选、导出'), () => (shelfBox.hidden ? null : shelfCard), true],
    [T('回复目录'), T('边上的短线悬停看小标题；点顶上的圆点放到右上角'), () => (toc.hidden ? null : toc), true, 'toc'],
    [T('提问索引'), T('刻度条：鼠标放上去看提问，点一下跳过去；下方按钮：回到开头、全部收起 / 展开'), () => (rail.hidden ? null : rail), false, 'rail'],
    [T('宽度调节'), T(isMac ? '拖动竖线；按住⌥再拖：两边一起调；双击：还原' : '拖动竖线；按住 Alt 再拖：两边一起调；双击：还原'), () => handles.find((h) => h.dataset.side === 'right' && !h.hidden), false, 'width'],
    [T('发送不跳'), T('发出新提问后，画面停在原处'), () => [...document.querySelectorAll(COMPOSER)].find(inView), true, 'stay'],
    [T('撤销与快捷键'), undoText, () => null, true],
    [T('更多设置'), T('点工具栏的插件图标：全部对话、开关、重看引导'), () => null, true],
  ];

  let guideSeen = true; // 读到存储之前当作看过
  let guide = null; // { card, ring, steps, index }

  function startGuide() {
    const steps = GUIDE.filter(([, , find, always, setting]) => (!setting || settings[setting]) && (always || find()));
    const card = make('div');
    card.id = 'acf-guide';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', T('使用引导'));
    const ring = make('div');
    ring.id = 'acf-guide-ring';
    guide = { card, ring, steps, index: 0 };
    document.documentElement.append(ring, card);
    renderGuide();
  }

  // 面板里点“重看引导”：不管看没看过，当场开始
  function replayGuide() {
    closePinView();
    removeGuide();
    sync();
    if (!turns.length) return false; // 还没有对话，等有了自己出现
    guideSeen = false;
    const begin = () => {
      if (guideSeen) return;
      removeGuide();
      sync();
      if (!guide) startGuide();
    };
    if (firstInView('.acf-fold')) begin();
    else {
      // 屏幕上没有提问时先翻到正在读的这条
      const turn = turns.find((t) => t.key === readingKey()) || turns[turns.length - 1];
      scrollToTurn(turn.el);
      setTimeout(begin, 600);
    }
    return true;
  }

  function renderGuide() {
    const { card, steps, index } = guide;
    const [title, body] = steps[index];
    const text = typeof body === 'function' ? body() : body;
    const last = index === steps.length - 1;
    const skip = make('button', 'acf-guide-skip', T('跳过'));
    const next = make('button', 'acf-guide-next', last ? T('完成') : '>');
    skip.setAttribute('aria-label', T('跳过引导'));
    next.setAttribute('aria-label', last ? T('完成') : T('下一步'));
    skip.addEventListener('click', endGuide);
    next.addEventListener('click', () => {
      if (last) return endGuide();
      guide.index++;
      renderGuide();
    });
    const foot = make('div', 'acf-guide-foot');
    foot.append(make('span', 'acf-guide-count', `${index + 1} / ${steps.length}`), skip, next);
    card.replaceChildren(make('strong', '', title), make('p', '', text), foot);
    placePins();
    placeGuide();
  }

  function removeGuide() {
    guide?.card.remove();
    guide?.ring.remove();
    guide = null;
    placePins();
  }

  function endGuide() {
    guideSeen = true;
    removeGuide();
    try {
      storage?.set({ [GUIDE_KEY]: 1 });
    } catch {
      // 扩展刚被重新加载、网页还没刷新
    }
  }

  function placeGuide() {
    if (!guide) {
      // 等要指的东西都在屏幕上了再开始
      if (!guideSeen && !loading && firstInView('.acf-fold') && (!settings.rail || !rail.hidden)) startGuide();
      return;
    }
    const { card, ring, steps, index } = guide;
    const target = steps[index][2]();
    card.setAttribute('data-theme', rail.getAttribute('data-theme') || 'light');
    if (ring.hidden !== !target) ring.hidden = !target;
    if (!target) {
      // 没有可指的东西：放右上角；指的东西只是滚出屏幕时停在原处
      if (!card.style.left || steps[index][3]) {
        setStyle(card, 'left', `${Math.max(8, innerWidth - card.offsetWidth - 16)}px`);
        setStyle(card, 'top', '16px');
      }
      return;
    }
    const t = target.getBoundingClientRect();
    setStyle(ring, 'left', `${Math.round(t.left - 4)}px`);
    setStyle(ring, 'top', `${Math.round(t.top - 4)}px`);
    setStyle(ring, 'width', `${Math.round(t.width + 8)}px`);
    setStyle(ring, 'height', `${Math.round(t.height + 8)}px`);
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    let left;
    let top;
    if (t.height > 120 && t.left > innerWidth / 2) {
      // 右边的竖线很高：卡片放它左侧、屏幕中间
      left = t.left - w - 14;
      top = innerHeight / 2 - h / 2;
    } else if (t.width > innerWidth / 3) {
      // 整段正文：放它下面
      left = t.left;
      top = t.bottom + h + 14 < innerHeight ? t.bottom + 12 : t.top - h - 12;
    } else if (t.left < innerWidth / 2) {
      // 左边的索引栏和按钮：卡片放右侧
      left = t.right + 14;
      top = t.top + t.height / 2 - h / 2;
    } else {
      // 提问旁的小按钮：放下面，免得盖住旁边的圆圈
      left = t.right - w + 4;
      top = t.bottom + h + 14 < innerHeight ? t.bottom + 12 : t.top - h - 12;
    }
    setStyle(card, 'left', `${Math.round(Math.max(8, Math.min(left, innerWidth - w - 8)))}px`);
    setStyle(card, 'top', `${Math.round(Math.max(8, Math.min(top, innerHeight - h - 8)))}px`);
  }

  // ---------------------------------------------------------------- 快捷键

  // ---------------------------------------------------------------- 发送不跳：发出新提问后停在正在看的位置
  // 只拦网站自己的滚动：发送时记住屏幕上沿正在读的那一处，网站一滚就拨回来；你一动（滚轮、点击、按键）立即放手。

  const SEND_BUTTON =
    '[data-testid="send-button"], [data-testid*="send_button"], #composer-submit-button, #flow-end-msg-send, ' +
    'button[aria-label*="Send" i], [aria-label*="发送"], [aria-label*="發送"], [aria-label*="傳送"], ' +
    '[class*="send-button"], [class*="sendButton"]';
  const HOLD_LIMIT = 180000;
  let hold = null; // { path, box, el, top, pos, armed }

  // 一帧里别人滚完了、画面画出来之前再拨回去：靠改一个看不见的小方块的宽度触发 ResizeObserver
  const probe = document.createElement('div');
  probe.id = 'acf-probe';
  const afterFrame = new ResizeObserver(() => keepHold());

  const composerText = (composer) => String(composer.value ?? composer.textContent).trim();

  // 屏幕上沿正在读的那个元素，尽量往里找到最小的一层
  function readingAnchor() {
    const line = viewport().top + TOP_OFFSET;
    const crosses = (el) => {
      const r = el.getBoundingClientRect();
      return r.height > 0 && r.bottom > line;
    };
    let el = turns.flatMap((t) => [t.el, ...t.replies]).find(crosses);
    for (let depth = 0; el && depth < 12; depth++) {
      const child = [...el.children].find(
        (c) => !c.matches(OURS) && crosses(c) && /^(static|relative)$/.test(getComputedStyle(c).position)
      );
      if (!child) break;
      el = child;
    }
    return el;
  }

  function releaseHold() {
    if (!hold) return;
    hold = null;
    afterFrame.disconnect();
    probe.remove();
  }

  function keepHold() {
    if (!hold) return;
    const { path, box, el, top, pos, armed } = hold;
    if (location.pathname !== path || performance.now() - armed > HOLD_LIMIT || !box.isConnected) return releaseHold();
    const usable = el.isConnected && el.getClientRects().length && !el.closest('[data-acf-collapsed], [data-acf-prose]');
    const delta = usable ? el.getBoundingClientRect().top - top : pos - box.scrollTop;
    if (Math.abs(delta) > 1) box.scrollTo({ top: box.scrollTop + delta, behavior: 'instant' });
  }

  function armHold() {
    closePinView(); // 发了新提问就回到对话
    // 同一次发送会连着触发按键、点击、提交，只记第一下（之后页面可能已经滚了）
    if (!settings.stay || !turns.length || (hold && performance.now() - hold.armed < 600)) return;
    const el = readingAnchor();
    if (!el) return;
    releaseHold();
    hold = {
      path: location.pathname,
      box: scroller,
      el,
      top: el.getBoundingClientRect().top,
      pos: scroller.scrollTop,
      armed: performance.now(),
    };
    document.documentElement.append(probe);
    afterFrame.observe(probe);
    const tick = () => {
      if (!hold) return;
      probe.style.width = probe.style.width === '1px' ? '2px' : '1px';
      requestAnimationFrame(tick);
    };
    tick();
  }

  // 用来发提问的输入框。回复里能直接改字的写作框、画布之类不算
  const isPromptBox = (el) =>
    !(site.skip && el.closest(site.skip)) &&
    !el.closest(site.assistant) &&
    !turns.some((t) => blocksOf(t).some((b) => b.el.contains(el)));

  function isSend(target) {
    const button = target.closest(`button, [role="button"], ${SEND_BUTTON}`);
    if (!button || button.closest(OURS)) return false;
    if (button.matches(SEND_BUTTON)) return true;
    // 认不出名字的发送按钮：就在写了字的输入框旁边
    let box = button;
    for (let i = 0; i < 5 && box && box !== document.body; i++, box = box.parentElement) {
      const composer = [...box.querySelectorAll(COMPOSER)].find(isPromptBox);
      if (composer) return Boolean(composerText(composer)) && !box.querySelector(site.user);
    }
    return false;
  }

  const inEditor = (target) => {
    const box = target instanceof Element && target.closest(COMPOSER);
    return box && isPromptBox(box) ? box : null;
  };
  for (const type of ['wheel', 'touchstart']) {
    addEventListener(type, (e) => !inEditor(e.target) && releaseHold(), { capture: true, passive: true });
  }
  addEventListener(
    'pointerdown',
    (e) => {
      if (!(e.target instanceof Element) || inEditor(e.target)) return;
      if (isSend(e.target)) armHold();
      else releaseHold();
    },
    true
  );
  addEventListener('click', (e) => e.target instanceof Element && isSend(e.target) && armHold(), true);
  addEventListener('submit', (e) => e.target instanceof Element && e.target.querySelector(COMPOSER) && armHold(), true);
  addEventListener(
    'keydown',
    (e) => {
      const composer = inEditor(e.target);
      if (composer) {
        // 输入法正在选字时的回车不算发送
        const send = e.key === 'Enter' && !e.shiftKey && !e.altKey && !e.isComposing && e.keyCode !== 229;
        if (send && composerText(composer)) armHold();
      } else if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) {
        releaseHold();
      }
    },
    true
  );

  // 快捷键直接在页面里响应（Chrome 不让插件改它自己的快捷键，所以不用 commands）
  addEventListener(
    'keydown',
    (e) => {
      if (e.isComposing || e.defaultPrevented) return;
      const combo = SHARED.comboOf(e);
      if (!combo) return;
      const name = Object.keys(shortcuts).find((n) => shortcuts[n] === combo);
      if (!name) return;
      e.preventDefault();
      e.stopPropagation();
      runCommand(name);
    },
    true
  );

  function runCommand(command) {
    if (command === 'chat-list') {
      if (chatBox.hidden) openChats();
      else closeChats();
      return;
    }
    closePinView();
    releaseHold();
    sync();
    if (!turns.length) return;
    const key = readingKey();
    const turn = turns.find((t) => t.key === key);
    if (command === 'toggle-reply') {
      if (!turn || (!turn.replies.length && !collapsed.has(key))) return;
      toggle(key);
      if (collapsed.has(key) && turn.el.getBoundingClientRect().top < viewport().top) scrollToTurn(turn.el);
      return;
    }
    const step = command === 'prev-prompt' ? -1 : command === 'next-prompt' ? 1 : 0;
    if (!step) return;
    // 往回时，如果正读到某条回复中间，先回到它的提问
    if (step < 0 && !pinnedKey && turn && turn.el.getBoundingClientRect().top < viewport().top + TOP_OFFSET - 24) {
      jumpTo(key);
      return;
    }
    const target = entries[indexOfKey(key) + step];
    if (target) jumpTo(target.key);
  }

  // ---------------------------------------------------------------- 对话列表
  // 按住 ⌘（Windows 上 Ctrl）右键正文两侧的空白处（或快捷键）：在鼠标旁列出这个网站的对话，输入可搜，↑↓ 回车，Esc 关。
  // 列表取自网站自己的历史栏（同一种网址的链接），再补上这个插件看过的对话；直接右键（不按键）出的仍是浏览器自己的菜单。

  const RECENTS_KEY = 'recents';
  const MAX_RECENTS = 40;
  const chatBox = document.createElement('div');
  chatBox.id = 'acf-chats';
  chatBox.hidden = true;
  chatBox.setAttribute('role', 'dialog');
  chatBox.setAttribute('aria-label', T('对话列表'));
  const chatSearch = document.createElement('input');
  chatSearch.type = 'text';
  chatSearch.autocomplete = 'off';
  chatSearch.spellcheck = false;
  chatSearch.placeholder = T('搜索对话');
  chatSearch.setAttribute('aria-label', T('搜索对话'));
  const chatPanel = document.createElement('div');
  chatPanel.className = 'acf-chats-items';
  chatPanel.setAttribute('role', 'listbox');
  const chatEmpty = document.createElement('p');
  chatEmpty.className = 'acf-chats-empty';
  chatBox.append(chatSearch, chatPanel, chatEmpty);
  document.documentElement.append(chatBox);

  let chatRows = [];
  let chatAt = 0;
  const idLike = (part) => part.length >= 8 && /\d/.test(part);
  const trimPath = (path) => path.replace(/\/+$/, '');

  function chatAnchors() {
    const out = [];
    for (const a of document.querySelectorAll('a[href]')) {
      if (chatBox.contains(a) || turns.some((t) => t.el.contains(a))) continue;
      let url;
      try {
        url = new URL(a.href, location.href);
      } catch {
        continue;
      }
      if (url.origin !== location.origin) continue;
      const path = trimPath(url.pathname);
      const parts = path.split('/');
      const id = parts.pop();
      if (!idLike(id)) continue;
      out.push({ a, url, path, prefix: `${parts.join('/')}/` });
    }
    return out;
  }

  function chatRowsNow() {
    const here = trimPath(location.pathname);
    const hereParts = here.split('/');
    const anchors = chatAnchors();
    let prefix;
    if (idLike(hereParts.pop())) prefix = `${hereParts.join('/')}/`;
    else {
      // 在新对话页，没有编号可参照：取历史栏里最多的那一种网址
      const counts = new Map();
      for (const { prefix: p } of anchors) counts.set(p, (counts.get(p) || 0) + 1);
      prefix = [...counts.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] || '';
    }
    const rows = [];
    const seen = new Set();
    for (const { a, url, path, prefix: p } of anchors) {
      if (p !== prefix || seen.has(path)) continue;
      seen.add(path);
      const title = (a.textContent || a.getAttribute('aria-label') || a.title || '').replace(/\s+/g, ' ').trim();
      rows.push({ url: url.origin + path, path, title: title || path.split('/').pop(), el: a, current: path === here });
    }
    return rows;
  }

  function paintChats() {
    const q = chatSearch.value.trim().toLowerCase();
    const shown = chatRows.filter((row) => !q || row.title.toLowerCase().includes(q));
    chatAt = Math.max(0, Math.min(chatAt, shown.length - 1));
    chatPanel.replaceChildren(
      ...shown.map((row, i) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'acf-chat';
        item.setAttribute('role', 'option');
        item.title = row.title;
        item.textContent = row.title;
        if (row.current) item.setAttribute('aria-current', 'true');
        if (i === chatAt) item.setAttribute('data-on', '');
        item.addEventListener('pointermove', () => {
          if (chatAt === i) return;
          chatPanel.children[chatAt]?.removeAttribute('data-on');
          chatAt = i;
          item.setAttribute('data-on', '');
        });
        item.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          goChat(row);
        });
        row.node = item;
        return item;
      })
    );
    chatBox.chatShown = shown;
    chatEmpty.hidden = shown.length > 0;
    chatEmpty.textContent = chatRows.length ? T('没有找到对话') : T('先展开网站左边的历史对话栏，这里才列得出来');
    chatPanel.children[chatAt]?.scrollIntoView({ block: 'nearest' });
  }

  function goChat(row) {
    closeChats();
    if (row.current) return;
    if (row.el?.isConnected) {
      row.el.click();
      return;
    }
    try {
      const url = new URL(row.url);
      if (url.origin === location.origin) location.assign(url.href);
    } catch {
      // 记录里的网址坏了
    }
  }

  function openChats(x, y) {
    chatRows = chatRowsNow();
    chatSearch.value = '';
    chatAt = Math.max(0, chatRows.findIndex((row) => !row.current));
    chatBox.setAttribute('data-theme', rail.getAttribute('data-theme') || (isDarkTheme(document.body) ? 'dark' : 'light'));
    chatBox.hidden = false;
    paintChats();
    const width = chatBox.offsetWidth;
    const left = x === undefined ? (innerWidth - width) / 2 : x + 6;
    const top = y === undefined ? innerHeight * 0.16 : y + 6;
    setStyle(chatBox, 'left', `${Math.round(Math.max(8, Math.min(left, innerWidth - width - 8)))}px`);
    setStyle(chatBox, 'top', `${Math.round(Math.max(8, Math.min(top, innerHeight - chatBox.offsetHeight - 8)))}px`);
    chatSearch.focus({ preventScroll: true });
    // 再补上这个插件看过、但历史栏里暂时没有的对话
    storage?.get(RECENTS_KEY, (all = {}) => {
      if (chatBox.hidden) return;
      const here = trimPath(location.pathname);
      const seen = new Set(chatRows.map((row) => row.path));
      for (const saved of all[RECENTS_KEY]?.[location.hostname] || []) {
        let url;
        try {
          url = new URL(saved.url);
        } catch {
          continue;
        }
        const path = trimPath(url.pathname);
        if (url.origin !== location.origin || seen.has(path)) continue;
        seen.add(path);
        chatRows.push({ url: url.origin + path, path, title: saved.title || path.split('/').pop(), el: null, current: path === here });
      }
      paintChats();
    });
  }

  function closeChats() {
    if (chatBox.hidden) return;
    chatBox.hidden = true;
    chatRows = [];
  }

  chatSearch.addEventListener('input', () => {
    chatAt = 0;
    paintChats();
  });
  chatBox.addEventListener('keydown', (e) => {
    const shown = chatBox.chatShown || [];
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeChats();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!shown.length) return;
      chatPanel.children[chatAt]?.removeAttribute('data-on');
      chatAt = (chatAt + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length;
      chatPanel.children[chatAt]?.setAttribute('data-on', '');
      chatPanel.children[chatAt]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (shown[chatAt]) goChat(shown[chatAt]);
    }
  });
  document.addEventListener('pointerdown', (e) => !chatBox.hidden && !chatBox.contains(e.target) && closeChats(), true);
  addEventListener('blur', () => closeChats());

  // 正文两侧的空白：点在文字、图片、链接、输入框、顶栏、侧栏上都不算
  const NOT_BLANK =
    'a, button, input, textarea, select, summary, label, video, audio, canvas, img, svg, iframe, pre, code, table, header, nav, aside, footer, ' +
    '[role="button"], [role="link"], [role="menuitem"], [role="textbox"], [role="banner"], [role="navigation"], [role="complementary"], ' +
    '[contenteditable]:not([contenteditable="false"])';

  function columnBox() {
    const view = viewport();
    // ChatGPT 每条回复的外层是整屏宽，真正的“栏”是里面限宽的那一层（调宽度用的也是它）
    const col = columnEl && columnEl.isConnected ? columnEl.getBoundingClientRect() : null;
    if (col && col.width) return { left: col.left, right: col.right };
    let left = Infinity;
    let right = -Infinity;
    for (const turn of turns) {
      for (const el of [turn.el, ...turn.replies]) {
        const box = el.getBoundingClientRect();
        if (box.bottom < view.top || box.top > view.bottom) continue;
        left = Math.min(left, box.left);
        right = Math.max(right, box.right);
      }
    }
    return Number.isFinite(left) ? { left, right } : null;
  }

  function blankSpot(e) {
    // 直接右键还是浏览器自己的菜单；按住 ⌘（Windows 上 Ctrl，和撤销键一样）再右键才出对话列表
    const held = isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
    if (!turns.length || !held || e.altKey || e.shiftKey) return false;
    const target = e.target;
    if (!(target instanceof Element) || target.closest(NOT_BLANK) || target.closest(OURS) || chatBox.contains(target)) return false;
    if ([...target.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) return false;
    if (!getSelection()?.isCollapsed) return false;
    // 弹窗要真的显示着才算（ChatGPT 页面里一直藏着几个看不见的）
    const dialogs = document.querySelectorAll('dialog[open], [role="dialog"]:not(#acf-chats), [role="alertdialog"]');
    for (const d of dialogs) if (d.getClientRects().length && !d.closest('[inert], [hidden], [aria-hidden="true"]')) return false;
    const view = viewport();
    if (e.clientX < view.left || e.clientX > viewRight(view) || e.clientY < view.top || e.clientY > view.bottom) return false;
    const box = columnBox();
    return Boolean(box) && (e.clientX < box.left - 12 || e.clientX > box.right + 12);
  }

  addEventListener(
    'contextmenu',
    (e) => {
      if (!settings.blank || !blankSpot(e)) return;
      e.preventDefault();
      e.stopPropagation();
      openChats(e.clientX, e.clientY);
    },
    true
  );

  // 记下看过的对话（网址和标题，只存在本机），历史栏没展开时列表也有东西
  let noted = '';
  let notedTimer = 0;
  function noteChat() {
    if (!settings.remember || !turns.length || !storage) return;
    const url = location.origin + trimPath(location.pathname);
    const title = document.title.replace(/\s+/g, ' ').trim().slice(0, 120);
    if (`${url}|${title}` === noted) return;
    noted = `${url}|${title}`;
    clearTimeout(notedTimer);
    notedTimer = setTimeout(() => {
      storage.get(RECENTS_KEY, (all = {}) => {
        const every = all[RECENTS_KEY] || {};
        const mine = (every[location.hostname] || []).filter((chat) => chat.url !== url);
        mine.unshift({ url, title, t: Date.now() });
        storage.set({ [RECENTS_KEY]: { ...every, [location.hostname]: mine.slice(0, MAX_RECENTS) } });
      });
    }, 1500);
  }

  // ---------------------------------------------------------------- 诊断信息
  // 网站改版后按钮不见时用。只含页面结构：标签名、类名、属性名；
  // 属性值只取下面几个标记类的，且必须是短的英文标识。不取任何文字、链接和 id。

  const SAFE_ATTRS = ['data-message-author-role', 'data-turn', 'data-testid', 'role'];
  const SAFE_VALUE = /^[a-zA-Z0-9:_-]{1,40}$/;

  function describe(el) {
    let out = el.tagName.toLowerCase();
    for (const name of [...el.classList].slice(0, 4)) out += `.${name.slice(0, 40)}`;
    for (const { name, value } of el.attributes) {
      if (SAFE_ATTRS.includes(name) && SAFE_VALUE.test(value)) out += `[${name}=${value}]`;
      else if (name.startsWith('data-')) out += `[${name}]`;
    }
    return out;
  }

  function outline(root, limit) {
    const lines = [];
    const walk = (el, depth) => {
      if (lines.length >= limit) return;
      lines.push(`${'  '.repeat(Math.min(depth, 20))}${describe(el)}`);
      if (el.matches('pre, code, table, .markdown, button, form')) return;
      let last = '';
      let same = 0;
      const flush = () => {
        if (same > 2) lines.push(`${'  '.repeat(Math.min(depth + 1, 20))}… 同样的还有 ${same - 2} 个`);
      };
      for (const child of el.children) {
        if (child.matches(`svg, script, style, nav, aside, ${OURS}`)) continue;
        const shape = `${child.tagName}.${child.className}`;
        if (shape === last) {
          if (++same > 2) continue;
        } else {
          flush();
          last = shape;
          same = 1;
        }
        walk(child, depth + 1);
      }
      flush();
    };
    walk(root, 0);
    if (lines.length >= limit) lines.push('…（已截断）');
    return lines;
  }

  function diagnose() {
    const count = (selector) => document.querySelectorAll(selector).length;
    // 卡顿时看这行：页面多大、插件扫一遍要多久。只记数字
    const took = (passive) => {
      const from = performance.now();
      sync(passive);
      return Math.round(performance.now() - from);
    };
    const full = took(false);
    const light = took(true);
    const path = location.pathname
      .split('/')
      .map((part) => (part.length > 12 || /\d/.test(part) ? '*' : part))
      .join('/');
    const lines = [
      `版本 ${globalThis.chrome?.runtime?.getManifest?.().version}`,
      `网站 ${site.name} ${location.hostname}${path}`,
      `浏览器 ${navigator.userAgent}`,
      `窗口 ${innerWidth}×${innerHeight}`,
      `页面元素 ${count('*')}，图片 ${count('img')}，完整扫一遍 ${full} 毫秒，生成中扫一遍 ${light} 毫秒`,
      `提问选择器匹配 ${count(site.user)}，回复选择器匹配 ${count(site.assistant)}`,
      `识别到提问 ${turns.length}，其中有回复 ${turns.filter((t) => t.replies.length).length}，` +
        `提问已被网站卸载的回复 ${loneReplies.length}，已收起 ${turns.filter((t) => collapsed.has(t.key)).length}，导航条 ${entries.length}`,
      `找到对话栏 ${columnEl ? '是' : '否'}，滚动区域 ${scroller ? describe(scroller) : '无'}`,
      `开关 ${JSON.stringify(settings)}`,
    ];
    // 滚动区域是真正装着对话的地方；顶栏、侧栏不在里面，不占篇幅
    const framed = scroller && scroller !== document.scrollingElement && scroller.isConnected;
    if (turns[0]) {
      lines.push('', '== 第一条提问往上的各层（到滚动区域为止）');
      for (let el = turns[0].el, n = 0; el && el !== document.body && n < 24; el = el.parentElement, n++) {
        lines.push(describe(el));
        if (framed && el === scroller) break;
      }
    }
    lines.push('', framed ? '== 对话区域结构（从滚动区域的上一层开始，含输入框）' : '== 对话区域结构');
    const root = framed ? scroller.parentElement || scroller : document.querySelector('main, [role="main"]') || document.body;
    lines.push(...outline(root, 300));
    return lines.join('\n');
  }

  globalThis.chrome?.runtime?.onMessage?.addListener((message, sender, respond) => {
    if (message?.type === 'acf-guide') return respond({ started: replayGuide() });
    if (message?.type === 'acf-jump') {
      const here = message.host === location.hostname && message.key.startsWith(`${location.pathname}|`);
      if (here) {
        closePinView();
        releaseHold();
        sync();
        if (message.key.includes('|~')) goToPin(message.key);
        else goToMark(message.key);
      }
      return respond({ jumped: here });
    }
    if (message?.type !== 'acf-diagnose') return;
    sync();
    respond({ report: diagnose() });
  });

  // ---------------------------------------------------------------- 同步页面变化

  // passive：页面自己变化引起的（回答在生成、滚动停下）。用户操作引起的一律全部重认
  function sync(passive) {
    const { list, orphans, hasMessages } = readTurns();
    turns = list;
    resetCaches();
    forgetTouched();
    reuse = passive === true;
    if (turns.length) {
      const next = findScroller(turns[0].el);
      if (next !== scroller) {
        scroller = next;
        resizeObserver.observe(scroller);
      }
    }
    scroller ||= document.scrollingElement;
    loneReplies = orphans;
    for (const turn of turns) for (const reply of turn.replies) replyOwners.set(reply, turn.key);
    foldOlder();
    applyWidth();
    applyBlocks();
    applyCollapse(orphans);
    findResting();
    placeButtons();
    placeRowButtons();
    placeActionRows();
    updateEntries(hasMessages);
    recordNotes();
    recordSnaps();
    recordPinSnaps();
    renderRail();
    renderRailButtons();
    updateCurrent();
    placeHandles();
    placeFollow();
    collectTargets();
    placeGutters();
    placePins();
    renderToc();
    renderShelf();
    markNames();
    placeGuide();
    renderPinView();
    noteChat();
    reuse = false;
    globalThis.ACF_TODO?.refresh();
  }

  // 提问清单面板（todo.js）要用到的几样东西
  globalThis.ACF_HOST = {
    jumpTo: (key) => jumpTo(key),
    markOf: (key) => marks.get(key) || '',
    dotClick: (dot) => onDotClick(dot),
    theme: () => rail.getAttribute('data-theme') || (isDarkTheme(document.body) ? 'dark' : 'light'),
    order: (key) => indexOfKey(key),
    resync: () => sync(),
    // 这条提问的气泡现在在屏幕上的位置（还没渲染出来就没有）
    rectOf: (key) => {
      const turn = turns.find((t) => t.key === key);
      if (!turn) return null;
      return bubbleBox(turn, findBubble(turn.el));
    },
  };

  let timer = 0;
  let cost = 0; // 上一次这样的同步花了多久
  function schedule() {
    if (timer) return;
    // 对话长到扫一遍很费时的话就扫得稀一点，别让网页一直忙着
    timer = setTimeout(() => {
      timer = 0;
      const from = performance.now();
      sync(true);
      cost = performance.now() - from;
    }, Math.min(1000, Math.max(150, cost * 6)));
  }

  const isOwn = (node) =>
    node === rail ||
    node === card ||
    rail.contains(node) ||
    card.contains(node) ||
    node === palette ||
    allButton.contains(node) ||
    onlyButton.contains(node) ||
    pinView.contains(node) ||
    loadButton.contains(node) ||
    follow.contains(node) ||
    followDot.contains(node) ||
    toc.contains(node) ||
    shelfBox.contains(node) ||
    namer.contains(node) ||
    chatBox.contains(node) ||
    (node instanceof Element && node.matches('.acf-btn, .acf-rowfold, .acf-resize, .acf-bar, .acf-gutter, .acf-pin, .acf-span, #acf-todo'));

  const resizeObserver = new ResizeObserver(schedule);

  // 窗口大小变了，版式可能整个不同：全部重认
  let reflowTimer = 0;
  function reflow() {
    clearTimeout(reflowTimer);
    reflowTimer = setTimeout(() => sync(), 150);
  }

  // 虚拟列表往上滚时会把消息重新建出来。要在画出来之前就收起、改好宽度，
  // 否则先按原样出现、再缩短，画面会跳。
  const isMessage = (node) =>
    node instanceof Element &&
    !node.matches(OURS) &&
    (node.matches(`${site.user}, ${site.assistant}`) || Boolean(node.querySelector(`${site.user}, ${site.assistant}`)));

  function applyNow(records) {
    if (!collapsed.size && !foldedBlocks.size && !(settings.width && widthPref) && !foldedAt) return;
    if (!records.some((r) => [...r.addedNodes].some(isMessage))) return;
    const { list, orphans } = readTurns();
    turns = list;
    resetCaches();
    forgetTouched();
    reuse = true;
    foldOlder();
    applyWidth();
    applyBlocks();
    applyCollapse(orphans);
    reuse = false;
  }

  // 在输入框里打字也在改页面，可对话没变。对话里能改的框（写作框、改旧提问）不算
  const inInputBox = (record) => {
    const el = record.target instanceof Element ? record.target : record.target.parentElement;
    const box = el?.closest(COMPOSER);
    return Boolean(box) && !turns.some((t) => t.el.contains(box) || t.replies.some((reply) => reply.contains(box)));
  };

  new MutationObserver((records) => {
    const relevant = records.filter((r) => {
      if (isOwn(r.target) || inInputBox(r)) return false;
      const changed = [...r.addedNodes, ...r.removedNodes];
      return !changed.length || !changed.every(isOwn);
    });
    if (!relevant.length) return;
    for (const r of relevant) changedNodes.add(r.target);
    applyNow(records);
    keepHold();
    schedule();
  }).observe(document.body, { childList: true, subtree: true, characterData: true });

  // 打勾只改属性，上面看不到：点了勾选框（或它旁边的字）也同步一次，副本里的勾跟着走
  document.addEventListener(
    'click',
    (e) => e.target instanceof Element && e.target.closest(`${CHECKBOX}, label`) && setTimeout(schedule, 50),
    true
  );

  let frame = 0;
  let settle = 0;
  document.addEventListener(
    'scroll',
    () => {
      keepHold();
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        closePaletteIfMoved();
        updateCurrent();
        placeFollow();
        placeGutters();
        placePins();
        renderToc();
        markShelf();
        hideNamer();
        placeGuide();
      });
      clearTimeout(settle);
      settle = setTimeout(schedule, 200);
    },
    { capture: true, passive: true }
  );
  addEventListener('resize', () => {
    notColumn = new WeakSet();
    reflow();
  });

  document.documentElement.append(palette);
  sync();
  loadStored();
  // 顺便让后台看看有没有新版（它自己限制一天一次）
  try {
    globalThis.chrome?.runtime?.sendMessage({ type: 'update-check' }, () => void globalThis.chrome.runtime.lastError);
  } catch {
    // 扩展刚被重新加载
  }
});
