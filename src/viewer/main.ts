import type { PageData } from "../types.ts";
import { createDiffView } from "./diff-view.ts";
import { getButton, getElement } from "./dom.ts";
import { createStepCount } from "./line-count.ts";
import { locale, messages } from "./messages.ts";
import { createOpenedSteps } from "./opened-steps.ts";
import { createStepList } from "./step-list.ts";
import { addTooltip } from "./tooltip.ts";

import "./style.css";

const SPLIT_KEY = "easyreview:split";
const SPLIT_MIN_WIDTH = 1500;

const data = JSON.parse(getElement("data").textContent) as PageData;
const { steps, title, url } = data;
const diffView = createDiffView(getElement("diff"), data);
const openedSteps = createOpenedSteps(data);
const stepList = createStepList(getElement("steps"), {
  steps,
  onStep: show,
  onFile: (path) => diffView.openFile(path),
});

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
  getElement("body").textContent = step.body;
  getButton("previous").disabled = index === 0;
  getButton("next").disabled = index === steps.length - 1;
  openedSteps.add(step.id);
  stepList.update(index, openedSteps.has);
  renderProgress();
  diffView.show(index, settings);
}

function renderProgress() {
  const { opened, total } = openedSteps.getProgress();
  progress.style.setProperty("--progress", String(opened / total));
  progress.ariaLabel = messages.progress(opened, total);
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
  { id: "previous", label: messages.previous, key: "ArrowLeft", hint: "←", run: () => show(current - 1) },
  { id: "next", label: messages.next, key: "ArrowRight", hint: "→", run: () => show(current + 1) },
  { id: "split", label: messages.split, key: "s", hint: "s", run: toggleSplit },
  { id: "whitespace", label: messages.whitespace, key: "w", hint: "w", run: toggleWhitespace },
];

for (const { id, label, hint, run } of actions) {
  const shortcut = document.createElement("kbd");
  shortcut.textContent = hint;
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
const link = getElement("link");
link.textContent = title;
link.title = title;
const progress = getElement("progress");
progress.before(createStepCount(steps.at(-1)!.files, link));
addTooltip(progress, () => new Text(progress.ariaLabel ?? ""));
if (url) {
  link.setAttribute("href", url);
}
renderSettings();
show(current);
