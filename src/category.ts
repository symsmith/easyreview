/** From the most to the least important for the reader. Only `code` reaches the users of the product */
export const CATEGORIES = ["code", "tests", "translations", "docs", "config", "generated"] as const;

export type Category = (typeof CATEGORIES)[number];

/** The first match wins, and a file that matches nothing is code */
const PATTERNS: [Exclude<Category, "code">, RegExp][] = [
  [
    "generated",
    /\.(lock|lockb|snap|map)$|\.min\.(js|css)$|\.pb\.go$|(^|\/)(__snapshots__|vendor|dist)\/|(^|\/)(package-lock\.json|npm-shrinkwrap\.json|pnpm-lock\.yaml|go\.sum)$/i,
  ],
  [
    "translations",
    /\.(po|pot|xliff|arb|strings)$|(^|\/)(i18n|locales?|lang|translations|messages)\/.*\.(json|ya?ml|properties)$/i,
  ],
  [
    "tests",
    /(^|\/)(tests?|__tests__|__mocks__|specs?|e2e|cypress|fixtures|testdata)\/|[._-](test|spec)\.[^/]+$|(^|\/)test_[^/]+$/i,
  ],
  ["docs", /\.(mdx?|rst|adoc)$|\.stories\.[^/]+$|(^|\/)docs?\/|(^|\/)(licen[cs]e|changelog)[^/]*$/i],
  [
    "config",
    /(^|\/)\.[^/]+|\.config\.[^/]+$|\.(ya?ml|toml|ini|cfg)$|(^|\/)(package\.json|[jt]sconfig[^/]*\.json|dockerfile[^/]*|makefile|gemfile|go\.mod|requirements[^/]*\.txt)$/i,
  ],
];

export function getCategory(path: string): Category {
  return PATTERNS.find(([, pattern]) => pattern.test(path))?.[0] ?? "code";
}

export type LineCount = { added: number; removed: number };

type CountedFile = LineCount & { category: Category };

export function countLines(files: LineCount[]): LineCount {
  return files.reduce<LineCount>(
    (total, { added, removed }) => ({ added: total.added + added, removed: total.removed + removed }),
    { added: 0, removed: 0 },
  );
}

/** Only the categories that the files hold, in the order of {@link CATEGORIES} */
export function countByCategory(files: CountedFile[]): { category: Category; count: LineCount }[] {
  return CATEGORIES.map((category) => ({ category, files: files.filter((file) => file.category === category) }))
    .filter((group) => group.files.length > 0)
    .map((group) => ({ category: group.category, count: countLines(group.files) }));
}

export function sortForReading<File extends { path: string; category: Category }>(files: File[]): File[] {
  return files.toSorted(
    (a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) || a.path.localeCompare(b.path),
  );
}
