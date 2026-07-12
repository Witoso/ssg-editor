import {
  Plugin,
  TwoStepCaretMovement,
  type ViewDocumentFragment,
  type ViewElement,
  type ViewItem,
  type ViewUpcastWriter,
} from "ckeditor5";
import DocsMarkdown from "./docsmarkdown.js";
import DocsLinkCommand from "./docslinkcommand.js";
import DocsUnlinkCommand from "./docsunlinkcommand.js";
import type { TokenMap } from "./tokens.js";

export const DOCS_LINK_ATTRIBUTE = "docsLinkTarget";
export const DOCS_LINK_VIEW_ATTRIBUTE = "data-docs-link";

export default class DocsLinkEditing extends Plugin {
  public static get pluginName() {
    return "DocsLinkEditing" as const;
  }

  public static get requires() {
    return [DocsMarkdown, TwoStepCaretMovement] as const;
  }

  public init(): void {
    this._defineSchema();
    this._defineConversion();
    this._defineDirectiveHandling();

    const editor = this.editor;

    // Lets the caret escape the link attribute at its boundaries.
    editor.plugins
      .get(TwoStepCaretMovement)
      .registerAttribute(DOCS_LINK_ATTRIBUTE);

    editor.commands.add("docsLink", new DocsLinkCommand(editor));
    editor.commands.add("docsUnlink", new DocsUnlinkCommand(editor));
  }

  private _defineSchema() {
    const schema = this.editor.model.schema;

    schema.extend("$text", { allowAttributes: DOCS_LINK_ATTRIBUTE });
    schema.setAttributeProperties(DOCS_LINK_ATTRIBUTE, {
      copyOnEnter: false,
    });
  }

  private _defineConversion() {
    const conversion = this.editor.conversion;

    conversion.for("upcast").elementToAttribute({
      view: {
        name: "a",
        attributes: {
          [DOCS_LINK_VIEW_ATTRIBUTE]: true,
        },
      },
      model: {
        key: DOCS_LINK_ATTRIBUTE,
        value: (viewElement: ViewElement) =>
          viewElement.getAttribute(DOCS_LINK_VIEW_ATTRIBUTE),
      },
    });

    // Priority 5 (as the Link feature uses) makes the anchor wrap formatting
    // elements — a partially-formatted label stays a single anchor instead of
    // splitting into one anchor per formatting run.
    conversion.for("editingDowncast").attributeToElement({
      model: DOCS_LINK_ATTRIBUTE,
      view: (value, { writer }) =>
        writer.createAttributeElement(
          "a",
          {
            [DOCS_LINK_VIEW_ATTRIBUTE]: String(value),
            class: "ck-docs-link",
          },
          { priority: 5 },
        ),
    });

    conversion.for("dataDowncast").attributeToElement({
      model: DOCS_LINK_ATTRIBUTE,
      view: (value, { writer }) =>
        writer.createAttributeElement(
          "a",
          {
            [DOCS_LINK_VIEW_ATTRIBUTE]: String(value),
          },
          { priority: 5 },
        ),
    });
  }

  private _defineDirectiveHandling() {
    const docsMarkdown = this.editor.plugins.get(DocsMarkdown);

    docsMarkdown.registerInlineDirective("link", linkDirectiveToHtml);
    docsMarkdown.registerViewReducer(reduceDocsLinks);
  }
}

/**
 * `{@link target [label]}` → `<a data-docs-link="target">label</a>`. A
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

  return `<a ${DOCS_LINK_VIEW_ATTRIBUTE}="${escapeHtmlAttribute(target)}">${labelMarkdown}</a>`;
}

/**
 * Replaces every `<a data-docs-link>` in the data view with `{@link …}`
 * token text. A plain label equal to the target collapses to the short form
 * `{@link target}`; otherwise the label children stay in place (the inner
 * processor converts their formatting to markdown) between the `{@link
 * target ` and `}` tokens.
 */
function reduceDocsLinks(
  fragment: ViewDocumentFragment,
  writer: ViewUpcastWriter,
  tokens: TokenMap,
): void {
  for (const anchor of collectElements(fragment, isDocsLinkAnchor)) {
    const target = anchor.getAttribute(DOCS_LINK_VIEW_ATTRIBUTE)!;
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
  return item.is("element", "a") && item.hasAttribute(DOCS_LINK_VIEW_ATTRIBUTE);
}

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

function escapeMarkdownText(text: string): string {
  return text.replace(/([\\`*_~[\]])/g, "\\$1");
}

function escapeHtmlAttribute(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
