import { CodeView, type CodeViewDiffItem, type FileDiffMetadata, i18n, processFile } from "@pierre/diffs";

import type { Config, FileChange, PageData } from "../types.ts";
import { createElement } from "./dom.ts";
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

function createFoldButton(_: unknown, { item }: { item: { collapsed?: boolean } }) {
  const button = createElement("button", "fold");
  button.title = messages.toggleFile;
  button.ariaLabel = messages.toggleFile;
  button.ariaExpanded = String(!item.collapsed);
  return button;
}

export type DiffSettings = { split: boolean; ignoreWhitespace: boolean };

/** The scrollable diff of one step. Only the lines on screen are in the page */
export function createDiffView(root: HTMLElement, { steps, blobs, config }: PageData) {
  const cache = new Map<string, FileDiffMetadata | undefined>();
  /** The choices of the reader, by step and path */
  const folded = new Map<string, boolean>();
  let version = 0;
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
      unsafeCSS: "[data-diffs-header] { cursor: pointer; }",
      renderHeaderPrefix: createFoldButton,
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

  function getFileDiff(file: FileChange, id: string) {
    if (!cache.has(id)) {
      const patch = current.ignoreWhitespace ? file.patchWithoutWhitespace : file.patch;
      const hasDiff = patch !== "" && !file.binary;
      cache.set(id, hasDiff ? processFile(patch, { isGitDiff: true, cacheKey: id, ...getSides(file) }) : undefined);
    }
    return cache.get(id);
  }

  /** What is not code starts folded */
  function isFolded({ path, category }: FileChange) {
    return folded.get(`${current.step}:${path}`) ?? category !== "code";
  }

  function getItem(file: FileChange): CodeViewDiffItem | undefined {
    const id = getItemId(file.path);
    const fileDiff = getFileDiff(file, id);
    return fileDiff && { id, type: "diff", fileDiff, collapsed: isFolded(file), version };
  }

  function getFiles() {
    return steps[current.step]!.files;
  }

  function setFolded(file: FileChange, isNowFolded: boolean) {
    folded.set(`${current.step}:${file.path}`, isNowFolded);
    version += 1;
    const item = getItem(file);
    if (!item) {
      return;
    }
    const startsAbove = (view.getTopForItem(item.id) ?? 0) < root.scrollTop;
    view.updateItem(item);
    if (isNowFolded && startsAbove) {
      view.scrollTo({ type: "item", id: item.id, align: "start" });
    }
    view.render(true);
  }

  const view = new CodeView(getOptions(false));
  view.setup(root);
  // The whole header folds the file, with its button for the keyboard. The header is in a shadow root
  root.addEventListener("click", (event) => {
    const path = event.composedPath();
    const isHeader = path.some((node) => node instanceof Element && node.matches("[data-diffs-header], .fold"));
    const rendered = isHeader && view.getRenderedItems().find(({ element }) => path.includes(element));
    const file = rendered && getFiles().find((candidate) => getItemId(candidate.path) === rendered.id);
    if (file) {
      setFolded(file, !isFolded(file));
    }
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => view.onThemeChange());

  return {
    show(step: number, { split, ignoreWhitespace }: DiffSettings) {
      current = { step, ignoreWhitespace };
      view.setOptions(getOptions(split));
      view.setItems(
        getFiles()
          .map(getItem)
          .filter((item) => item !== undefined),
      );
      view.scrollTo({ type: "position", position: 0 });
      view.render(true);
    },
    setSplit(split: boolean) {
      view.setOptions(getOptions(split));
      view.render(true);
    },
    /** Unfolds the file and goes to it */
    openFile(path: string) {
      const file = getFiles().find((candidate) => candidate.path === path);
      const id = getItemId(path);
      if (file && view.getItem(id)) {
        setFolded(file, false);
        view.scrollTo({ type: "item", id, align: "start" });
      }
    },
  };
}
