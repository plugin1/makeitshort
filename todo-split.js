// SPDX-License-Identifier: GPL-3.0-only
// 提问清单：把一段提问自动拆成一条一条。
//
// 自动分点只是个猜测，猜不准的地方交给“手动分点”（面板里用回车自己分）。顺序是：
//   1. 行首带编号 / 项目符号的（1. 1、 (1) ① 一、 - • …）：每个符号一项，没符号的行接在上一项后面；
//   2. 一行里连着写的编号（1. … 2. … 3. …）：按编号切开；
//   3. 分了好几行 / 好几段：一行一项（太长的行再按句号、分号切）；
//   4. 只有一行：按句号、分号、问号、感叹号切；还是切不开，就在“，然后 / ，并且 / ，最后…”这类连词前切。
// 返回 [{ t: 文字, head?: true }]；head 是“清单前的开场白”（比如“请做下面几件事：”），不带勾选框。
(() => {
  const MAX_ITEMS = 60;

  // 行首的编号 / 项目符号。小数（1.5）和年份（2024）不算
  const MARK =
    /^\s*(?:[（(]\s*\d{1,2}\s*[)）]|\d{1,2}\s*[、．)）:：]|\d{1,2}\s*\.(?!\d)|[①-⑳⑴-⒇]|[一二三四五六七八九十]{1,3}\s*[、．.)）]|[-*•·▪◦‣–—]\s+)/;

  const SENTENCE_END = /(?<=[。；;！!？?])\s*/;
  const SENTENCE_EN = /(?<=[.!?])\s+(?=[A-Z0-9"“(])/;
  const CONNECT_ZH = /[，,、;；]\s*(?=(?:然后|接着|之后|最后|并且|而且|同时|另外|此外|还有|以及|再就是))/;
  const CONNECT_EN = /[,;]\s*(?=(?:and then|then|also|finally|next|additionally|after that)\b)/i;

  const clean = (raw) =>
    String(raw || '')
      .replace(/\r\n?/g, '\n')
      .replace(/\u00a0/g, ' ')
      .replace(/[ \t]+\n/g, '\n')
      .trim();

  const pieces = (text, splitters) => {
    let list = [text];
    for (const re of splitters) {
      const next = list.flatMap((s) => s.split(re));
      if (next.filter((s) => s.trim()).length > list.length) {
        list = next;
        break;
      }
    }
    return list.map((s) => s.trim()).filter(Boolean);
  };

  // 太短的碎片并回前一项（“好的。”“OK。”这类客套话）
  const mend = (list) => {
    const out = [];
    for (const t of list) {
      if (out.length && t.replace(/[\s\p{P}]/gu, '').length < 3) out[out.length - 1] += t;
      else out.push(t);
    }
    return out;
  };

  // 一行里连着写的 “1. … 2. … 3. …”：编号从 1 开始、一个接一个
  function inlineNumbered(line) {
    const found = [...line.matchAll(/(?:^|[\s，,；;。：:])[（(]?(\d{1,2})\s*[、．)）.](?!\d)\s*/g)];
    if (found.length < 2 || Number(found[0][1]) !== 1) return null;
    for (let i = 1; i < found.length; i++) if (Number(found[i][1]) !== Number(found[i - 1][1]) + 1) return null;
    const cuts = found.map((m) => m.index + (m[0].match(/^[\s，,；;。：:]/) ? 1 : 0));
    const parts = [];
    if (cuts[0] > 0) parts.push({ t: line.slice(0, cuts[0]).trim(), head: true });
    cuts.forEach((at, i) => parts.push({ t: line.slice(at, cuts[i + 1] ?? line.length).trim().replace(/[，,；;]$/, '') }));
    return parts.filter((p) => p.t);
  }

  function auto(raw) {
    const text = clean(raw);
    if (!text) return [];
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);

    // 1. 行首有编号 / 符号
    if (lines.filter((l) => MARK.test(l)).length >= 2) {
      const out = [];
      let cur = null;
      for (const line of lines) {
        if (MARK.test(line)) out.push((cur = { t: line }));
        else if (cur) cur.t += `\n${line}`;
        else out.push({ t: line, head: true });
      }
      return out.slice(0, MAX_ITEMS);
    }

    // 2. 一行里连着写的编号
    if (lines.length === 1) {
      const inline = inlineNumbered(lines[0]);
      if (inline) return inline.slice(0, MAX_ITEMS);
    }

    // 3. 好几行 / 好几段：一行一项；结尾是冒号的当开场白；太长的行再按句子切
    if (lines.length >= 2) {
      const out = [];
      for (const line of lines) {
        if (/[:：]$/.test(line)) {
          out.push({ t: line, head: true });
          continue;
        }
        const parts = line.length > 120 ? mend(pieces(line, [SENTENCE_END, SENTENCE_EN])) : [line];
        for (const t of parts) out.push({ t });
      }
      return out.slice(0, MAX_ITEMS);
    }

    // 4. 只有一行：句子，再不行就找连词
    const one = lines[0];
    const parts = mend(pieces(one, [SENTENCE_END, SENTENCE_EN, CONNECT_ZH, CONNECT_EN]));
    return parts.map((t) => ({ t })).slice(0, MAX_ITEMS);
  }

  // 手动分点：文本框里一行一项
  const manual = (raw) =>
    String(raw || '')
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, MAX_ITEMS)
      .map((t) => ({ t }));

  globalThis.ACF_SPLIT = { auto, manual, MARK };
})();
