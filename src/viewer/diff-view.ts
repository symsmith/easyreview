import { CodeView, type CodeViewDiffItem, i18n, processFile } from "@pierre/diffs";

import type { Config, FileChange, PageData } from "../types.ts";
import { locale, messages } from "./messages.ts";

const LINE_HEIGHT = 20;

function setFont(root: HTMLElement, { fontFamily, fontSize, lineHeight = LINE_HEIGHT, fontFeatures }: Config) {
  const properties = {
    "--diffs-font-family": fontFamily,
    "--diffs-font-size": fontSize && `${fontSize}px`,
    "--diffs-line-height": `${lineHeight}px`,
    "--diffs-font-features": fontFeatures,
  };
  for (const [name, value] of Object.entries(properties)) {
    if (value) {
      root.style.setProperty(name, value);
    }
  }
}

export type DiffSettings = { split: boolean; ignoreWhitespace: boolean };

/** The scrollable diff of one step. Only the lines on screen are in the page */
export function createDiffView(root: HTMLElement, { steps, blobs, config }: PageData) {
  const cache = new Map<string, CodeViewDiffItem[]>();
  let current = { step: 0, ignoreWhitespace: false };

  i18n.set({ locale, messages: { unmodifiedLines: messages.unmodifiedLines } });
  setFont(root, config);

  function getOptions(split: boolean) {
    return {
      theme: { light: "github-light", dark: "github-dark" },
      themeType: "system" as const,
      diffStyle: split ? ("split" as const) : ("unified" as const),
      hunkSeparators: "line-info" as const,
      lineDiffType: "word-alt" as const,
      overflow: "wrap" as const,
      stickyHeaders: true,
      itemMetrics: { lineHeight: config.lineHeight ?? LINE_HEIGHT },
      layout: { paddingTop: 0, paddingBottom: 40, gap: 12 },
    };
  }

  function getItemId(path: string) {
    return `${current.step}:${current.ignoreWhitespace}:${path}`;
  }

  /** With both sides, the unchanged lines around the change can be unfolded */
  function getSides({ path, previousPath, oldBlob, newBlob }: FileChange) {
    const oldContents = oldBlob === undefined ? "" : blobs[oldBlob];
    const newContents = newBlob === undefined ? "" : blobs[newBlob];
    return oldContents === undefined || newContents === undefined
      ? {}
      : {
          oldFile: { name: previousPath ?? path, contents: oldContents },
          newFile: { name: path, contents: newContents },
        };
  }

  function getItems() {
    const key = getItemId("");
    const cached = cache.get(key);
    if (cached) {
      return cached;
    }
    const items = steps[current.step]!.files.flatMap((file) => {
      const patch = current.ignoreWhitespace ? file.patchWithoutWhitespace : file.patch;
      const id = getItemId(file.path);
      const fileDiff =
        patch && !file.binary ? processFile(patch, { isGitDiff: true, cacheKey: id, ...getSides(file) }) : undefined;
      return fileDiff ? [{ id, type: "diff" as const, fileDiff }] : [];
    });
    cache.set(key, items);
    return items;
  }

  const view = new CodeView(getOptions(false));
  view.setup(root);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => view.onThemeChange());

  return {
    show(step: number, { split, ignoreWhitespace }: DiffSettings) {
      current = { step, ignoreWhitespace };
      view.setOptions(getOptions(split));
      view.setItems(getItems());
      view.scrollTo({ type: "position", position: 0 });
      view.render(true);
    },
    setSplit(split: boolean) {
      view.setOptions(getOptions(split));
      view.render(true);
    },
    scrollToFile(path: string) {
      const id = getItemId(path);
      if (view.getItem(id)) {
        view.scrollTo({ type: "item", id, align: "start" });
      }
    },
  };
}
