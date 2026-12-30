export type RawChange = {
  path: string;
  previousPath?: string;
  oldMode: string;
  newMode: string;
  oldBlob?: string;
  newBlob?: string;
};

const NO_BLOB = /^0+$/;

/** Parses `git diff --raw -z --no-abbrev` */
export function parseRaw(output: string): RawChange[] {
  const fields = output.split("\0");
  const changes: RawChange[] = [];
  let i = 0;
  while (fields[i]?.startsWith(":")) {
    const [oldMode = "", newMode = "", oldBlob = "", newBlob = "", status = ""] = fields[i]!.slice(1).split(" ");
    const hasTwoPaths = status.startsWith("R") || status.startsWith("C");
    const first = fields[i + 1]!;
    changes.push({
      path: hasTwoPaths ? fields[i + 2]! : first,
      previousPath: hasTwoPaths ? first : undefined,
      oldMode,
      newMode,
      oldBlob: NO_BLOB.test(oldBlob) ? undefined : oldBlob,
      newBlob: NO_BLOB.test(newBlob) ? undefined : newBlob,
    });
    i += hasTwoPaths ? 3 : 2;
  }
  return changes;
}

export type LineCount = { added: number; removed: number; binary: boolean };

/** Parses `git diff --numstat -z`. The files come in the order of `--raw` */
export function parseNumstat(output: string): LineCount[] {
  const fields = output.split("\0");
  const counts: LineCount[] = [];
  let i = 0;
  while (fields[i]) {
    const [added = "", removed = "", path = ""] = fields[i]!.split("\t");
    counts.push({ added: Number(added) || 0, removed: Number(removed) || 0, binary: added === "-" });
    i += path === "" ? 3 : 1;
  }
  return counts;
}

/** Splits a patch into its files. A line of content always starts with a space, `+`, `-` or `\` */
export function splitPatch(patch: string): string[] {
  return patch.split(/^(?=diff --git )/m).filter(Boolean);
}

export function getPatchHeader(patch: string): string {
  return patch.slice(0, patch.indexOf("\n"));
}

export type CommitInfo = { sha: string; title: string; body: string };

export const LOG_FORMAT = "%H%x1f%s%x1f%b";

/** Parses `git log -z` in the {@link LOG_FORMAT} */
export function parseLog(output: string): CommitInfo[] {
  return output
    .split("\0")
    .filter(Boolean)
    .map((entry) => {
      const [sha = "", title = "", body = ""] = entry.split("\x1f");
      return { sha: sha.trim(), title, body: body.replace(/^co-authored-by:.*$/gim, "").trim() };
    });
}

const TESTS = /(^|\/)(tests?|__tests__|spec|e2e)\/|[._-](test|spec)\.[^/]+$|(^|\/)test_[^/]+$/i;
const GENERATED =
  /(^|\/)(i18n|locales?|translations|__snapshots__)\/|\.(lock|snap|min\.js|map)$|(^|\/)(package-lock\.json|pnpm-lock\.yaml|go\.sum)$/i;

function getReadingRank(path: string) {
  if (GENERATED.test(path)) {
    return 2;
  }
  return TESTS.test(path) ? 1 : 0;
}

/** The code first, then its tests, then the files that are skimmed: translations, locks, snapshots */
export function sortForReading<File extends { path: string }>(files: File[]): File[] {
  return files.toSorted((a, b) => getReadingRank(a.path) - getReadingRank(b.path) || a.path.localeCompare(b.path));
}
