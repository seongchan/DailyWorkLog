import { describe, expect, it } from "vitest";
import { findCheckboxLineNumbersInSection } from "./editorTodoCycle";

describe("findCheckboxLineNumbersInSection", () => {
	it("maps top-level and nested markdown task lines to their 0-based file line indices", () => {
		const lines = [
			"- [ ] parent 1",
			"  - [/] child 1a",
			"  - [x] child 1b",
			"  plain continuation",
			"- [-] parent 2",
			"+ [>] plus bullet",
			"* [<] star bullet",
			"- [!] extra task",
		];
		expect(findCheckboxLineNumbersInSection(lines, 10)).toEqual([10, 11, 12, 14, 15, 16, 17]);
	});

	it("skips task-shaped lines inside fenced code blocks", () => {
		const lines = [
			"- [ ] real task",
			"```markdown",
			"- [ ] example inside code block",
			"```",
			"- [x] second real task",
		];
		expect(findCheckboxLineNumbersInSection(lines, 5)).toEqual([5, 9]);
	});
});
