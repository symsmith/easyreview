import { expect, test } from "vitest";

import { renderPage } from "../src/page.ts";
import type { PageData } from "../src/types.ts";

function render({ blob = "", script = "", title = "title" }) {
  const data: PageData = { title, steps: [], blobs: { id: blob }, config: {} };
  return renderPage({ script, style: "a{}", data });
}

test("the page holds the style, the data and the script", async () => {
  const html = await render({ script: "run()" });

  expect(html).toContain("<style>a{}</style>");
  expect(html).toContain('<script type="module">run()</script>');
  expect(html).not.toContain("<!--");
});

test("the code of a diff cannot close the script that holds it, and is read back unchanged", async () => {
  const blob = "</script><script>alert('$& $1 <!--scripts-->')</script>";
  const html = await render({ blob });
  const json = html.match(/id="data">(.*?)<\/script>/)![1]!;

  expect((JSON.parse(json) as PageData).blobs.id).toBe(blob);
  expect(html.match(/<\/script>/g)).toHaveLength(2);
});

test("the script is written as is, without its closing tags", async () => {
  expect(await render({ script: "const a = '</script>$&'" })).toContain(String.raw`const a = '<\/script>$&'`);
});

test("the title is text", async () => {
  expect(await render({ title: "a <b> & c" })).toContain("<title>a &lt;b> &amp; c</title>");
});
