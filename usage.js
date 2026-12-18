// SPDX-License-Identifier: GPL-3.0-only
// 用量读取：只在 ChatGPT / Claude / Gemini 的页面里运行，而且只有你在扩展面板里把这个平台加进去之后才会读。
//
// 做法：用你已经登录的这个页面，向网站自己的用量接口发一个同源请求（和你在“设置 → 用量”里看到的是同一份数据），
// 只把“已用百分比、窗口长度、重置时间”写进 chrome.storage.local，别的什么都不存：
//   · 不读也不存对话内容；
//   · ChatGPT 的登录凭证、Gemini 的页面令牌只在这一次请求里用，用完就丢，不写进任何地方；
//   · 不向任何第三方发送数据。
// 这些接口是网站自己的、没有公开文档，改版后可能读不到，读不到时面板会如实写出来，不会编数字。
(() => {
  if (globalThis.__acfUsage) return;
  globalThis.__acfUsage = true;

  const platform = location.hostname === 'claude.ai' ? 'claude' : location.hostname === 'gemini.google.com' ? 'gemini' : 'chatgpt';
  const store = chrome.storage.local;
  const EVERY = 5 * 60 * 1000; // 页面开着时，多久重读一次
  const MIN_GAP = 60 * 1000; // 多个标签页同时开着时，别重复读
  let busy = false;

  const alive = () => {
    try {
      return !!chrome.runtime?.id;
    } catch {
      return false;
    }
  };

  const num = (v) => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const percent = (v) => {
    const n = num(v);
    return n === null ? null : Math.max(0, Math.min(100, Math.round(n * 10) / 10));
  };
  // 时间可能是 ISO 字符串、秒或毫秒
  const when = (v) => {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number' || /^\d+(\.\d+)?$/.test(String(v))) {
      const n = Number(v);
      return n < 1e12 ? n * 1000 : n;
    }
    const t = Date.parse(v);
    return Number.isFinite(t) ? t : null;
  };

  async function getJSON(path, headers) {
    const res = await fetch(path, { credentials: 'same-origin', headers: { accept: 'application/json', ...headers } });
    if (res.status === 401 || res.status === 403) throw Object.assign(new Error('auth'), { auth: true });
    if (!res.ok) throw new Error(`http ${res.status}`);
    return res.json();
  }

  // 每个窗口：{ secs 窗口长度（秒）, used 已用百分比, reset 重置时刻（毫秒）}
  async function readClaude() {
    const orgs = await getJSON('/api/organizations');
    const list = Array.isArray(orgs) ? orgs : [];
    const org = list.find((o) => Array.isArray(o?.capabilities) && o.capabilities.includes('chat')) || list[0];
    if (!org?.uuid) throw Object.assign(new Error('no org'), { auth: true });
    const data = await getJSON(`/api/organizations/${encodeURIComponent(org.uuid)}/usage`);
    const out = [];
    for (const [key, secs] of [['five_hour', 5 * 3600], ['seven_day', 7 * 86400]]) {
      const used = percent(data?.[key]?.utilization);
      if (used !== null) out.push({ secs, used, reset: when(data[key].resets_at) });
    }
    return out;
  }

  async function readChatGPT() {
    const session = await getJSON('/api/auth/session');
    const token = session?.accessToken; // 只放在这个变量里，函数结束就没了
    if (!token) throw Object.assign(new Error('no token'), { auth: true });
    const data = await getJSON('/backend-api/wham/usage', { authorization: `Bearer ${token}` });
    const rate = data?.rate_limit || {};
    const out = [];
    [rate.primary_window, rate.secondary_window].forEach((w, i) => {
      const used = percent(w?.used_percent);
      if (used === null) return;
      const secs = num(w.limit_window_seconds) || (i === 0 ? 5 * 3600 : 7 * 86400);
      const after = num(w.reset_after_seconds);
      out.push({ secs, used, reset: when(w.reset_at) ?? (after === null ? null : Date.now() + after * 1000) });
    });
    return out;
  }

  // Gemini：设置 → 使用限额 那一页用的是网站自己的内部接口（batchexecute 的 jSf9Qc）。
  // 先从页面 HTML 里取出这一次的页面令牌（SNlM0e，只放在变量里），再带着去问一次；回来的是
  // [2, [[?, 已用比例 0~1, 种类 1=当前 2=每周, 重置时间 [秒, 纳秒]], …], false]。
  // 形状对不上就一律当读不到，不去猜、不编数字。
  const bracket = (v) => (Array.isArray(v) ? v : null);
  const firstSecond = (v) => {
    if (typeof v === 'number') return v > 1e9 && v < 1e11 ? v : null;
    if (!Array.isArray(v)) return null;
    for (const x of v) {
      const n = firstSecond(x);
      if (n !== null) return n;
    }
    return null;
  };
  // 回应是 )]}' 开头、一行长度一行 JSON 的分块；找出 jSf9Qc 那一块，里面的数据是一个字符串化的 JSON
  function geminiPayload(text) {
    for (const line of String(text).split('\n')) {
      if (line[0] !== '[') continue;
      let chunk;
      try {
        chunk = JSON.parse(line);
      } catch {
        continue;
      }
      for (const item of bracket(chunk) || []) {
        if (Array.isArray(item) && item[0] === 'wrb.fr' && item[1] === 'jSf9Qc' && typeof item[2] === 'string') return JSON.parse(item[2]);
      }
    }
    return null;
  }
  function geminiWindows(payload) {
    const out = [];
    for (const e of bracket(bracket(payload)?.[1]) || []) {
      const frac = num(bracket(e)?.[1]);
      const kind = num(e?.[2]);
      if (frac === null || frac < 0 || frac > 1.0001 || (kind !== 1 && kind !== 2)) continue;
      const secs = firstSecond(e[3]);
      out.push({ secs: kind === 1 ? 5 * 3600 : 7 * 86400, used: percent(frac * 100), reset: secs === null ? null : secs * 1000 });
    }
    return out.sort((a, b) => a.secs - b.secs);
  }
  async function readGemini() {
    const base = (location.pathname.match(/^\/u\/\d+/) || [''])[0]; // 多账号时是 /u/1 这样的前缀
    const page = await (await fetch(`${base}/app`, { credentials: 'same-origin' })).text();
    const token = (page.match(/"SNlM0e":"([^"]+)"/) || [])[1];
    if (!token) throw Object.assign(new Error('no token'), { auth: true });
    const body = `f.req=${encodeURIComponent('[[["jSf9Qc","[]",null,"generic"]]]')}&at=${encodeURIComponent(token)}`;
    const res = await fetch(`${base}/_/BardChatUi/data/batchexecute?rpcids=jSf9Qc&rt=c`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8', 'x-same-domain': '1' },
      body,
    });
    if (res.status === 401 || res.status === 403) throw Object.assign(new Error('auth'), { auth: true });
    if (!res.ok) throw new Error(`http ${res.status}`);
    const wins = geminiWindows(geminiPayload(await res.text()));
    if (!wins.length) throw new Error('shape');
    return wins;
  }

  // 中间的小图标：用这个网站自己的 favicon，不自己画别人的商标。
  // 先按页面声明的几个图标逐个试着读成本地图片；跨域读不了（比如图标放在别的域名）就只记下地址，popup 里直接显示。
  async function readIcon() {
    const declared = [...document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]')].map((l) => l.href).filter((u) => /^https:/.test(u));
    const list = [...new Set(declared.length ? declared : [`${location.origin}/favicon.ico`])];
    for (const url of list) {
      try {
        const res = await fetch(url, { credentials: 'omit' });
        if (!res.ok) continue;
        const blob = await res.blob();
        if (!blob.type.startsWith('image/') || blob.size > 40000) continue;
        const data = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => resolve('');
          reader.readAsDataURL(blob);
        });
        if (data) return { data, url: '' };
      } catch {
        // 换下一个
      }
    }
    return { data: '', url: declared[0] || '' };
  }

  async function refresh(force) {
    if (busy || !alive()) return;
    busy = true;
    try {
      const { usagePrefs, usage } = await store.get(['usagePrefs', 'usage']);
      if (!usagePrefs?.platforms?.includes(platform)) return;
      const prev = usage?.[platform] || {};
      if (!force && prev.tried && Date.now() - prev.tried < MIN_GAP) return;
      const next = { ...prev, tried: Date.now() };
      try {
        next.windows = await (platform === 'claude' ? readClaude() : platform === 'gemini' ? readGemini() : readChatGPT());
        next.at = Date.now();
        next.err = next.windows.length ? '' : 'none'; // 读到了，但没有用量数据（比如免费版）
      } catch (e) {
        next.err = e?.auth ? 'auth' : 'error';
      }
      if (!next.icon) {
        const got = await readIcon().catch(() => ({ data: '', url: '' }));
        next.icon = got.data;
        next.iconUrl = got.url;
      }
      const cur = (await store.get('usage')).usage || {};
      await store.set({ usage: { ...cur, [platform]: next } });
    } catch {
      // 扩展刚被重新加载时，这里会报“上下文失效”，不用理它
    } finally {
      busy = false;
    }
  }

  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      const added = changes.usagePrefs && !changes.usagePrefs.oldValue?.platforms?.includes(platform) && changes.usagePrefs.newValue?.platforms?.includes(platform);
      if (added || changes.usageRefresh) refresh(true);
    });
  } catch {
    return;
  }
  setTimeout(() => refresh(false), 2500);
  setInterval(() => {
    if (!document.hidden) refresh(false);
  }, EVERY);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh(false);
  });
})();
