import { execFile, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { promisify } from "node:util";

import { getCategory, sortForReading } from "./category.ts";
import { getPatchHeader, LOG_FORMAT, parseLog, parseNumstat, parseRaw, type RawChange, splitPatch } from "./parse.ts";
import type { FileChange, Step } from "./types.ts";

const run = promisify(execFile);
const MAX_BLOB_BYTES = 1024 * 1024;
const SUBMODULE_MODE = "160000";

/** The settings of the user that would change the shape of a patch are overridden */
const DIFF = [
  "-c",
  "core.quotePath=false",
  "diff",
  "--no-color",
  "--no-ext-diff",
  "--no-textconv",
  "--submodule=short",
  "--find-renames",
  "--unified=3",
  "--inter-hunk-context=0",
  "--src-prefix=a/",
  "--dst-prefix=b/",
];

export type Range = { base: string; head: string };

export function createGit(repo: string) {
  async function git(...args: string[]) {
    const { stdout } = await run("git", ["-C", repo, ...args], { maxBuffer: 1024 ** 3 });
    return stdout;
  }

  async function resolveCommit(revision: string) {
    try {
      return (await git("rev-parse", "--verify", "--quiet", "--end-of-options", `${revision}^{commit}`)).trim();
    } catch {
      throw new Error(`Unknown revision: ${revision}`);
    }
  }

  /** The commits of `head` since it left `base` */
  async function resolveRange(base: string, head: string): Promise<Range> {
    const [baseCommit, headCommit] = [await resolveCommit(base), await resolveCommit(head)];
    return { base: (await git("merge-base", baseCommit, headCommit)).trim(), head: headCommit };
  }

  async function readFiles(from: string, to: string): Promise<FileChange[]> {
    const [raw, numstat, patch, patchWithoutWhitespace] = await Promise.all([
      git(...DIFF, "--raw", "-z", "--no-abbrev", from, to),
      git(...DIFF, "--numstat", "-z", from, to),
      git(...DIFF, from, to),
      git(...DIFF, "--ignore-all-space", from, to),
    ]);
    const counts = parseNumstat(numstat);
    const patches = splitPatch(patch);
    const withoutWhitespace = new Map(splitPatch(patchWithoutWhitespace).map((file) => [getPatchHeader(file), file]));

    const changes = parseRaw(raw).map((change: RawChange, index) => {
      const { added = 0, removed = 0, binary = false } = counts[index] ?? {};
      const filePatch = patches[index] ?? "";
      const hasText = !binary && change.oldMode !== SUBMODULE_MODE && change.newMode !== SUBMODULE_MODE;
      const smallerPatch = withoutWhitespace.get(getPatchHeader(filePatch)) ?? "";
      return {
        path: change.path,
        previousPath: change.previousPath,
        category: getCategory(change.path),
        added,
        removed,
        binary,
        patch: filePatch,
        patchWithoutWhitespace: smallerPatch.includes("\n@@ ") || !filePatch.includes("\n@@ ") ? smallerPatch : "",
        oldBlob: hasText ? change.oldBlob : undefined,
        newBlob: hasText ? change.newBlob : undefined,
      };
    });
    return sortForReading(changes);
  }

  async function readSteps({ base, head }: Range, totalTitle: string): Promise<Step[]> {
    const log = await git(
      "log",
      "-z",
      "--reverse",
      "--topo-order",
      "--no-merges",
      `--format=${LOG_FORMAT}`,
      `${base}..${head}`,
    );
    const steps: Step[] = [];
    for (const { sha, title, body } of parseLog(log)) {
      // One commit at a time: each one already runs several git processes
      // oxlint-disable-next-line no-await-in-loop
      const files = await readFiles(`${sha}^`, sha);
      steps.push({ kind: "commit", id: getStepId(title, files), title, body, files });
    }
    if (steps.length === 0) {
      throw new Error("No commit in this range");
    }
    const files = await readFiles(base, head);
    return [...steps, { kind: "total", id: getStepId(totalTitle, files), title: totalTitle, body: "", files }];
  }

  /** Leaves out the blobs that are too large */
  function readBlobs(ids: string[]): Promise<Record<string, string>> {
    return new Promise((resolve, reject) => {
      const child = spawn("git", ["-C", repo, "cat-file", "--batch"]);
      const chunks: Buffer[] = [];
      child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
      child.on("error", reject);
      child.on("close", (code) => {
        if (code !== 0) {
          reject(new Error(`git cat-file exited with code ${code}`));
          return;
        }
        resolve(parseBatch(Buffer.concat(chunks)));
      });
      child.stdin.end(ids.map((id) => `${id}\n`).join(""));
    });
  }

  return { git, resolveRange, readSteps, readBlobs };
}

/** Without the line numbers, the context and the blob ids, which change when the branch is rebased */
function getChangedLines(patch: string) {
  const [header = "", ...hunks] = patch.split(/^@@ .*$/m);
  return hunks.length === 0
    ? header
    : hunks
        .join("\n")
        .match(/^[-+].*$/gm)!
        .join("\n");
}

export function getStepId(title: string, files: FileChange[]) {
  const hash = createHash("sha256").update(title);
  for (const { path, patch } of files) {
    hash.update(path).update(getChangedLines(patch));
  }
  return hash.digest("hex").slice(0, 16);
}

function parseBatch(output: Buffer) {
  const blobs: Record<string, string> = {};
  let position = 0;
  while (position < output.length) {
    const lineEnd = output.indexOf("\n", position);
    const [id = "", , size = "0"] = output.toString("utf8", position, lineEnd).split(" ");
    const contentEnd = lineEnd + 1 + Number(size);
    if (Number(size) <= MAX_BLOB_BYTES) {
      blobs[id] = output.toString("utf8", lineEnd + 1, contentEnd);
    }
    position = contentEnd + 1;
  }
  return blobs;
}

export function getBlobIds(steps: Step[]): string[] {
  const ids = steps.flatMap(({ files }) => files.flatMap(({ oldBlob, newBlob }) => [oldBlob, newBlob]));
  return [...new Set(ids.filter((id) => id !== undefined))];
}
