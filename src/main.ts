import { getLanguage, type MarkdownPostProcessorContext, Plugin, setTooltip, TFile } from "obsidian";
import { DailyWorkLogView, VIEW_TYPE_DAILY_WORK_LOG } from "./view";
import { DashboardView, VIEW_TYPE_DASHBOARD } from "./DashboardView";
import { WeeklyMemoView, VIEW_TYPE_WEEKLY_MEMO } from "./WeeklyMemoView";
import { createEditorTodoCycleExtension, findCheckboxLineNumbersInSection } from "./editorTodoCycle";
import { t } from "./i18n";
import { cycleTodoStatusInLine, parseTodoStatusFromSymbol, replaceLineAt } from "./parser";
import { DailyWorkLogSettingTab } from "./SettingTab";
import { DEFAULT_SETTINGS, migrateLoadedSettings, type DailyWorkLogSettings, type SidebarTheme } from "./settings";

const BODY_EDITOR_CHECKBOX_CLASS = "dwl-custom-checkboxes";

export default class DailyWorkLogPlugin extends Plugin {
	settings: DailyWorkLogSettings = DEFAULT_SETTINGS;
	private lastSelfWrite: { path: string; content: string } | null = null;
	private readonly inFlightReadingViewCycles = new Set<string>();
	private sidebarRibbonEl!: HTMLElement;
	private dashboardRibbonEl!: HTMLElement;
	private weeklyMemoRibbonEl!: HTMLElement;

	async onload(): Promise<void> {
		await this.loadSettings();
		this.syncEditorCheckboxMode();
		this.addSettingTab(new DailyWorkLogSettingTab(this.app, this));

		this.registerEditorExtension(createEditorTodoCycleExtension(() => this.settings.enableEditorCheckboxes));
		this.registerMarkdownPostProcessor((el, ctx) => this.stampReadingViewCheckboxes(el, ctx));
		this.registerDomEvent(
			document,
			"click",
			(evt: MouseEvent) => {
				this.handleReadingViewCheckboxClick(evt);
			},
			{ capture: true }
		);

		this.registerView(VIEW_TYPE_DAILY_WORK_LOG, (leaf) => new DailyWorkLogView(leaf, this));
		this.registerView(VIEW_TYPE_DASHBOARD, (leaf) => new DashboardView(leaf, this));
		this.registerView(VIEW_TYPE_WEEKLY_MEMO, (leaf) => new WeeklyMemoView(leaf, this));

		this.dashboardRibbonEl = this.addRibbonIcon("gauge", t("ribbonOpenDashboard", this.settings.language), () => {
			void this.activateDashboard();
		});

		this.weeklyMemoRibbonEl = this.addRibbonIcon(
			"calendar-days",
			t("ribbonOpenWeeklyMemo", this.settings.language),
			() => {
				void this.activateWeeklyMemo();
			}
		);

		this.sidebarRibbonEl = this.addRibbonIcon("calendar-clock", t("ribbonOpenSidebar", this.settings.language), () => {
			void this.activateView();
		});

		// Command names, unlike the ribbon tooltips above, have no supported
		// live-update API (no setTooltip equivalent) — they're set once here
		// at startup language and won't change until Obsidian restarts, even
		// if the user flips the language setting mid-session.
		this.addCommand({
			id: "open-sidebar",
			name: t("commandOpenSidebar", this.settings.language),
			callback: () => void this.activateView(),
		});

		this.addCommand({
			id: "open-dashboard",
			name: t("commandOpenDashboard", this.settings.language),
			callback: () => void this.activateDashboard(),
		});

		this.addCommand({
			id: "open-weekly-memo",
			name: t("commandOpenWeeklyMemo", this.settings.language),
			callback: () => void this.activateWeeklyMemo(),
		});

		this.registerEvent(
			this.app.workspace.on("active-leaf-change", () => {
				this.refreshViews();
			})
		);

		this.registerEvent(
			this.app.vault.on("modify", (file) => {
				void this.handleVaultModify(file);
			})
		);
	}

	onunload(): void {
		document.body.classList.remove(BODY_EDITOR_CHECKBOX_CLASS);
	}

	/** Toggles the body scoping class that activates Markdown editor checkbox CSS. */
	syncEditorCheckboxMode(): void {
		document.body.classList.toggle(BODY_EDITOR_CHECKBOX_CLASS, this.settings.enableEditorCheckboxes);
	}

	/**
	 * Stamps exact 0-based source line indices onto Reading View checkboxes so
	 * capture-phase click cycling mutates the right line even with duplicate task text.
	 */
	private stampReadingViewCheckboxes(el: HTMLElement, ctx: MarkdownPostProcessorContext): void {
		const checkboxes = Array.from(el.querySelectorAll<HTMLInputElement>("input.task-list-item-checkbox"));
		if (checkboxes.length === 0) return;

		const sectionInfo = ctx.getSectionInfo(el);
		if (!sectionInfo) return;

		const sectionLines = sectionInfo.text.split("\n").slice(sectionInfo.lineStart, sectionInfo.lineEnd + 1);
		const lineNumbers = findCheckboxLineNumbersInSection(sectionLines, sectionInfo.lineStart);
		if (lineNumbers.length !== checkboxes.length) return;

		checkboxes.forEach((cb, idx) => {
			cb.dataset.dwlLine = String(lineNumbers[idx]);
			cb.dataset.dwlSource = ctx.sourcePath;
		});
	}

	private handleReadingViewCheckboxClick(evt: MouseEvent): void {
		if (!this.settings.enableEditorCheckboxes) return;
		if (evt.button !== 0 || evt.metaKey || evt.ctrlKey || evt.altKey) return;

		const target = evt.target;
		if (!(target instanceof HTMLInputElement)) return;
		if (!target.classList.contains("task-list-item-checkbox")) return;
		if (!target.closest(".markdown-preview-view")) return;

		const lineAttr = target.dataset.dwlLine;
		const sourcePath = target.dataset.dwlSource;
		if (lineAttr === undefined || !sourcePath) return;

		const taskSymbol = target.dataset.task ?? target.closest<HTMLElement>("li.task-list-item")?.dataset.task;
		if (taskSymbol !== undefined && parseTodoStatusFromSymbol(taskSymbol) === null) return;

		const lineIndex = Number.parseInt(lineAttr, 10);
		if (!Number.isFinite(lineIndex) || lineIndex < 0) return;

		evt.preventDefault();
		evt.stopPropagation();
		evt.stopImmediatePropagation();

		void this.cycleReadingViewCheckbox(sourcePath, lineIndex);
	}

	private async cycleReadingViewCheckbox(sourcePath: string, lineIndex: number): Promise<void> {
		const lockKey = `${sourcePath}:${lineIndex}`;
		if (this.inFlightReadingViewCycles.has(lockKey)) return;
		this.inFlightReadingViewCycles.add(lockKey);

		try {
			const file = this.app.vault.getAbstractFileByPath(sourcePath);
			if (!(file instanceof TFile)) return;
			const content = await this.app.vault.read(file);
			const lines = content.split("\n");
			if (lineIndex >= lines.length) return;
			const nextLine = cycleTodoStatusInLine(lines[lineIndex]);
			if (nextLine === null) return;
			await this.writeFile(file, replaceLineAt(content, lineIndex, nextLine));
			this.refreshViews();
		} finally {
			this.inFlightReadingViewCycles.delete(lockKey);
		}
	}

	async loadSettings(): Promise<void> {
		const loadedData = (await this.loadData()) as (Partial<DailyWorkLogSettings> & { theme?: SidebarTheme }) | null;
		this.settings = Object.assign({}, DEFAULT_SETTINGS, migrateLoadedSettings(loadedData));

		// First run only (no saved language yet) — auto-detect from Obsidian's own UI
		// language, then persist it so this never re-triggers. Purely a nicer default;
		// the dropdown in SettingTab can always override it afterward (AGENTS.md §2).
		if (!loadedData || loadedData.language === undefined) {
			this.settings.language = getLanguage() === "ko" ? "ko" : "en";
			await this.saveSettings();
		}
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}

	/**
	 * Writes must go through this method (not `vault.modify` directly) so the
	 * resulting `modify` event can be recognized as self-triggered and
	 * skipped — otherwise the sidebar would redundantly re-render itself
	 * every time it edits a To-Do checkbox (AGENTS.md 2. Event Listeners).
	 */
	async writeFile(file: TFile, content: string): Promise<void> {
		this.lastSelfWrite = { path: file.path, content };
		await this.app.vault.modify(file, content);
	}

	private async handleVaultModify(file: unknown): Promise<void> {
		if (!(file instanceof TFile) || file.extension !== "md") return;
		if (await this.isSelfTriggeredWrite(file)) return;
		this.refreshViews();
	}

	private async isSelfTriggeredWrite(file: TFile): Promise<boolean> {
		if (!this.lastSelfWrite || this.lastSelfWrite.path !== file.path) return false;
		const content = await this.app.vault.read(file);
		if (content === this.lastSelfWrite.content) {
			this.lastSelfWrite = null;
			return true;
		}
		return false;
	}

	/** Public so SettingTab can force a re-render (e.g. after a language/theme change). */
	refreshViews(): void {
		setTooltip(this.sidebarRibbonEl, t("ribbonOpenSidebar", this.settings.language));
		setTooltip(this.dashboardRibbonEl, t("ribbonOpenDashboard", this.settings.language));
		setTooltip(this.weeklyMemoRibbonEl, t("ribbonOpenWeeklyMemo", this.settings.language));

		for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_DAILY_WORK_LOG)) {
			if (leaf.view instanceof DailyWorkLogView) {
				void leaf.view.refresh();
			}
		}
		for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_DASHBOARD)) {
			if (leaf.view instanceof DashboardView) {
				void leaf.view.refresh();
			}
		}
		for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_WEEKLY_MEMO)) {
			if (leaf.view instanceof WeeklyMemoView) {
				void leaf.view.refresh();
			}
		}
	}

	async activateView(): Promise<void> {
		const { workspace } = this.app;
		let leaf = workspace.getLeavesOfType(VIEW_TYPE_DAILY_WORK_LOG)[0];

		if (!leaf) {
			const rightLeaf = workspace.getRightLeaf(false);
			if (!rightLeaf) return;
			leaf = rightLeaf;
			await leaf.setViewState({ type: VIEW_TYPE_DAILY_WORK_LOG, active: true });
		}

		void workspace.revealLeaf(leaf);
	}

	/** Opens the Dashboard as a normal tab in the main workspace area (not the sidebar). */
	async activateDashboard(): Promise<void> {
		const { workspace } = this.app;
		let leaf = workspace.getLeavesOfType(VIEW_TYPE_DASHBOARD)[0];

		if (!leaf) {
			leaf = workspace.getLeaf("tab");
			await leaf.setViewState({ type: VIEW_TYPE_DASHBOARD, active: true });
		}

		void workspace.revealLeaf(leaf);
	}

	/** Opens the Weekly Memo dashboard as a separate tab in the main workspace area. */
	async activateWeeklyMemo(): Promise<void> {
		const { workspace } = this.app;
		let leaf = workspace.getLeavesOfType(VIEW_TYPE_WEEKLY_MEMO)[0];

		if (!leaf) {
			leaf = workspace.getLeaf("tab");
			await leaf.setViewState({ type: VIEW_TYPE_WEEKLY_MEMO, active: true });
		}

		void workspace.revealLeaf(leaf);
	}
}
