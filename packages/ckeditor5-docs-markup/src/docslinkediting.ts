import {
  Link,
  Plugin,
  type ViewDocumentFragment,
  type ViewElement,
  type ViewItem,
  type ViewNode,
  type ViewUpcastWriter,
} from "ckeditor5";
import DocsMarkdown from "./docsmarkdown.js";
import type { TokenMap } from "./tokens.js";
import {
  collectElements,
  escapeHtmlAttribute,
  escapeMarkdownText,
} from "./utils.js";

export default class DocsLinkEditing extends Plugin {
  public static get pluginName() {
    return "DocsLinkEditing" as const;
  }

  public static get requires() {
    return [DocsMarkdown, Link] as const;
  }

  public init(): void {
    const docsMarkdown = this.editor.plugins.get(DocsMarkdown);

    docsMarkdown.registerInlineDirective("link", linkDirectiveToHtml);
    docsMarkdown.registerViewReducer(reduceDocsLinks);
  }
}

/**
 * `{@link target [label]}` → `<a href="target">label</a>`. A
 * missing label defaults to the target itself, markdown-escaped so that
 * characters like `~` or `_` in API references survive the markdown parse
 * as literal text.
 */
function linkDirectiveToHtml(body: string): string | null {
  const match = body.match(/^(\S+)(?:\s+([\s\S]+))?$/);

  if (!match) {
    return null;
  }

  const [, target, label] = match;
  const labelMarkdown = label ?? escapeMarkdownText(target);

  return `<a href="${escapeHtmlAttribute(target)}">${labelMarkdown}</a>`;
}

/**
 * Replaces native links whose href follows the CKEditor docs target convention
 * with `{@link …}` token text. External, fragment, and explicitly relative
 * links remain ordinary Markdown links.
 */
function reduceDocsLinks(
  fragment: ViewDocumentFragment,
  writer: ViewUpcastWriter,
  tokens: TokenMap,
): void {
  for (const anchor of collectElements(fragment, isDocsLinkAnchor)) {
    const target = anchor.getAttribute("href")!;
    const parent = anchor.parent!;
    const index = anchor.index!;
    // CKEditor renders `**{@link …}**` as a link around bold text. Moved
    // inside the directive the formatting would change the label, so it is
    // moved back around the whole directive.
    const formatting = unwrapLabelFormatting(anchor, writer);
    const children = writer.removeChildren(
      0,
      anchor.childCount,
      anchor,
    ) as ViewNode[];
    const plainLabel =
      children.length === 1 && children[0].is("$text")
        ? children[0].data
        : null;
    let replacement: ViewNode[] =
      plainLabel === target
        ? [writer.createText(tokens.next(`{@link ${target}}`))]
        : [
            writer.createText(tokens.next(`{@link ${target} `)),
            ...children,
            writer.createText(tokens.next("}")),
          ];

    for (const name of formatting.reverse()) {
      replacement = [writer.createElement(name, {}, replacement)];
    }

    writer.remove(anchor);
    writer.insertChild(index, replacement, parent);

    if (formatting.length) {
      mergeWithSiblings(replacement[0] as ViewElement, writer);
    }
  }
}

/**
 * Joins a hoisted formatting element with same-name neighbours, so
 * `**{@link a b}:**` is not written as `**{@link a b}****:**`.
 */
function mergeWithSiblings(element: ViewElement, writer: ViewUpcastWriter) {
  const next = element.nextSibling;
  const previous = element.previousSibling;

  if (next?.is("element", element.name)) {
    const children = writer.removeChildren(0, next.childCount, next);

    writer.appendChild(children, element);
    writer.remove(next);
  }

  if (previous?.is("element", element.name)) {
    const children = writer.removeChildren(0, element.childCount, element);

    writer.appendChild(children, previous);
    writer.remove(element);
  }
}

const LABEL_FORMATTING = new Set(["strong", "b", "em", "i", "s", "del"]);

/**
 * Unwraps formatting elements that cover the whole link label (through any
 * chain of single children, such as `<code><strong>`) and returns their
 * names, outermost first.
 */
function unwrapLabelFormatting(
  anchor: ViewElement,
  writer: ViewUpcastWriter,
): string[] {
  const names: string[] = [];
  let node: ViewElement = anchor;

  for (;;) {
    const children = Array.from(node.getChildren());
    const child = children[0];

    if (children.length !== 1 || !child.is("element")) {
      return names;
    }

    if (LABEL_FORMATTING.has(child.name)) {
      names.push(child.name);
      writer.unwrapElement(child);
    } else {
      node = child;
    }
  }
}

function isDocsLinkAnchor(item: ViewItem): item is ViewElement {
  return (
    item.is("element", "a") &&
    item.hasAttribute("href") &&
    isDocsLinkTarget(item.getAttribute("href")!)
  );
}

/** Whether a native link target belongs to the CKEditor docs resolver. */
export function isDocsLinkTarget(target: string): boolean {
  if (target.startsWith("module:")) {
    return true;
  }

  if (
    target === "" ||
    target.startsWith("#") ||
    target.startsWith("/") ||
    target.startsWith("./") ||
    target.startsWith("../")
  ) {
    return false;
  }

  // Other URI schemes are regular links. Bare docs paths have no scheme.
  return !/^[a-z][a-z\d+.-]*:/i.test(target);
}
