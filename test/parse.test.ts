import { describe, expect, test } from "vitest";

import { parseLog, parseNumstat, parseRaw, splitPatch, unwrap } from "../src/parse.ts";

const A = "a".repeat(40);
const B = "b".repeat(40);
const NONE = "0".repeat(40);

describe("parseRaw", () => {
  test("reads an added, a deleted and a renamed file", () => {
    const output = [
      `:000000 100644 ${NONE} ${A} A`,
      "new.ts",
      `:100644 000000 ${A} ${NONE} D`,
      "old.ts",
      `:100644 100644 ${A} ${B} R090`,
      "before.ts",
      "after.ts",
      "",
    ].join("\0");

    expect(parseRaw(output)).toMatchObject([
      { path: "new.ts", oldBlob: undefined, newBlob: A },
      { path: "old.ts", oldBlob: A, newBlob: undefined },
      { path: "after.ts", previousPath: "before.ts", oldBlob: A, newBlob: B },
    ]);
  });

  test("reads nothing from an empty diff", () => {
    expect(parseRaw("")).toEqual([]);
  });
});

describe("parseNumstat", () => {
  test("keeps the order around renamed and binary files", () => {
    expect(parseNumstat(["3\t1\ta.ts", "2\t0\t", "before.ts", "after.ts", "-\t-\tlogo.png", ""].join("\0"))).toEqual([
      { added: 3, removed: 1, binary: false },
      { added: 2, removed: 0, binary: false },
      { added: 0, removed: 0, binary: true },
    ]);
  });
});

test("splitPatch ignores the header of a patch quoted in the content", () => {
  const first = "diff --git a/a b/a\n@@ -0,0 +1 @@\n+diff --git a/x b/x\n";
  const second = "diff --git a/b b/b\n@@ -1 +1 @@\n-1\n+2\n";

  expect(splitPatch(first + second)).toEqual([first, second]);
});

test("parseLog keeps the paragraphs of the body, without the co-authors", () => {
  const entry = `${A}\x1ffix: title\x1fFirst.\n\nSecond.\n\nCo-Authored-By: Someone <a@b.c>\n`;

  expect(parseLog(`${entry}\0${B}\x1fchore: other\x1f\0`)).toEqual([
    { sha: A, title: "fix: title", body: "First.\n\nSecond." },
    { sha: B, title: "chore: other", body: "" },
  ]);
});

describe("unwrap", () => {
  test("joins the lines cut at the width of a commit message", () => {
    const text = "The event shared the effect that boots Intercom, which runs again each\ntime the slice changes.";

    expect(unwrap(text)).toBe(text.replace("\n", " "));
  });

  test("joins the end of a list item, and keeps the items apart", () => {
    const item = "- a first item that is long enough to be cut before the end of";

    expect(unwrap(`${item}\n  its line\n- second`)).toBe(`${item} its line\n- second`);
  });

  test.each([
    ["short lines", "One.\nTwo."],
    ["paragraphs", `${"word ".repeat(15).trim()}\n\nNext.`],
    ["indented code", `${"word ".repeat(15).trim()}\n    const a = 1;\n    const b = 2;`],
  ])("keeps %s", (_, text) => {
    expect(unwrap(text)).toBe(text);
  });
});
