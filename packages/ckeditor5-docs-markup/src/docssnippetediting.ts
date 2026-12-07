import {
  Plugin,
  toWidget,
  Widget,
  type ViewDocumentFragment,
  type ViewUpcastWriter,
} from "ckeditor5";
import DocsMarkdown from "./docsmarkdown.js";
import DocsSnippetCommand from "./docssnippetcommand.js";
import type { TokenMap } from "./tokens.js";
import { collectElements, escapeHtmlAttribute } from "./utils.js";

export default class DocsSnippetEditing extends Plugin {
  public static get pluginName() {
    return "DocsSnippetEditing" as const;
  }

  public static get requires() {
    return [DocsMarkdown, Widget] as const;
  }

  public init(): void {
    this._defineSchema();
    this._defineConversion();

    const docsMarkdown = this.editor.plugins.get(DocsMarkdown);

    docsMarkdown.registerBlockDirective("snippet", snippetDirectiveToHtml);
    docsMarkdown.registerViewReducer(reduceDocsSnippets);

    this.editor.commands.add(
      "docsSnippet",
      new DocsSnippetCommand(this.editor),
    );
  }

  private _defineSchema() {
    this.editor.model.schema.register("docsSnippet", {
      allowWhere: "$block",
      isObject: true,
      allowAttributes: ["path"],
    });
  }

  private _defineConversion() {
    const conversion = this.editor.conversion;

    conversion.for("upcast").elementToElement({
      view: "docs-snippet",
      model: (viewElement, { writer }) =>
        writer.createElement("docsSnippet", {
          path: viewElement.getAttribute("data-path") ?? "",
        }),
    });

    conversion.for("dataDowncast").elementToElement({
      model: "docsSnippet",
      view: (modelElement, { writer }) =>
        writer.createContainerElement("docs-snippet", {
          "data-path": String(modelElement.getAttribute("path") ?? ""),
        }),
    });

    // `attributes` makes the widget re-render when the path changes.
    conversion.for("editingDowncast").elementToElement({
      model: {
        name: "docsSnippet",
        attributes: ["path"],
      },
      view: (modelElement, { writer }) => {
        const path = String(modelElement.getAttribute("path") ?? "");
        const card = writer.createContainerElement(
          "div",
          { class: "ck-docs-snippet" },
          [
            writer.createContainerElement(
              "span",
              { class: "ck-docs-snippet__label" },
              [writer.createText("Demo snippet")],
            ),
            writer.createContainerElement(
              "span",
              { class: "ck-docs-snippet__path" },
              [writer.createText(path)],
            ),
          ],
        );

        return toWidget(card, writer, { label: "docs snippet widget" });
      },
    });
  }
}

/**
 * `{@snippet path}` → an own-line `<docs-snippet>` block. The open and close
 * tags sit on separate lines — a single line holding both would not qualify
 * as a CommonMark HTML block and would end up wrapped in a paragraph.
 */
function snippetDirectiveToHtml(body: string): string | null {
  if (!/^\S+(?:\s+\S+)*$/.test(body)) {
    return null;
  }

  return `<docs-snippet data-path="${escapeHtmlAttribute(body)}">\n</docs-snippet>`;
}

function reduceDocsSnippets(
  fragment: ViewDocumentFragment,
  writer: ViewUpcastWriter,
  tokens: TokenMap,
): void {
  const snippets = collectElements(fragment, (item) =>
    item.is("element", "docs-snippet"),
  );

  for (const snippet of snippets) {
    const path = snippet.getAttribute("data-path") ?? "";
    const paragraph = writer.createElement("p", {}, [
      writer.createText(tokens.next(`{@snippet ${path}}`)),
    ]);

    writer.replace(snippet, paragraph);
  }
}
