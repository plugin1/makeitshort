# 长话短收 · Make It Short

**English** | [简体中文](README.md)

A Chrome extension for long AI chats: **fold** what you've read, **pin** what you want to keep, **jump** to what you're looking for, **take away** what you need.

Works on 11 chat sites including ChatGPT, Claude and Gemini · Everything stays in your browser · GPL-3.0

> **How to find it**: search GitHub for `makeitshort`, look for the Chinese name 「长话短收」 and the author [plugin1](https://github.com/plugin1). Please star it!!!

> **Heads-up: the extension's interface is currently Chinese only.** This page gives the Chinese label in 「」 next to its English meaning, so you can follow along.

![Folding a reply](docs/fold.gif)

## Why

Once a chat gets long:

- Replies pile up screen after screen, and finding an earlier conclusion means a lot of scrolling.
- What matters is often a single sentence, buried in long stretches of filler.
- Good answers end up scattered across chats and sites, and you can't find them when you need them.

Make It Short turns a long chat into a short one: fold what you've read, pin what you want to keep, jump to what you're after in one click, and take away what you need in one more. Folded content is still there; open it again any time.

## Install

1. On this page click **Code → Download ZIP**, unzip it, and put the folder somewhere permanent. Don't delete or move it after installing.
2. Open `chrome://extensions` in Chrome (`edge://extensions` in Edge).
3. Turn on "Developer mode" (top right).
4. Click "Load unpacked" (「加载未打包的扩展程序」) and pick the folder you just unzipped (you should see `manifest.json` right inside it).
5. Refresh any AI chat pages you already have open.

Extensions installed this way don't update themselves. To update, overwrite the old folder with the new files, click "Reload" (「重新加载」) on the extensions page, then refresh the chat pages. When a new version is out, the toolbar icon will tell you (see [Update notice](#update-notice)).

## Getting started

The first time you open a chat, a short guide on the page points things out. You can replay it any time with 「重看引导」 (replay the guide) at the top of the extension panel.

One rule to remember: **what can be folded has a `v`, what can be kept has a pin, and the circle color-marks a whole Q&A.**

| To do this | Do this |
|---|---|
| Fold a reply | Click the `v` to the left of the prompt; click again, or click the snippet left behind, to unfold |
| Keep one paragraph or table | Hover over it and click the pin on its left |
| Pin a few words as a sub-heading | Select the words, click 「钉为小标题」 (pin as sub-heading) |
| Color-mark a Q&A | Click the circle next to the prompt; click again within 3 seconds to change color |
| Jump to a prompt | Click the tick rail on the left |
| Jump to a sub-heading inside a reply | Click the short lines on the right |
| See only what you pinned | Click the pin below the navigation rail |
| Take things away | Top-right list → export icon |

## Fold

- Click the `v` left of a prompt to fold that reply, including the "thought for a few seconds" part and generated images. The beginning of the reply stays next to the prompt, and together they take exactly one line, no extra height.
- While you're reading and the prompt has scrolled off screen, a `v` follows you on the left. Click it to fold the reply you're reading. There's also a fold button in the icon row at the end of each reply.
- **Blocks** inside a reply can be folded on their own: code, tables, images, writing blocks, quotes, formulas, charts, files, videos, as well as bullet lists and checklists. Taller blocks and lists have a `v` on their left.
- If your own prompt is longer than one line, there's a collapse button under the `v` that keeps only the first line.
- Folds survive a refresh.
- Look where you want to look: fold everything and the whole conversation fits on one screen; open the one you want.

## Pin

![Folding a reply after pinning a paragraph and a table](docs/pin.gif)

- What you can pin: a paragraph, a list item, a source line, an image, a table, a code block, a whole checklist.
- Hover over the content and click the pin on its left; click again to remove it.
- **Pin selected text**: select a few words (up to 40 characters) and click 「钉为小标题」 (pin as sub-heading); it also goes into the reply outline. Select a larger passage and click 「钉住所选」 (pin selection) to pin the whole thing; a vertical line beside it marks the range.
- When you fold a whole reply, the pinned content stays under the prompt and the rest folds away.
- **Pins only**: click the pin below the navigation rail and the chat area switches to a single page that shows only what you pinned. Each item can be removed or sent back to its original spot. Press `Esc` to leave. This page uses the copy saved on your machine at pin time, so parts of a long chat that haven't loaded are included too.

## Color marks

Click the circle left of a prompt to mark it red right away; click again within 3 seconds to change color, and after a moment click once more to clear it. The mark covers the whole Q&A. To keep just one part of it, use a pin.

## Navigate

**Prompt index**　The tick rail on the left: each short line is one prompt. Hover for a preview, click to jump. It appears once the chat has at least two rounds.

Above the rail:

- `↥` Load all prompts: only shown on sites that load a chat in segments. It scrolls to the very top, records every prompt on the rail, then returns to where you were.
- Double arrow: fold all / unfold all.

**Reply outline**

![Reply outline and pinned sub-headings](docs/outline.gif)

- While you read a long reply, a column of short lines appears on the right; hover to see the sub-heading, click to jump there.
- Sub-headings come from the reply's own headings (or bold text on a line by itself if there are none), plus the ones you pinned.
- Click the dot at the very top of the lines to put this prompt and its sub-headings in the top-right list, so they stay visible and clickable as you scroll to other replies.

**Shortcuts**

| Action | Mac | Windows |
|---|---|---|
| Previous prompt | `⌥⇧K` | `Alt+Shift+K` |
| Next prompt | `⌥⇧J` | `Alt+Shift+J` |
| Fold / unfold the reply you're reading | `⌥⇧H` | `Alt+Shift+H` |
| Undo | `⌘Z` | `Ctrl+Z` |
| Redo | `⇧⌘Z` | `Ctrl+Shift+Z` |

To change them, open `chrome://extensions/shortcuts`.

## Take away

**This chat's list**　Top right, it lists everything color-marked or pinned in this chat, one line each in chat order: click the text to jump there, click the dot to change or clear its color, click the pin to remove it. When there are two or more kinds, you can filter by pin or by color. If space runs out it shrinks to a column of dots that expand on hover.

**All chats and the library**

![The library](docs/library.gif)

- Click the extension icon in the browser toolbar. 「全部对话」 (all chats) lists the pins and marks from every chat on every site; you can filter them and click one to go there.
- 「收藏库」 (library) at the top opens a full page: images, tables and code laid out as they are. You can filter, search, go back to the original, copy a single item, or remove it (undoable).

**Export**　The list, all chats and the library all have an export icon:

- **Copy rich text**: copies with formatting, ready to paste into Notes, Word, Feishu and the like; pasted into a plain-text box you get Markdown. Whether images come along depends on the app you paste into.
- **Download as web page**: saves a single `.html` file with images, tables and code inside; open it in any browser, or print it to PDF.

Content that you only pinned is exported without its prompt.

## Handy extras

- **Width adjustment**: drag the vertical line at either side of the chat column, and that side moves; hold `⌥ Option` (`Alt` on Windows) to move both sides together; double-click to reset.
- **Stay put on send**: after you send a new prompt, the view stays where it was instead of jumping to the bottom. Scroll or click and it goes back to normal. To see the new reply, use the site's own "back to bottom" arrow.
- **Undo and redo**: undoes the extension's last action (fold, color mark, pin, column width). While your cursor is in an input box, writing block or code editor, the extension leaves the keys alone. Steps from before a page refresh can't be undone.

## Extension panel

Click the extension icon in the browser toolbar (it may be hidden under the puzzle icon):

- All chats, with the library and 「重看引导」 (replay the guide) at the top.
- Feature switches: prompt index, reply outline, width adjustment, fold in place, color marks, long-text collapse, keep pins, stay put on send, first-line preview, remember state, update notice.
- Quick actions: current key bindings, undo and mark gestures, change shortcuts.

### Update notice

Once a day it checks this project's GitHub for the version number. When a new version is out, a pin appears on the toolbar icon and the panel shows a download link. It only reads the version number and sends nothing; you can turn it off in the panel.

### Codex reset reminders (off by default)

- **Official resets and coupons**: when on, it checks [Codex Resets](https://codex-resets.com) every half hour and pops up a system notification for anything new. That site is third-party, not official OpenAI, so reminders may come late or be missed.
- **Your own coupons**: enter an expiry date and you'll be reminded 3 days and 1 day before. No network needed.
- Reminders only work while the browser is open. When there are unseen reminders, a pin appears on the toolbar icon; it comes off once you've looked in the panel.

## Supported sites

| Site | Status |
|---|---|
| ChatGPT, Claude, Gemini | Tested on the live pages |
| DeepSeek, Kimi, Doubao, Tongyi Qianwen, Qwen Chat, Tencent Yuanbao, Grok, Zhipu Qingyan | Adapted to each page's structure, not individually tested yet |

If something doesn't work, please open an [Issue](../../issues).

## Privacy

- **Permissions**: only `storage` and `unlimitedStorage` (local storage without the 10 MB cap, used for images inside marked content), and it runs only on the sites listed above.
- **Stored on your machine**:
    - Settings: panel switches, chat width.
    - Fold records: the chat's URL path, message numbers and checksums, for at most your 200 most recent chats; turning off "remember state" in the panel clears them.
    - Marked and pinned content: text, code, tables, images, plus the prompt, chat title and URL, used for the top-right list, all chats, the library, pins-only view and export. Clearing a mark or removing a pin deletes it. No other chat content is saved.
    - Sub-heading text, and the prompt beginnings you put in the top-right list.
    - Codex reminder settings.
- **Network**:
    - On export and when opening the library, it fetches images from the addresses where they originally live.
    - Update notice: once a day it reads the public version number from GitHub (`raw.githubusercontent.com`), with no identity or content attached. You can turn it off.
    - Codex reset reminders: off by default; only when turned on does it ask for notification permission and access to codex-resets.com, and it reads only that site's public reset records.
- **What never happens**: chat content is never sent to any third party. Content leaves the extension only when you click "Copy rich text" or "Download as web page" (into the clipboard or your downloads folder).
- The undo history lives only in the current page's memory and is cleared on refresh.

## Known limitations

- On ChatGPT, Claude, DeepSeek and Doubao, long chats only load the messages near the screen, so the tick rail shows just what has loaded. Click `↥` to load all prompts; after a refresh you need to load them again.
- Some sites don't allow their images to be read; the export then keeps only the original link, which may expire.
- Writing blocks have no fixed tag and are recognized by their shape, so a site redesign may break the detection.
- If a prompt has been edited, the marks that were on the old version no longer line up.
- After a refresh, what's remembered is the replies that were actually folded; replies that hadn't loaded yet when you clicked "fold all" are unfolded after a refresh.
- The fold button at the end of a reply only appears if the site's icon row can be found.

## Report a bug

After a site redesign some features may stop working. On the page that has the problem, click the extension icon → 「复制 Bug 诊断信息」 (copy bug diagnostics) and paste it into an Issue. It contains only page structure (tag names, class names, attribute names) and performance numbers, not chat text; after copying, the panel shows it in full so you can read it before posting.

If you can edit code: every site's page selectors live in `sites.js`.

## If it's useful

Please star it!!! Click **Star** at the top right of this page; it's the best support there is. Search GitHub for `makeitshort`, look for the Chinese name 「长话短收」 and the author plugin1.

## License and credits

This project is released under [GPL-3.0-only](./LICENSE).

Some of the per-site page selectors are adapted from [Ophel](https://github.com/urzeye/ophel) (© urzeye, GPL-3.0-only).
