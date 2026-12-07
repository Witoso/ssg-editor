import type { ViewDocumentFragment, ViewElement, ViewItem } from "ckeditor5";

/**
 * Depth-first collection of view elements matching the predicate. Collected
 * up front so callers can mutate the tree while iterating.
 */
export function collectElements(
  node: ViewDocumentFragment | ViewElement,
  matches: (item: ViewItem) => boolean,
): ViewElement[] {
  const result: ViewElement[] = [];

  for (const child of node.getChildren()) {
    if (!child.is("element")) {
      continue;
    }

    if (matches(child)) {
      result.push(child);
    }

    result.push(...collectElements(child, matches));
  }

  return result;
}

/**
 * Backslash-escapes markdown formatting characters so generated label text
 * survives the markdown parse as literal text.
 */
export function escapeMarkdownText(text: string): string {
  return text.replace(/([\\`*_~[\]])/g, "\\$1");
}

export function escapeHtmlAttribute(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
