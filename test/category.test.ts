import { describe, expect, test } from "vitest";

import { type Category, countByCategory, countLines, getCategory, sortForReading } from "../src/category.ts";

describe("getCategory", () => {
  test.each<[Category, string[]]>([
    ["code", ["src/a.ts", "src/i18n/index.ts", "src/Contest.tsx", "src/latest/a.go", "app/logo.svg", "query.sql"]],
    ["tests", ["src/a.test.ts", "e2e/login.ts", "pkg/a_test.go", "tests/a.py", "test_a.py", "src/test/factories.ts"]],
    ["translations", ["src/i18n/fr.json", "locales/en/app.yml", "po/fr.po"]],
    ["docs", ["README.md", "docs/guide.html", "LICENSE", "src/Button.stories.tsx"]],
    ["config", [".env.prod", ".github/workflows/ci.yml", "package.json", "tsconfig.json", "vite.config.ts", "go.mod"]],
    ["generated", ["pnpm-lock.yaml", "go.sum", "Cargo.lock", "src/__snapshots__/a.png", "a.min.js", "api.pb.go"]],
  ])("%s", (category, paths) => {
    expect(paths.map((path) => [path, getCategory(path)])).toEqual(paths.map((path) => [path, category]));
  });
});

const FILES = [
  { path: "pnpm-lock.yaml", category: "generated" as const, added: 100, removed: 50 },
  { path: "b.ts", category: "code" as const, added: 2, removed: 1 },
  { path: "a.test.ts", category: "tests" as const, added: 10, removed: 0 },
  { path: "a.ts", category: "code" as const, added: 3, removed: 4 },
];

test("countByCategory adds the lines up, from the code to the generated files, without the empty categories", () => {
  expect(countByCategory(FILES)).toEqual([
    { category: "code", count: { added: 5, removed: 5 } },
    { category: "tests", count: { added: 10, removed: 0 } },
    { category: "generated", count: { added: 100, removed: 50 } },
  ]);
  expect(countLines(FILES)).toEqual({ added: 115, removed: 55 });
});

test("sortForReading puts the code first, by path", () => {
  expect(sortForReading(FILES).map(({ path }) => path)).toEqual(["a.ts", "b.ts", "a.test.ts", "pnpm-lock.yaml"]);
});
