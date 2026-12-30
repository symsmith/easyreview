import { type CATEGORIES, countByCategory, countLines, type LineCount } from "../category.ts";
import type { FileChange } from "../types.ts";
import { createElement } from "./dom.ts";
import { messages } from "./messages.ts";
import { hideTooltip, showTooltip } from "./tooltip.ts";

function createNumbers({ added, removed }: LineCount) {
  const numbers = createElement("span", "count");
  numbers.append(createElement("span", "added", `+${added}`), " ", createElement("span", "removed", `−${removed}`));
  return numbers;
}

export function createFileCount(file: FileChange) {
  return file.binary ? createElement("span", "count", messages.binary) : createNumbers(file);
}

function createDetails(files: FileChange[]) {
  const table = createElement("table");
  const rows: { name: (typeof CATEGORIES)[number] | "total"; count: LineCount }[] = [
    ...countByCategory(files).map(({ category, count }) => ({ name: category, count })),
    { name: "total", count: countLines(files) },
  ];
  for (const { name, count } of rows) {
    const row = table.insertRow();
    row.className = name;
    row.insertCell().textContent = messages.categories[name];
    row.insertCell().append(createNumbers(count));
  }
  return table;
}

/** The lines of code of a step. The other lines are in the tooltip, also shown when `owner` has the keyboard focus */
export function createStepCount(files: FileChange[], owner: HTMLElement) {
  const count = createNumbers(countLines(files.filter(({ category }) => category === "code")));
  const show = () => showTooltip(count, createDetails(files));
  count.addEventListener("pointerenter", show);
  count.addEventListener("pointerleave", hideTooltip);
  owner.addEventListener("focus", () => owner.matches(":focus-visible") && show());
  owner.addEventListener("blur", hideTooltip);
  return count;
}
