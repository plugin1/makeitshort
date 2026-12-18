# 长话短收 · Make It Short

**English** | [简体中文](README.md)

A Chrome extension for long AI chats: **fold** what you've read, **pin** what you want to keep, **jump** to what you're looking for, **take away** what you need.

Works on 11 chat sites including ChatGPT, Claude and Gemini · Everything stays in your browser · GPL-3.0

> **How to find it**: search GitHub for `makeitshort`, look for the Chinese name 「长话短收」 and the author [plugin1](https://github.com/plugin1). Please star it!!!

> **Languages**: the interface follows your browser's language: English, Simplified Chinese, Traditional Chinese or Japanese. To pick one yourself, click the toolbar icon → "Switches" → "Language". Chat pages need a refresh to pick up the change.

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
4. Click "Load unpacked" and pick the folder you just unzipped (you should see `manifest.json` right inside it).
5. Refresh any AI chat pages you already have open.

Extensions installed this way don't update themselves. To update, overwrite the old folder with the new files, click "Reload" on the extensions page, then refresh the chat pages. When a new version is out, the toolbar icon will tell you (see [Update notice](#update-notice)).

## Getting started

The first time you open a chat, a short guide on the page points things out. You can replay it any time with the ? icon at the top right of the extension panel.

One rule to remember: **what can be folded has a `v`, what can be kept has a pin, and the circle color-marks a whole Q&A.**

| To do this | Do this |
|---|---|
| Fold a reply | Click the `v` to the left of the prompt; click again, or click the snippet left behind, to unfold |
| Keep one paragraph or table | Hover over it and click the pin beside it |
| Pin a few words as a sub-heading | Select the words, click "Pin as sub-heading" |
| Color-mark a Q&A | Click the circle next to the prompt; click again within 3 seconds to change color |
| Check a reply against your own multi-part prompt | Click the small “pin through a sheet of paper” icon beside the prompt to turn it into a checklist |
| Switch to another chat | Hold `⌘` (`Ctrl` on Windows) and right-click the blank space beside the chat column (or press `Alt+Shift+L`) |
| Jump to a prompt | Click the tick rail (on the right by default) |
| Jump to a sub-heading inside a reply | Click the short lines (on the left by default) |
| See only what you pinned | Click the pin below the navigation rail |
| Take things away | Top-right list → export icon |

## Fold

- Click the `v` left of a prompt to fold that reply, including the "thought for a few seconds" part and generated images. The beginning of the reply stays next to the prompt, and together they take exactly one line, no extra height.
- While you're reading and the prompt has scrolled off screen, a `v` follows you at the right edge of the text (just inside the pins), sitting on the last visible line of the reply. Click it to fold the reply you're reading; the dot beside it marks this prompt with a color so you don't have to scroll back. There's also a fold button in the icon row at the end of each reply.
- **Blocks** inside a reply can be folded on their own: code, tables, images, writing blocks, quotes, formulas, charts, files, videos, as well as bullet lists and checklists. Taller blocks and lists have a `v` beside them.
- If your own prompt is longer than one line, there's a collapse button under the `v` that keeps only the first line.
- Folds survive a refresh.
- Look where you want to look: fold everything and the whole conversation fits on one screen; open the one you want.

## Pin

![Folding a reply after pinning a paragraph and a table](docs/pin.gif)

- What you can pin: a paragraph, a list item, a source line, an image, a table, a code block, a whole checklist.
- Hover over the content and click the pin beside it; click again to remove it.
- **Pin selected text**: select a few words (up to 40 characters) and click "Pin as sub-heading"; it also goes into the reply outline. Select a larger passage and click "Pin selection" to pin the whole thing; a vertical line beside it marks the range.
- When you fold a whole reply, the pinned content stays under the prompt and the rest folds away.
- **Pins only**: click the pin below the navigation rail and the chat area switches to a single page that shows only what you pinned. Each item can be removed or sent back to its original spot. Press `Esc` to leave. This page uses the copy saved on your machine at pin time, so parts of a long chat that haven't loaded are included too.

## Color marks

Click the circle left of a prompt to mark it red right away; click again within 3 seconds to change color, and after a moment click once more to clear it. The mark covers the whole Q&A. To keep just one part of it, use a pin.

## Prompt checklist

When you wrote a pile of requests in one prompt and want to check, point by point, whether the answer covered them:

- Every prompt you send has a small “paper with a pin at the corner” icon to its right (it differs from the pin on replies; if there's no room on the right it moves to the left of the circle). Like the circle, it only counts once you click it: that prompt goes into your checklist and a small panel opens, placed to the right of that icon by default. Click the same icon again to cancel it (the icon works like the pin at the panel's top left: solid = pinned, hollow = cancelled, click again to go back to solid). A one-sentence prompt can be pinned too (it just has one item). Prompts you never pin take no storage. The icon doesn't appear next to the message box or a prompt you're editing.
- The panel handles one prompt at a time — the current one; other prompts' checklists aren't in it, and clicking another prompt's icon switches the panel to that one. It's fixed on screen and doesn't scroll with the page; by default its text wraps at the same width and size as the text in that prompt's bubble, its height follows the content, and it's never taller than one screen. Drag any edge or corner to resize (double-click an edge to reset); the three gray dots at the top center are the move handle, and size and position are remembered on this computer, across chats. The pin and the color dot are at the top left; “back to this prompt” and close are at the top right.
- **The panel is a small text editor**: one point per line, and **clicking the text edits it right there** (only the box at the start of a line crosses it off). Press **Enter** at the cursor to break a line in two, press **Backspace** at the start of a line to merge it into the one above, and pasting several lines splits them into several points; a line you empty disappears once the cursor leaves it. You only change the checklist, never the prompt on the page.
- **Auto split**: the first pass splits on numbering (1. 2. 3. / ① / 一、), bullets, line breaks, sentences and semicolons, and connectors like “also / then / and then”; decimals and years aren't split by mistake. If it split wrongly, just fix it in the panel. Click a box to cross a point off and the whole line turns gray with a strike-through; the lead-in before the points is one faint line with no box, and you can edit it too.
- **Notes**: below a thin line is a free area to jot things down; nothing to tick, stored with the checklist.
- The bottom row has a single **Copy** icon (the word is in its hover tip): it copies the points you haven't crossed off, with the lead-in and your notes, and a small “Copied” bubble appears; the thin line above it is the progress.
- **Undo / redo**: ⌘Z / Ctrl+Z undoes and ⇧⌘Z / Ctrl+Y redoes inside the panel (typing, Enter splits, merges and ticks all count).
- **Unpinning**: the pin at the top left and the icon beside the prompt are one switch; solid = pinned. Click it and a small dark bubble asks “Remove from Saved?” (with a red tick); after you confirm, that one turns hollow and the panel switches to another checklist still pinned in this chat, or closes if there is none. Removing from Saved in the extension popup uses the same wording.
- All black, white and gray: ticks, the pin and the progress line use only the text color; solid = selected, hollow = not.
- Checklists also show up in the top-right chat list, in All chats and in the library (as the “Prompt checklist” kind, filterable); crossed-off points are shown as ☑ with a strike-through, and you can go back to the original, copy and export them.

## Navigate

**Prompt index**　The tick rail: each short line is one prompt. Hover for a preview, click to jump. It appears once the chat has at least two rounds.

Above the rail:

- `↥` Load all prompts: only shown on sites that load a chat in segments. It scrolls to the very top, records every prompt on the rail, then returns to where you were.
- Double arrow: fold all / unfold all.

**Reply outline**

![Reply outline and pinned sub-headings](docs/outline.gif)

- While you read a long reply, a column of short lines appears at the edge; hover to see the sub-heading, click to jump there.
- Sub-headings come from the reply's own headings (or bold text on a line by itself if there are none), plus the ones you pinned.
- Click the dot at the very top of the lines to put this prompt and its sub-headings in the top-right list, so they stay visible and clickable as you scroll to other replies.

**Shortcuts**

| Action | Mac | Windows |
|---|---|---|
| Previous prompt | `⌥⇧K` | `Alt+Shift+K` |
| Next prompt | `⌥⇧J` | `Alt+Shift+J` |
| Fold / unfold the reply you're reading | `⌥⇧H` | `Alt+Shift+H` |
| Open the chat list | `⌥⇧L` | `Alt+Shift+L` |
| Undo | `⌘Z` | `Ctrl+Z` |
| Redo | `⇧⌘Z` | `Ctrl+Shift+Z` |

To change them, click the toolbar icon → "Shortcuts", click a combination and press the new one (it must include Ctrl / Alt / ⌘; Esc cancels; ↺ restores the default). Shortcuts work inside the chat page, not while focus is in the browser's address bar.

**Switching chats**

- Hold `⌘` (`Ctrl` on Windows) and right-click the blank space on either side of the chat column (or press `Alt+Shift+L`) to list every conversation of this AI; click one to go there, so you no longer have to reach for the site's own history bar on the far left. The list has a search box; `↑` `↓` to choose, `Enter` to open, `Esc` to close.
- The list comes from the site's own history bar plus the chats you opened recently (only the chat title and URL are kept, up to 40 per site). If a site has no history bar, the recent ones still show up.
- A plain right-click (no key held) is always the browser's own menu; right-clicks on text, links, inputs, the header and navigation are left alone too.
- Don't want `⌘` + right-click? Turn off "Right-click chat list" on the panel's "Switches" page; the shortcut keeps working.

## Take away

**This chat's list**　Top right, it lists everything color-marked or pinned in this chat, plus prompt checklists, one line each in chat order: click the text to jump there, click the dot to change or clear its color, click the pin to remove it, click the “pin through paper” icon to open that checklist. When there are two or more kinds, you can filter by pin, checklist or color. If space runs out it shrinks to a column of dots that expand on hover.

**All chats and the library**

![The library](docs/library.gif)

- Click the extension icon in the browser toolbar. "All chats" lists the pins and marks from every chat on every site; you can filter them and click one to go there.
- "Library", at the top of the all-chats page, opens a full page: images, tables and code laid out as they are. You can filter, search, go back to the original, copy a single item, or remove it (undoable).

**Export**　The list, all chats and the library all have an export icon:

- **Copy rich text**: copies with formatting, ready to paste into Notes, Word, Feishu and the like; pasted into a plain-text box you get Markdown. Whether images come along depends on the app you paste into.
- **Download as web page**: saves a single `.html` file with images, tables and code inside; open it in any browser, or print it to PDF.

Content that you only pinned is exported without its prompt.

## Handy extras

- **Button side**: click the toolbar icon → "Switches" → "Button side" and pick right (default) or left. On the right, the `v` and pins beside blocks and paragraphs sit to the right of the text, the tick rail is on the right and the reply outline on the left, and the follow `v` and dot are at the right edge of the text; on the left it's all mirrored. It sits at the top of the "Switches" page, under "Language", since it's a choice, not a switch. The `v` and circle next to your prompts don't move; they always stay on the prompt's left. The checklist icon sits on the prompt's right and isn't affected by this setting.
- **Language**: the interface follows your browser (English, 简体中文, 繁體中文, 日本語). Override it at the top of the "Switches" page; the panel and library update at once, chat pages after a refresh. Your saved pins and exports use the language you've chosen.
- **Width adjustment**: drag the vertical line at either side of the chat column, and that side moves; hold `⌥ Option` (`Alt` on Windows) to move both sides together; double-click to reset.
- **Stay put on send**: after you send a new prompt, the view stays where it was instead of jumping to the bottom. Scroll or click and it goes back to normal. To see the new reply, use the site's own "back to bottom" arrow.
- **Undo and redo**: undoes the extension's last action (fold, color mark, pin, column width). While your cursor is in an input box, writing block or code editor, the extension leaves the keys alone. Steps from before a page refresh can't be undone.

## Extension panel

Click the extension icon in the browser toolbar (it may be hidden under the puzzle icon). The panel has a fixed size and uses icons for its buttons; the names appear when you hover.

To the right of the title and left of the version number is the **usage icon** (see below). Two icons at the top right: the cat head is "Contact · report a problem" — click it for a small card modeled on GitHub's hover card (author avatar, repo name, a Star button; the card opens the Issues page, Star opens the repo), with “Copy bug diagnostics” as the row beneath; the question mark replays the guide. The avatar is a small image bundled with the extension (avatar.png), so nothing is fetched. Below are four tabs:

- Cube: all chats. The library entry (the cube icon) is at the top; the circle / pin at the start of each row can be clicked to cancel it (a small bubble asks first, and you can undo).
- Sliders: switches. Language and button side (left / right) at the top, then prompt index, reply outline, width adjustment, fold in place, color marks, long-text collapse, keep pins, stay put on send, first-line preview, right-click chat list, remember state, update notice, in two columns so nothing scrolls.
- Keyboard: shortcuts. The four shortcuts (click one to change it), undo / redo, the "both sides together" key, and "Right-click chat list" (`⌘` + right-click).
- Bell: reset alerts. Choose per platform (Codex / Claude) which alerts to watch, and keep your own coupons below; the plus icon opens a small popover for platform and time, and "Remind me (…) before expiry" lives in the ⓘ next to "My reset coupons" — click the brackets to choose.

### Usage icon (a battery by default)

- By default it's a battery showing this computer's charge (a built-in browser API, no network). Once you add platforms, they all show in the header side by side (the most recently added fold into the panel if the header runs out of room).
- Click it for a small panel: the first row is "This device's battery", followed by the platforms you've added (× removes one). The plus icon at the bottom adds a platform (ChatGPT, Claude and Gemini are the ones that expose usage right now), and the refresh icon next to it reads again immediately.
- A platform's icon is two half circles: the top half is the 5-hour window and the bottom half is the weekly one. The fuller the arc, the more is left; under 30% turns orange and under 10% red; the site's own small icon sits in the middle. Like the sites' own meters: hover the top or bottom half to see how long until that window resets; hover the logo for the nearest reset (hourly or weekly, whichever comes first; if the weekly allowance is used up only the weekly reset is shown, since the hourly one no longer matters).
- The numbers are read from the page you're **signed in** to, with one same-origin request to the site's own usage endpoint (the same data as Settings → Usage / Usage limits), so you need a tab of that site open; while it's open it re-reads every 5 minutes. If it can't read (not signed in, free plan, the site changed) it says so instead of inventing a number.
- Free plans: free Gemini has the same two limits as paid (5-hour + weekly) and can be read; free Claude has a 5-hour limit but the site's usage page is empty for free accounts, so it can't be read; free ChatGPT only has a weekly limit (text chat is unlimited), and whether it reads depends on your account. If only one window is available, only that one is drawn.
- These endpoints are undocumented and may break when a site changes; if that happens, please open an Issue.
- Note: on Plus / Pro / Business, ChatGPT and Codex share one allowance, and Claude's web, desktop and Claude Code share one too, so what you see is the combined usage.

### Update notice


Once a day it checks this project's GitHub for the version number. When a new version is out, a pin appears on the toolbar icon and the panel shows a download link. It only reads the version number and sends nothing; you can turn it off in the panel.

### Reset reminders (off by default)

- **Official resets and coupons**: Codex and Claude each have two switches; turn on whatever you want to follow. When on, it checks the matching tracker every half hour and pops up a system notification for anything new: Codex reads [Codex Resets](https://codex-resets.com), Claude reads [Claude Reset](https://claudereset.org) (data: claudereset.org). These are third-party sites, not official, so reminders may come late or be missed; Claude resets that only affect some users are not reported.
- **Your own coupons**: press the plus icon next to "My reset coupons", pick the platform and enter the expiry time; you'll be reminded before it. No network needed. An official “coupon” announcement is one post for everyone, but each coupon lands in each account separately and its expiry counts from that account's own grant date (often 30 days, sometimes only 7), so enter the date your account shows under Settings → Usage; the extension can't work it out for you. By default that's 3 days and 1 day before; click the ⓘ next to "My reset coupons" and, in "Remind me (…) before expiry", click the brackets to choose which lead times you want (7 days, 3 days, 1 day, 12 / 3 / 1 hours, or add your own, up to 5).
- Reminders only work while the browser is open. When there are unseen reminders, a pin appears on the toolbar icon; it comes off once you've looked in the panel.

## Supported sites

| Site | Status |
|---|---|
| ChatGPT, Claude, Gemini | Tested on the live pages |
| DeepSeek, Kimi, Doubao, Tongyi Qianwen, Qwen Chat, Tencent Yuanbao, Grok, Zhipu Qingyan | Adapted to each page's structure, not individually tested yet |

If something doesn't work, please open an [Issue](../../issues).

## Privacy

- **Permissions**: only `storage` and `unlimitedStorage` (local storage without the 10 MB cap, used for images inside marked content), and it runs only on the sites listed above. Turning on reset reminders additionally asks for notification permission and access to the matching tracker site.
- **Stored on your machine**:
    - Settings: panel switches, chat width.
    - Fold records: the chat's URL path, message numbers and checksums, for at most your 200 most recent chats; turning off "remember state" in the panel clears them.
    - Marked and pinned content: text, code, tables, images, plus the prompt, chat title and URL, used for the top-right list, all chats, the library, pins-only view and export. Clearing a mark or removing a pin deletes it. No other chat content is saved.
    - Sub-heading text, and the prompt beginnings you put in the top-right list.
    - Recently opened chats (for the right-click chat list): the chat title and URL, up to 40 per site; turning off "remember state" in the panel clears them.
    - Reset reminder settings and the coupons you recorded.
    - Usage icon: which platforms you added, plus the read-out (percent used, window length, reset time) and the site's small icon. No chat content and no sign-in credentials are stored.
    - Prompt checklists: the text of each prompt you pin as a checklist, your edited points, notes and which are crossed off, and where you put the panel. Clearing a checklist deletes it. Nothing goes online.
- **Network**:
    - On export and when opening the library, it fetches images from the addresses where they originally live.
    - Update notice: once a day it reads the public version number from GitHub (`raw.githubusercontent.com`), with no identity or content attached. You can turn it off.
    - Reset reminders: off by default; only the platform you turn on gets its tracker site (codex-resets.com or claudereset.org) requested, and it reads only that site's public reset records, with no identity attached.
    - Usage icon: only after you add ChatGPT / Claude / Gemini in the panel does it read usage, from **that site itself**, inside that site's page (for ChatGPT it first fetches the session token the page already uses, for Gemini the page token the page already uses; each is held only for that one request and then discarded, never written anywhere). Nothing goes to any third party.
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

After a site redesign some features may stop working. On the page that has the problem, click the extension icon → "Copy bug diagnostics" and paste it into an Issue. It contains only page structure (tag names, class names, attribute names) and performance numbers, not chat text; after copying, the panel shows it in full so you can read it before posting.

You can also click the speech-bubble icon at the top right of the panel to open this project's GitHub Issues page. Issues are public, so don't paste personal information.

If you can edit code: every site's page selectors live in `sites.js`.

## If it's useful

Please star it!!! Click **Star** at the top right of this page; it's the best support there is. Search GitHub for `makeitshort`, look for the Chinese name 「长话短收」 and the author plugin1.

## License and credits

This project is released under [GPL-3.0-only](./LICENSE).

Some of the per-site page selectors are adapted from [Ophel](https://github.com/urzeye/ophel) (© urzeye, GPL-3.0-only).

The cat-head icon in the toolbar and the hollow star on the card come from [Lucide](https://lucide.dev) (ISC license).
