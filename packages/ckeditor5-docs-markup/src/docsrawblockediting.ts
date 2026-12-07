import {
  Plugin,
  toWidget,
  Widget,
  type ViewDocumentFragment,
  type ViewElement,
  type ViewUpcastWriter,
} from "ckeditor5";
import DocsMarkdown from "./docsmarkdown.js";
import DocsRawCommand from "./docsrawcommand.js";
import type { TokenMap } from "./tokens.js";
import { collectElements } from "./utils.js";

import "../theme/docsrawblock.css";

const DEFAULT_RAW_BLOCKS = [
  "code-switcher",
  "snippet-footer",
  "ck:button",
  "ck:button-link",
  "ck:card",
  "ck:columns",
  "ck:heading-badge",
];

export default class DocsRawBlockEditing extends Plugin {
  public static get pluginName() {
    return "DocsRawBlockEditing" as const;
  }

  public static get requires() {
    return [DocsMarkdown, Widget] as const;
  }

  public init(): void {
    this._defineSchema();
    this._defineConversion();

    const configured = this.editor.config.get("docsMarkdown.rawBlocks") as
      string[] | undefined;
    const docsMarkdown = this.editor.plugins.get(DocsMarkdown);

    for (const name of configured ?? DEFAULT_RAW_BLOCKS) {
      docsMarkdown.registerRawBlock(name);
    }

    docsMarkdown.preserveUnknownDirectives();
    docsMarkdown.preserveHtml();
    docsMarkdown.registerViewReducer(reduceDocsRawContent);
    this.editor.commands.add(
      "docsRawBlock",
      new DocsRawCommand(this.editor, "docsRawBlock"),
    );
    this.editor.commands.add(
      "docsRawInline",
      new DocsRawCommand(this.editor, "docsRawInline"),
    );
  }

  private _defineSchema(): void {
    const schema = this.editor.model.schema;

    schema.register("docsRawBlock", {
      allowWhere: "$block",
      allowAttributes: ["source"],
      // List attributes, so a raw block can sit inside a list item.
      allowAttributesOf: "$blockObject",
      isObject: true,
    });
    schema.register("docsRawInline", {
      allowWhere: "$text",
      // Text attributes such as `linkHref` and `bold`, so raw inline HTML
      // can be a link label or sit inside formatting.
      allowAttributesOf: "$text",
      allowAttributes: ["source"],
      isInline: true,
      isObject: true,
    });
  }

  private _defineConversion(): void {
    const conversion = this.editor.conversion;

    conversion.for("upcast").elementToElement({
      view: "docs-raw",
      model: (viewElement, { writer }) =>
        writer.createElement("docsRawBlock", {
          source: viewElement.getAttribute("data-source") ?? "",
        }),
    });
    conversion.for("upcast").elementToElement({
      view: { name: "span", attributes: ["data-docs-inline-raw"] },
      model: (viewElement, { writer }) =>
        writer.createElement("docsRawInline", {
          source: viewElement.getAttribute("data-docs-inline-raw") ?? "",
        }),
    });

    conversion.for("dataDowncast").elementToElement({
      model: "docsRawBlock",
      view: (modelElement, { writer }) =>
        writer.createContainerElement("docs-raw", {
          "data-source": String(modelElement.getAttribute("source") ?? ""),
        }),
    });
    conversion.for("dataDowncast").elementToElement({
      model: "docsRawInline",
      view: (modelElement, { writer }) =>
        writer.createContainerElement("span", {
          "data-docs-inline-raw": String(
            modelElement.getAttribute("source") ?? "",
          ),
        }),
    });

    conversion.for("editingDowncast").elementToElement({
      model: {
        name: "docsRawBlock",
        attributes: ["source"],
      },
      view: (modelElement, { writer }) => {
        const source = String(modelElement.getAttribute("source") ?? "");
        const code = writer.createContainerElement("code", {}, [
          writer.createText(source),
        ]);
        const pre = writer.createContainerElement(
          "pre",
          { class: "ck-docs-raw-block__source" },
          [code],
        );
        const wrapper = writer.createContainerElement(
          "div",
          { class: "ck-docs-raw-block" },
          [pre],
        );

        return toWidget(wrapper, writer, {
          label: `docs raw block: ${source}`,
        });
      },
    });
    conversion.for("editingDowncast").elementToElement({
      model: {
        name: "docsRawInline",
        attributes: ["source"],
      },
      view: (modelElement, { writer }) => {
        const source = String(modelElement.getAttribute("source") ?? "");
        const span = writer.createContainerElement(
          "span",
          { class: "ck-docs-raw-inline" },
          [writer.createText(source)],
        );

        return toWidget(span, writer, {
          label: `docs inline raw source: ${source}`,
        });
      },
    });
  }
}

function reduceDocsRawContent(
  fragment: ViewDocumentFragment,
  writer: ViewUpcastWriter,
  tokens: TokenMap,
): void {
  for (const raw of collectElements(fragment, isRawBlock)) {
    const source = String(raw.getAttribute("data-source") ?? "");
    const paragraph = writer.createElement("p", {}, [
      writer.createText(tokens.next(source)),
    ]);

    writer.replace(raw, paragraph);
  }

  for (const raw of collectElements(fragment, isRawInline)) {
    const source = String(raw.getAttribute("data-docs-inline-raw") ?? "");
    const parent = raw.parent!;
    const index = raw.index!;

    writer.insertChild(index, writer.createText(tokens.next(source)), parent);
    writer.remove(raw);
  }
}

function isRawBlock(item: unknown): item is ViewElement {
  return isViewElement(item, "docs-raw");
}

function isRawInline(item: unknown): item is ViewElement {
  return (
    isViewElement(item, "span") && item.hasAttribute("data-docs-inline-raw")
  );
}

function isViewElement(item: unknown, name: string): item is ViewElement {
  return (
    typeof item === "object" &&
    item !== null &&
    "is" in item &&
    (item as ViewElement).is("element", name)
  );
}
