export function createElement<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, className = "", text = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

export function getElement(id: string) {
  return document.getElementById(id)!;
}

export function getButton(id: string) {
  return getElement(id) as HTMLButtonElement;
}
