import type { FileChange, Step } from "../types.ts";
import { createElement } from "./dom.ts";
import { createFileCount, createStepCount } from "./line-count.ts";
import { messages } from "./messages.ts";

type StepList = {
  steps: Step[];
  onStep: (index: number) => void;
  onFile: (path: string) => void;
};

/** The steps, with the files of the current one */
export function createStepList(root: HTMLElement, { steps, onStep, onFile }: StepList) {
  const entries = steps.map((step, index) => {
    const isTotal = step.kind === "total";
    const button = createElement("button", "step");
    button.append(
      createElement("span", "number", isTotal ? "Σ" : String(index + 1)),
      createElement("span", "label", isTotal ? messages.total : step.title),
      createStepCount(step.files, button),
    );
    button.addEventListener("click", () => onStep(index));
    const item = createElement("li");
    item.append(button);
    root.append(item);
    return { step, item, button };
  });
  const files = createElement("ul", "files");

  function createFile(file: FileChange) {
    const button = createElement("button", file.category === "code" ? "file" : "file secondary");
    button.title = file.previousPath ? `${file.previousPath} → ${file.path}` : file.path;
    button.append(createElement("span", "label", file.path.split("/").at(-1)), createFileCount(file));
    button.addEventListener("click", () => onFile(file.path));
    const item = createElement("li");
    item.append(button);
    return item;
  }

  return {
    update(current: number, isOpened: (id: string) => boolean) {
      for (const [index, { step, button }] of entries.entries()) {
        button.classList.toggle("opened", isOpened(step.id));
        if (index === current) {
          button.setAttribute("aria-current", "step");
        } else {
          button.removeAttribute("aria-current");
        }
      }
      const { step, item, button } = entries[current]!;
      files.replaceChildren(...step.files.map(createFile));
      item.append(files);
      button.scrollIntoView({ block: "nearest" });
    },
  };
}
