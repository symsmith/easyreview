import { fileURLToPath } from "node:url";

import { getFiletypeFromFileName } from "@pierre/diffs";
import { build, type Plugin, stop } from "esbuild";
import { bundledLanguagesInfo } from "shiki/langs";

import type { Step } from "./types.ts";

const THEMES = new Set(["github-light", "github-dark"]);

/** The ids of the Shiki grammars that the files need */
export function getLanguages(steps: Step[]): Set<string> {
  const names = new Set<string>(steps.flatMap(({ files }) => files.map(({ path }) => getFiletypeFromFileName(path))));
  const used = bundledLanguagesInfo.filter(({ id, aliases = [] }) => [id, ...aliases].some((name) => names.has(name)));
  return new Set(used.map(({ id }) => id));
}

/** Shiki lists every grammar and theme it knows behind dynamic imports, which a single file would all embed */
function onlyUsedGrammars(languages: Set<string>): Plugin {
  return {
    name: "only-used-grammars",
    setup(plugin) {
      plugin.onResolve({ filter: /^@shikijs\/(langs|themes)\// }, ({ path, kind }) => {
        const [, , type, name = ""] = path.match(/^(@shikijs)\/(langs|themes)\/(.+)$/) ?? [];
        const isUsed = type === "langs" ? languages.has(name) : THEMES.has(name);
        return kind === "dynamic-import" && !isUsed ? { path, namespace: "unused" } : undefined;
      });
      plugin.onResolve({ filter: /^@pierre\/(theme|highlights)\/|\/backends\/highlights\.js$/ }, ({ path, kind }) =>
        kind === "dynamic-import" ? { path, namespace: "unused" } : undefined,
      );
      plugin.onLoad({ filter: /.*/, namespace: "unused" }, () => ({ contents: "export default []" }));
    },
  };
}

export async function bundleViewer(languages: Set<string>): Promise<{ script: string; style: string }> {
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(new URL("viewer/main.ts", import.meta.url))],
    bundle: true,
    minify: true,
    write: false,
    format: "esm",
    target: "esnext",
    outdir: "out",
    logLevel: "error",
    plugins: [onlyUsedGrammars(languages)],
  });
  await stop();
  const read = (extension: string) => outputFiles.find(({ path }) => path.endsWith(extension))?.text ?? "";
  return { script: read(".js"), style: read(".css") };
}
