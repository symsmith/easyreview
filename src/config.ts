import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";

import type { Config } from "./types.ts";

export const CONFIG_PATH = path.join(
  process.env.XDG_CONFIG_HOME || path.join(homedir(), ".config"),
  "commit-viewer",
  "config.json",
);

export async function readConfig(file = CONFIG_PATH): Promise<Config> {
  let text: string;
  try {
    text = await readFile(file, "utf8");
  } catch {
    return {};
  }
  try {
    return JSON.parse(text) as Config;
  } catch (error) {
    throw new Error(`Unreadable config: ${file}`, { cause: error });
  }
}
