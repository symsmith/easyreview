import { execFileSync } from "node:child_process";
import { mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, test } from "vitest";

import { createGit, getBlobIds } from "../src/git.ts";
import type { Step } from "../src/types.ts";

let repo: string;
let steps: Step[];

const ENV = {
  ...process.env,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_AUTHOR_NAME: "a",
  GIT_AUTHOR_EMAIL: "a@example.com",
  GIT_COMMITTER_NAME: "a",
  GIT_COMMITTER_EMAIL: "a@example.com",
};

function git(...args: string[]) {
  return execFileSync("git", ["-C", repo, ...args], { env: ENV, encoding: "utf8" });
}

function write(file: string, content: string | Buffer) {
  writeFileSync(path.join(repo, file), content);
}

function commit(message: string) {
  git("add", "-A");
  git("commit", "-q", "-m", message);
}

const LINES = Array.from({ length: 30 }, (_, index) => `line ${index}\n`).join("");

beforeAll(async () => {
  repo = mkdtempSync(path.join(tmpdir(), "easyreview-test-"));
  git("init", "-q", "-b", "main");
  // Settings of a user that change the shape of a patch
  git("config", "diff.noprefix", "true");
  git("config", "diff.renames", "false");
  git("config", "color.ui", "always");
  write("code.txt", LINES);
  commit("base");

  git("switch", "-q", "-c", "feature");
  write("code.txt", LINES.replace("line 3\n", "  line 3\n"));
  commit("style: indent");
  renameSync(path.join(repo, "code.txt"), path.join(repo, "été 1.txt"));
  write("logo.bin", Buffer.from([0, 1, 2, 0]));
  commit("feat: rename and add a logo");

  git("switch", "-q", "main");
  write("other.txt", "other\n");
  commit("chore: unrelated");
  git("switch", "-q", "feature");
  git("merge", "-q", "--no-edit", "main");

  const { resolveRange, readSteps } = createGit(repo);
  steps = await readSteps(await resolveRange("main~1", "feature"), "all");
});

afterAll(() => rmSync(repo, { recursive: true, force: true }));

describe("readSteps", () => {
  test("lists the commits from the oldest, without the merges, then the whole range", () => {
    expect(steps.filter(({ kind }) => kind === "commit").map(({ title }) => title)).toEqual(
      expect.arrayContaining(["style: indent", "feat: rename and add a logo"]),
    );
    expect(steps.some(({ title }) => title.startsWith("Merge"))).toBe(false);
    expect(steps.at(-1)).toMatchObject({ kind: "total", title: "all" });
  });

  test("leaves the patch empty when only whitespace changes", () => {
    const [file] = steps.find(({ title }) => title === "style: indent")!.files;

    expect(file).toMatchObject({ added: 1, removed: 1, patchWithoutWhitespace: "" });
    expect(file!.patch).toContain("diff --git a/code.txt b/code.txt");
  });

  test("follows a renamed file, and embeds no binary", () => {
    const { files } = steps.find(({ title }) => title.startsWith("feat"))!;

    expect(files.find(({ previousPath }) => previousPath)).toMatchObject({
      path: "été 1.txt",
      previousPath: "code.txt",
    });
    expect(files.find(({ binary }) => binary)).toMatchObject({ path: "logo.bin", newBlob: undefined });
  });
});

test("a step keeps its id when it is committed again, and changes it with its content", async () => {
  git("switch", "-q", "-c", "again", "main~1");
  git("cherry-pick", "feature~2");
  const { resolveRange, readSteps } = createGit(repo);
  const [again] = await readSteps(await resolveRange("main~1", "again"), "all");

  expect(steps.map(({ id }) => id)).toContain(again!.id);
  expect(new Set(steps.map(({ id }) => id)).size).toBe(steps.length);
});

test("a step keeps its id when the lines around its changes move or change", async () => {
  git("switch", "-q", "-c", "rebased", "main~1");
  write("code.txt", `first\n${LINES.replace("line 5\n", "line five\n")}`);
  commit("chore: change the base");
  write("code.txt", `first\n${LINES.replace("line 5\n", "line five\n").replace("line 3\n", "  line 3\n")}`);
  commit("style: indent");
  const { resolveRange, readSteps } = createGit(repo);
  const [rebased] = await readSteps(await resolveRange("rebased~1", "rebased"), "all");

  expect(rebased!.id).toBe(steps.find(({ title }) => title === "style: indent")!.id);
});

test("readBlobs gives the contents by blob id", async () => {
  const ids = getBlobIds(steps);
  const blobs = await createGit(repo).readBlobs(ids);

  expect(Object.keys(blobs).toSorted()).toEqual(ids.toSorted());
  expect(Object.values(blobs)).toContain(LINES);
});

test("resolveRange starts where the branch left its base, and refuses an unknown revision", async () => {
  const { resolveRange } = createGit(repo);

  expect(await resolveRange("main", "feature~1")).toEqual({
    base: git("rev-parse", "main~1").trim(),
    head: git("rev-parse", "feature~1").trim(),
  });
  await expect(resolveRange("nope", "feature")).rejects.toThrow("Unknown revision: nope");
});
