import { ItemView, TFile, type Vault, type WorkspaceLeaf } from "obsidian";
import type DailyWorkLogPlugin from "./main";
import { buildSkeletonContent, formatDateBasename, formatNoteFilePath, isSameDate } from "./dailyNote";
import { t } from "./i18n";
import {
	extractJournalBlock,
	getNextTodoStatus,
	parseDailyNote,
	replaceLineAt,
	replaceTodoStatusInLine,
	stripHtml,
	todoRangeMatches,
	type MarkerLanguage,
	type TodoItem,
} from "./parser";
import { appendTodoCheckboxSvg, TODO_CHECKBOX_META } from "./todoCheckbox";
import {
	addDays,
	buildMiniCalendarGrid,
	formatDiaryDateTag,
	getIsoWeekNumber,
	getWeekDays,
	getWeekStartMonday,
	parseDiaryEntries,
	type DiaryEntry,
} from "./weeklyMemo";

export const VIEW_TYPE_WEEKLY_MEMO = "dwl-weekly-memo";

const MONTH_NAMES_EN = [
	"JANUARY",
	"FEBRUARY",
	"MARCH",
	"APRIL",
	"MAY",
	"JUNE",
	"JULY",
	"AUGUST",
	"SEPTEMBER",
	"OCTOBER",
	"NOVEMBER",
	"DECEMBER",
];

const WEEKDAY_EN_SHORT = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const WEEKDAY_KO_SHORT = ["월", "화", "수", "목", "금", "토", "일"];
const MINI_CAL_WEEKDAYS: Record<MarkerLanguage, string[]> = {
	en: ["M", "T", "W", "T", "F", "S", "S"],
	ko: ["월", "화", "수", "목", "금", "토", "일"],
};

interface WeeklyDayData {
	date: Date;
	file: TFile | null;
	todos: TodoItem[];
	diaryEntries: DiaryEntry[];
}

/**
 * Weekly Memo Dashboard — a planner-style weekly spread opened as a separate
 * tab in the main workspace area.
 *
 * Layout:
 * - Top band (8 columns): left mini monthly calendar (current week boxed) +
 *   7 Mon..Sun columns showing each day's `# ToDo` checkboxes.
 * - Bottom full-width `Notes` grid area: displays `# Diary` entries for the
 *   week (days without diary content are omitted), keeping `### Title (M/D)`
 *   headings and original line breaks.
 *
 * Follows Obsidian's own theme variables (AGENTS.md §2, design.md Principle 5).
 */
export class WeeklyMemoView extends ItemView {
	private readonly plugin: DailyWorkLogPlugin;
	private refreshToken = 0;
	private weekStart: Date;

	constructor(leaf: WorkspaceLeaf, plugin: DailyWorkLogPlugin) {
		super(leaf);
		this.plugin = plugin;
		this.weekStart = getWeekStartMonday(new Date());
	}

	getViewType(): string {
		return VIEW_TYPE_WEEKLY_MEMO;
	}

	getDisplayText(): string {
		return t("weeklyMemoTitle", this.plugin.settings.language);
	}

	getIcon(): string {
		return "calendar-days";
	}

	async onOpen(): Promise<void> {
		await this.refresh();
	}

	onClose(): Promise<void> {
		return Promise.resolve();
	}

	async refresh(): Promise<void> {
		const token = ++this.refreshToken;
		const language = this.plugin.settings.language;
		const weekDays = getWeekDays(this.weekStart);

		const daysData = await this.loadWeekData(weekDays);
		if (token !== this.refreshToken) return;

		const container = this.containerEl.children[1] as HTMLElement;
		container.empty();
		container.addClass("dwl-weekly-view");

		this.renderToolbar(container, weekDays, language);
		this.renderPlannerSheet(container, daysData, language);
	}

	private async loadWeekData(weekDays: Date[]): Promise<WeeklyDayData[]> {
		const { dailyNoteFolder, dateFormat } = this.plugin.settings;

		return Promise.all(
			weekDays.map(async (date): Promise<WeeklyDayData> => {
				const filePath = formatNoteFilePath(date, dailyNoteFolder, dateFormat);
				const abstract = this.app.vault.getAbstractFileByPath(filePath);
				const file = abstract instanceof TFile ? abstract : null;

				if (!file) {
					return { date, file: null, todos: [], diaryEntries: [] };
				}

				const content = await this.app.vault.cachedRead(file);
				const parsed = parseDailyNote(content);
				const journalText = extractJournalBlock(content);
				const diaryEntries = parseDiaryEntries(journalText);

				return {
					date,
					file,
					todos: parsed.todos,
					diaryEntries,
				};
			})
		);
	}

	private renderToolbar(container: HTMLElement, weekDays: Date[], language: MarkerLanguage): void {
		const header = container.createDiv({ cls: "dwl-weekly-header" });

		const titleArea = header.createDiv({ cls: "dwl-weekly-title-area" });
		titleArea.createEl("h2", { cls: "dwl-weekly-title", text: t("weeklyMemoTitle", language) });
		titleArea.createDiv({
			cls: "dwl-weekly-range",
			text: `${formatDateBasename(weekDays[0])} ~ ${formatDateBasename(weekDays[6])}`,
		});

		const controls = header.createDiv({ cls: "dwl-weekly-controls" });

		const prevBtn = controls.createEl("button", {
			cls: "dwl-weekly-nav-btn",
			text: t("weeklyMemoBtnPrev", language),
			attr: { type: "button", "aria-label": t("weeklyMemoPrevWeek", language), title: t("weeklyMemoPrevWeek", language) },
		});
		prevBtn.addEventListener("click", () => {
			this.weekStart = addDays(this.weekStart, -7);
			void this.refresh();
		});

		const todayBtn = controls.createEl("button", {
			cls: "dwl-weekly-nav-btn",
			text: t("weeklyMemoThisWeek", language),
			attr: { type: "button" },
		});
		todayBtn.addEventListener("click", () => {
			this.weekStart = getWeekStartMonday(new Date());
			void this.refresh();
		});

		const nextBtn = controls.createEl("button", {
			cls: "dwl-weekly-nav-btn",
			text: t("weeklyMemoBtnNext", language),
			attr: { type: "button", "aria-label": t("weeklyMemoNextWeek", language), title: t("weeklyMemoNextWeek", language) },
		});
		nextBtn.addEventListener("click", () => {
			this.weekStart = addDays(this.weekStart, 7);
			void this.refresh();
		});

		const refreshBtn = controls.createEl("button", {
			cls: "dwl-weekly-nav-btn",
			text: t("btnRefresh", language),
			attr: { type: "button" },
		});
		refreshBtn.addEventListener("click", () => void this.refresh());
	}

	private renderPlannerSheet(container: HTMLElement, daysData: WeeklyDayData[], language: MarkerLanguage): void {
		const scrollWrap = container.createDiv({ cls: "dwl-weekly-sheet-wrap" });
		const sheet = scrollWrap.createDiv({ cls: "dwl-weekly-sheet" });

		const today = new Date();
		// Anchor the mini-calendar month and ISO week number on Thursday (ISO 8601).
		const anchorDate = daysData[3].date;
		const isoWeek = getIsoWeekNumber(anchorDate);

		// Top 8-column band: mini calendar (col 1) + 7 Mon..Sun To-Do columns (cols 2..8)
		const topBand = sheet.createDiv({ cls: "dwl-weekly-top" });
		this.renderMiniCalendarColumn(topBand, anchorDate, today, language);

		daysData.forEach((day, idx) => {
			this.renderDayTodoColumn(topBand, day, idx, isoWeek, today, language);
		});

		// Bottom full-width Notes grid area: Diary entries for the week
		this.renderNotesArea(sheet, daysData, language);
	}

	private renderMiniCalendarColumn(
		container: HTMLElement,
		anchorDate: Date,
		today: Date,
		language: MarkerLanguage
	): void {
		const col = container.createDiv({ cls: "dwl-weekly-cal-col" });
		const calInner = col.createDiv({ cls: "dwl-weekly-cal-inner" });

		const monthHeader = calInner.createDiv({ cls: "dwl-weekly-month-header" });
		monthHeader.createSpan({
			cls: "dwl-weekly-month-num",
			text: String(anchorDate.getMonth() + 1),
		});
		const monthMeta = monthHeader.createDiv({ cls: "dwl-weekly-month-meta" });
		monthMeta.createSpan({
			cls: "dwl-weekly-month-name",
			text: MONTH_NAMES_EN[anchorDate.getMonth()],
		});
		monthMeta.createSpan({
			cls: "dwl-weekly-month-year",
			text: String(anchorDate.getFullYear()),
		});

		const cal = calInner.createDiv({ cls: "dwl-weekly-mini-cal" });

		const weekdayRow = cal.createDiv({ cls: "dwl-weekly-mini-weekdays" });
		MINI_CAL_WEEKDAYS[language].forEach((label, idx) => {
			const cell = weekdayRow.createSpan({ cls: "dwl-weekly-mini-weekday", text: label });
			if (idx === 5) cell.addClass("is-sat");
			if (idx === 6) cell.addClass("is-sun");
		});

		const rows = buildMiniCalendarGrid(anchorDate.getFullYear(), anchorDate.getMonth());
		for (const row of rows) {
			const rowEl = cal.createDiv({ cls: "dwl-weekly-mini-row" });
			if (isSameDate(row[0].date, this.weekStart)) {
				rowEl.addClass("is-current-week");
			}

			row.forEach((cell, idx) => {
				const dayBtn = rowEl.createEl("button", {
					cls: "dwl-weekly-mini-day",
					text: String(cell.date.getDate()),
					attr: { type: "button", title: formatDateBasename(cell.date) },
				});
				if (!cell.inCurrentMonth) dayBtn.addClass("is-outside");
				if (isSameDate(cell.date, today)) dayBtn.addClass("is-today");
				if (idx === 5) dayBtn.addClass("is-sat");
				if (idx === 6) dayBtn.addClass("is-sun");

				dayBtn.addEventListener("click", () => {
					this.weekStart = getWeekStartMonday(cell.date);
					void this.refresh();
				});
			});
		}
	}

	private renderDayTodoColumn(
		container: HTMLElement,
		day: WeeklyDayData,
		dayIndex: number,
		isoWeek: number,
		today: Date,
		language: MarkerLanguage
	): void {
		const col = container.createDiv({ cls: "dwl-weekly-day-col" });
		if (isSameDate(day.date, today)) col.addClass("is-today");
		if (dayIndex === 5) col.addClass("is-sat");
		if (dayIndex === 6) col.addClass("is-sun");

		const headerRow = col.createDiv({ cls: "dwl-weekly-day-header-row" });

		const todayEnd = new Date(today.getFullYear(), today.getMonth(), today.getDate());
		const isFuture = day.date.getTime() > todayEnd.getTime();

		const dateHeader = headerRow.createEl("button", {
			cls: isFuture ? "dwl-weekly-day-header" : "dwl-weekly-day-header is-clickable",
			attr: {
				type: "button",
				...(isFuture
					? {}
					: { title: day.file ? t("weeklyMemoOpenNoteTooltip", language) : t("weeklyMemoNoNoteTooltip", language) }),
			},
		});
		if (isFuture) {
			dateHeader.disabled = true;
		} else {
			dateHeader.addEventListener("click", () => {
				void this.openOrCreateDailyNote(day.date, language);
			});
		}

		dateHeader.createSpan({ cls: "dwl-weekly-day-num", text: String(day.date.getDate()) });
		const weekdayLabel =
			language === "ko"
				? `${WEEKDAY_KO_SHORT[dayIndex]} ${WEEKDAY_EN_SHORT[dayIndex]}`
				: WEEKDAY_EN_SHORT[dayIndex];
		dateHeader.createSpan({ cls: "dwl-weekly-day-weekday", text: weekdayLabel });

		if (dayIndex === 6) {
			headerRow.createSpan({ cls: "dwl-weekly-week-badge", text: `WEEK ${isoWeek}` });
		}

		const todoList = col.createDiv({ cls: "dwl-weekly-day-todos" });
		for (const item of day.todos) {
			const firstLine = stripHtml(item.text.split("\n")[0]);
			const meta = TODO_CHECKBOX_META[item.status];
			const statusLabel = t(meta.labelKey, language);

			const rowEl = todoList.createDiv({
				cls: "dwl-weekly-todo-item",
				attr: { title: stripHtml(item.text), "data-dwl-status": item.status },
			});
			if (item.status === "done") rowEl.addClass("is-checked");
			if (item.status === "canceled") rowEl.addClass("is-canceled");

			const checkboxBtn = rowEl.createEl("button", {
				cls: "dwl-weekly-todo-checkbox",
				attr: {
					type: "button",
					role: "checkbox",
					"aria-checked": meta.ariaChecked,
					"aria-label": statusLabel,
					title: statusLabel,
					"data-dwl-status": item.status,
				},
			});
			appendTodoCheckboxSvg(checkboxBtn, item.status);

			checkboxBtn.addEventListener("click", () => {
				if (day.file) {
					void this.cycleTodo(day.file, item);
				}
			});

			rowEl.createSpan({ cls: "dwl-weekly-todo-text", text: firstLine });
		}
	}

	private renderNotesArea(container: HTMLElement, daysData: WeeklyDayData[], language: MarkerLanguage): void {
		const notesArea = container.createDiv({ cls: "dwl-weekly-notes-area" });

		const header = notesArea.createDiv({ cls: "dwl-weekly-notes-header" });
		header.createDiv({ cls: "dwl-weekly-notes-label", text: t("weeklyMemoNotesLabel", language) });

		const contentCol = notesArea.createDiv({ cls: "dwl-weekly-notes-content" });

		const allEntries: Array<{ day: WeeklyDayData; entry: DiaryEntry }> = [];
		for (const day of daysData) {
			for (const entry of day.diaryEntries) {
				allEntries.push({ day, entry });
			}
		}

		if (allEntries.length === 0) {
			contentCol.createDiv({ cls: "dwl-weekly-notes-empty", text: t("weeklyMemoNoNotes", language) });
			return;
		}

		const list = contentCol.createDiv({ cls: "dwl-weekly-notes-list" });
		for (const { day, entry } of allEntries) {
			const entryEl = list.createDiv({ cls: "dwl-weekly-note-entry" });
			const dateTag = formatDiaryDateTag(day.date);

			const headingBtn = entryEl.createEl("button", {
				cls: "dwl-weekly-note-heading",
				attr: { type: "button", title: t("weeklyMemoOpenNoteTooltip", language) },
			});
			if (entry.title !== null) {
				headingBtn.createSpan({ cls: "dwl-weekly-note-title", text: stripHtml(entry.title) });
				headingBtn.createSpan({ cls: "dwl-weekly-note-date", text: ` ${dateTag}` });
			} else {
				headingBtn.createSpan({ cls: "dwl-weekly-note-date is-standalone", text: dateTag });
			}

			headingBtn.addEventListener("click", () => {
				if (day.file) {
					void this.app.workspace.openLinkText(day.file.path, "", false);
				}
			});

			if (entry.body !== "") {
				const bodyEl = entryEl.createDiv({ cls: "dwl-weekly-note-body", text: stripHtml(entry.body) });
				bodyEl.addEventListener("click", () => {
					const selection = window.getSelection()?.toString();
					if (selection && selection.length > 0) return;
					if (day.file) {
						void this.app.workspace.openLinkText(day.file.path, "", false);
					}
				});
			}
		}
	}

	/**
	 * Opens the daily note for `date`, creating it (and any missing parent
	 * folders for `dailyNoteFolder` / nested `dateFormat`) with the standard
	 * skeleton headings first if it does not exist yet — matching the sidebar's
	 * "Today" button behavior.
	 */
	private async openOrCreateDailyNote(date: Date, language: MarkerLanguage): Promise<void> {
		const filePath = formatNoteFilePath(date, this.plugin.settings.dailyNoteFolder, this.plugin.settings.dateFormat);
		let file = this.app.vault.getAbstractFileByPath(filePath);

		if (!(file instanceof TFile)) {
			const lastSlash = filePath.lastIndexOf("/");
			if (lastSlash !== -1) {
				await ensureFolderPath(this.app.vault, filePath.slice(0, lastSlash));
			}
			file = await this.app.vault.create(filePath, buildSkeletonContent(language));
		}

		if (file instanceof TFile) {
			await this.app.workspace.openLinkText(file.path, "", false);
		}
	}

	/**
	 * Safely cycles a To-Do checkbox status in its source daily note using the
	 * re-read -> range-validate -> writeFile -> refresh pipeline (AGENTS.md §1.5,
	 * design.md §7).
	 */
	private async cycleTodo(file: TFile, item: TodoItem): Promise<void> {
		const content = await this.app.vault.read(file);
		const lines = content.split("\n");
		if (!todoRangeMatches(lines, item)) {
			await this.refresh();
			return;
		}
		const nextStatus = getNextTodoStatus(item.status);
		const newLine = replaceTodoStatusInLine(lines[item.line], nextStatus);
		await this.plugin.writeFile(file, replaceLineAt(content, item.line, newLine));
		this.plugin.refreshViews();
	}
}

async function ensureFolderPath(vault: Vault, folderPath: string): Promise<void> {
	const segments = folderPath.split("/").filter(Boolean);
	let current = "";
	for (const segment of segments) {
		current = current ? `${current}/${segment}` : segment;
		if (!vault.getAbstractFileByPath(current)) {
			await vault.createFolder(current);
		}
	}
}
