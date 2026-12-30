import { createElement } from "./dom.ts";

const GAP = 6;

const tooltip = createElement("div");
tooltip.id = "tooltip";
tooltip.role = "tooltip";
tooltip.popover = "manual";
document.body.append(tooltip);

/** Below the target, or above it when there is no room */
function showTooltip(target: Element, content: Node) {
  tooltip.replaceChildren(content);
  tooltip.showPopover();
  const { left, top, bottom } = target.getBoundingClientRect();
  const { offsetWidth, offsetHeight } = tooltip;
  const fitsBelow = bottom + GAP + offsetHeight <= innerHeight;
  tooltip.style.left = `${Math.max(GAP, Math.min(left, innerWidth - offsetWidth - GAP))}px`;
  tooltip.style.top = `${fitsBelow ? bottom + GAP : top - GAP - offsetHeight}px`;
}

function hideTooltip() {
  tooltip.hidePopover();
}

/** Shown on hover, and when `owner` has the keyboard focus */
export function addTooltip(target: Element, createContent: () => Node, owner?: HTMLElement) {
  const show = () => showTooltip(target, createContent());
  target.addEventListener("pointerenter", show);
  target.addEventListener("pointerleave", hideTooltip);
  owner?.addEventListener("focus", () => owner.matches(":focus-visible") && show());
  owner?.addEventListener("blur", hideTooltip);
}
