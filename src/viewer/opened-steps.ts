import type { PageData } from "../types.ts";

/** The steps already opened, kept in the browser for each pull request */
export function createOpenedSteps({ url, title, steps }: PageData) {
  const key = `easyreview:opened:${url ?? title}`;
  const opened = new Set(read(key));

  return {
    has: (id: string) => opened.has(id),
    add(id: string) {
      opened.add(id);
      localStorage.setItem(key, JSON.stringify([...opened]));
    },
    getProgress() {
      const commits = steps.filter(({ kind }) => kind === "commit");
      return { opened: commits.filter(({ id }) => opened.has(id)).length, total: commits.length };
    },
  };
}

function read(key: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}
