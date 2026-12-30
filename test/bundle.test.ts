import { expect, test } from "vitest";

import { bundleViewer, getLanguages } from "../src/bundle.ts";
import type { FileChange, Step } from "../src/types.ts";

function makeStep(...paths: string[]): Step {
  const files = paths.map((path): FileChange => {
    return { path, category: "code", added: 1, removed: 0, binary: false, patch: "", patchWithoutWhitespace: "" };
  });
  return { kind: "commit", id: "", title: "", body: "", files };
}

const PYTHON_SCOPE = "source.python";
const VUE_SCOPE = "text.html.vue";

test("the bundle holds the grammars of the changed files, and no other", async () => {
  const { script, style } = await bundleViewer(getLanguages([makeStep("a.py", "b.sh")]));

  expect(script).toContain(PYTHON_SCOPE);
  expect(script).toContain("source.shell");
  expect(script).not.toContain(VUE_SCOPE);
  expect(script.length).toBeLessThan(2_000_000);
  expect(style).toContain("color-scheme");
});

test("a grammar comes with the ones it embeds", async () => {
  const { script } = await bundleViewer(getLanguages([makeStep("a.vue")]));

  expect(script).toContain(VUE_SCOPE);
  expect(script).toContain("source.ts");
});
