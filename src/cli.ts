#!/usr/bin/env node
import { execFile } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";

import { bundleViewer, getLanguages } from "./bundle.ts";
import { CONFIG_PATH, readConfig } from "./config.ts";
import { createGit, getBlobIds } from "./git.ts";
import { renderPage } from "./page.ts";
import { servePage } from "./serve.ts";

const HELP = `Usage: commit-viewer <base> [head] [options]

Writes one HTML page that shows the commits of head (default: HEAD) since it left base, one by one.

  -C, --repo <dir>    Repository to read (default: current folder)
  -t, --title <text>  Title of the page (default: the name of head)
  -u, --url <url>     Link to the pull request
  -o, --out <file>    Where to write the page (default: a private temporary folder)
      --open          Open the page in the browser
      --serve         Also serve the page on localhost, until the command is stopped
  -p, --port <port>   Port for --serve (default: 4970, or a free one)
  -h, --help

The font is read from ${CONFIG_PATH}`;

const OPENERS: Partial<Record<NodeJS.Platform, string>> = { darwin: "open", win32: "explorer" };

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      repo: { type: "string", short: "C", default: "." },
      title: { type: "string", short: "t" },
      url: { type: "string", short: "u" },
      out: { type: "string", short: "o" },
      open: { type: "boolean", default: false },
      serve: { type: "boolean", default: false },
      port: { type: "string", short: "p" },
      help: { type: "boolean", short: "h", default: false },
    },
  });
  const [base, head = "HEAD"] = positionals;
  if (values.help || !base || positionals.length > 2) {
    console.log(HELP);
    process.exitCode = values.help ? 0 : 1;
    return;
  }
  if (values.url && !/^https?:\/\//.test(values.url)) {
    throw new Error("--url must start with http:// or https://");
  }

  const { git, resolveRange, readSteps, readBlobs } = createGit(values.repo);
  const range = await resolveRange(base, head);
  const title = values.title ?? (head === "HEAD" ? (await git("rev-parse", "--abbrev-ref", "HEAD")).trim() : head);
  const steps = await readSteps(range, title);
  const [blobs, config, viewer] = await Promise.all([
    readBlobs(getBlobIds(steps)),
    readConfig(),
    bundleViewer(getLanguages(steps)),
  ]);
  const html = await renderPage({ ...viewer, data: { title, url: values.url, steps, blobs, config } });

  const out = path.resolve(values.out ?? path.join(tmpdir(), "commit-viewer", `${range.head.slice(0, 9)}.html`));
  await mkdir(path.dirname(out), { recursive: true, mode: 0o700 });
  await writeFile(out, html, { mode: 0o600 });
  const count = steps.length - 1;
  console.log(`${count} ${count === 1 ? "commit" : "commits"}: ${out}`);

  let address = out;
  if (values.serve) {
    const { url } = await servePage(html, values.port === undefined ? undefined : Number(values.port));
    address = url;
    console.log(url);
  }
  if (values.open) {
    execFile(OPENERS[process.platform] ?? "xdg-open", [address]);
  }
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
