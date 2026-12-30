import type { PageData } from "../types.ts";
import { createDiffView } from "./diff-view.ts";
import { locale, messages } from "./messages.ts";
import { renderStepList } from "./step-list.ts";

import "./style.css";

const SPLIT_KEY = "commit-viewer:split";
const SPLIT_MIN_WIDTH = 1500;

function getElement(id: string) {
  return document.getElementById(id)!;
}

function getButton(id: string) {
  return getElement(id) as HTMLButtonElement;
}

const data = JSON.parse(getElement("data").textContent) as PageData;
const { steps, title, url } = data;
const diffView = createDiffView(getElement("diff"), data);

const settings = {
  split: (localStorage.getItem(SPLIT_KEY) ?? String(innerWidth >= SPLIT_MIN_WIDTH)) === "true",
  ignoreWhitespace: false,
};
let current = Math.min(Math.max(Number.parseInt(location.hash.slice(1), 10) - 1 || 0, 0), steps.length - 1);

function show(index: number) {
  const step = steps[index];
  if (!step) {
    return;
  }
  current = index;
  history.replaceState(null, "", `#${index + 1}`);
  getElement("title").textContent = step.kind === "total" ? messages.total : step.title;
  getElement("sha").textContent = step.sha;
  getElement("body").textContent = step.body;
  getButton("previous").disabled = index === 0;
  getButton("next").disabled = index === steps.length - 1;
  renderStepList(getElement("steps"), { steps, current, onStep: show, onFile: (path) => diffView.scrollToFile(path) });
  diffView.show(index, settings);
}

function renderSettings() {
  getButton("split").setAttribute("aria-pressed", String(settings.split));
  getButton("whitespace").setAttribute("aria-pressed", String(settings.ignoreWhitespace));
}

function toggleSplit() {
  settings.split = !settings.split;
  localStorage.setItem(SPLIT_KEY, String(settings.split));
  renderSettings();
  diffView.setSplit(settings.split);
}

function toggleWhitespace() {
  settings.ignoreWhitespace = !settings.ignoreWhitespace;
  renderSettings();
  show(current);
}

const actions = [
  { id: "previous", label: messages.previous, key: "k", run: () => show(current - 1) },
  { id: "next", label: messages.next, key: "j", run: () => show(current + 1) },
  { id: "split", label: messages.split, key: "s", run: toggleSplit },
  { id: "whitespace", label: messages.whitespace, key: "w", run: toggleWhitespace },
];

for (const { id, label, key, run } of actions) {
  const shortcut = document.createElement("kbd");
  shortcut.textContent = key;
  getButton(id).append(label, " ", shortcut);
  getButton(id).addEventListener("click", run);
}

addEventListener("keydown", (event) => {
  const action = actions.find(({ key }) => key === event.key);
  if (action && !event.metaKey && !event.ctrlKey && !event.altKey) {
    event.preventDefault();
    action.run();
  }
});

document.documentElement.lang = locale;
getElement("link").textContent = title;
if (url) {
  getElement("link").setAttribute("href", url);
}
renderSettings();
show(current);
