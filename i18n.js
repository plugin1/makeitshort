// SPDX-License-Identifier: GPL-3.0-only
// 界面语言：源码里的文字是简体中文，用 T('中文原文') 取当前语言的译文；没有译文就原样显示。
// 译文表在 i18n-en.js、i18n-zh-hant.js 里，键就是中文原文，带参数的写成 {0}、{1}。
'use strict';

globalThis.ACF_I18N = (() => {
  const KEY = 'lang'; // chrome.storage.local 里存的语言选择
  const LS = 'acf-lang'; // 插件自己的页面（面板、收藏库）同步读用
  const LANGS = [
    ['auto', '自动 · Auto'],
    ['zh-CN', '简体中文'],
    ['zh-Hant', '繁體中文'],
    ['en', 'English'],
    ['ja', '日本語'],
  ];
  const dicts = {};

  // 跟着浏览器界面语言；还没有译文的语言先用英文
  function guess() {
    const raw = String(globalThis.chrome?.i18n?.getUILanguage?.() || globalThis.navigator?.language || 'zh-CN');
    if (/^zh-(TW|HK|MO)|^zh-Hant/i.test(raw)) return 'zh-Hant';
    if (/^zh/i.test(raw)) return 'zh-CN';
    if (/^ja/i.test(raw)) return 'ja';
    return 'en';
  }

  const resolve = (pref) => (LANGS.some(([value]) => value === pref) && pref !== 'auto' ? pref : guess());
  let pref = 'auto';
  let lang = guess();

  // 插件自己的页面可以同步读到上次的选择，一开始就是对的语言
  try {
    const saved = globalThis.localStorage?.getItem(LS);
    if (saved && location.protocol === 'chrome-extension:') {
      pref = saved;
      lang = resolve(saved);
    }
  } catch {
    // 后台脚本没有 localStorage
  }

  function setPref(next) {
    pref = LANGS.some(([value]) => value === next) ? next : 'auto';
    lang = resolve(pref);
    try {
      if (location.protocol === 'chrome-extension:') globalThis.localStorage?.setItem(LS, pref);
    } catch {
      // 后台脚本没有 localStorage
    }
  }

  // 读 chrome.storage.local 里的选择；读不到（扩展刚被重新加载等）就用浏览器语言
  function load() {
    return new Promise((done) => {
      try {
        globalThis.chrome.storage.local.get(KEY, (all) => {
          void globalThis.chrome.runtime.lastError;
          setPref(all?.[KEY]);
          done();
        });
      } catch {
        done();
      }
    });
  }

  const ready = (run) => void load().then(run, run);

  function t(source, ...args) {
    const dict = dicts[lang];
    let out = dict && Object.prototype.hasOwnProperty.call(dict, source) ? dict[source] : source;
    if (args.length) out = out.replace(/\{(\d+)\}/g, (hole, i) => (args[i] === undefined ? hole : args[i]));
    return out;
  }

  // 静态页面（面板、收藏库）：文字节点和 title / aria-label / placeholder 照表替换
  const ATTRS = ['title', 'aria-label', 'placeholder'];
  function translateDocument(root = document) {
    document.documentElement.lang = htmlLang();
    if (lang === 'zh-CN') return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const texts = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) texts.push(node);
    for (const node of texts) {
      const trimmed = node.nodeValue.trim();
      if (!trimmed || node.parentElement?.closest('script, style')) continue;
      const out = t(trimmed);
      if (out === trimmed) continue;
      node.nodeValue = /^\s|\s$/.test(out) ? out : node.nodeValue.replace(trimmed, out);
    }
    for (const el of root.querySelectorAll('*')) {
      for (const name of ATTRS) {
        const value = el.getAttribute(name);
        if (value) el.setAttribute(name, t(value));
      }
    }
    if (document.title) document.title = t(document.title);
  }

  const htmlLang = () => lang;
  const locale = () => ({ 'zh-CN': 'zh-CN', 'zh-Hant': 'zh-TW', en: 'en', ja: 'ja-JP' })[lang];

  return {
    LANGS, add: (name, dict) => (dicts[name] = { ...dicts[name], ...dict }),
    t, load, ready, setPref, translateDocument, htmlLang, locale,
    pref: () => pref, lang: () => lang,
  };
})();
