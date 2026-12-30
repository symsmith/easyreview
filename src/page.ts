import { readFile } from "node:fs/promises";

import type { PageData } from "./types.ts";

const TEMPLATE = new URL("viewer/index.html", import.meta.url);

function escapeHtml(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
}

type Page = { script: string; style: string; data: PageData };

export async function renderPage({ script, style, data }: Page): Promise<string> {
  const json = JSON.stringify(data).replaceAll("<", String.raw`\u003c`);
  const code = script.replaceAll("</script", String.raw`<\/script`);
  const head = `<title>${escapeHtml(data.title)}</title><style>${style}</style>`;
  const scripts = `<script type="application/json" id="data">${json}</script><script type="module">${code}</script>`;

  const template = await readFile(TEMPLATE, "utf8");
  // The replacements are functions: in a string, `$&` has a meaning, and the code of a diff can hold it
  return template.replace("<!--head-->", () => head).replace("<!--scripts-->", () => scripts);
}
