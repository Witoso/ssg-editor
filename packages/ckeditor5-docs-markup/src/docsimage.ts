import {
  Plugin,
  type ViewDocumentFragment,
  type ViewUpcastWriter,
} from "ckeditor5";
import DocsMarkdown from "./docsmarkdown.js";
import type { TokenMap } from "./tokens.js";
import { collectElements, escapeHtmlAttribute } from "./utils.js";

const DOCS_IMG_VIEW_ATTRIBUTE = "data-docs-img-path";

/**
 * The `{@img path [width] alt}` directive of the CKEditor 5 docs markdown
 * dialect, rendered as a real image. The directive path rides on the
 * standard `imageBlock` as the `docsImgPath` attribute; width and alt use
 * the native image attributes, so features like text-alternative editing
 * just work and serialize back into the directive.
 */
export default class DocsImage extends Plugin {
  public static get pluginName() {
    return "DocsImage" as const;
  }

  public static get requires() {
    return [DocsMarkdown, "ImageBlockEditing"] as const;
  }

  public init(): void {
    const editor = this.editor;
    const schema = editor.model.schema;
    const conversion = editor.conversion;

    schema.extend("imageBlock", { allowAttributes: ["docsImgPath"] });

    conversion.for("upcast").attributeToAttribute({
      view: {
        name: "img",
        key: DOCS_IMG_VIEW_ATTRIBUTE,
      },
      model: "docsImgPath",
    });

    // In the data view the attribute lands on the <figure> mapped to the
    // imageBlock, which is what the reducer matches.
    conversion.for("dataDowncast").attributeToAttribute({
      model: "docsImgPath",
      view: DOCS_IMG_VIEW_ATTRIBUTE,
    });

    const assetBaseUrl =
      (editor.config.get("docsMarkdown.assetBaseUrl") as string | undefined) ??
      "";
    const docsMarkdown = editor.plugins.get(DocsMarkdown);

    docsMarkdown.registerBlockDirective("img", (body) =>
      imgDirectiveToHtml(body, assetBaseUrl),
    );
    docsMarkdown.registerViewReducer(reduceDocsImages);
  }
}

function imgDirectiveToHtml(body: string, assetBaseUrl: string): string | null {
  const match = body.match(/^(\S+)(?:\s+(\d+))?(?:\s+([\s\S]+))?$/);

  if (!match) {
    return null;
  }

  const [, path, width, alt] = match;
  const src = escapeHtmlAttribute(assetBaseUrl + path);
  const widthAttribute = width ? ` width="${width}"` : "";
  const altAttribute = ` alt="${escapeHtmlAttribute(alt ?? "")}"`;
  const pathAttribute = ` ${DOCS_IMG_VIEW_ATTRIBUTE}="${escapeHtmlAttribute(path)}"`;

  return `<figure class="image"><img src="${src}"${widthAttribute}${altAttribute}${pathAttribute}></figure>`;
}

function reduceDocsImages(
  fragment: ViewDocumentFragment,
  writer: ViewUpcastWriter,
  tokens: TokenMap,
): void {
  const figures = collectElements(
    fragment,
    (item) => item.is("element") && item.hasAttribute(DOCS_IMG_VIEW_ATTRIBUTE),
  );

  for (const figure of figures) {
    const path = figure.getAttribute(DOCS_IMG_VIEW_ATTRIBUTE)!;
    const img = figure.is("element", "img")
      ? figure
      : collectElements(figure, (item) => item.is("element", "img"))[0];
    const width = img?.getAttribute("width");
    const alt = img?.getAttribute("alt")?.trim();
    const directive = `{@img ${path}${width ? ` ${width}` : ""}${alt ? ` ${alt}` : ""}}`;
    const paragraph = writer.createElement("p", {}, [
      writer.createText(tokens.next(directive)),
    ]);

    writer.replace(figure, paragraph);
  }
}
