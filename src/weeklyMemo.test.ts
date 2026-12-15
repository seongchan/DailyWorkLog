import { describe, expect, it } from "vitest";
import {
	addDays,
	buildMiniCalendarGrid,
	formatDiaryDateTag,
	getIsoWeekNumber,
	getWeekDays,
	getWeekStartMonday,
	parseDiaryEntries,
} from "./weeklyMemo";

describe("week date math", () => {
	it("computes Monday start for every day of the week including Sunday", () => {
		// 2025-04-07 is Monday .. 2025-04-13 is Sunday (matches planner example)
		for (let day = 7; day <= 13; day++) {
			const mon = getWeekStartMonday(new Date(2025, 3, day));
			expect(mon.getFullYear()).toBe(2025);
			expect(mon.getMonth()).toBe(3);
			expect(mon.getDate()).toBe(7);
		}
	});

	it("returns 7 consecutive Mon..Sun dates", () => {
		const days = getWeekDays(new Date(2025, 3, 10)); // Thursday
		expect(days).toHaveLength(7);
		expect(days.map((d) => d.getDate())).toEqual([7, 8, 9, 10, 11, 12, 13]);
		expect(days[0].getDay()).toBe(1); // Mon
		expect(days[6].getDay()).toBe(0); // Sun
	});

	it("shifts dates safely across month boundaries", () => {
		const d = addDays(new Date(2025, 2, 31), 1); // Mar 31 + 1 -> Apr 1
		expect(d.getMonth()).toBe(3);
		expect(d.getDate()).toBe(1);
	});

	it("computes ISO week numbers accurately", () => {
		expect(getIsoWeekNumber(new Date(2025, 3, 7))).toBe(15); // Apr 7, 2025 = Week 15
		expect(getIsoWeekNumber(new Date(2026, 0, 1))).toBe(1); // Jan 1, 2026 (Thu) = Week 1
		expect(getIsoWeekNumber(new Date(2026, 11, 31))).toBe(53); // Dec 31, 2026 (Thu) = Week 53
	});
});

describe("buildMiniCalendarGrid", () => {
	it("builds a Monday-first grid covering the full month with adjacent-month padding", () => {
		// April 2025 starts on Tuesday (1) and ends on Wednesday (30)
		const grid = buildMiniCalendarGrid(2025, 3);
		expect(grid).toHaveLength(5);
		expect(grid[0][0].date.getDate()).toBe(31); // Mar 31 (Mon)
		expect(grid[0][0].inCurrentMonth).toBe(false);
		expect(grid[0][1].date.getDate()).toBe(1); // Apr 1 (Tue)
		expect(grid[0][1].inCurrentMonth).toBe(true);
		expect(grid[4][2].date.getDate()).toBe(30); // Apr 30 (Wed)
		expect(grid[4][2].inCurrentMonth).toBe(true);
		expect(grid[4][6].date.getDate()).toBe(4); // May 4 (Sun)
		expect(grid[4][6].inCurrentMonth).toBe(false);
	});
});

describe("formatDiaryDateTag", () => {
	it("formats parenthesized M/D tag", () => {
		expect(formatDiaryDateTag(new Date(2025, 3, 7))).toBe("(4/7)");
		expect(formatDiaryDateTag(new Date(2026, 11, 15))).toBe("(12/15)");
	});
});

describe("parseDiaryEntries", () => {
	it("returns empty array for empty or whitespace-only text", () => {
		expect(parseDiaryEntries("")).toEqual([]);
		expect(parseDiaryEntries("   \n\t\n  ")).toEqual([]);
	});

	it("parses multiple ### sections while preserving internal line breaks", () => {
		const raw = [
			"### 프로젝트 회의",
			"A 기능에 대해 논의함.",
			"일정은 다음주로 확정.",
			"",
			"### 저녁 회고",
			"집중이 잘 됐다.",
			"",
			"내일도 이어서 진행.",
		].join("\n");

		expect(parseDiaryEntries(raw)).toEqual([
			{
				title: "프로젝트 회의",
				body: "A 기능에 대해 논의함.\n일정은 다음주로 확정.",
			},
			{
				title: "저녁 회고",
				body: "집중이 잘 됐다.\n\n내일도 이어서 진행.",
			},
		]);
	});

	it("handles title-only ### entries without body lines", () => {
		expect(parseDiaryEntries("### 간단 메모")).toEqual([{ title: "간단 메모", body: "" }]);
	});

	it("preserves plain text with no ### heading as a single untitled entry", () => {
		const raw = "첫 번째 줄\n두 번째 줄";
		expect(parseDiaryEntries(raw)).toEqual([{ title: null, body: "첫 번째 줄\n두 번째 줄" }]);
	});

	it("captures preamble text before the first ### heading as a separate untitled entry", () => {
		const raw = "오전 단상\n\n### 오후 회의\n내용";
		expect(parseDiaryEntries(raw)).toEqual([
			{ title: null, body: "오전 단상" },
			{ title: "오후 회의", body: "내용" },
		]);
	});

	it("does not split on #### subheadings inside a ### entry body", () => {
		const raw = "### 메인 제목\n#### 소제목\n본문 내용";
		expect(parseDiaryEntries(raw)).toEqual([
			{ title: "메인 제목", body: "#### 소제목\n본문 내용" },
		]);
	});

	it("handles CRLF line endings cleanly", () => {
		const raw = "### 제목\r\n줄1\r\n줄2\r\n";
		expect(parseDiaryEntries(raw)).toEqual([{ title: "제목", body: "줄1\n줄2" }]);
	});
});
