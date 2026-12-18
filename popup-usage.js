// SPDX-License-Identifier: GPL-3.0-only
'use strict';

// 面板左上角的用量图标（版本号左边）。
//   · 没加平台时是电池，接本机电量；加了平台就把每个平台都画出来（顶栏放不下的收进小面板）；
//   · 点开小面板，最下面的加号用来再加平台；
//   · 平台的图标沿用“上下两个半圆”：上半圆 = 5 小时，下半圆 = 本周，中间放站点自己的小图标；
//   · 悬停上半圆 / 下半圆：这个窗口多久后重置；悬停中间的图标：最近一次重置的时间（周额度用完了就只看周）；
//   · 数字由 usage.js 在你已登录的 ChatGPT / Claude 页面里读出来，存在 chrome.storage.local 的 usage 里。
(() => {
  const T = globalThis.ACF_I18N.t;
  const $ = (id) => document.getElementById(id);
  const store = chrome.storage.local;
  const NS = 'http://www.w3.org/2000/svg';

  // 目前能读到用量的平台。以后多了，往这里加一行（再写一个读取函数）就行。
  const PLATFORMS = {
    chatgpt: { name: 'ChatGPT', home: 'https://chatgpt.com/', letter: 'G' },
    claude: { name: 'Claude', home: 'https://claude.ai/', letter: 'C' },
    gemini: { name: 'Gemini', home: 'https://gemini.google.com/', letter: 'Ge' },
  };

  let prefs = { platforms: [] };
  let usage = {};
  let battery = null;

  // ------------------------------------------------------------ 画图

  const el = (tag, attrs = {}, parent) => {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    parent?.append(node);
    return node;
  };
  const point = (deg, r = 10) => {
    const a = (deg * Math.PI) / 180;
    return `${(12 + r * Math.cos(a)).toFixed(2)} ${(12 - r * Math.sin(a)).toFixed(2)}`;
  };
  // 上半圆从左到右，下半圆也从左到右；两半之间留一道缝
  const ARC_TOP = `M${point(172)} A10 10 0 0 1 ${point(8)}`;
  const ARC_BOTTOM = `M${point(188)} A10 10 0 0 0 ${point(352)}`;
  const tone = (left) => (left < 10 ? '#e5484d' : left < 30 ? '#f59e0b' : '#3b82f6');

  function batterySvg(level, charging) {
    const svg = el('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', class: 'ug' });
    el('rect', { x: 2, y: 7, width: 18, height: 10, rx: 2.6, class: 'ug-line' }, svg);
    el('rect', { x: 21, y: 10.5, width: 1.6, height: 3, rx: 0.8, class: 'ug-solid' }, svg);
    if (level !== null) {
      const w = Math.max(1.2, 14.4 * level);
      el('rect', { x: 3.8, y: 8.8, width: w.toFixed(2), height: 6.4, rx: 1.2, class: 'ug-solid', style: `fill:${tone(level * 100)}` }, svg);
    }
    if (charging) el('path', { d: 'M12.6 8.2l-3.4 4.2h2.6l-.6 3.4 3.4-4.2h-2.6z', class: 'ug-bolt' }, svg);
    return svg;
  }

  const withTitle = (node, text) => {
    const t = document.createElementNS(NS, 'title');
    t.textContent = text;
    node.append(t);
    return node;
  };

  // 第一个窗口画上半圆，第二个画下半圆；三块热区各自带悬停文字：上半、下半、中间的图标
  function gaugeSvg(platformId, wins) {
    const svg = el('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', class: 'ug', 'data-platform': platformId });
    withTitle(el('rect', { x: 0, y: 0, width: 24, height: 12, fill: 'transparent', 'data-zone': 'top' }, svg), zoneText(platformId, wins[0]));
    withTitle(el('rect', { x: 0, y: 12, width: 24, height: 12, fill: 'transparent', 'data-zone': 'bottom' }, svg), zoneText(platformId, wins[1]));
    [ARC_TOP, ARC_BOTTOM].forEach((d, i) => {
      el('path', { d, class: 'ug-track', pathLength: 100 }, svg);
      const left = wins[i]?.left;
      if (left !== undefined && left > 0.5) {
        el('path', { d, class: 'ug-fill', pathLength: 100, 'stroke-dasharray': `${left} 100`, style: `stroke:${tone(left)}` }, svg);
      }
    });
    const logo = usage[platformId]?.icon;
    const logoUrl = usage[platformId]?.iconUrl;
    const logoSrc = typeof logo === 'string' && logo.startsWith('data:image/') ? logo : typeof logoUrl === 'string' && /^https:\/\//.test(logoUrl) ? logoUrl : '';
    if (logoSrc) {
      el('image', { href: logoSrc, x: 7, y: 7, width: 10, height: 10, preserveAspectRatio: 'xMidYMid meet', 'pointer-events': 'none' }, svg);
    } else {
      const text = el('text', { x: 12, y: 15, 'text-anchor': 'middle', class: 'ug-letter', 'pointer-events': 'none' }, svg);
      text.textContent = PLATFORMS[platformId].letter;
    }
    withTitle(el('circle', { cx: 12, cy: 12, r: 5.6, fill: 'transparent', 'data-zone': 'logo' }, svg), logoText(platformId));
    return svg;
  }

  // ------------------------------------------------------------ 数据整理

  // 重置时间已经过了的窗口，当作已经满血，等下一次读取再更新
  function windowsOf(id) {
    const now = Date.now();
    return (usage[id]?.windows || []).map((w) => {
      const reset = w.reset && w.reset <= now ? null : w.reset;
      const used = w.reset && w.reset <= now ? 0 : w.used;
      return { secs: w.secs, used, left: Math.max(0, Math.min(100, Math.round((100 - used) * 10) / 10)), reset, passed: !!(w.reset && w.reset <= now) };
    });
  }
  const winLabel = (secs) => {
    const h = Math.round(secs / 3600);
    if (h === 5) return T('5 小时');
    if (secs >= 6 * 86400 && secs <= 8 * 86400) return T('本周');
    return h < 48 ? T('{0} 小时', h) : T('{0} 天', Math.round(secs / 86400));
  };
  function resetText(w) {
    if (w.passed) return T('已重置');
    if (!w.reset) return '';
    const mins = Math.max(1, Math.round((w.reset - Date.now()) / 60000));
    if (mins < 60) return T('{0} 分钟后重置', mins);
    if (mins < 48 * 60) return T('{0} 小时后重置', Math.round(mins / 60));
    return T('{0} 天后重置', Math.round(mins / 1440));
  }
  const pctText = (w) => T('剩 {0}%', Math.round(w.left));
  // 还有多久：不带“重置”二字，和钟点放在一起用
  function inText(ms) {
    const mins = Math.max(1, Math.round(ms / 60000));
    if (mins < 60) return T('{0} 分钟后', mins);
    if (mins < 48 * 60) return T('{0} 小时后', Math.round(mins / 60));
    return T('{0} 天后', Math.round(mins / 1440));
  }
  function clockText(ts) {
    const lang = document.documentElement.lang || undefined;
    const d = new Date(ts);
    const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const time = new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit' }).format(d);
    const days = Math.round((day(d) - day(new Date())) / 86400000);
    if (days === 0) return T('今天 {0}', time);
    if (days === 1) return T('明天 {0}', time);
    if (days > 1 && days < 7) return `${new Intl.DateTimeFormat(lang, { weekday: 'short' }).format(d)} ${time}`;
    return `${new Intl.DateTimeFormat(lang, { month: 'numeric', day: 'numeric' }).format(d)} ${time}`;
  }
  const agoText = (ms) => {
    const mins = Math.round(ms / 60000);
    if (mins < 1) return T('刚刚');
    return mins < 120 ? T('{0} 分钟前', mins) : T('{0} 小时前', Math.round(mins / 60));
  };
  // 悬停半圆：这个窗口剩多少、多久后重置
  function zoneText(id, w) {
    if (!w) return `${PLATFORMS[id].name} · ${problemText(id) || ''}`.replace(/ · $/, '');
    const reset = resetText(w);
    return `${PLATFORMS[id].name} · ${winLabel(w.secs)}：${pctText(w)}${reset ? ` · ${reset}` : ''}`;
  }
  // 悬停中间的图标：最近一次重置的时间。周额度用完了，小时的就不用看了，只给周的
  function logoText(id) {
    const name = PLATFORMS[id].name;
    const wins = windowsOf(id).filter((w) => w.reset);
    const weekly = windowsOf(id).find((w) => w.secs >= 6 * 86400);
    let text = name;
    if (weekly && weekly.left <= 0 && weekly.reset) {
      text = `${name} · ${T('本周额度已用完，{0} 重置（{1}）', clockText(weekly.reset), inText(weekly.reset - Date.now()))}`;
    } else if (wins.length) {
      const next = wins.reduce((a, b) => (b.reset < a.reset ? b : a));
      text = `${name} · ${T('最近重置：{0}（{1}）', clockText(next.reset), inText(next.reset - Date.now()))}`;
    } else if (problemText(id)) text = `${name} · ${problemText(id)}`;
    const at = usage[id]?.at;
    return at ? `${text}\n${T('读取于 {0}', agoText(Date.now() - at))}` : text;
  }
  function ageText(id) {
    const at = usage[id]?.at;
    if (!at) return '';
    const mins = Math.round((Date.now() - at) / 60000);
    if (mins < 30) return '';
    return mins < 120 ? T('{0} 分钟前更新', mins) : T('{0} 小时前更新', Math.round(mins / 60));
  }
  function problemText(id) {
    const name = PLATFORMS[id].name;
    const u = usage[id];
    if (!u) return T('还没读到，打开一个 {0} 页面就会读', name);
    if (u.err === 'auth') return T('没读到，先在 {0} 登录一下', name);
    if (u.err === 'none') return T('读到了，但没有用量数据（免费版通常没有）');
    if (u.err === 'error') return T('读取失败，网站可能改版了');
    return '';
  }

  function batteryTitle() {
    if (!battery) return T('读不到本机电量');
    const n = Math.round(battery.level * 100);
    return battery.charging ? T('本机电量 {0}%，充电中', n) : T('本机电量 {0}%', n);
  }
  function platformTitle(id) {
    const wins = windowsOf(id);
    if (!wins.length) return `${PLATFORMS[id].name} · ${problemText(id)}`;
    return `${PLATFORMS[id].name} · ${wins.map((w) => `${winLabel(w.secs)} ${pctText(w)}`).join(' · ')}`;
  }
  const iconFor = (id) => (id === 'battery' ? batterySvg(battery ? battery.level : null, !!battery?.charging) : gaugeSvg(id, windowsOf(id)));

  // ------------------------------------------------------------ 画面

  const header = document.querySelector('header');
  const btn = $('usage-btn');
  const pop = $('usage-pop');
  const list = $('usage-list');
  const addable = $('usage-addable');
  const addBtn = $('usage-add');

  // 顶栏：加了平台就每个都画出来；一个都没加就是电池。放不下的（比如英文标题 + 新版提醒）从最后一个开始收起，小面板里都还在
  function renderHeader() {
    const ids = prefs.platforms;
    btn.replaceChildren(...(ids.length ? ids.map((id) => iconFor(id)) : [iconFor('battery')]));
    if (!ids.length) {
      btn.title = batteryTitle();
      btn.setAttribute('aria-label', batteryTitle());
    } else {
      btn.removeAttribute('title'); // 悬停文字由各块热区自己的 <title> 给
      btn.setAttribute('aria-label', ids.map(platformTitle).join('；'));
    }
    fit();
  }
  function fit() {
    const icons = [...btn.querySelectorAll('svg.ug')];
    for (const svg of icons) svg.removeAttribute('hidden');
    for (let i = icons.length - 1; i > 0 && header.scrollWidth > header.clientWidth + 0.5; i--) icons[i].setAttribute('hidden', '');
  }

  function row(id) {
    const li = document.createElement('li');
    li.className = 'urow';
    li.dataset.id = id;
    const main = document.createElement('div');
    main.className = 'urow-main';
    main.append(iconFor(id));
    const text = document.createElement('span');
    text.className = 'utext';
    const name = document.createElement('span');
    name.className = 'uname';
    name.textContent = id === 'battery' ? T('本机电量') : PLATFORMS[id].name;
    text.append(name);
    const line = (s, cls) => {
      if (!s) return;
      const d = document.createElement('span');
      d.className = `uline ${cls || ''}`;
      d.textContent = s;
      text.append(d);
    };
    if (id === 'battery') {
      line(battery ? `${Math.round(battery.level * 100)}%${battery.charging ? ` · ${T('充电中')}` : ''}` : T('读不到本机电量'));
    } else {
      const wins = windowsOf(id);
      for (const w of wins) line(`${winLabel(w.secs)} ${pctText(w)}${resetText(w) ? ` · ${resetText(w)}` : ''}`);
      const problem = problemText(id);
      if (problem && (!wins.length || usage[id]?.err)) line(problem, 'muted');
      line(ageText(id), 'muted');
    }
    main.append(text);
    li.append(main);
    if (id !== 'battery') {
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'icon urm';
      rm.dataset.remove = id;
      rm.title = T('移除');
      rm.setAttribute('aria-label', T('移除'));
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS(NS, 'use');
      use.setAttribute('href', '#i-x');
      svg.append(use);
      rm.append(svg);
      li.append(rm);
    }
    return li;
  }

  function renderPop() {
    list.replaceChildren(row('battery'), ...prefs.platforms.map(row));
    const rest = Object.keys(PLATFORMS).filter((id) => !prefs.platforms.includes(id));
    addable.replaceChildren(
      ...rest.map((id) => {
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'uadd-item';
        b.dataset.add = id;
        b.textContent = PLATFORMS[id].name;
        li.append(b);
        return li;
      }),
    );
    if (!rest.length) addable.hidden = true;
    addBtn.disabled = !rest.length;
    addBtn.title = rest.length ? T('添加平台') : T('目前能读到用量的就是 ChatGPT、Claude 和 Gemini');
    addBtn.setAttribute('aria-label', addBtn.title);
    addBtn.setAttribute('aria-expanded', String(!addable.hidden));
    $('usage-refresh').hidden = !prefs.platforms.length;
  }

  const render = () => {
    renderHeader();
    if (!pop.hidden) renderPop();
  };

  async function save() {
    await store.set({ usagePrefs: prefs });
    render();
  }

  function openPop(open) {
    pop.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    if (open) {
      addable.hidden = true;
      renderPop();
      const b = btn.getBoundingClientRect();
      const p = pop.getBoundingClientRect();
      pop.style.setProperty('--arrow', `${Math.max(10, b.left + Math.min(b.width, 30) / 2 - p.left - 4)}px`);
    }
  }

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    openPop(pop.hidden);
  });
  pop.addEventListener('click', (e) => e.stopPropagation());
  document.addEventListener('click', () => !pop.hidden && openPop(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !pop.hidden) {
      openPop(false);
      btn.focus();
    }
  });

  list.addEventListener('click', (e) => {
    const rm = e.target.closest('[data-remove]');
    if (!rm) return;
    prefs = { platforms: prefs.platforms.filter((p) => p !== rm.dataset.remove) };
    save();
  });

  addBtn.addEventListener('click', () => {
    addable.hidden = !addable.hidden;
    addBtn.setAttribute('aria-expanded', String(!addable.hidden));
  });
  addable.addEventListener('click', (e) => {
    const add = e.target.closest('[data-add]');
    if (!add) return;
    const id = add.dataset.add;
    addable.hidden = true;
    // 已经开着的该站点页面会立刻去读
    prefs = { platforms: [...prefs.platforms.filter((p) => p !== id), id] };
    save();
  });
  $('usage-refresh').addEventListener('click', () => store.set({ usageRefresh: Date.now() }));

  // ------------------------------------------------------------ 启动

  const known = (list) => (Array.isArray(list) ? list.filter((id) => PLATFORMS[id]) : []);
  store.get(['usagePrefs', 'usage']).then((got) => {
    prefs = { platforms: known(got.usagePrefs?.platforms) };
    usage = got.usage || {};
    render();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.usage) usage = changes.usage.newValue || {};
    if (changes.usagePrefs?.newValue) prefs = { platforms: known(changes.usagePrefs.newValue.platforms) };
    if (changes.usage || changes.usagePrefs) render();
  });
  // “有新版”的提示条出现时，顶栏变窄，重新算一遍放得下几个
  new MutationObserver(fit).observe($('update'), { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(fit).observe($('update-version'), { childList: true, characterData: true, subtree: true });

  // 本机电量：浏览器自带的接口，不需要任何权限；读不到就画一个空电池
  renderHeader();
  if (navigator.getBattery) {
    navigator
      .getBattery()
      .then((b) => {
        battery = b;
        for (const ev of ['levelchange', 'chargingchange']) b.addEventListener(ev, render);
        render();
      })
      .catch(() => {});
  }
})();
