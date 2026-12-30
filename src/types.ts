import type { Category } from "./category.ts";

/** The data that the command line writes in the page, and that the viewer reads. */
export type PageData = {
  title: string;
  /** Page of the change on its forge, such as a pull request */
  url?: string;
  steps: Step[];
  /** Contents of the files before and after each change, by blob id */
  blobs: Record<string, string>;
  config: Config;
};

/** One entry of the list: a commit, or the whole range */
export type Step = {
  kind: "commit" | "total";
  /** Stays the same as long as the title and the changes do, even in another commit */
  id: string;
  title: string;
  body: string;
  files: FileChange[];
};

export type FileChange = {
  path: string;
  previousPath?: string;
  category: Category;
  added: number;
  removed: number;
  binary: boolean;
  patch: string;
  /** Empty when only whitespace changes */
  patchWithoutWhitespace: string;
  /** Blob ids. Undefined when the side does not exist, is binary or is too large to be embedded */
  oldBlob?: string;
  newBlob?: string;
};

export type Config = {
  fontFamily?: string;
  /** In pixels */
  fontSize?: number;
  /** In pixels */
  lineHeight?: number;
  /** A CSS `font-feature-settings` value */
  fontFeatures?: string;
};
