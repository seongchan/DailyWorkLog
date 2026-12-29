/**
 * Shared Things-Basic checkbox icon definitions & pure helpers.
 * ZERO Obsidian API dependency so `pdfExport.ts` and unit tests can import this directly.
 *
 * Used by:
 * - React sidebar (`TimelineView.tsx`) via `TODO_ICON_SPEC`
 * - Vanilla DOM weekly view (`WeeklyMemoView.ts`) via `appendTodoCheckboxSvg()`
 * - Standalone HTML/PDF export (`pdfExport.ts`) via `getTodoCheckboxSvgMarkup()`
 */
import type { UIStringKey } from "./i18n";
import type { TodoStatus } from "./parser";

export type SvgElementSpec =
	| { tag: "rect"; attrs: Record<string, string> }
	| { tag: "path"; attrs: Record<string, string> }
	| { tag: "circle"; attrs: Record<string, string> };

export interface TodoCheckboxMeta {
	labelKey: UIStringKey;
	ariaChecked: "true" | "false" | "mixed";
	elements: readonly SvgElementSpec[];
}

const SVG_NS = "http://www.w3.org/2000/svg";

export const TODO_CHECKBOX_META: Record<TodoStatus, TodoCheckboxMeta> = {
	todo: {
		labelKey: "todoStatusTodo",
		ariaChecked: "false",
		elements: [
			{
				tag: "rect",
				attrs: {
					x: "1.75",
					y: "1.75",
					width: "12.5",
					height: "12.5",
					rx: "3",
					fill: "none",
					stroke: "currentColor",
					"stroke-width": "1.5",
				},
			},
		],
	},
	incomplete: {
		labelKey: "todoStatusIncomplete",
		ariaChecked: "mixed",
		elements: [
			{
				tag: "rect",
				attrs: {
					x: "1.75",
					y: "1.75",
					width: "12.5",
					height: "12.5",
					rx: "3",
					fill: "none",
					stroke: "currentColor",
					"stroke-width": "1.5",
				},
			},
			{
				tag: "path",
				attrs: {
					d: "M2.5 13.5 L2.5 4.25 A1.75 1.75 0 0 1 4.25 2.5 L13.5 2.5 Z",
					fill: "currentColor",
				},
			},
		],
	},
	done: {
		labelKey: "todoStatusDone",
		ariaChecked: "true",
		elements: [
			{
				tag: "rect",
				attrs: {
					x: "1.25",
					y: "1.25",
					width: "13.5",
					height: "13.5",
					rx: "3.25",
					fill: "currentColor",
				},
			},
			{
				tag: "path",
				attrs: {
					d: "M4.4 8.2 L6.9 10.7 L11.7 5.5",
					fill: "none",
					stroke: "#ffffff",
					"stroke-width": "1.8",
					"stroke-linecap": "round",
					"stroke-linejoin": "round",
				},
			},
		],
	},
	canceled: {
		labelKey: "todoStatusCanceled",
		ariaChecked: "false",
		elements: [
			{
				tag: "rect",
				attrs: {
					x: "1.25",
					y: "1.25",
					width: "13.5",
					height: "13.5",
					rx: "3.25",
					fill: "currentColor",
				},
			},
			{
				tag: "path",
				attrs: {
					d: "M4.6 8 H11.4",
					fill: "none",
					stroke: "#ffffff",
					"stroke-width": "1.8",
					"stroke-linecap": "round",
				},
			},
		],
	},
	forwarded: {
		labelKey: "todoStatusForwarded",
		ariaChecked: "false",
		elements: [
			{
				tag: "rect",
				attrs: {
					x: "1.75",
					y: "1.75",
					width: "12.5",
					height: "12.5",
					rx: "3",
					fill: "none",
					stroke: "currentColor",
					"stroke-width": "1.5",
				},
			},
			{
				tag: "path",
				attrs: {
					d: "M4.5 8 H11.2 M8.5 5.2 L11.4 8 L8.5 10.8",
					fill: "none",
					stroke: "currentColor",
					"stroke-width": "1.5",
					"stroke-linecap": "round",
					"stroke-linejoin": "round",
				},
			},
		],
	},
};

/**
 * Safely appends an inline `<svg>` icon to a DOM parent using `createElementNS`
 * (no `innerHTML` — satisfies Obsidian community plugin security guidelines).
 */
export function appendTodoCheckboxSvg(parent: HTMLElement, status: TodoStatus): SVGSVGElement {
	const meta = TODO_CHECKBOX_META[status];
	const svg = document.createElementNS(SVG_NS, "svg");
	svg.setAttribute("viewBox", "0 0 16 16");
	svg.setAttribute("width", "15");
	svg.setAttribute("height", "15");
	svg.setAttribute("aria-hidden", "true");
	svg.setAttribute("class", "dwl-todo-checkbox-svg");

	for (const spec of meta.elements) {
		const el = document.createElementNS(SVG_NS, spec.tag);
		for (const [key, value] of Object.entries(spec.attrs)) {
			el.setAttribute(key, value);
		}
		svg.appendChild(el);
	}

	parent.appendChild(svg);
	return svg;
}

/**
 * Produces static inline `<svg>` HTML markup for standalone HTML/PDF export.
 * All attribute names and values come exclusively from `TODO_CHECKBOX_META` constants.
 */
export function getTodoCheckboxSvgMarkup(status: TodoStatus): string {
	const meta = TODO_CHECKBOX_META[status];
	const inner = meta.elements
		.map((spec) => {
			const attrs = Object.entries(spec.attrs)
				.map(([k, v]) => `${k}="${v}"`)
				.join(" ");
			return `<${spec.tag} ${attrs}/>`;
		})
		.join("");
	return `<svg class="todo-status-icon" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">${inner}</svg>`;
}
