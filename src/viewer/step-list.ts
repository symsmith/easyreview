import type { FileChange, Step } from "../types.ts";
import { messages } from "./messages.ts";

function createElement<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, className = "", text = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function createCount(files: FileChange[]) {
  const count = createElement("span", "count");
  if (files.length > 0 && files.every(({ binary }) => binary)) {
    count.textContent = messages.binary;
    return count;
  }
  const added = files.reduce((total, file) => total + file.added, 0);
  const removed = files.reduce((total, file) => total + file.removed, 0);
  count.append(createElement("span", "added", `+${added}`), " ", createElement("span", "removed", `−${removed}`));
  return count;
}

function createButton(className: string, parts: Node[], onClick: () => void) {
  const button = createElement("button", className);
  button.append(...parts);
  button.addEventListener("click", onClick);
  return button;
}

type StepList = {
  steps: Step[];
  current: number;
  onStep: (index: number) => void;
  onFile: (path: string) => void;
};

/** The steps, with the files of the current one */
export function renderStepList(root: HTMLElement, { steps, current, onStep, onFile }: StepList) {
  const items = steps.map((step, index) => {
    const item = createElement("li");
    const isTotal = step.kind === "total";
    const button = createButton(
      "step",
      [
        createElement("span", "number", isTotal ? "Σ" : String(index + 1)),
        createElement("span", "label", isTotal ? messages.total : step.title),
        createCount(step.files),
      ],
      () => onStep(index),
    );
    item.append(button);

    if (index === current) {
      button.setAttribute("aria-current", "step");
      const files = createElement("ul", "files");
      files.append(
        ...step.files.map((file) => {
          const name = createElement("span", "label", file.path.split("/").at(-1));
          const fileButton = createButton("file", [name, createCount([file])], () => onFile(file.path));
          fileButton.title = file.previousPath ? `${file.previousPath} → ${file.path}` : file.path;
          const fileItem = createElement("li");
          fileItem.append(fileButton);
          return fileItem;
        }),
      );
      item.append(files);
    }
    return item;
  });
  root.replaceChildren(...items);
  root.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" });
}
