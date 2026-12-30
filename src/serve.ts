import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

const DEFAULT_PORT = 4970;

/** Serves the page on this computer only. Without a port, falls back to a free one when the default is taken */
export async function servePage(html: string, port?: number) {
  const server = createServer((request, response) => {
    const isPage = request.url === "/" || request.url?.startsWith("/?");
    response.writeHead(isPage ? 200 : 404, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    response.end(isPage ? html : undefined);
  });

  async function listen(candidate: number) {
    server.listen(candidate, "127.0.0.1");
    await once(server, "listening");
  }

  try {
    await listen(port ?? DEFAULT_PORT);
  } catch (error) {
    if (port !== undefined || (error as NodeJS.ErrnoException).code !== "EADDRINUSE") {
      throw error;
    }
    await listen(0);
  }
  return { server, url: `http://localhost:${(server.address() as AddressInfo).port}/` };
}
