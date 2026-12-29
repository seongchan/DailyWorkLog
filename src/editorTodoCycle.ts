/**
 * Markdown editor (Live Preview + Reading View) checkbox click cycling.
 *
 * - Live Preview: CodeMirror 6 `ViewPlugin` with a capture-phase `click`
 *   listener on `view.contentDOM` so we intercept BEFORE Obsidian's own
 *   checkbox widget click handler and dispatch a single CM6 transaction
 *   (preserving undo history and avoiding double-toggles).
 * - Reading View: Pure helper `findCheckboxLineNumbersInSection()` maps
 *   rendered checkboxes in DOM order to exact 0-based file line indices via
 *   `MarkdownPostProcessorContext.getSectionInfo()`, paired with a capture-phase
 *   click handler in `main.ts`.
 */
import type { Extension } from "@codemirror/state";
import { EditorView, ViewPlugin, type PluginValue } from "@codemirror/view";
import { cycleTodoStatusInLine } from "./parser";

const ANY_TASK_LINE_REGEX = /^\s*[-*+]\s*\[.\]\s*/;
const CODE_FENCE_REGEX = /^\s*(?:`{3,}|~{3,})/;

/**
 * Pure helper (unit-tested in Node/Vitest) that returns the 0-based file line
 * indices of all markdown task lines inside a rendered Reading View section,
 * skipping fenced code blocks so DOM checkbox indices align 1-to-1 with source lines.
 */
export function findCheckboxLineNumbersInSection(sectionLines: string[], lineStart: number): number[] {
	const result: number[] = [];
	let inFence = false;
	let fenceChar = "";

	for (let i = 0; i < sectionLines.length; i++) {
		const line = sectionLines[i];
		const fenceMatch = CODE_FENCE_REGEX.exec(line);
		if (fenceMatch) {
			const marker = fenceMatch[0].trim()[0];
			if (!inFence) {
				inFence = true;
				fenceChar = marker;
			} else if (marker === fenceChar) {
				inFence = false;
				fenceChar = "";
			}
			continue;
		}
		if (inFence) continue;
		if (ANY_TASK_LINE_REGEX.test(line)) {
			result.push(lineStart + i);
		}
	}

	return result;
}

/**
 * Creates the CodeMirror 6 extension that cycles recognized Things Basic
 * checkboxes on left-click in Live Preview. Unrecognized checkboxes (e.g.
 * Things Extras like `- [!]`) are left completely untouched.
 */
export function createEditorTodoCycleExtension(isEnabled: () => boolean): Extension {
	return ViewPlugin.fromClass(
		class TodoCycleViewPlugin implements PluginValue {
			private readonly view: EditorView;

			constructor(view: EditorView) {
				this.view = view;
				this.view.contentDOM.addEventListener("click", this.onClick, true);
			}

			private readonly onClick = (evt: MouseEvent): void => {
				if (!isEnabled()) return;
				if (evt.button !== 0 || evt.metaKey || evt.ctrlKey || evt.altKey) return;

				const target = evt.target;
				if (!(target instanceof HTMLInputElement)) return;
				if (!target.classList.contains("task-list-item-checkbox")) return;

				const line = this.resolveTargetLine(target, evt);
				if (!line) return;

				const nextLine = cycleTodoStatusInLine(line.text);
				if (nextLine === null) return;

				evt.preventDefault();
				evt.stopPropagation();
				evt.stopImmediatePropagation();

				this.view.dispatch({
					changes: { from: line.from, to: line.to, insert: nextLine },
				});
			};

			private resolveTargetLine(target: HTMLInputElement, evt: MouseEvent) {
				try {
					const pos = this.view.posAtDOM(target);
					const line = this.view.state.doc.lineAt(pos);
					if (cycleTodoStatusInLine(line.text) !== null) return line;
				} catch {
					// Fall through to coordinate lookup below.
				}

				const coordsPos = this.view.posAtCoords({ x: evt.clientX, y: evt.clientY });
				if (coordsPos === null) return null;
				return this.view.state.doc.lineAt(coordsPos);
			}

			destroy(): void {
				this.view.contentDOM.removeEventListener("click", this.onClick, true);
			}
		}
	);
}
