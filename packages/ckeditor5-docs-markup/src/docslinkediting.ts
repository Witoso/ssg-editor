import {
  Link,
  Plugin,
  type ViewDocumentFragment,
  type ViewElement,
  type ViewItem,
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
    const children = Array.from(anchor.getChildren());
    const plainLabel =
      children.length === 1 && children[0].is("$text")
        ? children[0].data
        : null;

    if (plainLabel === target) {
      writer.insertChild(
        index,
        writer.createText(tokens.next(`{@link ${target}}`)),
        parent,
      );
      writer.remove(anchor);
    } else {
      writer.insertChild(
        index,
        writer.createText(tokens.next(`{@link ${target} `)),
        parent,
      );
      writer.insertChild(
        index + 2,
        writer.createText(tokens.next("}")),
        parent,
      );
      writer.unwrapElement(anchor);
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
