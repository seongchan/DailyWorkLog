# Daily Work Log

An Obsidian plugin that visualizes daily time tracking (Events) and To-Do lists directly from your daily markdown notes.

> [!NOTE]
> Starting with the next minor release, the minimum required Obsidian version will be raised to **1.13.0** to support Obsidian's built-in Settings Search. 

*[한국어 안내는 README.ko.md를 참고하세요.](./README.ko.md)*

![Daily Work Log](./DailyWorkLog.png)
![Daily Work Log Weekly Dashboard](./DailyWorkLog_Weekly.png)
![Daily Work Log Work Insights](./DailyWorkLog_Stats.png)

## Features

- **Grid timeline**: a 10-minute-cell grid in the sidebar — drag across cells to log a new time block, click an existing block to edit it.
- **Categories**: color-coded categories (5 built-in — Work/Study/Rest/Reading/Exercise — plus up to 10 custom), stored as a `[Category]` tag right in the note body.
- **Collapsible To-Do panel & 5-state checkboxes**: docked at the bottom of the sidebar with inline add/delete and click-to-cycle status checkboxes (`[ ]` To-do → `[/]` Incomplete → `[x]` Done → `[-]` Canceled → `[>]` Forwarded) across the sidebar, Weekly Dashboard, PDF export, and Markdown editors (Live Preview & Reading View).
- **PDF / HTML export**: turn any day into a standalone, printable HTML file.
- **Configurable daily note folder and filename format**: notes don't have to live at the vault root, with folder autocomplete in settings. The filename format is a moment.js token string (default `YYYY-MM-DD`) — including a `/` produces dynamic year/month subfolders, matching the core Daily Notes plugin's own `format` option, and its folder/format can be imported with one click.
- **Minimal metadata**: everything is read from three plain markdown headings — no frontmatter needed.
- **Multi-language, backward-compatible markers**: notes use `Event` / `ToDo` / `Diary` (or Korean `이벤트` / `할일` / `다이어리`) headings; the legacy underscore-prefixed spelling (`_Event` etc.) from older notes is still recognized so nothing breaks.
- **Automatic UI language detection**: picked up from Obsidian's own language on first run, overridable in settings.
- **Two independent themes**: a Light/Dark toggle just for the sidebar (separate from Obsidian's own theme, popups always follow the system theme), and Work Insights that follows Obsidian's theme automatically.
- **Work Insights**: a vault summary — total notes in configured folder, current streak, time window filtering (7d/30d/90d/All), To-Do completion rate, total event time and daily average, category time breakdown visualization (Multi-Segment Progress Bar), and recent note activity history.
- **Weekly Dashboard (`DailyWorkLog Weekly`)**: a weekly planner view — a mini month calendar on the left to jump to any week, 7 Mon–Sun To-Do columns (inline checkbox toggling, click past/today date headers to open or create notes, future dates disabled), and a full-width 1-column **Diary** section with a grid paper background displaying the week's diary entries.

## Note Format

Notes are named `YYYY-MM-DD.md` by default (configurable — see **Date Format** under Settings below). A new note created through the plugin looks like this:

```markdown
# Event

- 9:00 - 10:30 [Work] Team meeting

# ToDo

- [ ] Something to do
- [/] Something in progress
- [x] Something already done
- [-] Something canceled
- [>] Something forwarded

# Diary

Free-form notes go here — not parsed or shown in the sidebar.
```

- The `[Category]` tag right after the time range is optional — `- 9:00 - 10:30 Team meeting` (no category) still works.
- Blocks can appear in any order.
- Notes written before this format existed (`# _Event` etc., with a leading underscore) keep working — the plugin recognizes both spellings.

## Installation

> [!NOTE]
> **Upcoming minimum Obsidian version change**: This release supports **Obsidian 1.11.0+**. Starting with the next minor release, the minimum required Obsidian version (`minAppVersion`) will be raised to **1.13.0** to adopt Obsidian's declarative settings API (enabling built-in Settings Search). Vaults running Obsidian below 1.13.0 will continue to work seamlessly on the last 1.11.0-compatible release via `versions.json`.

### From Community Plugins

1. In Obsidian, go to **Settings → Community plugins** (turn off Restricted mode if needed) and click **Browse**.
2. Search for **Daily Work Log**, click **Install**, and then **Enable**.

### Manual installation

1. Download `main.js`, `manifest.json`, and `styles.css` from a [release](../../releases) (or build them yourself — see below).
2. Copy the three files into `<your vault>/.obsidian/plugins/daily-work-log/`.
3. In Obsidian, go to **Settings → Community plugins**, turn off Restricted mode if needed, and enable **Daily Work Log**.

### Building from source

```bash
npm install
npm run build   # outputs dist/main.js, dist/manifest.json, dist/styles.css
```

For active development, use `npm run dev` instead — it rebuilds automatically on every change (esbuild watch mode).

> #### **[!TIP]**
> 
> **Switching from DayTime Tracker?** That plugin stores its data as `timeline-logs` / `timeline-todos` YAML frontmatter properties instead of plain body text. `scripts/migrate-from-daytimetracker.mjs` converts your existing daily notes to this plugin's format.
> 
> This script is only in the source repository, not in the release download (the release only contains `main.js`/`manifest.json`/`styles.css`) — you'll need to clone this repo and run `npm install` first:
> 
> ```bash
> git clone https://github.com/seongchan/DailyWorkLog.git
> cd DailyWorkLog
> npm install
> node scripts/migrate-from-daytimetracker.mjs <path-to-your-vault>            # dry run — writes nothing, just previews
> node scripts/migrate-from-daytimetracker.mjs <path-to-your-vault> --write    # actually rewrite the files
> ```
> 
> Always run the dry run first and back up your vault before using `--write` — this rewrites daily notes in place and there's no undo. See the comment at the top of the script for exactly what does and doesn't get migrated.

## Usage

### From the sidebar

- **Work Insights**: click the ribbon icon (gauge), or run **"Open Work Insights"** from the Command Palette. Opens as a normal tab in the main workspace.
- **Weekly Dashboard**: click the ribbon icon (calendar-days), or run **"DailyWorkLog Weekly"** from the Command Palette. Opens as a normal tab in the main workspace.
- **Sidebar**: click the ribbon icon (calendar-clock), or run **"Open sidebar"** from the Command Palette (`Cmd/Ctrl+P`). You can assign either a hotkey in **Settings → Hotkeys**.
- Drag across the grid to log a new time block; click an existing block to edit or delete it.
- Use the **Today** button in the sidebar header to open (or create) today's note; **Print** exports the current day as a printable HTML file.

### Directly in the note

You don't need the sidebar at all — the sidebar is just a UI on top of plain markdown, so typing directly into the note body works exactly the same way. Under each heading, add lines in this format:

```markdown
# Event

- 9:00 - 10:30 [Work] Team meeting
- 14:00 - 14:30 Quick call with no category

# ToDo

- [ ] Something to do
- [/] Something in progress
- [x] Something already done
- [-] Something canceled
- [>] Something forwarded
```

- `- HH:mm - HH:mm [Category] description` for an Event. The `[Category]` part is optional; the category name must match one of the names configured in **Settings → Category Management** to pick up its color (an unrecognized or missing category just shows as uncategorized).
- To-Do items support 5 Basic checkbox states (convention inspired by the [Things](https://community.obsidian.md/themes/things) Obsidian theme): `- [ ]` (To-do), `- [/]` (Incomplete), `- [x]` (Done, strikethrough), `- [-]` (Canceled, red strikethrough), and `- [>]` (Forwarded). Clicking a checkbox cycles through these states in order; only `- [x]` counts as completed in progress counts and Work Insights.
- Save the file (or just keep typing — Obsidian autosaves) and the sidebar/Work Insights pick up the change automatically.

#### Multi-line notes

Any line right after an Event or To-Do line that doesn't itself look like a *new* Event/To-Do/heading line is treated as a continuation of the one above it — handy for jotting extra detail without cluttering the single description line:

```markdown
# Event

- 9:00 - 10:30 [Work] Team meeting
Discussed Q3 roadmap and confirmed next steps with design.
Follow-up scheduled for next week.

# ToDo

- [ ] Ship the release
Rollback plan is documented in the runbook.
```

- For **Events**, the sidebar already supports this — press Enter in the description field of the add/edit popup and the extra lines are saved and shown right there when you reopen it.
- For **To-Dos**, the sidebar's quick-add field is single-line only for now, but the note format supports it — add the extra line(s) by editing the note directly, right after the `- [ ]`/`- [x]` line. They're preserved (and can be deleted together with the to-do) even though the sidebar doesn't show or edit them yet.
- A continuation line can't itself start like a new time range (`09:00 - 10:00 ...`) or a checkbox (`- [ ] ...`) — it would otherwise be misread as a separate new item the next time the note is parsed. The sidebar blocks saving a description that would do this; if you're editing the note directly, just avoid starting a note line that way.
- A single blank line stays part of the item as a paragraph break, but **two or more blank lines in a row end it right there** — the rest is left in the file untouched, just no longer part of that item, so it stops showing in the sidebar and won't be affected by editing that item. Saving from the sidebar automatically collapses 3+ blank lines down to 1.

#### A note on HTML tags

When viewing Event/To-Do content in the sidebar, HTML tags are stripped out. This uses simple tag-pattern matching (`<...>`), so writing a literal inequality comparison in a description (e.g. `3 < 5`, `10 > 2`) can be misread as a tag and disappear from the sidebar/export. If you need `<`/`>` as literal text, use the HTML entities `&lt;`/`&gt;` instead.

## Settings

- **Day Start Hour / Day End Hour**: the hour range shown on the grid.
- **Daily Note Folder**: where new notes are created (vault root by default), with folder autocomplete.
- **Date Format**: a moment.js format token string for the note's filename (default `YYYY-MM-DD`). Including a `/` (e.g. `YYYY/MM/YYYY-MM-DD`) creates dynamic year/month subfolders under the folder above, the same trick the core Daily Notes plugin's own format option supports. A preview under the field shows exactly where today's note would be saved. **Import Format from the Daily Notes Core Plugin** copies the folder and format from Obsidian's built-in Daily Notes plugin (if enabled) into these two fields, one time — it doesn't stay in sync afterward, so re-click it if you later change the core plugin's settings.
- **Language**: auto-detected from Obsidian's own UI language on first run. Controls the marker labels inserted into new notes and all sidebar/settings text — existing notes in either language keep parsing correctly regardless of this setting.
- **Background Theme Mode**: Light or Dark, for the sidebar only.
- **Editor Custom Checkboxes**: toggles the 5-state checkbox styling and click-to-cycle behavior inside Obsidian's Markdown editors (Live Preview and Reading View).
- **Category Management**: add, rename, recolor, or delete categories, or reset to the defaults.

## Privacy & Vault Access

- All data stays strictly local in your markdown files — this plugin makes **no network requests** and collects **no telemetry**.
- When aggregating statistics in **Work Insights**, the plugin scans markdown (`.md`) files inside your configured **Daily Note Folder** (or across the vault's `.md` files when no folder is set) locally to match daily note filenames and compute summaries.

## Development

```bash
npm test    # run the Vitest unit test suite
npm run build   # type-check (tsc) + production build
```

## Changelog

### 0.6.2 (2026-12-31)

- **Package Configuration**: updated dependency declarations in `package.json`.
- **Documentation Updates**: updated installation instructions and added a privacy & vault access note.
- **Upcoming Compatibility Notice**: this release keeps `minAppVersion` at **1.11.0**. Starting with the next minor release, the minimum required Obsidian version will be raised to **1.13.0** to support Obsidian's built-in Settings Search (`getSettingDefinitions()`). Vaults on older Obsidian versions will automatically stay on the last 1.11.0-compatible release via `versions.json`.

### 0.6.1 (2026-12-29)

- **Added 5-State To-Do Checkboxes (adopting the Basic checkbox notation from the Obsidian [Things](https://community.obsidian.md/themes/things) theme)**:
  - **Supported States & Click-to-Cycle**: supports `- [ ]` (To-do), `- [/]` (Incomplete), `- [x]` (Done), `- [-]` (Canceled), and `- [>]` (Forwarded), cycling in order on click across the sidebar, Weekly Dashboard (checkbox icon click only), and Markdown editors (Live Preview & Reading View).
  - **Done & Canceled Styling**: both render with strikethrough; Canceled items use red text (`#C00000` in Light mode, `#f87171` in Dark mode) across the sidebar, Weekly Dashboard, PDF/HTML export, and Markdown editors. Only `- [x]` counts as completed in progress counters and Work Insights.

### 0.6.0 (2026-12-17)

- **Added Weekly Dashboard (`DailyWorkLog Weekly`)**:
  - **Top Weekly Planner**: includes a left mini month calendar (click any date to jump to its week) and 7 Mon–Sun To-Do columns with inline checkbox toggling and a `WEEK nn` badge.
  - **Quick Daily Note Access**: click any past or today date header to open or create its daily note; future date headers are disabled.
  - **Bottom 1-Column Diary Area**: displays all `# Diary` / `# 다이어리` entries for the week in a full-width single column over a grid paper background (click an entry to open its source note).
  - **Week Navigation Toolbar**: supports previous week, this week, next week, and manual refresh.

### 0.5.3 (2026-11-09)

- **Settings Tab Lint Rule Compliance**: Updated the settings tab linter suppression comment with proper rationale and scope to comply with Obsidian Community Plugin review guidelines.

### 0.5.2 (2026-11-09)

- **Obsidian Guideline Compliance**: Switched `moment` import to Obsidian's bundled instance instead of bundling it directly.
- **Performance Optimization**: Optimized note scanning in Work Insights to inspect markdown (`.md`) files only.
- **Settings Tab Lint Handling**: Suppressed settings tab linter warning to preserve backward compatibility and dynamic UI controls.

### 0.5.1 (2026-11-09)

- **Updated dependencies**: Updated dependency packages.

### 0.5.0 (2026-10-09)

- **Configurable Date Format**: added a `dateFormat` setting (moment.js format tokens, default `YYYY-MM-DD`) governing the daily note's filename. A `/` in the format (e.g. `YYYY/MM/YYYY-MM-DD`) now creates dynamic year/month subfolders under the configured Daily Note Folder — the same mechanism the core Daily Notes plugin's own `format` option uses. A live preview under the field shows exactly where today's note would be saved.
- **Import Format from the Daily Notes Core Plugin**: a one-time button in Settings copies the folder and format from Obsidian's built-in Daily Notes plugin (if enabled), so you don't have to re-type a format you've already configured there. It copies once and doesn't stay in sync afterward.

### 0.4.3 (2026-08-15)

- Fixed the sidebar view (Events, To-Dos) to strip HTML tags from content when displaying it.

### 0.4.2 (2026-08-14)

- **Fixed a multi-line Event description bug**: typing multiple lines (pressing Enter) into an Event's description saved correctly to the file, but reopening that event in the sidebar showed only the first line — the rest looked lost even though it was still sitting in the file. Multi-line content is now preserved and shown in full when reopened.
- **Added continuation-line ("note") support**: any line right after an Event or To-Do line that doesn't itself look like a new item is now recognized as a note attached to the one above it (see "Multi-line notes" above for details). Events support this directly in the sidebar; To-Dos don't have a dedicated input UI for it yet, but notes written directly into the file are recognized and preserved.
- Saving a note that would collide with a real Event/To-Do shape is now blocked with a clear message, and runs of 3+ blank lines are automatically trimmed to one (see "Multi-line notes" above for the full rules).

### 0.4.1 (2026-08-08)

- **Narrowed Work Insights folder scan**: when collecting notes for statistics, the scan is now limited to the configured `dailyNoteFolder` (including subfolders) instead of walking the entire vault. Improves performance in large vaults with a narrow folder set. Falls back to a vault-wide scan when no folder is configured (the fresh-install default).
- **Removed unused dependency**: dropped the `js-yaml` package, which was never actually imported anywhere in the codebase.

### 0.4.0 (2026-08-07)

- **Redesigned Work Insights view**:
  - Overhauled the summary view into a refined UI.
  - **Configurable Folder Filtering (`dailyNoteFolder`)**: collects notes strictly from the folder specified in settings, rather than the entire vault.
  - **Time Window Filter**: filter statistics by Last 7 Days, 30 Days, 90 Days, or All Time in real-time.
  - **Category Time Breakdown**: visual multi-segment progress bar and legend grid reflecting configured category colors.
  - **Recent Note Activities**: card-based history list displaying per-note To-Do progress, top category badge, and recorded event time (click to open note).
  - **Renamed**: updated the view name from 'Dashboard' to 'Work Insights' for better clarity.

### 0.3.1 (2026-08-07)

- **Added a DayTime Tracker migration script**: `scripts/migrate-from-daytimetracker.mjs` — converts existing daily notes written by DayTime Tracker (stored in `timeline-logs`/`timeline-todos` frontmatter properties) into this plugin's body-text format. Not included in the release download — you need to clone the source repository to use it (see the tip under "Installation" above).

### 0.3.0 (2026-08-05)

- Sidebar rebuilt as a 10-minute grid timeline (drag to select a time range), replacing the old list-and-calendar layout. Calendar date navigation has been removed — use Obsidian's own file explorer or quick switcher to jump to another day's note.
- Added color-coded categories (5 built-in + up to 10 custom), stored as an optional `[Category]` tag in each Event line.
- Simplified the block markers to `Event` / `ToDo` / `Diary` (dropping the leading underscore, which rendered as italics in some viewers). Notes written with the old `_Event` / `_ToDo` / `_Diary` markers keep working.
- Added PDF/HTML export for a single day's timeline and To-Do list.
- Added a configurable daily note folder (with autocomplete), instead of always using the vault root.
- Added automatic UI language detection on first run.
- Expanded the settings screen: hour range, daily note folder, language, sidebar theme, and full category management.

## Credits

- **To-Do checkbox status convention**: The 5-state Basic checkbox notation (`[ ]`, `[/]`, `[x]`, `[-]`, `[>]`) and status concepts are inspired by the [Things](https://community.obsidian.md/themes/things) Obsidian theme ([colineckert/obsidian-things](https://github.com/colineckert/obsidian-things)) by Colin Eckert. All code, SVG icons, and CSS in Daily Work Log are independently implemented.

## License

MIT
