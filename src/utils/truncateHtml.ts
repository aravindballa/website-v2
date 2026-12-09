import {
  ELEMENT_NODE,
  TEXT_NODE,
  parse,
  renderSync,
  type DocumentNode,
  type ElementNode,
} from "ultrahtml";

// ultrahtml keeps text raw, so an entity like &amp; must count and cut as one char.
const DISPLAY_CHAR = /&(?:#\d+|#x[\da-f]+|[a-z][a-z\d]*);|[\s\S]/giu;
const WHITESPACE = /^\s$/;

function cutAtWordBoundary(chars: string[], budget: number): string {
  let end = budget;
  if (!WHITESPACE.test(chars[budget] ?? "")) {
    const lastSpace = chars.slice(0, budget).findLastIndex((c) => WHITESPACE.test(c));
    if (lastSpace > 0) end = lastSpace;
  }
  return chars.slice(0, end).join("").trimEnd();
}

export function truncateHtml(
  html: string,
  maxChars: number,
): { html: string; truncated: boolean } {
  const root: DocumentNode = parse(html);
  let remaining = maxChars;
  let truncated = false;

  function prune(parent: DocumentNode | ElementNode) {
    const kept = [];
    for (const child of parent.children) {
      if (truncated) break;
      if (child.type === TEXT_NODE) {
        const chars = child.value.match(DISPLAY_CHAR) ?? [];
        if (chars.length > remaining) {
          truncated = true;
          const keptText = cutAtWordBoundary(chars, remaining);
          if (!keptText) break;
          child.value = keptText + "…";
        } else {
          remaining -= chars.length;
        }
      } else if (child.type === ELEMENT_NODE) {
        prune(child);
      }
      kept.push(child);
    }
    parent.children = kept;
  }

  prune(root);
  return { html: truncated ? renderSync(root) : html, truncated };
}
