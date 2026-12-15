/**
 * Pure date-math and Diary-parsing utilities for the Weekly Memo dashboard.
 * ZERO Obsidian API dependency — stays unit-testable in plain Node/Vitest,
 * following the same decoupled strategy as parser.ts and dashboardCollector.ts
 * (AGENTS.md §4).
 */

export interface MiniCalendarCell {
	date: Date;
	inCurrentMonth: boolean;
}

export interface DiaryEntry {
	/** Heading text from a `### Title` line, or `null` for plain text before/without a `###` heading. */
	title: string | null;
	/** Body lines joined by `\n`, with leading/trailing blank lines trimmed and internal line breaks preserved. */
	body: string;
}

const H3_HEADING_REGEX = /^###\s+(.+)$/;

/** Returns a local-midnight `Date` shifted by `days` calendar days (DST-safe). */
export function addDays(date: Date, days: number): Date {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/**
 * Returns local midnight of the Monday that starts the ISO week containing
 * `date` (Mon..Sun).
 */
export function getWeekStartMonday(date: Date): Date {
	const day = date.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
	const offsetToMonday = day === 0 ? -6 : 1 - day;
	return addDays(date, offsetToMonday);
}

/** Returns the 7 local-midnight `Date` objects `[Mon, Tue, Wed, Thu, Fri, Sat, Sun]` for a week starting at `weekStart`. */
export function getWeekDays(weekStart: Date): Date[] {
	const monday = getWeekStartMonday(weekStart);
	return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/**
 * Computes the ISO 8601 week number (1..53) for `date` using local calendar
 * year/month/day fields (UTC-computed internally to avoid DST drift).
 */
export function getIsoWeekNumber(date: Date): number {
	const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
	const dayNum = utc.getUTCDay() || 7; // Mon=1 .. Sun=7
	utc.setUTCDate(utc.getUTCDate() + 4 - dayNum); // Nearest Thursday
	const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
	return Math.ceil(((utc.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
}

/**
 * Builds a Monday-first mini-calendar grid (4..6 rows × 7 columns) covering
 * the given `year` and 0-based `monthIndex`. Leading/trailing days from
 * adjacent months fill out the first and last week so any week whose Thursday
 * falls in this month is guaranteed to appear as a complete row.
 */
export function buildMiniCalendarGrid(year: number, monthIndex: number): MiniCalendarCell[][] {
	const firstOfMonth = new Date(year, monthIndex, 1);
	const lastOfMonth = new Date(year, monthIndex + 1, 0);

	const gridStart = getWeekStartMonday(firstOfMonth);
	const lastWeekMonday = getWeekStartMonday(lastOfMonth);
	const gridEnd = addDays(lastWeekMonday, 6);

	const rows: MiniCalendarCell[][] = [];
	let cursor = gridStart;

	while (cursor.getTime() <= gridEnd.getTime()) {
		const row: MiniCalendarCell[] = [];
		for (let i = 0; i < 7; i++) {
			row.push({
				date: cursor,
				inCurrentMonth: cursor.getMonth() === monthIndex && cursor.getFullYear() === year,
			});
			cursor = addDays(cursor, 1);
		}
		rows.push(row);
	}

	return rows;
}

/** Compact parenthesized date tag appended next to Diary entry titles, e.g. `(4/7)`. */
export function formatDiaryDateTag(date: Date): string {
	return `(${date.getMonth() + 1}/${date.getDate()})`;
}

/**
 * Splits a `# Diary` / `# 다이어리` block's text into display entries for the
 * Weekly Memo `Notes` area:
 * - Each `### Title` starts a new entry with `title = Title`.
 * - Lines following it (until the next `### ` heading) become `body`, keeping
 *   original line breaks (`\n`) intact.
 * - Any non-empty text appearing before the first `### ` heading (or when no
 *   `### ` heading exists at all) becomes an entry with `title = null`.
 * - Empty or whitespace-only journal blocks yield `[]` so days without diary
 *   content are omitted completely.
 */
export function parseDiaryEntries(journalText: string): DiaryEntry[] {
	if (journalText.trim() === "") return [];

	const lines = journalText.split("\n").map((line) => (line.endsWith("\r") ? line.slice(0, -1) : line));
	const entries: DiaryEntry[] = [];

	let currentTitle: string | null = null;
	let hasHeading = false;
	let currentBodyLines: string[] = [];

	const flush = () => {
		const body = trimBlankEdgeLines(currentBodyLines).join("\n");
		if (hasHeading) {
			entries.push({ title: currentTitle, body });
		} else if (body !== "") {
			entries.push({ title: null, body });
		}
		currentBodyLines = [];
	};

	for (const line of lines) {
		const match = H3_HEADING_REGEX.exec(line.trim());
		if (match) {
			flush();
			hasHeading = true;
			currentTitle = match[1].trim();
		} else {
			currentBodyLines.push(line);
		}
	}

	flush();
	return entries;
}

function trimBlankEdgeLines(lines: string[]): string[] {
	let start = 0;
	while (start < lines.length && lines[start].trim() === "") {
		start++;
	}
	let end = lines.length - 1;
	while (end >= start && lines[end].trim() === "") {
		end--;
	}
	return start <= end ? lines.slice(start, end + 1) : [];
}
